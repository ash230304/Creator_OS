package com.creatoros.common;

import com.creatoros.common.exception.BusinessException;
import java.io.*;
import java.nio.file.*;
import java.util.*;

/** Model-free estimate of the horizontal subject centre, in source time. */
public final class SpeakerTrack {
    private SpeakerTrack() {}
    static final int WIDTH=160, HEIGHT=90, HZ=8;
    public record Result(List<Double> centres, boolean audioUsed) {}

    public static Result analyse(Path input,double start,double length) throws IOException {
        Path frames=Files.createTempFile("studio-motion-", ".gray");
        try {
            MediaTools.run(List.of("ffmpeg","-nostdin","-y","-protocol_whitelist","file",
                    "-ss",Double.toString(start),"-t",Double.toString(length),"-i",input.toString(),
                    "-map","0:v:0","-vf","fps="+HZ+",scale="+WIDTH+":"+HEIGHT+":flags=area,format=gray",
                    "-threads","1","-f","rawvideo",frames.toString()),90);
            List<Integer> audio;
            try { audio=AudioTimeline.levels(input,start,length); }
            catch (BusinessException noAudio) { audio=List.of(); }
            try (var stream=new BufferedInputStream(Files.newInputStream(frames))) {
                return estimate(stream,audio);
            }
        } finally {
            Files.deleteIfExists(frames);
        }
    }

    static Result estimate(InputStream input,List<Integer> audio) throws IOException {
        byte[] previous=new byte[WIDTH*HEIGHT], frame=new byte[previous.length];
        var motion=new ArrayList<double[]>();
        boolean sound=audio.stream().anyMatch(db->db>-42);
        while (input.readNBytes(frame,0,frame.length)==frame.length) {
            int index=motion.size();
            double[] activity=new double[WIDTH];
            boolean audible=false;
            for(int j=Math.max(0,(index-1)*100/HZ);j<Math.min(audio.size(),(index+1)*100/HZ);j++)
                if(audio.get(j)>-42) audible=true;
            if(index>0 && (!sound || audible)) {
                int changed=0;
                // De-emphasize backgrounds, lower thirds, subtitles and hand gestures.
                for(int y=7;y<70;y++) for(int x=2;x<WIDTH-2;x++) {
                    int i=y*WIDTH+x;
                    int delta=Math.abs((frame[i]&255)-(previous[i]&255));
                    if(delta<12) continue;
                    changed++;
                    activity[x]+=Math.min(50,delta-10)*(y<50?1.0:0.22);
                }
                // Ignore scene transitions and near-uniform camera movement.
                if(changed>3400 || changed<4) Arrays.fill(activity,0);
            }
            motion.add(activity);
            byte[] swap=previous;previous=frame;frame=swap;
        }
        // Pool one second of evidence around each frame. Hold through pauses.
        List<Double> centres=new ArrayList<>();
        double held=-1;
        int first=-1;
        for(int i=0;i<motion.size();i++) {
            double[] energy=new double[WIDTH];
            for(int k=Math.max(0,i-3);k<=Math.min(i+4,motion.size()-1);k++)
                for(int x=0;x<WIDTH;x++) energy[x]+=motion.get(k)[x]*(5-Math.abs(i-k));
            double best=0,centre=held,total=Arrays.stream(energy).sum();
            for(int x=0;x<WIDTH;x++){
                double mass=0,moment=0;
                for(int j=Math.max(0,x-15);j<=Math.min(WIDTH-1,x+15);j++){
                    mass+=energy[j];moment+=(j+.5)*energy[j];
                }
                if(mass<=0 || mass<total*.34) continue;
                double candidate=moment/mass/WIDTH;
                double score=mass*(Math.abs(candidate-held)<.12?1.25:1);
                if(score>best) { best=score;centre=candidate; }
            }
            if(best>200 && (held<0 || Math.abs(centre-held)>.022)) {
                held=centre;
                if(first<0) first=i;
            }
            centres.add(held);
        }
        if(first<0) return new Result(List.of(),sound);
        Collections.fill(centres.subList(0,first),centres.get(first));
        List<Double> smooth=new ArrayList<>();
        for(int i=0;i<centres.size();i++){
            double sum=0;
            for(int d=-2;d<=2;d++)
                sum+=centres.get(Math.min(centres.size()-1,Math.max(0,i+d)))*(3-Math.abs(d));
            smooth.add(Math.round(sum/9*10000)/10000.0);
        }
        return new Result(smooth,sound);
    }

    // FFmpeg sendcmd receives only bounded numeric values. Crop before removing pauses.
    public static String commands(List<Double> focus, double length) {
        if(focus.size()>Math.ceil(length*HZ)+1 || focus.stream().anyMatch(x->x==null||!Double.isFinite(x)||x<0||x>100))
            throw new BusinessException("Invalid crop track. Scan the selection again.");
        StringBuilder out=new StringBuilder();
        for(int i=0;i<focus.size();i++){
            double t=i/(double)HZ, a=focus.get(i), b=focus.get(Math.min(i+1,focus.size()-1));
            if(i>0 && a==b && a==focus.get(i-1)) continue;
            out.append(String.format(Locale.ROOT,
                "%.3f crop x '(iw-ow)*(%.5f+(%.5f)*(t-%.3f))/100';%n",t,a,(b-a)*HZ,t));
        }
        return out.toString();
    }
}
