"""Ergänzt die öffentlichen deutschsprachigen Ghoul-Spuren lokal um CTC-Zeiten."""
import json
from itertools import groupby
from pathlib import Path
import wave

import numpy as np
import torch
from transformers import Wav2Vec2ForCTC

ROOT = Path(__file__).resolve().parents[1]
MODEL = ROOT / "_tools/de"
FOLDER = ROOT / "_tools/riglabor/ghoul"


def marks(path, net, vocab, frames):
    with wave.open(str(path)) as wav:
        if (wav.getframerate(), wav.getnchannels(), wav.getsampwidth()) != (16000, 1, 2):
            raise ValueError(path)
        pcm = np.frombuffer(wav.readframes(wav.getnframes()), "<i2")
    if len(pcm) != frames * 640:
        raise ValueError("Ton und Messspur haben unterschiedliche Längen")
    x = torch.tensor(pcm, dtype=torch.float32)
    with torch.inference_mode():
        ids = net(((x-x.mean()) / x.std())[None].to(net.device)).logits[0].argmax(-1)
    # Wie align_de.py, aber ohne vorgegebenen Text. Gleiche Zeichen nur
    # zusammenfassen, wenn dazwischen kein CTC-Leerzustand steht.
    out = []
    for token, group in groupby(enumerate(ids.tolist()), key=lambda pair: pair[1]):
        times = [i for i, _ in group]
        c = vocab[token]
        if c in "abcdefghijklmnopqrstuvwxyzäöü|" and len(c) == 1:
            out.append([round(.0125 + .01*(times[0]+times[-1]), 4), c])
    return out


def main():
    path = FOLDER / "motion.json"
    data = json.loads(path.read_text("utf8"))
    if data["fps"] != 25:
        raise ValueError("25 Bilder pro Sekunde erforderlich")
    net = Wav2Vec2ForCTC.from_pretrained(MODEL, weights_only=True).eval()
    net.to("cuda" if torch.cuda.is_available() else "cpu")
    vocab = {v: k for k, v in json.loads((MODEL / "vocab.json").read_text("utf8")).items()}
    for name in ("Diego", "Gereon", "Carolin"):
        clip = data["speakers"][name]["clips"][0]
        if clip["audio"] != name + "0.wav" or clip["label"] not in ("Deutsch", "Bairisch"):
            raise ValueError(name)
        clip["letterTimes"] = marks(FOLDER / clip["audio"], net, vocab, len(clip["B"]))
        print(name, len(clip["letterTimes"]), "".join(c for _, c in clip["letterTimes"])[:65])
    temp = path.with_suffix(".ctc.tmp")
    temp.write_text(json.dumps(data, separators=(",", ":"), allow_nan=False), "utf8")
    temp.replace(path)


if __name__ == "__main__":
    main()
