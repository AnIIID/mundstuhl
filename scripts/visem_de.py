"""Deutsche Mundformen aus Wortzeiten: Whisper liefert Start und Ende je Wort, Buchstabenregeln die Formen.

Rhubarb erkennt nur englische Laute; für Deutsch liefert sein phonetischer Erkenner fast nur B/C.
Ausgabe im Rhubarb-Format (mouthCues mit A-H, X), damit der Renderer beide Quellen liest.

Läuft in der venv mit faster-whisper (ACC Tauri, qwen3-tts-spike):
  python visem_de.py <ton.wav> <ausgabe.json>
"""
import json
import re
import subprocess
import sys

import numpy as np
from faster_whisper import WhisperModel

# Reihenfolge zählt: längere Muster zuerst. (Muster, Formen, Gewicht je Form)
REGELN = [
    ("sch", "B", 1.2), ("pf", "AG", 1.0), ("ch", "B", 1.0), ("ck", "B", 1.0), ("qu", "BG", 0.8),
    ("au", "DF", 1.3), ("eu", "EB", 1.3), ("äu", "EB", 1.3), ("ei", "DB", 1.3), ("ai", "DB", 1.3), ("ie", "B", 2.2),
    ("aa", "D", 3.0), ("ah", "D", 3.0), ("ee", "C", 3.0), ("eh", "C", 3.0), ("oo", "E", 3.0), ("oh", "E", 3.0),
    ("uh", "F", 3.0), ("ih", "B", 2.5), ("äh", "C", 3.0), ("öh", "E", 3.0), ("üh", "F", 3.0),
    ("mm", "A", 1.4), ("bb", "A", 1.4), ("pp", "A", 1.4), ("ff", "G", 1.4), ("ll", "H", 1.2),
    ("m", "A", 1.2), ("b", "A", 1.1), ("p", "A", 1.1), ("f", "G", 1.1), ("v", "G", 1.1), ("w", "G", 1.0),
    ("a", "D", 2.0), ("ä", "C", 2.0), ("e", "C", 1.6), ("i", "B", 1.6), ("o", "E", 2.0), ("ö", "E", 2.0),
    ("u", "F", 2.0), ("ü", "F", 2.0), ("y", "F", 1.6), ("l", "H", 0.9),
]


def formen(wort):
    w = re.sub(r"[^a-zäöüß]", "", wort.lower())
    out, i = [], 0
    while i < len(w):
        for muster, f, g in REGELN:
            if w.startswith(muster, i):
                out += [(x, g / len(f) if len(f) > 1 else g) for x in f]
                i += len(muster)
                break
        else:
            out.append(("B", 0.8))  # übrige Konsonanten: Zähne leicht offen
            i += 1
    # unbetontes End-e ("-e", "-en", "-er") nur leicht offen
    if len(out) > 2 and re.search(r"e[nrsl]?$", w):
        k = max(j for j, (f, _) in enumerate(out) if f == "C")
        out[k] = ("B", 0.9)
    return out


def main():
    ton, ziel = sys.argv[1], sys.argv[2]
    m = WhisperModel("large-v3-turbo", device="cpu", compute_type="int8")  # CPU reicht für kurze Sätze
    # Ton selbst dekodieren: die PyAV-Fassung der venv verträgt den Dateipfad nicht
    roh = subprocess.run(["ffmpeg", "-v", "error", "-i", ton, "-ac", "1", "-ar", "16000", "-f", "s16le", "-"],
                         capture_output=True, check=True).stdout
    wav = np.frombuffer(roh, np.int16).astype(np.float32) / 32768
    segs, _ = m.transcribe(wav, language="de", beam_size=5, word_timestamps=True)
    cues, t_last, text = [], 0.0, []
    for s in segs:
        for wd in s.words:
            text.append(wd.word.strip())
            fs = formen(wd.word)
            if not fs:
                continue
            if wd.start - t_last > 0.12:
                cues.append({"start": round(t_last, 3), "end": round(wd.start, 3), "value": "X"})
                t_last = wd.start
            dauer = wd.end - t_last
            ges = sum(g for _, g in fs)
            for f, g in fs:
                e = t_last + dauer * g / ges
                if cues and cues[-1]["value"] == f:
                    cues[-1]["end"] = round(e, 3)
                else:
                    cues.append({"start": round(t_last, 3), "end": round(e, 3), "value": f})
                t_last = e
    cues.append({"start": round(t_last, 3), "end": round(t_last + 1.0, 3), "value": "X"})
    json.dump({"metadata": {"quelle": "whisper-wortzeiten + buchstabenregeln", "text": " ".join(text)}, "mouthCues": cues},
              open(ziel, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(" ".join(text))
    print("".join(c["value"] for c in cues))


if __name__ == "__main__":
    main()
