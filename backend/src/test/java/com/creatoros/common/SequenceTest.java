package com.creatoros.common;
import java.util.*;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
import com.creatoros.common.Sequence.Part;
import com.creatoros.common.exception.BusinessException;
class SequenceTest {
    @Test void rejectsBadEdits(){
        Sequence.validate(List.of(new Part(1,2),new Part(0,1)),2);
        for(var parts:List.of(List.of(new Part(0,1),new Part(.5,2)),List.of(new Part(0,.1)),
                List.of(new Part(1,3)),List.of(new Part(-1,1)),List.of(new Part(0,Double.NaN))))
            assertThrows(BusinessException.class,()->Sequence.validate(parts,2));
    }
    @Test void silentVideoAndFrameTimes(@org.junit.jupiter.api.io.TempDir Path dir)throws Exception{
        var input=dir.resolve("silent.mp4");
        var out=dir.resolve("out.mp4");
        MediaTools.run(List.of("ffmpeg","-f","lavfi","-i","testsrc2=size=128x96:rate=25:duration=2",input.toString()),15);
        assertEquals(25,Sequence.frames(input,.5,1.5).size());
        Sequence.assemble(input,out,List.of(new Part(1,2),new Part(0,.6)));
        assertEquals(1.6,MediaTools.duration(out),.05);
    }
}
