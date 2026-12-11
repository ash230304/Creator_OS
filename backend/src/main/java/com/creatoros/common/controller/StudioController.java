package com.creatoros.common.controller;

import com.creatoros.common.exception.*;
import com.creatoros.common.response.ApiResponse;
import com.creatoros.common.security.SecurityUtils;
import com.creatoros.video.repository.VideoRepository;
import com.fasterxml.jackson.databind.JsonNode;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import java.util.*;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class StudioController {
    private final VideoRepository videos;
    private final JdbcTemplate db;
    @Value("${ai.provider}") private String ai;
    @Value("${whisper.provider}") private String whisper;

    @GetMapping("/studio")
    public ApiResponse<Map<String,Boolean>> settings() {
        return ApiResponse.ok(Map.of("template","template".equals(ai),"local","local".equals(whisper)));
    }

    private void requireOwner(UUID id) {
        videos.findByIdAndProjectUserId(id, SecurityUtils.getCurrentUserId())
                .orElseThrow(() -> new ResourceNotFoundException("Video unavailable"));
    }

    @GetMapping("/videos/{id}/edits")
    public ApiResponse<List<String>> list(@PathVariable UUID id) {
        requireOwner(id);
        return ApiResponse.ok(db.queryForList(
                "SELECT edit FROM studio_revisions WHERE video_id=? ORDER BY id DESC LIMIT 20", String.class,id));
    }

    @PostMapping("/videos/{id}/edits")
    public ApiResponse<Boolean> save(@PathVariable UUID id, @RequestBody JsonNode edit) {
        requireOwner(id);
        if (!edit.path("lines").isArray() || !edit.path("start").isNumber() || !edit.path("end").isNumber()
                || edit.toString().length() > 1000000) throw new BusinessException("Invalid or oversized edit");
        db.update("INSERT INTO studio_revisions(video_id, edit) VALUES (?,?)", id, edit.toString());
        return ApiResponse.ok(true);
    }
}
