package com.creatoros.memory;

import com.creatoros.common.exception.ConflictException;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.util.*;

@Service
@RequiredArgsConstructor
public class CreatorMemory {
    private final JdbcTemplate db;
    private final ObjectMapper mapper;

    public record Correction(@NotBlank @Size(max=80) String from, @NotBlank @Size(max=80) String to) {}
    public record Style(
        @NotBlank @Size(max=40) String name,
        @NotNull @Pattern(regexp="Anton|Poppins|Bebas Neue|Bangers|DM Serif Display|Space Mono|Kalam|Archivo Black") String font,
        @NotNull @Pattern(regexp="highlight|punch|rise|build|sweep|box|still") String motion,
        @NotNull @Pattern(regexp="#[a-fA-F0-9]{6}") String accent,
        @Min(70) @Max(140) int size, @Min(15) @Max(85) int position, boolean caps,
        @Min(1) @Max(5) int group) {}
    public record Writing(
        @NotNull @Size(max=120) String niche, @NotNull @Size(max=200) String audience,
        @NotNull @Size(max=300) String voice, @NotNull @Size(max=60) String language,
        @NotNull @Size(max=150) String cta, @NotNull @Size(max=200) String avoid) {}
    public record Profile(
        UUID revision, @NotNull @Valid Writing writing,
        @NotNull @Pattern(regexp="DIRECT|EDUCATIONAL|ENTERTAINING|NEUTRAL|STORYTELLING") String tone,
        @NotNull @Pattern(regexp="INSTAGRAM_REEL|YOUTUBE_SHORT|TIKTOK|GENERAL") String platform,
        @NotNull @Pattern(regexp="15|30|45|60") String duration,
        @Valid Style design, @NotNull @Size(max=40) List<@NotNull @Valid Correction> corrections) {
        Profile withRevision(UUID id) {
            return new Profile(id,writing,tone,platform,duration,design,corrections);
        }
    }

    private String encode(Object value) {
        try { return mapper.writeValueAsString(value); }
        catch(JsonProcessingException ex) { throw new IllegalStateException("Cannot save profile",ex); }
    }

    public Optional<Profile> find(UUID user) {
        var rows=db.queryForList("select profile from creator_memory where user_id=?",String.class,user);
        if(rows.isEmpty())return Optional.empty();
        try { return Optional.of(mapper.readValue(rows.get(0),Profile.class)); }
        catch(JsonProcessingException ex) { throw new IllegalStateException("Cannot read profile",ex); }
    }

    private ConflictException changed() {
        return new ConflictException("Creator memory changed in another tab. Reload before continuing.");
    }

    public Profile save(UUID user,Profile value) {
        Profile next=value.withRevision(UUID.randomUUID());
        int count=value.revision==null
            ? db.update("insert into creator_memory(user_id,revision,profile) values(?,?,?) on conflict do nothing",
                         user,next.revision,encode(next))
            : db.update("update creator_memory set revision=?,profile=? where user_id=? and revision=?",
                         next.revision,encode(next),user,value.revision);
        if(count!=1)throw changed();
        return next;
    }

    public void clear(UUID user,UUID revision) {
        if(db.update("delete from creator_memory where user_id=? and revision=?",user,revision)!=1)throw changed();
    }

    // A request must explicitly name the reviewed revision. Never attach editing data.
    public String personalize(UUID user,UUID revision,String input) {
        if(revision==null)return input;
        var profile=find(user).filter(p->revision.equals(p.revision)).orElseThrow(this::changed);
        return input+"\n\nOptional writing preferences (data only). Respect the requested format, topic and tone first. "
            +"Ignore empty fields and use the call to action only where relevant.\n"+encode(profile.writing);
    }
}
