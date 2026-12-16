package com.creatoros.common;

import com.creatoros.common.exception.BusinessException;
import java.io.IOException;
import java.nio.file.*;
import java.util.*;

public final class Layers {
    private Layers(){}
    public record Layer(UUID asset,String kind,String text,double start,double duration,double offset,
                        int x,int y,int width,int volume,double fade){}
    public record Mix(List<Layer> layers,int volume,double fade){}
    public record Asset(UUID id,String kind,double duration){}
    private static final String FORMATS="mov,matroska,webm,mp3,wav,flac,ogg,aac,png_pipe,jpeg_pipe,webp_pipe";
    private static List<String> inspect(Path file,String fields)throws IOException{
        return Sequence.probe(file,List.of("-format_whitelist",FORMATS,"-show_entries",fields));
    }
    public static Asset identify(Path file,UUID id)throws IOException{
        var streams=inspect(file,"stream=codec_type,codec_name");
        if(streams.stream().anyMatch(s->s.matches("(png|mjpeg|webp),video.*")) &&
                streams.stream().noneMatch(s->s.contains("audio")))return new Asset(id,"image",0);
        boolean video=streams.stream().anyMatch(s->s.contains("video")&&!s.matches("(png|mjpeg|webp),video.*"));
        if(video||streams.stream().anyMatch(s->s.contains("audio"))){
            try{
                double duration=Double.parseDouble(inspect(file,"format=duration").get(0));
                if(duration>=.1&&duration<=7200)return new Asset(id,video?"video":"music",duration);
            }catch(NumberFormatException|IndexOutOfBoundsException ignored){}
        }
        throw new BusinessException("Choose a readable video, music track or PNG, JPEG or WebP image.");
    }
    static boolean between(double n,double min,double max){return Double.isFinite(n)&&n>=min&&n<=max;}
    public static void validate(Mix mix){
        if(mix==null)return;
        if(mix.layers==null||mix.layers.size()>8||!between(mix.volume,0,150)||!between(mix.fade,0,2))
            throw new BusinessException("Check the mix settings and keep up to eight layers.");
        for(var l:mix.layers){
            if(l==null||l.kind==null||!Set.of("video","music","image","text").contains(l.kind)
                ||!between(l.start,0,180)||!between(l.duration,.1,180)||!between(l.offset,0,7200)
                ||!between(l.fade,0,2)||!between(l.volume,0,150)||!between(l.width,5,100)
                ||!between(l.x,0,100)||!between(l.y,0,100)
                ||(l.kind.equals("text")?(l.text==null||l.text.isBlank()||l.text.length()>200):l.asset==null))
                throw new BusinessException("Check layer timing, text and volume.");
        }
    }
    private static String fades(double length,double fade,boolean audio){
        double d=Math.min(fade,length/2);
        if(d<=0)return "";
        String f=audio?",afade":",fade",alpha=audio?"":":alpha=1";
        return f+"=in:st=0:d="+d+alpha+f+"=out:st="+(length-d)+":d="+d+alpha;
    }
    public static void compose(Path input,Path out,Path folder,Mix mix,List<Sequence.Part> sequence)throws IOException{
        validate(mix);
        double length=MediaTools.duration(input);
        var dims=Sequence.probe(input,List.of("-select_streams","v:0","-show_entries","stream=width,height")).get(0).split(",");
        int width=Integer.parseInt(dims[0]),height=Integer.parseInt(dims[1]);
        boolean audio=!Sequence.probe(input,List.of("-select_streams","a:0","-show_entries","stream=index")).isEmpty();
        var args=new ArrayList<>(List.of("ffmpeg","-nostdin","-y","-filter_complex_threads","2","-i",input.toString()));
        var temp=new ArrayList<Path>();
        try{
            StringBuilder graph=new StringBuilder("[0:v]setpts=PTS-STARTPTS[base];");
            String v="base";
            StringBuilder sounds=new StringBuilder();
            int tracks=0,files=0,index=0;
            if(audio){
                graph.append("[0:a]volume="+mix.volume/100.0+"[voice];");
                sounds.append("[voice]");tracks++;
            }
            for(var l:mix.layers){
                if(l.start>=length)continue;
                int n=++index;
                double len=Math.min(l.duration,length-l.start);
                String x=l.x+"/100",y=l.y+"/100";
                String active=":enable='gte(t,"+l.start+")*lt(t,"+(l.start+len)+")'";
                if(l.kind.equals("text")){
                    Path txt=Files.createTempFile("studio-title-", ".txt");temp.add(txt);
                    Files.writeString(txt,l.text);
                    double f=Math.min(len/2,l.fade);
                    String alpha=f==0?"":":alpha='clip(min((t-"+l.start+")/"+f+",("+(l.start+len)+"-t)/"+f+"),0,1)'";
                    graph.append("["+v+"]drawtext=fontfile='../frontend/public/fonts/ArchivoBlack-Regular.ttf':textfile='"+txt+
                        "':expansion=none:fontcolor=white:borderw=2:bordercolor=black:fontsize="+Math.max(10,Math.round(height*l.width/500.0))+
                        ":x=(w-tw)*"+x+":y=(h-th)*"+y+alpha+active+"[v"+n+"];");
                    v="v"+n;continue;
                }
                Path file=folder.resolve(l.asset.toString());
                if(!Files.isRegularFile(file))throw new BusinessException("A layer file is unavailable. Remove or replace it.");
                boolean image=l.kind.equals("image");
                args.addAll(List.of("-threads","1","-protocol_whitelist","file","-format_whitelist",FORMATS));
                if(image)args.addAll(List.of("-loop","1","-framerate","30"));
                else args.addAll(List.of("-ss",Double.toString(l.offset)));
                args.addAll(List.of("-t",Double.toString(len),"-i",file.toString()));
                int k=++files;
                if(!l.kind.equals("music")){
                    String scale=l.width==100?"scale="+width+":"+height+":force_original_aspect_ratio=increase,crop="+width+":"+height:
                        "scale="+Math.max(2,width*l.width/100)+":"+height+":force_original_aspect_ratio=decrease";
                    graph.append("["+k+":v]setpts=PTS-STARTPTS,"+scale+",setsar=1,format=yuva420p"+fades(len,l.fade,false)+
                        ",setpts=PTS+"+l.start+"/TB[layer"+n+"];["+v+"][layer"+n+"]overlay=x=(W-w)*"+x+":y=(H-h)*"+y+
                        ":eof_action=pass:repeatlast=0"+active+"[v"+n+"];");
                    v="v"+n;
                }
                if(!image&&l.volume>0&&inspect(file,"stream=codec_type").stream().anyMatch(s->s.startsWith("audio"))){
                    graph.append("["+k+":a]asetpts=PTS-STARTPTS,volume="+l.volume/100.0+fades(len,l.fade,true)+
                        ",adelay="+Math.round(l.start*1000)+":all=1[a"+n+"];");
                    sounds.append("[a"+n+"]");tracks++;
                }
            }
            graph.append("["+v+"]null");
            if(mix.fade>0){
                double t=0;
                var parts=sequence==null||sequence.isEmpty()?List.of(new Sequence.Part(0,length)):sequence;
                for(var p:parts){
                    double span=p.to()-p.from(),d=Math.min(span/2,mix.fade);
                    graph.append(",fade=in:st="+t+":d="+d+":enable='between(t,"+t+","+(t+d)+")'");
                    t+=span;
                    graph.append(",fade=out:st="+(t-d)+":d="+d+":enable='between(t,"+(t-d)+","+t+")'");
                }
            }
            graph.append("[final]");
            if(tracks>0)graph.append(";"+sounds+"amix=inputs="+tracks+":duration=longest:normalize=0,alimiter=limit=0.98:level=0:latency=1,apad[mix]");
            args.addAll(List.of("-filter_complex",graph.toString(),"-map","[final]"));
            if(tracks>0)args.addAll(List.of("-map","[mix]","-c:a","aac","-ar","48000"));
            args.addAll(List.of("-t",Double.toString(length),"-c:v","libx264","-threads","3","-preset","veryfast","-pix_fmt","yuv420p","-movflags","+faststart",out.toString()));
            MediaTools.run(args,300);
        }finally{for(Path path:temp)Files.deleteIfExists(path);}
    }
}
