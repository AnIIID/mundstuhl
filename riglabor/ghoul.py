"""Build the studio's public examples separately from private laboratory runs."""
import argparse
import base64
import hashlib
import json
from pathlib import Path
import sys
import tempfile
import wave

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import capture
import labor
from capture import CACHE, FPS, ROOT, SR
from rig import angles
from speech import features

OUT = CACHE / "ghoul"


def track(model, controls, pose):
    # Angles are relative to the speaker's neutral skull frame. The studio
    # uses forward +z and y down, the lab uses rearward +z and y down.
    skin = model.skin
    xy = skin.mesh(controls)[:, [205, 425], :2]
    neutral = skin.mesh(skin.mean[None])[:, [205, 425], :2]
    cheeks = (xy-neutral).reshape(len(xy), 4)
    return labor.stats(np.column_stack((controls, pose-model.base, cheeks)))


def export(pack, samples, model):
    name = pack["name"]
    data = dict(mean=labor.stats(model.skin.mean), clips=[])
    for i, clip in enumerate(pack["clips"]):
        start = clip["start"]*SR
        n = len(clip["B"]["control"])
        audio = samples[start:start+n*(SR//FPS)]
        filename = f"{name}{i}.wav"
        with wave.open(str(OUT / filename), "wb") as w:
            w.setparams((1, 2, SR, 0, "NONE", ""))
            w.writeframes((audio.clip(-1, 1)*32767).astype("<i2").tobytes())
        item = dict(label=clip["label"], audio=filename)
        for key in "BD":
            part = clip[key]
            item[key] = track(model, np.array(part["control"]), angles(np.array(part["rotation"])))
        # C combines mouth from D and eyes and head from B.
        data["clips"].append(item)
    return data


def studio_sentences(model, encoder):
    source = (ROOT / "daten/lautabgleich.js").read_text("utf8")
    takes, _ = json.JSONDecoder().raw_decode(source.split("const paarTest=")[1])
    results = []
    with tempfile.TemporaryDirectory() as folder:
        path = Path(folder) / "take.wav"
        for take in takes:
            path.write_bytes(base64.b64decode(take["wav"]))
            pcm = capture.audio(path)
            n = int(np.ceil(len(pcm)*FPS/SR))
            z = labor.embeddings(pcm, n, [(0, n//FPS+1)], encoder)
            ctrl, gesture, _ = model.predict(features(pcm, n), z)
            results.append(dict(hash=hashlib.sha256(path.read_bytes()).hexdigest(),
                                D=track(model, ctrl, gesture)))
    return results


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--encoder")
    args = parser.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    data = dict(fps=FPS, encoder="Whisper Base" if args.encoder else "Mel", speakers={})

    def add(pack, samples, model):
        name = pack["name"]
        data["speakers"][name] = export(pack, samples, model)
        if name == "Diego":
            data["sentences"] = studio_sentences(model, args.encoder)

    for name, split in [("Diego", labor.DIEGO), ("Gereon", labor.GEREON),
                        ("Carolin", ([(2, 88)], [("Bairisch", 91, 120)]))]:
        labor.experiment(name, split, encoder=args.encoder, export=add)
    temp = OUT / "motion.tmp"
    temp.write_text(json.dumps(data, separators=(",", ":"), allow_nan=False), "utf8")
    temp.replace(OUT / "motion.json")


if __name__ == "__main__":
    main()
