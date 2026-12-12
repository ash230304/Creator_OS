package com.creatoros.memory;

import com.creatoros.common.exception.ConflictException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class CreatorMemoryTest {
    private final JdbcTemplate db=mock(JdbcTemplate.class);
    private final ObjectMapper mapper=new ObjectMapper();
    private final CreatorMemory memory=new CreatorMemory(db,mapper);
    private final UUID owner=UUID.randomUUID(), revision=UUID.randomUUID();

    @Test void doesNotReadMemoryWithoutConsent() {
        assertEquals("my topic",memory.personalize(owner,null,"my topic"));
        verifyNoInteractions(db);
    }

    @Test void onlyReviewedWritingPreferencesReachThePrompt() throws Exception {
        var profile=new CreatorMemory.Profile(revision,
                new CreatorMemory.Writing("Art","Beginners","Warm","English","Practice","Buzzwords"),
                "DIRECT","GENERAL","45",new CreatorMemory.Style("Marker","Kalam","highlight","#abcdef",100,74,false,3),
                List.of(new CreatorMemory.Correction("private-name","private-replacement")));
        when(db.queryForList("select profile from creator_memory where user_id=?",String.class,owner))
                .thenReturn(List.of(mapper.writeValueAsString(profile)));
        String prompt=memory.personalize(owner,revision,"my topic");
        assertTrue(prompt.startsWith("my topic"));
        assertTrue(prompt.contains("Beginners"));
        assertFalse(prompt.contains("Kalam"));
        assertFalse(prompt.contains("private-name"));
        assertFalse(prompt.contains(revision.toString()));
        assertThrows(ConflictException.class,()->memory.personalize(owner,UUID.randomUUID(),"topic"));
        assertThrows(ConflictException.class,()->memory.personalize(UUID.randomUUID(),revision,"topic"));
    }
}
