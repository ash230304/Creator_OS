package com.creatoros.ai;

import com.creatoros.common.exception.BusinessException;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;
import java.time.*;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class CloudBudget {
    private final JdbcTemplate db;
    private static final int PROMPTS = 30, SECONDS = 7200;
    public record Usage(boolean enabled,int prompts,int audioSeconds,int maxPrompts,int maxSeconds) {}

    public boolean enabled(UUID user) {
        return Boolean.TRUE.equals(db.queryForObject(
            "select exists(select 1 from cloud_access where user_id=? and enabled)",Boolean.class,user));
    }

    public Usage settings(UUID user, Boolean enabled) {
        if (enabled != null) db.update("""
            insert into cloud_access(user_id,enabled) values (?,?)
            on conflict (user_id) do update set enabled=excluded.enabled
            """, user,enabled);
        boolean active = enabled(user);
        return db.query("select prompts,audio_seconds from cloud_usage where day_utc=?",
            rs -> rs.next() ? new Usage(active,rs.getInt(1),rs.getInt(2),PROMPTS,SECONDS)
                            : new Usage(active,0,0,PROMPTS,SECONDS), LocalDate.now(ZoneOffset.UTC));
    }

    public void requireEnabled(UUID user) {
        if (!enabled(user)) throw new BusinessException("Cloud AI is paused. Confirm your Groq Free plan on the dashboard first.");
    }

    // Independent of the caller transaction. A failed provider call may still consume quota.
    @Transactional(propagation=Propagation.REQUIRES_NEW)
    public void reserve(UUID user, int audioSeconds) {
        requireEnabled(user);
        if (audioSeconds < 0 || audioSeconds > SECONDS) throw new BusinessException("Recording exceeds the daily audio cap.");
        int changed = db.update("""
            insert into cloud_usage(day_utc,prompts,audio_seconds) values (?,?,?)
            on conflict(day_utc) do update set prompts=cloud_usage.prompts+excluded.prompts,
                audio_seconds=cloud_usage.audio_seconds+excluded.audio_seconds
            where cloud_usage.prompts+excluded.prompts<=? and cloud_usage.audio_seconds+excluded.audio_seconds<=?
            """, LocalDate.now(ZoneOffset.UTC), audioSeconds==0 ? 1 : 0,audioSeconds,PROMPTS,SECONDS);
        if (changed==0) throw new BusinessException("Daily studio limit reached. Resume after midnight UTC or use the manual editor.");
    }
}
