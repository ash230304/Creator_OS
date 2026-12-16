package com.creatoros.common.controller;

import com.creatoros.clipping.repository.ClipRepository;
import com.creatoros.common.MediaTools;
import com.creatoros.common.Sequence;
import com.creatoros.common.Layers;
import org.springframework.web.multipart.MultipartFile;
import com.creatoros.common.AudioTimeline;
import com.creatoros.common.AnimatedCaptions;
import com.creatoros.common.SpeakerTrack;
import com.creatoros.common.response.ApiResponse;
import com.creatoros.common.exception.*;
import com.creatoros.common.security.SecurityUtils;
import com.creatoros.video.repository.VideoRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.*;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import java.io.IOException;
import java.nio.file.*;
import java.util.*;
import java.util.concurrent.Semaphore;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class FileController {
    private final VideoRepository videos;
    private final ClipRepository clips;
    private final Semaphore renders = new Semaphore(2);
    @Value("${storage.local.base-path:./uploads}") private String root;

    private Path file(String name) {
        if (name == null) throw new ResourceNotFoundException("Media unavailable");
        Path base = Path.of(root).toAbsolutePath().normalize();
        Path target = base.resolve(name.replaceFirst("^uploads/", "")).normalize();
        if (!target.startsWith(base) || !Files.isRegularFile(target))
            throw new ResourceNotFoundException("Media unavailable");
        return target;
    }

    private Path source(UUID id) {
        return file(videos.findByIdAndProjectUserId(id, SecurityUtils.getCurrentUserId())
                .orElseThrow(() -> new ResourceNotFoundException("Video unavailable")).getStoragePath());
    }

    private ResponseEntity<Resource> media(Path path) {
        Resource resource = new FileSystemResource(path);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .contentType(MediaTypeFactory.getMediaType(resource).orElse(MediaType.APPLICATION_OCTET_STREAM))
                .body(resource);
    }

    @GetMapping("/videos/{id}/source")
    public ResponseEntity<Resource> video(@PathVariable UUID id) {
        return media(source(id));
    }

    @GetMapping("/clips/{id}/media")
    public ResponseEntity<Resource> clip(@PathVariable UUID id, @RequestParam(defaultValue="false") boolean captions) {
        var clip = clips.findByIdAndVideoProjectUserId(id, SecurityUtils.getCurrentUserId())
                .orElseThrow(() -> new ResourceNotFoundException("Clip unavailable"));
        return media(file(captions ? clip.getCaptionPath() : clip.getStoragePath()));
    }

    private double selection(Path input,double start,double end) {
        double length=end-start;
        if (!Double.isFinite(length) || start<0 || length<0.25 || length>180 || end>MediaTools.duration(input)+0.1)
            throw new BusinessException("Select between 0.25 and 180 seconds within the video.");
        return length;
    }

    @GetMapping("/videos/{id}/levels")
    public ApiResponse<List<Integer>> levels(@PathVariable UUID id,@RequestParam double start,
                                              @RequestParam double end) throws IOException {
        Path input=source(id);
        double length=selection(input,start,end);
        if (!renders.tryAcquire()) throw new BusinessException("Both render slots are busy. Try again shortly.");
        try {
            return ApiResponse.ok(AudioTimeline.levels(input,start,length));
        } finally {
            renders.release();
        }
    }

    @GetMapping("/videos/{id}/reframe")
    public ApiResponse<SpeakerTrack.Result> reframe(@PathVariable UUID id,@RequestParam double start,
                                                    @RequestParam double end) throws IOException {
        Path input=source(id);
        double length=selection(input,start,end);
        if (!renders.tryAcquire()) throw new BusinessException("Both render slots are busy. Try again shortly.");
        try {
            return ApiResponse.ok(SpeakerTrack.analyse(input,start,length));
        } finally {
            renders.release();
        }
    }

    @GetMapping("/videos/{id}/frames")
    public ApiResponse<List<Double>> frames(@PathVariable UUID id,@RequestParam double start,
                                            @RequestParam double end) throws IOException {
        Path input=source(id);
        selection(input,start,end);
        if(!renders.tryAcquire()) throw new BusinessException("Both render slots are busy. Try again shortly.");
        try { return ApiResponse.ok(Sequence.frames(input,start,end)); }
        finally { renders.release(); }
    }

    private Path layerFolder(UUID id){
        return Path.of(root).toAbsolutePath().normalize().resolve("layers").resolve(id.toString());
    }

    @PostMapping("/videos/{id}/layers")
    public ApiResponse<Layers.Asset> addLayer(@PathVariable UUID id,@RequestParam("file") MultipartFile upload) throws IOException {
        source(id);
        if(upload.isEmpty())throw new BusinessException("Choose a media file.");
        UUID asset=UUID.randomUUID();
        Path file=Files.createDirectories(layerFolder(id)).resolve(asset.toString());
        boolean keep=false;
        try{
            upload.transferTo(file);
            var info=Layers.identify(file,asset);
            keep=true;
            return ApiResponse.ok(info);
        }finally{if(!keep)Files.deleteIfExists(file);}
    }

    public record Edit(double start, double end, boolean portrait, String style, AnimatedCaptions.Design design, boolean normalize, Integer focus, List<Double> track,
                       @NotNull @Size(max=50000) String subtitles, List<AudioTimeline.Cut> cuts, List<Sequence.Part> sequence, Layers.Mix mix) {}

    @PostMapping("/videos/{id}/export")
    public void export(@PathVariable UUID id, @Valid @RequestBody Edit edit,
                       jakarta.servlet.http.HttpServletResponse response) throws IOException {
        Path input = source(id);
        double length = selection(input,edit.start,edit.end);
        var cuts=edit.cuts==null ? List.<AudioTimeline.Cut>of() : edit.cuts;
        AudioTimeline.validate(cuts,length);
        Layers.validate(edit.mix);
        Sequence.validate(edit.sequence,length-cuts.stream().mapToInt(c->c.to()-c.from()).sum()/100.0);
        if (!renders.tryAcquire()) throw new BusinessException("Both render slots are busy. Try again shortly.");
        Path out = null, srt = null, commands = null, assembled = null, mixed = null;
        try {
            out = Files.createTempFile("studio-", ".mp4");
            List<String> filters = new ArrayList<>();

            int focus = edit.focus == null ? 50 : Math.max(0,Math.min(100,edit.focus));
            if (edit.portrait) {
                filters.add("scale=720:1280:force_original_aspect_ratio=increase");
                if (edit.track!=null && !edit.track.isEmpty()) {
                    String plan=SpeakerTrack.commands(edit.track,length);
                    commands=Files.createTempFile("creator-crop-", ".txt");
                    Files.writeString(commands,plan);
                    filters.add("setpts=PTS-STARTPTS");
                    filters.add("sendcmd=f='"+commands+"'");
                }
                filters.add("crop=720:1280:(iw-ow)*"+focus+"/100:(ih-oh)/2,setsar=1");
            } else filters.add("scale=trunc(iw/2)*2:trunc(ih/2)*2");
            if (!cuts.isEmpty()) filters.add(AudioTimeline.video(cuts));
            if (edit.design!=null) {
                Path fonts=Path.of("../frontend/public/fonts").toAbsolutePath().normalize();
                if(!Files.isDirectory(fonts)) throw new BusinessException("Studio fonts are unavailable.");
                srt=Files.createTempFile("studio-", ".ass");
                Files.writeString(srt,AnimatedCaptions.build(edit.design,edit.portrait));
                filters.add("ass=filename='"+srt+"':fontsdir='"+fonts+"'");
            } else if (!edit.subtitles.isBlank()) {
                srt = Files.createTempFile("studio-", ".srt");
                Files.writeString(srt, edit.subtitles);
                String style = switch (String.valueOf(edit.style)) {
                    case "Lime" -> "FontSize=20,Bold=1,PrimaryColour=&H0047FFE8,Outline=2";
                    case "Box" -> "FontSize=17,BorderStyle=3,Outline=2,OutlineColour=&H20000000";
                    default -> "FontSize=18,Outline=2";
                };
                filters.add("subtitles=filename='" + srt + "':force_style='" + style + ",MarginV=26'");
            }
            MediaTools.run(List.of("ffmpeg","-nostdin","-y","-protocol_whitelist","file","-ss",Double.toString(edit.start),
                    "-t",Double.toString(length),"-i",input.toString(),"-map","0:v:0","-map","0:a:0?",
                    "-vf",String.join(",", filters),"-c:v","libx264","-threads","3","-preset","veryfast",
                    "-pix_fmt","yuv420p","-af",(cuts.isEmpty() ? "" : AudioTimeline.audio(cuts)) + (edit.normalize ? "loudnorm=I=-16:TP=-1.5:LRA=11" : "anull"),"-ar","48000","-c:a","aac","-movflags","+faststart",out.toString()), 300);
            Path result=out;
            if(edit.sequence!=null&&!edit.sequence.isEmpty()){
                assembled=Files.createTempFile("studio-sequence-", ".mp4");
                Sequence.assemble(out,assembled,edit.sequence);
                result=assembled;
            }
            if(edit.mix!=null){
                mixed=Files.createTempFile("studio-mix-", ".mp4");
                Layers.compose(result,mixed,layerFolder(id),edit.mix,edit.sequence);
                result=mixed;
            }
            MediaTools.duration(result);
            response.setContentType("video/mp4");
            response.setHeader("Cache-Control","no-store");
            response.setContentLengthLong(Files.size(result));
            Files.copy(result, response.getOutputStream());
        } finally {
            renders.release();
            if (mixed != null) Files.deleteIfExists(mixed);
            if (assembled != null) Files.deleteIfExists(assembled);
            if (out != null) Files.deleteIfExists(out);
            if (srt != null) Files.deleteIfExists(srt);
            if (commands != null) Files.deleteIfExists(commands);
        }
    }
}
