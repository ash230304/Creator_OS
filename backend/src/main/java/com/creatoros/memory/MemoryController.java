package com.creatoros.memory;

import com.creatoros.common.response.ApiResponse;
import com.creatoros.common.security.SecurityUtils;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import java.util.*;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/memory")
public class MemoryController {
    private final CreatorMemory memory;

    @GetMapping
    public ApiResponse<CreatorMemory.Profile> get() {
        return ApiResponse.ok(memory.find(SecurityUtils.getCurrentUserId()).orElse(null));
    }

    @PutMapping
    public ApiResponse<CreatorMemory.Profile> put(@Valid @RequestBody CreatorMemory.Profile profile) {
        return ApiResponse.ok(memory.save(SecurityUtils.getCurrentUserId(),profile));
    }

    @DeleteMapping("/{revision}")
    public ApiResponse<Boolean> clear(@PathVariable UUID revision) {
        memory.clear(SecurityUtils.getCurrentUserId(),revision);
        return ApiResponse.ok(true);
    }
}
