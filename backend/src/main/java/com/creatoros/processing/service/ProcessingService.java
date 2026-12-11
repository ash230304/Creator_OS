package com.creatoros.processing.service;

import com.creatoros.common.exception.ResourceNotFoundException;
import com.creatoros.common.security.SecurityUtils;
import com.creatoros.processing.dto.JobResponse;
import com.creatoros.processing.entity.ProcessingJob;
import com.creatoros.processing.repository.ProcessingJobRepository;
import com.creatoros.video.entity.Video;
import com.creatoros.video.repository.VideoRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.UUID;

/**
 * ProcessingService — orchestrates the async video processing pipeline.
 *
 * ── How async works here ──────────────────────────────────────────────────────
 * 1. Client calls POST /api/v1/videos/{id}/process
 * 2. createJob() runs synchronously: validates ownership, creates a job row in DB,
 *    returns jobId to client immediately (< 100ms)
 * 3. @Async runPipeline() is dispatched to Spring's thread pool — it runs
 *    in a SEPARATE thread while the HTTP response is already sent
 * 4. Client polls GET /api/v1/jobs/{jobId} to check progress
 *
 * ── Why @Async and not a message queue (Kafka/RabbitMQ)? ─────────────────────
 * For V1: @Async is simple, no infrastructure overhead, works in one JVM.
 * For V2: Replace runPipeline() with publishing a message to a Kafka topic.
 * A dedicated consumer service picks it up. The job status polling stays identical.
 * This is why the job state machine is designed this way — it's queue-ready.
 *
 * ── @Transactional and @Async ─────────────────────────────────────────────────
 * @Async methods cannot participate in the caller's transaction.
 * Each stage of the pipeline manages its own short transaction for status updates.
 *
 * ── V1 Pipeline (stub — Whisper/FFmpeg not integrated yet) ────────────────────
 * QUEUED → EXTRACTING_AUDIO → TRANSCRIBING → DETECTING_CLIPS →
 * GENERATING_CLIPS → ADDING_CAPTIONS → COMPLETED
 *
 * Each stage will be replaced with real implementations in subsequent weeks.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ProcessingService {

    private final ProcessingJobRepository jobRepository;
    private final VideoRepository         videoRepository;
    private final AsyncPipelineRunner     asyncPipelineRunner;
    private final com.creatoros.ai.CloudBudget budget;
    private final com.creatoros.transcription.repository.VideoTranscriptRepository transcripts;
    private final JobStatusService jobStatusService;

    // Single application instance. Reuse saved transcripts and successful cuts on restart.
    @org.springframework.context.event.EventListener(org.springframework.boot.context.event.ApplicationReadyEvent.class)
    public void recover() {
        for (var job : jobRepository.findByCompletedAtIsNull()) dispatch(job.getId(),job.getVideo().getId());
    }

    private void dispatch(UUID jobId, UUID videoId) {
        try {
            asyncPipelineRunner.run(jobId, videoId);
        } catch (org.springframework.core.task.TaskRejectedException e) {
            jobStatusService.failJob(jobId, videoId, "Queue full. Please retry shortly.");
        }
    }

    @Transactional(readOnly=true)
    public JobResponse latest(UUID videoId) {
        videoRepository.findByIdAndProjectUserId(videoId, SecurityUtils.getCurrentUserId())
                .orElseThrow(() -> new ResourceNotFoundException("Video unavailable"));
        return jobRepository.findTopByVideoIdOrderByCreatedAtDesc(videoId).map(JobResponse::from).orElse(null);
    }

    // ── CREATE JOB (synchronous — returns to client immediately) ─────────────

    /**
     * Creates a processing job for the given video and triggers the async pipeline.
     * Returns immediately with the jobId — client polls for progress.
     */
    @Transactional
    public JobResponse createJob(UUID videoId) {
        UUID userId = SecurityUtils.getCurrentUserId();

        // 1. Verify video ownership
        Video video = videoRepository.findLockedByIdAndProjectUserId(videoId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Video not found: " + videoId));

        // 2. Create job row in DB (status = QUEUED)
        var current = jobRepository.findTopByVideoIdOrderByCreatedAtDesc(videoId);
        if (current.isPresent() && current.get().getStatus() != ProcessingJob.Status.FAILED
                && current.get().getStatus() != ProcessingJob.Status.PARTIAL) return JobResponse.from(current.get());
        if (transcripts.findByVideoId(videoId).isEmpty()) budget.requireEnabled(userId);
        ProcessingJob job = ProcessingJob.builder()
                .video(video)
                .status(ProcessingJob.Status.QUEUED)
                .progressPercent(0)
                .build();

        ProcessingJob saved = jobRepository.saveAndFlush(job);

        // 3. Update video status to QUEUED
        video.updateStatus(Video.Status.QUEUED);

        log.info("Processing job {} created for video {} by user {}", saved.getId(), videoId, userId);

        // Dispatch after commit so the async worker can always see the queued job row.
        UUID jobId = saved.getId();
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                dispatch(jobId, videoId);
            }
        });

        return JobResponse.from(saved);
    }

    // ── GET JOB STATUS (synchronous — polling endpoint) ───────────────────────

    /**
     * Returns the current state of a processing job.
     * Called repeatedly by the client to poll progress.
     * Each call is a simple SELECT — very fast.
     */
    @Transactional(readOnly = true)
    public JobResponse getJobStatus(UUID jobId) {
        ProcessingJob job = jobRepository.findByIdAndVideoProjectUserId(jobId, SecurityUtils.getCurrentUserId())
                .orElseThrow(() -> new ResourceNotFoundException("Job not found: " + jobId));

        return JobResponse.from(job);
    }

}
