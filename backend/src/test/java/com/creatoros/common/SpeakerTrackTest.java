package com.creatoros.common;

import com.creatoros.common.exception.BusinessException;
import org.junit.jupiter.api.Test;
import java.util.*;
import java.io.*;
import static org.junit.jupiter.api.Assertions.*;

class SpeakerTrackTest {
    private static byte[] sample() throws IOException {
        var buf=new ByteArrayOutputStream();
        for(int tick=0;tick<64;tick++){
            byte[] pixels=new byte[SpeakerTrack.WIDTH*SpeakerTrack.HEIGHT];
            int x=tick<32?35:115;
            if(tick%2==1)for(int y=24;y<31;y++)
                Arrays.fill(pixels,y*SpeakerTrack.WIDTH+x,y*SpeakerTrack.WIDTH+x+10,(byte)175);
            buf.write(pixels);
        }
        return buf.toByteArray();
    }

    @Test void followsMotionAcrossFrame() throws IOException {
        var result=SpeakerTrack.estimate(new ByteArrayInputStream(sample()),List.of());
        assertFalse(result.audioUsed());
        assertEquals(.25,result.centres().get(10),.01);
        assertEquals(.75,result.centres().get(60),.01);
    }

    @Test void holdsPositionDuringSilentMovement() throws IOException {
        var audio=new ArrayList<>(Collections.nCopies(800,-96));
        Collections.fill(audio.subList(0,300),-15);
        var result=SpeakerTrack.estimate(new ByteArrayInputStream(sample()),audio);
        assertTrue(result.audioUsed());
        assertEquals(.25,result.centres().get(60),.01);
    }

    @Test void noActivityLeavesManualFramingAvailable() throws IOException {
        var silent=new ByteArrayInputStream(new byte[160*90*5]);
        assertTrue(SpeakerTrack.estimate(silent,List.of()).centres().isEmpty());
    }

    @Test void rejectsOutOfBoundsAndOversizedTracks(){
        for(var points:List.of(List.of(-1.),List.of(Double.NaN),List.of(102.),Collections.nCopies(15,50.)))
            assertThrows(BusinessException.class,()->SpeakerTrack.commands(points,1));
    }
}
