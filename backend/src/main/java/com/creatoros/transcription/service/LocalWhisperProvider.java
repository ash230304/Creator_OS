package com.creatoros.transcription.service;

import com.creatoros.common.MediaTools;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.*;
import java.nio.file.*;
import java.util.List;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;
import lombok.RequiredArgsConstructor;

@Component
@RequiredArgsConstructor
@ConditionalOnProperty(name="whisper.provider", havingValue="local")
public class LocalWhisperProvider implements WhisperProvider {
    private final ObjectMapper mapper;

    public TranscriptionResult transcribe(File audio) {
        try {
            Path result = Files.createTempFile("whisper-", ".json");
            try {
                MediaTools.run(List.of(".local-asr/bin/python","transcribe.py",audio.getAbsolutePath(),result.toString()),1800);
                return mapper.readValue(result.toFile(), TranscriptionResult.class);
            } finally {
                Files.deleteIfExists(result);
            }
        } catch (IOException e) {
            throw new IllegalStateException("Local transcription failed",e);
        }
    }
    public String getProviderName() { return "Faster Whisper (local)"; }
}
