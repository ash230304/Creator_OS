package com.creatoros.common;

import com.creatoros.common.exception.BusinessException;
import java.util.*;
import java.util.stream.Collectors;

/** Generate only trusted ASS styling commands. All cue times are on the final output timeline. */
public final class AnimatedCaptions {
    private AnimatedCaptions() {}
    private static final Set<String> FONTS=Set.of("Anton","Poppins","Bebas Neue","Bangers",
            "DM Serif Display","Space Mono","Kalam","Archivo Black");
    public record Cue(double start,double end,String before,String word,String after) {}
    public record Design(String font,String motion,String accent,int size,int position,double aspect,List<Cue> cues) {}

    private static String safe(String text) {
        return text==null ? "" : text.replace('\\','＼').replace('{','｛').replace('}','｝')
                .replaceAll("[\\p{Cntrl}]+"," ").trim();
    }
    private static String clock(double seconds) {
        int ticks=(int)Math.round(seconds*100);
        return String.format(Locale.ROOT,"0:%02d:%02d.%02d",ticks/6000,ticks/100%60,ticks%100);
    }
    private static String join(String... parts) {
        return Arrays.stream(parts).filter(p->!p.isBlank()).collect(Collectors.joining(" "));
    }

    public static String build(Design design,boolean portrait) {
        if (design.font==null || !FONTS.contains(design.font) || design.accent==null ||
            !design.accent.matches("#[a-fA-F0-9]{6}") || design.motion==null ||
            design.size<70 || design.size>140 || design.position<15 || design.position>85 ||
            !Double.isFinite(design.aspect) || design.cues==null || design.cues.size()>2500)
            throw new BusinessException("Invalid caption design. Select a preset and try again.");
        int w=(int)Math.round(1080*(portrait?9.0/16:Math.max(.25,Math.min(4,design.aspect))));
        int x=w/2, y=(int)Math.round(design.position*10.8);
        int size=(int)Math.round(Math.min(78,w*.103)*design.size/100);
        int weight=Set.of("Poppins","Space Mono","Kalam").contains(design.font)?-1:0;
        String hex=design.accent;
        String color="&H"+hex.substring(5,7)+hex.substring(3,5)+hex.substring(1,3)+"&";
        boolean box="box".equals(design.motion);
        StringBuilder ass=new StringBuilder("""
                [Script Info]
                ScriptType: v4.00+
                ScaledBorderAndShadow: yes
                WrapStyle: 0
                PlayResY: 1080
                PlayResX:""").append(w).append("\n\n");
        ass.append("""
                [V4+ Styles]
                Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
                """);
        ass.append("Style: Caption,").append(design.font).append(",").append(size)
           .append(",&H00FFFFFF,&H00FFFFFF,&H00101114,&H60000000,").append(weight)
           .append(",0,0,0,100,100,0,0,").append(box?"3,7,0":"1,3,2")
           .append(",5,20,20,0,1\n\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n");
        for (Cue cue:design.cues) {
            if(cue==null || !Double.isFinite(cue.end-cue.start) || cue.start<0 || cue.end>181 ||
                    cue.end<=cue.start || cue.word==null || cue.word.isBlank())
                throw new BusinessException("Check caption timings and text.");
            String before=safe(cue.before), word=safe(cue.word), after=safe(cue.after);
            if(before.length()+word.length()+after.length()>2000)throw new BusinessException("Split long captions before export.");
            if(clock(cue.start).equals(clock(cue.end)))continue;
            String pos="\\pos("+x+","+y+")";
            String fx="";
            int ms=Math.max(1,(int)Math.min(145,(cue.end-cue.start)*600));
            String bright="{\\1c"+color+"}"+word+"{\\1c&HFFFFFF&}";
            String text=join(before,bright,after);
            switch(design.motion){
                case "punch" -> {
                    text=bright;
                    fx="\\fscx70\\fscy70\\t(0,"+ms+",\\fscx100\\fscy100)";
                }
                case "rise" -> {
                    pos="\\move("+x+","+(y+32)+","+x+","+y+",0,"+ms+")";
                    text=bright;
                    fx="\\fad("+ms/2+",0)";
                }
                case "build" -> text=join(before,bright);
                case "sweep" -> text="{\\1c"+color+"}"+join(before,word)+"{\\1c&HFFFFFF&} "+after;
                case "still" -> text="{\\1c"+color+"}"+join(before,word,after);
                case "box","highlight" -> { }
                default -> throw new BusinessException("Unknown caption animation.");
            }
            int maxChars=join(before,word,after).length();
            int fitted=Math.max(10,Math.min(size,(int)(w*1.13/Math.max(1,maxChars))));
            ass.append("Dialogue: 0,").append(clock(cue.start)).append(",").append(clock(cue.end))
               .append(",Caption,,0,0,0,,{").append(pos).append("\\fs").append(fitted)
               .append(fx).append("}").append(text).append("\n");
        }
        return ass.toString();
    }
}
