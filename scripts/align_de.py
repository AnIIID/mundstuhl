"""Zeitmarken aus jonatasgrosman/wav2vec2-large-xlsr-53-german in _tools/de."""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
import torch
from transformers import Wav2Vec2ForCTC


def align(path, model, vocab):
    data = subprocess.check_output(["ffmpeg", "-v", "error", "-i", str(path),
                                    "-ac", "1", "-ar", "16000", "-f", "f32le", "-"])
    x = torch.tensor(np.frombuffer(data, np.float32))
    with torch.inference_mode():
        scores = model(((x-x.mean()) / x.std())[None].to(model.device)).logits[0]
    text = path.with_suffix(".txt").read_text("utf-8-sig").strip()
    marks = forced(scores.cpu().numpy(), text, vocab)
    print([(round(t, 2), c) for t, c in marks if c in "mbp"])
    result = {"metadata": {"text": text, "ctc": marks}, "mouthCues": cues(marks, len(x)/16000)}
    path.with_suffix(".v3.json").write_text(json.dumps(result, ensure_ascii=False, indent=1), "utf8")


def forced(scores, text, tokens):
    """CTC-Pfad mit Leerzuständen zwischen gleichen Buchstaben."""
    import re
    letters = "|".join(re.findall("[a-zäöü]+", text.casefold()))
    ids = np.zeros(2 * len(letters) + 1, dtype=int)
    ids[1::2] = [tokens[c] for c in letters]
    cost = np.full(len(ids), -np.inf)
    cost[0] = 0
    back = []
    for row in scores:
        skip = np.r_[-np.inf, -np.inf, cost[:-2]]
        skip[(ids == 0) | (ids == np.roll(ids, 2))] = -np.inf
        opts = np.stack([cost, np.r_[-np.inf, cost[:-1]], skip])
        back.append(opts.argmax(0))
        cost = opts.max(0) + row[ids]
    j = len(ids) - 2 + cost[-2:].argmax()
    if not np.isfinite(cost[j]):
        raise ValueError("Text passt nicht in die Tonspur")
    states = []
    for step in reversed(back):
        states.append(j)
        j -= step[j]
    states = np.array(states[::-1])
    return [(np.mean(np.where(states == 2*i+1)[0]) * .02 + .0125, c)
            for i, c in enumerate(letters)]


def cues(marks, duration):
    centers = []
    for i, (t, c) in enumerate(marks):
        if c == "|":
            continue
        pair = c + (marks[i+1][1] if i+1 < len(marks) else "")
        f = next((key for key, group in zip("AGDEFC", ["mbp","fvw","a","oö","uüy","eiä"])
                  if c in group), "B")
        if pair in ("ei", "au"):
            f = "D"
        elif pair in ("eu", "äu"):
            f = "E"
        elif pair == "ie" or c == "e" and i and marks[i-1][1] == "i":
            f = "B"
        # Lippen schließen vor dem hörbaren Plosiv.
        centers.append((max(0., t - (.055 if c in "pb" else .025)), f))
    out = []
    def add(a, b, f):
        if b > a:
            out.append(dict(start=round(a, 3), end=round(b, 3), value=f))
    for i, (t, f) in enumerate(centers):
        a = centers[i-1][0] if i else -1
        b = centers[i+1][0] if i+1 < len(centers) else duration+1
        add(max(0, t-.11, (a+t)/2), min(duration, t+.13, (t+b)/2), f)
    # Kurze Verschlüsse dürfen beim Abtasten mit 25 Bildern/s nicht verschwinden.
    for t, f in centers:
        if f == "A":
            add(max(0, t-.035), min(duration, t+.035), f)
    grid = np.full(int(np.ceil(duration*200)), "X")
    for item in out:
        grid[round(item["start"]*200):round(item["end"]*200)] = item["value"]
    edges = [0, *(np.flatnonzero(grid[1:] != grid[:-1])+1), len(grid)]
    return [dict(start=a/200, end=b/200, value=grid[a]) for a,b in zip(edges, edges[1:])]



if __name__ == "__main__":
    root = Path(__file__).resolve().parents[1] / "_tools/de"
    net = Wav2Vec2ForCTC.from_pretrained(root, weights_only=True).eval().to("cuda" if torch.cuda.is_available() else "cpu")
    tokens = json.loads((root / "vocab.json").read_text("utf8"))
    for name in sys.argv[1:]:
        align(Path(name), net, tokens)
