package com.creatoros.clipping.service;

import com.creatoros.transcription.dto.TranscriptSegment;
import org.junit.jupiter.api.Test;
import java.util.List;
import static org.junit.jupiter.api.Assertions.*;

class ClipDetectionTest {
    private final ClipDetectionService detector = new ClipDetectionService();

    @Test void separatesPauses() {
        var result = detector.detectClips(List.of(new TranscriptSegment(0,6,"Never make this mistake."),
                new TranscriptSegment(40,46,"Here’s the biggest secret.")));
        assertEquals(2,result.size());
        assertTrue(result.stream().allMatch(c -> c.endTime() - c.startTime() == 6));
    }

    @Test void capsSingleSegment() {
        var result = detector.detectClips(List.of(new TranscriptSegment(0,70,"Never make this mistake.")));
        assertEquals(60,result.get(0).endTime());
    }

    @Test void supportsHindiHook() {
        assertEquals(1,detector.detectClips(List.of(new TranscriptSegment(0,6,"यह गलती कभी मत करना।"))).size());
    }

    @Test void matchesWholeWords() {
        assertTrue(detector.detectClips(List.of(new TranscriptSegment(0,6,"The bus stopped."))).isEmpty());
    }

    @Test void ranksEnglishHook() {
        var result = detector.detectClips(List.of(new TranscriptSegment(0,6,"Never make this mistake.")));
        assertEquals(0.65,result.get(0).score(),0.001);
    }
}
