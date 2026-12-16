package com.creatoros.common;

import com.creatoros.common.exception.BusinessException;
import java.io.IOException;
import java.nio.file.*;
import java.util.*;

public final class Sequence {
    private Sequence() {}
    public record Part(double from,double to) {}

    public static void validate(List<Part> parts,double duration){
        if(parts==null || parts.isEmpty())return;
        if(parts.size()>12 || parts.stream().anyMatch(Objects::isNull))throw new BusinessException("Choose up to 12 clips.");
        double end=0;
        for(Part p:parts.stream().sorted(Comparator.comparingDouble(Part::from)).toList()){
            if(!Double.isFinite(p.to-p.from)||p.from<end-0.000001||p.to>duration+.000001||p.to-p.from<.249999)
                throw new BusinessException("Keep each clip within the edited selection, separate and at least 0.25s long.");
            end=p.to;
        }
    }

    static List<String> probe(Path input,List<String> options) throws IOException {
        Path result=Files.createTempFile("studio-probe-", ".txt");
        try{
            var args=new ArrayList<>(List.of("ffprobe","-v","error","-protocol_whitelist","file"));
            args.addAll(options);
            args.addAll(List.of("-of","csv=p=0","-o",result.toString(),input.toString()));
            MediaTools.run(args,45);
            return Files.readAllLines(result);
        }finally{Files.deleteIfExists(result);}
    }

    public static List<Double> frames(Path input,double start,double end) throws IOException {
        var rows=probe(input,List.of("-select_streams","v:0","-read_intervals",start+"%"+(end+2),
                "-show_entries","frame=best_effort_timestamp_time"));
        List<Double> times=new ArrayList<>();
        for(String row:rows){
            try{
                double t=Double.parseDouble(row.split(",",2)[0]);
                if(t>=start && t<end)times.add(t);
            }catch(NumberFormatException ignored){}
        }
        return times;
    }

    // Separate seeks avoid buffering an entire reversed selection as decoded frames.
    public static void assemble(Path input,Path output,List<Part> parts) throws IOException {
        boolean audio=!probe(input,List.of("-select_streams","a:0","-show_entries","stream=index")).isEmpty();
        var args=new ArrayList<>(List.of("ffmpeg","-nostdin","-y","-filter_complex_threads","2"));
        StringBuilder graph=new StringBuilder(),join=new StringBuilder();
        for(int i=0;i<parts.size();i++){
            Part p=parts.get(i);
            args.addAll(List.of("-threads","1","-protocol_whitelist","file","-ss",Double.toString(p.from),
                    "-t",Double.toString(p.to-p.from),"-i",input.toString()));
            graph.append("["+i+":v]setpts=PTS-STARTPTS[v"+i+"];");
            join.append("[v"+i+"]");
            if(audio){
                graph.append("["+i+":a]asetpts=PTS-STARTPTS[a"+i+"];");
                join.append("[a"+i+"]");
            }
        }
        graph.append(join).append("concat=n="+parts.size()+":v=1:a="+(audio?"1[v][a]":"0[v]"));
        args.addAll(List.of("-filter_complex",graph.toString(),"-map","[v]"));
        if(audio)args.addAll(List.of("-map","[a]","-c:a","aac"));
        args.addAll(List.of("-c:v","libx264","-threads","3","-preset","veryfast","-pix_fmt","yuv420p",
                "-movflags","+faststart",output.toString()));
        MediaTools.run(args,300);
    }
}
