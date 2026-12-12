package com.creatoros.common;

import com.creatoros.common.exception.BusinessException;
import java.io.*;
import java.nio.file.*;
import java.util.*;
import java.util.stream.Collectors;

/** Audio envelope and non-destructive cuts relative to the selected source range. */
public final class AudioTimeline {
    private AudioTimeline() {}
    public record Cut(int from, int to) {} // 10 ms ticks, half-open
    public static final int MAX_CUTS = 64;

    public static List<Integer> levels(Path source, double start, double length) throws IOException {
        Path pcm = Files.createTempFile("creator-envelope-", ".pcm");
        try {
            MediaTools.run(List.of("ffmpeg","-nostdin","-y","-protocol_whitelist","file",
                    "-ss",Double.toString(start),"-t",Double.toString(length),"-i",source.toString(),
                    "-map","0:a:0","-ac","2","-ar","16000","-f","s16le",pcm.toString()),60);
            try (InputStream stream = new BufferedInputStream(Files.newInputStream(pcm))) {
                return peaks(stream);
            }
        } catch (BusinessException ex) {
            throw new BusinessException("Could not read this audio track. Check that the source has playable audio.");
        } finally {
            Files.deleteIfExists(pcm);
        }
    }

    // Use the louder channel so opposing stereo signals cannot cancel out.
    static List<Integer> peaks(InputStream stream) throws IOException {
        byte[] data = new byte[160 * 2 * 2];
        List<Integer> result = new ArrayList<>();
        while (stream.readNBytes(data,0,data.length)==data.length) {
            int peak=0;
            for (int i=0;i<data.length;i+=2) {
                int sample=(data[i]&255) | (data[i+1]<<8);
                peak=Math.max(peak,Math.abs(sample));
            }
            result.add(peak==0 ? -96 : (int)Math.ceil(20*Math.log10(peak/32768.0)));
        }
        return result;
    }

    public static void validate(List<Cut> cuts, double length) {
        if (cuts.size()>MAX_CUTS) throw new BusinessException("Choose at most 64 pauses.");
        int last=0, removed=0;
        for (Cut c : cuts) {
            if (c==null || c.from<=last || c.to<=c.from || c.to>=length*100)
                throw new BusinessException("Cuts must be ordered, separate and inside the selected range.");
            last=c.to;
            removed+=c.to-c.from;
        }
        if (length-removed/100.0<0.249999)
            throw new BusinessException("Keep at least 0.25 seconds of video.");
    }

    private static String keep(List<Cut> cuts) {
        return cuts.stream().map(c -> "gte(t,"+c.from/100.0+")*lt(t,"+c.to/100.0+")")
                .collect(Collectors.joining("+","'not(",")'"));
    }

    // Subtract elapsed cuts from original timestamps to preserve variable frame timing.
    public static String video(List<Cut> cuts) {
        String shift=cuts.stream().map(c -> "gte(T,"+c.to/100.0+")*"+(c.to-c.from)/100.0)
                .collect(Collectors.joining("+"));
        return "setpts=PTS-STARTPTS,select="+keep(cuts)+",setpts='PTS-("+shift+")/TB'";
    }

    // Trim audio at sample boundaries, then join the kept ranges without timestamp gaps.
    public static String audio(List<Cut> cuts) {
        int count=cuts.size()+1;
        var graph=new StringBuilder("aresample=48000,asplit=").append(count);
        for (int i=0;i<count;i++) graph.append("[a").append(i).append("]");
        for (int i=0;i<count;i++) {
            int start=i==0 ? 0 : cuts.get(i-1).to;
            graph.append(";[a").append(i).append("]atrim=start_sample=").append(start*480);
            if (i<cuts.size()) graph.append(":end_sample=").append(cuts.get(i).from*480);
            graph.append(",asetpts=PTS-STARTPTS[part").append(i).append("]");
        }
        graph.append(";");
        for (int i=0;i<count;i++) graph.append("[part").append(i).append("]");
        return graph.append("concat=n=").append(count).append(":v=0:a=1,").toString();
    }
}
