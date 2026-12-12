"""Treiberton mit Qwen3-TTS (1.7B CustomVoice, lokal auf der GPU).

Läuft in der vorhandenen venv aus ACC Tauri (dort sind faster-qwen3-tts und torch+CUDA installiert):
  & "D:\\Projekte\\ACC Tauri\\output\\qwen3-tts-spike\\.venv\\Scripts\\python.exe" treiberton_qwen.py <sprecher> <ausgabeordner> name=Sprache=Text ...
"""
import sys
from pathlib import Path

import numpy as np
import soundfile as sf
from faster_qwen3_tts import FasterQwen3TTS

spk, out = sys.argv[1], Path(sys.argv[2])
m = FasterQwen3TTS.from_pretrained("Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice")
print("Sprecher:", m.model.get_supported_speakers(), flush=True)
jobs = [a.split("=", 2) for a in sys.argv[3:]]
for i, (name, lang, text) in enumerate([jobs[0]] + jobs):  # erster Durchlauf wärmt nur auf
    teile = [a for a, sr, _ in m.generate_custom_voice_streaming(text=text, speaker=spk, language=lang, chunk_size=8)]
    if i == 0:
        continue
    wav = np.concatenate(teile)
    sr = m.sample_rate if hasattr(m, "sample_rate") else 24000
    sf.write(out / f"{name}.wav", wav, sr)
    (out / f"{name}.txt").write_text(text, encoding="utf-8")
    print(name, round(len(wav) / sr, 2), "s", flush=True)
