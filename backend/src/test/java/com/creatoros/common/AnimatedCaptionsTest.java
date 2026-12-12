package com.creatoros.common;

import com.creatoros.common.AnimatedCaptions.*;
import com.creatoros.common.exception.BusinessException;
import org.junit.jupiter.api.Test;
import java.util.List;
import static org.junit.jupiter.api.Assertions.*;

class AnimatedCaptionsTest {
    private Design sample(String font, String motion) {
        return new Design(font,motion,"#ffae38",100,74,16.0/9,
                List.of(new Cue(0.36,1.21,"Find","your","voice")));
    }

    @Test void exportsWordColorAndTiming() {
        var ass=AnimatedCaptions.build(sample("Anton","highlight"),true);
        assertTrue(ass.contains("0:00:00.36,0:00:01.21"));
        assertTrue(ass.contains("Find {\\1c&H38aeff&}your"));
        assertTrue(ass.contains("Style: Caption,Anton"));
    }
    @Test void writesMotionCommands() {
        assertTrue(AnimatedCaptions.build(sample("Bangers","rise"),true).contains("\\move("));
        assertTrue(AnimatedCaptions.build(sample("Archivo Black","punch"),true).contains("\\fscx70"));
    }
    @Test void rejectsUnknownStylesAndKeepsCaptionTextLiteral() {
        assertThrows(BusinessException.class,()->AnimatedCaptions.build(sample("Unknown","rise"),true));
        assertThrows(BusinessException.class,()->AnimatedCaptions.build(sample("Anton","unknown"),true));
        var design=new Design("Poppins","box","#ffffff",100,70,1.0,
                List.of(new Cue(0,1,"","{\\pos(0,0)}\nHello","")));
        assertFalse(AnimatedCaptions.build(design,false).contains("\\pos(0,0)"));
    }
}
