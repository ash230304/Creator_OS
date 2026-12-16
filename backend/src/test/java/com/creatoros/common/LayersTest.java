package com.creatoros.common;
import java.util.*;
import java.nio.file.*;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
import com.creatoros.common.Layers.*;
import com.creatoros.common.exception.BusinessException;
class LayersTest {
    @Test void rejectsInvalidMix(){
        assertThrows(BusinessException.class,()->Layers.validate(new Mix(List.of(),151,0)));
        assertThrows(BusinessException.class,()->Layers.validate(new Mix(List.of(new Layer(null,"video","",0,1,0,0,0,30,0,0)),100,0)));
    }
    @Test void renderLayers(@org.junit.jupiter.api.io.TempDir Path dir)throws Exception{
        var input=dir.resolve("base.mp4");
        var out=dir.resolve("mix.mp4");
        UUID pic=UUID.randomUUID(),music=UUID.randomUUID(),video=UUID.randomUUID();
        MediaTools.run(List.of("ffmpeg","-f","lavfi","-i","color=blue:s=320x180:d=3","-f","lavfi","-i","sine=duration=3","-c:a","aac",input.toString()),15);
        Files.copy(input,dir.resolve(video.toString()));
        MediaTools.run(List.of("ffmpeg","-f","lavfi","-i","color=red:s=100x100","-frames:v","1","-f","image2","-c:v","png",dir.resolve(pic.toString()).toString()),15);
        MediaTools.run(List.of("ffmpeg","-f","lavfi","-i","sine=duration=3","-f","wav",dir.resolve(music.toString()).toString()),15);
        assertEquals("video",Layers.identify(dir.resolve(video.toString()),video).kind());
        assertEquals("image",Layers.identify(dir.resolve(pic.toString()),pic).kind());
        assertEquals("music",Layers.identify(dir.resolve(music.toString()),music).kind());
        Layers.compose(input,out,dir,new Mix(List.of(
           new Layer(video,"video","",1,1,0,0,0,100,10,.2),
           new Layer(pic,"image","",0,2,0,50,50,35,0,.2),
           new Layer(music,"music","",0,2,0,50,50,35,20,.2),
           new Layer(null,"text","100% hello!",0,2,0,50,60,30,0,.2)
        ),90,.2),List.of(new Sequence.Part(0,1),new Sequence.Part(1,3)));
        assertEquals(3,MediaTools.duration(out),.1);
    }
}
