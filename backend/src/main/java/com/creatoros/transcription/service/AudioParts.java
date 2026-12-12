package com.creatoros.transcription.service;

import com.creatoros.ai.CloudBudget;
import com.creatoros.common.MediaTools;
import com.creatoros.transcription.dto.TranscriptSegment;
import com.creatoros.transcription.service.WhisperProvider.TranscriptionResult;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import java.io.*;
import java.nio.file.*;
import java.util.*;

@Service
@RequiredArgsConstructor
public class AudioParts {
    // Input is the pipeline's signed 16-bit, 16 kHz mono WAV.
    static final int WINDOW = 600;
    private final JdbcTemplate db;
    private final ObjectMapper mapper;
    private final CloudBudget budget;
    private final WhisperProvider provider;

    public TranscriptionResult process(UUID videoId, File wav) {
        UUID owner = db.queryForObject("select p.user_id from videos v join projects p on p.id=v.project_id where v.id=?",
                UUID.class,videoId);
        List<TranscriptionResult> parts = new ArrayList<>();
        String model = provider.getProviderName();
        try (var audio = javax.sound.sampled.AudioSystem.getAudioInputStream(wav)) {
            int seconds = (int)Math.ceil(audio.getFrameLength() / (double)audio.getFormat().getFrameRate());
            if (seconds<=0) throw new IllegalArgumentException("Empty audio");
            for (int offset=0;offset<seconds;offset+=WINDOW) {
                var cached = db.queryForList("select transcript from audio_parts where video_id=? and part=? and model=?",
                        String.class, videoId,offset,model);
                if (!cached.isEmpty()) {
                    parts.add(mapper.readValue(cached.get(0),TranscriptionResult.class));
                    continue;
                }
                Path chunk = Files.createTempFile("creator-chunk-", ".wav");
                try {
                    int length = Math.min(seconds-offset,WINDOW);
                    MediaTools.run(List.of("ffmpeg","-nostdin","-y","-ss",String.valueOf(offset),"-i",wav.getAbsolutePath(),
                            "-t",String.valueOf(length),"-c:a","pcm_s16le",chunk.toString()),60);
                    budget.reserve(owner,Math.max(10,length));
                    var result = provider.transcribe(chunk.toFile());
                    db.update("insert into audio_parts(video_id,part,model,transcript) values(?,?,?,?) on conflict do nothing",
                            videoId,offset,model,mapper.writeValueAsString(result));
                    parts.add(result);
                } finally {
                    Files.deleteIfExists(chunk);
                }
            }
            return combine(parts,seconds);
        } catch (IOException | javax.sound.sampled.UnsupportedAudioFileException ex) {
            throw new IllegalStateException("Could not prepare audio",ex);
        }
    }

    private static List<Double> shift(List<Double> starts,int offset) {
        return starts==null ? null : starts.stream().map(t->t+offset).toList();
    }

    static TranscriptionResult combine(List<TranscriptionResult> chunks, int seconds) {
        List<TranscriptSegment> lines = new ArrayList<>();
        StringJoiner text = new StringJoiner(" ");
        int offset=0;
        for (var chunk : chunks) {
            text.add(chunk.fullText());
            for (var line : chunk.segments()) {
                double start=offset+Math.max(0,line.start());
                double end=Math.min(seconds,offset+Math.min(WINDOW,line.end()));
                if (end>start && !line.text().isBlank()) lines.add(new TranscriptSegment(start,end,line.text(),shift(line.wordStarts(),offset)));
            }
            offset+=WINDOW;
        }
        return new TranscriptionResult(text.toString(), lines,chunks.get(0).language(),chunks.get(0).modelName());
    }
}
