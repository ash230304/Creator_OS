"""Local CPU transcription. Model and media stay on the host."""
import json
import sys
from faster_whisper import WhisperModel

model = WhisperModel(".local-asr/tiny", device="cpu", compute_type="int8", cpu_threads=3)
segments, info = model.transcribe(sys.argv[1], beam_size=3, vad_filter=True)
rows = [dict(start=s.start, end=s.end, text=s.text.strip()) for s in segments if s.text.strip()]
with open(sys.argv[2], "w", encoding="utf8") as output:
    json.dump(dict(segments=rows, fullText=" ".join(s["text"] for s in rows),
                   language=info.language, modelName="faster-whisper-tiny"), output)
