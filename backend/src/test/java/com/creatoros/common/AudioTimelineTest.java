package com.creatoros.common;

import com.creatoros.common.AudioTimeline.Cut;
import com.creatoros.common.exception.BusinessException;
import java.io.*;
import java.util.*;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class AudioTimelineTest {
    @Test void readsBothChannels() throws IOException {
        byte[] data=new byte[1280];
        data[641]=127;
        data[643]=(byte)-128;
        assertEquals(List.of(-96,0),AudioTimeline.peaks(new ByteArrayInputStream(data)));
    }
    @Test void rejectsInvalidCuts(){
        AudioTimeline.validate(List.of(new Cut(50,110),new Cut(140,240)),3);
        for (var cuts:List.of(List.of(new Cut(50,150),new Cut(120,180)), List.of(new Cut(1,299)),
                List.of(new Cut(80,50)),List.of(new Cut(5,301)),List.of(new Cut(-1,80))))
            assertThrows(BusinessException.class,()->AudioTimeline.validate(cuts,3));
    }

    @Test void exportedTracksStayWithinOneFrame(@org.junit.jupiter.api.io.TempDir java.nio.file.Path dir)
            throws Exception {
        var file=dir.resolve("cut.mp4");
        var cuts=List.of(new Cut(40,120),new Cut(180,250));
        MediaTools.run(List.of("ffmpeg","-nostdin","-y",
                "-f","lavfi","-i","testsrc2=s=160x90:r=25:d=4",
                "-f","lavfi","-i","sine=frequency=440:sample_rate=48000:duration=4",
                "-vf",AudioTimeline.video(cuts),"-af",AudioTimeline.audio(cuts)+"anull",
                "-c:v","libx264","-c:a","aac",file.toString()),20);
        Process probe=new ProcessBuilder("ffprobe","-v","error","-show_entries","stream=duration",
                "-of","csv=p=0",file.toString()).start();
        assertTrue(probe.waitFor(10,java.util.concurrent.TimeUnit.SECONDS));
        assertEquals(0,probe.exitValue());
        var times=probe.inputReader().lines().mapToDouble(Double::parseDouble).toArray();
        assertEquals(2,times.length);
        for(double duration:times)assertEquals(2.5,duration,0.041);
        assertEquals(times[0],times[1],0.041);
    }
}
