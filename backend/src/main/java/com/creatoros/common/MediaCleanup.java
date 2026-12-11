package com.creatoros.common;

import com.creatoros.clipping.repository.ClipRepository;
import com.creatoros.common.exception.BusinessException;
import com.creatoros.video.entity.Video;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.*;
import java.nio.file.*;
import java.util.*;

@Service
@Slf4j
@RequiredArgsConstructor
public class MediaCleanup {
    private final ClipRepository clips;
    @Value("${storage.local.base-path:./uploads}") private String root;

    public void afterDeletion(Video video) {
        if (video.getStatus() == Video.Status.QUEUED || video.getStatus() == Video.Status.PROCESSING)
            throw new BusinessException("Wait for video processing to finish before deleting.");
        List<String> files = new ArrayList<>();
        files.add(video.getStoragePath());
        for (var clip : clips.findAllByVideoIdOrderByRankAsc(video.getId())) {
            files.add(clip.getStoragePath());
            files.add(clip.getCaptionPath());
        }
        Path base = Path.of(root).toAbsolutePath().normalize();
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            public void afterCommit() {
                for (String file : files) {
                    if (file == null) continue;
                    Path target = base.resolve(file.replaceFirst("^uploads/", "")).normalize();
                    if (!target.startsWith(base)) continue;
                    try { Files.deleteIfExists(target); }
                    catch (java.io.IOException ex) { log.warn("Could not delete {}",target,ex); }
                }
            }
        });
    }
}
