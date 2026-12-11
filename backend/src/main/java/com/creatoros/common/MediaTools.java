package com.creatoros.common;

import com.creatoros.common.exception.BusinessException;
import java.nio.file.*;
import java.util.*;
import java.util.concurrent.TimeUnit;

public final class MediaTools {
    private MediaTools() {}

    public static void run(List<String> args, int seconds) {
        Process process = null;
        try {
            process = new ProcessBuilder(args).redirectOutput(ProcessBuilder.Redirect.DISCARD)
                    .redirectError(ProcessBuilder.Redirect.DISCARD).start();
            if (!process.waitFor(seconds, TimeUnit.SECONDS) || process.exitValue() != 0)
                throw new BusinessException("Media processing failed or timed out. Check the input and installed tools.");
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new BusinessException("Processing interrupted");
        } catch (java.io.IOException e) {
            throw new BusinessException("Media tool unavailable");
        } finally {
            if (process != null && process.isAlive()) process.destroyForcibly();
        }
    }

    public static double duration(Path source) {
        Process probe = null;
        try {
            probe = new ProcessBuilder("ffprobe","-v","error","-protocol_whitelist","file",
                    "-select_streams","v:0","-show_entries","stream=codec_type:format=duration",
                    "-of","csv=p=0",source.toString()).redirectError(ProcessBuilder.Redirect.DISCARD).start();
            if (probe.waitFor(12, TimeUnit.SECONDS) && probe.exitValue() == 0) {
                String[] result = new String(probe.getInputStream().readNBytes(512)).trim().split("\\s+");
                double duration = Double.parseDouble(result[result.length-1]);
                if (result[0].startsWith("video") && duration > 0 && duration <= 7200) return duration;
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        } catch (java.io.IOException | NumberFormatException ignored) {
            // Report one actionable input error below.
        } finally {
            if (probe != null && probe.isAlive()) probe.destroyForcibly();
        }
        throw new BusinessException("Choose a readable video up to two hours long. Check that ffprobe is installed.");
    }
}
