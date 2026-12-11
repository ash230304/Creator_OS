package com.creatoros.transcription.service;

import com.creatoros.transcription.dto.TranscriptSegment;
import com.creatoros.transcription.service.WhisperProvider.TranscriptionResult;
import org.junit.jupiter.api.Test;
import java.util.List;
import static org.junit.jupiter.api.Assertions.*;

class AudioPartsTest {
    @Test void shiftsAndClampsSegments() {
        var first=new TranscriptionResult("one",List.of(new TranscriptSegment(595,601,"one")),"en","test");
        var last=new TranscriptionResult("two",List.of(new TranscriptSegment(0.25,10,"two")),"en","test");
        var combined=AudioParts.combine(List.of(first,last),605);
        assertEquals("one two",combined.fullText());
        assertEquals(600,combined.segments().get(0).end());
        assertEquals(600.25,combined.segments().get(1).start());
        assertEquals(605,combined.segments().get(1).end());
    }
}
