"""Run from the project root using the existing analysis venv with -I."""
import argparse
import json
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import capture
from capture import CACHE, FPS, SR, vision
from rig import (align, angles, channels, Skin, interpolate, length, CHIN, DRIVE,
                 CHECK_LIPS, TOP, BOTTOM)
from speech import Speech, features, neck

# Intervals are in seconds, end exclusive. Keep guard bands around the tests.
DIEGO = ([(7, 51), (137, 226)], [("Deutsch", 230, 258), ("Spanisch", 55, 95), ("Französisch", 99, 133)])
GEREON = ([(2, 90)], [("Deutsch", 93, 125)])


def runs(mask):
    return np.flatnonzero(np.diff(np.r_[0, mask, 0])).reshape(-1, 2)


def stats(a):
    return np.round(a, 4).tolist()


def compare(points, reference, rot, ids):
    error = ((points[:, ids]-reference[:, ids]) @ rot)[:, :, :2]
    return round(100 * length(error).mean(), 3)


def speed(pose, valid):
    delta = np.diff(pose, axis=0)[valid[1:] & valid[:-1]]
    return round(float(np.median(length(delta))*FPS*180/np.pi), 2)


def metrics(skin, ref, measured, predicted, combined, energy, rot, pose, gesture, ok):
    # All contour tests share measured pose. Score visible x,y only.
    if ok.sum() < FPS:
        raise ValueError("Zu wenige gültige Testbilder")
    reference = ref[ok]
    mesh = skin.mesh(measured[ok])
    mouth = skin.mesh(combined[ok])
    fixed = np.broadcast_to(skin.mesh(skin.mean[None]), mesh.shape)
    translated = fixed.copy()
    delta = (reference[:, DRIVE] - fixed[:, DRIVE]).mean(1)
    translated[:, CHIN, 1] += delta[:, None, 1]
    direct = fixed.copy()
    direct[:, CHIN] += delta[:, None]
    error = lambda m, ids: compare(m, reference, rot[ok], ids)
    gap = measured[ok, 1]
    audio = predicted[ok, 1]
    mae = lambda x: round(100*np.mean(np.abs(gap-x)), 3)
    hit = (audio < .015) & (gap < .015)
    return dict(valid=int(ok.sum()), frames=len(ok),
                chin_fixed=error(fixed, CHIN), chin_joint=error(mesh, CHIN), chin_vertical=error(translated, CHIN),
                chin_xyz=error(direct, CHIN), chin_audio=error(mouth, CHIN),
                lips_fixed=error(fixed, CHECK_LIPS), lips_video=error(mesh, CHECK_LIPS),
                lips_audio=error(mouth, CHECK_LIPS),
                gap_mean=mae(skin.mean[1]), gap_energy=mae(energy[ok]), gap_audio=mae(audio),
                closed=int((gap < .015).sum()), predicted_closed=int((audio < .015).sum()),
                hits=int(hit.sum()), speed_video=speed(pose, ok), speed_audio=speed(gesture, ok))


def pack_frames(ctrl, pose, skin, base):
    rot, move, joints = neck(pose, base)
    # The lower incisors are fixed to the mandible, the upper ones to the skull.
    hinge, rest = skin.hinge, skin.rest
    teeth = rest[13] + [0, .015, .08]
    jaw = np.array([hinge + [sign*x, y, z] for sign in (-1, 1)
                    for x, y, z in ((.63, 0, 0), (.64, .48, .015), (.54, .69, -.24))] +
                   [rest[152] + [0, -.06, .08], teeth+[0, .018, .012]])
    bones = skin.articulate(jaw, ctrl)
    return dict(control=stats(ctrl), rotation=stats(rot), offset=stats(move), neck=stats(joints),
                jaw=stats(bones), upper=stats(teeth))


def packed_skin(skin):
    # Export coefficients once, not every vertex of every frame.
    return dict(hinge=stats(skin.hinge), rest=stats(skin.rest), mean=stats(skin.mean),
                std=np.round(skin.std, 7).tolist(), weight=stats(skin.weight),
                beta=np.round(skin.beta, 6).tolist(), top=TOP, bottom=BOTTOM)


def embeddings(pcm, n, intervals, encoder):
    if not encoder:
        return None
    import hashlib
    import subprocess
    pending, chunks = [], []
    worker = Path(__file__).with_name("encoder.py")
    for start, end in intervals:
        a, b = start*FPS, min(end*FPS, n)
        samples = pcm[a*(SR//FPS):b*(SR//FPS)]
        key = hashlib.sha256(worker.read_bytes() + str(b-a).encode() + samples.tobytes()).hexdigest()[:20]
        path = CACHE / (key+".npz")
        if not path.with_suffix(".npy").exists():
            np.savez(path, pcm=samples, frames=b-a)
            pending.append(path)
        chunks.append((a, b, path.with_suffix(".npy")))
    if pending:
        subprocess.run([encoder, "-I", worker, *pending], check=True)
    matrix = np.zeros((n, 512))
    for a, b, path in chunks:
        matrix[a:b] = np.load(path)
    return matrix


def experiment(name, split, extra=None, encoder=None, export=None):
    movie, raw, height, samples = capture.capture(name)
    t = np.arange(len(raw)) / FPS
    if split is None:
        cut = int(t[-1]*.70)
        split = ([(0, cut)], [("Prüfabschnitt", cut+1, int(t[-1]))])
    calibration, tests = split
    train = np.zeros(len(t), dtype=bool)
    for start, end in calibration:
        train |= (t >= start) & (t < end)
    local, rot, scale, offset, valid = align(raw, train)
    train &= valid
    rest, hinge, controls = channels(local, train)
    skin = Skin(rest, hinge, local, controls, train)
    pose = angles(rot)
    inputs = features(samples, len(t))
    z = embeddings(samples, len(t), calibration + [(a,b) for _,a,b in tests], encoder)
    model = Speech(inputs, controls, pose, train, skin, z)
    key = Path(name).stem
    print(key, "train", int(train.sum()), "valid", int(valid.sum()), "/", len(t), flush=True)
    pack = dict(name=key, video=movie.name, height=height, skin=packed_skin(skin), clips=[])
    for language, a, b in tests:
        idx = (t >= a) & (t < b)
        if train[idx].any() or idx.sum() < 2*FPS:
            raise ValueError("Getrennte, längere Prüfaufnahme erforderlich")
        ok = valid[idx]
        measured = interpolate(controls[idx], ok)
        seen = interpolate(pose[idx], ok)
        predicted, gesture, baseline = model.predict(inputs[idx], None if z is None else z[idx])
        combined = predicted.copy()
        combined[:, 10:] = measured[:, 10:]
        score = metrics(skin, local[idx], measured, predicted, combined, baseline,
                        rot[idx], seen, gesture, ok)
        if name == "Diego" and a == 230:
            # Two clear seals manually read in the original frames before scoring.
            score["seals_6s"] = dict(visual=[[73, 80], [99, 103]],
                                    tracker=runs(measured[:150, 1] < .015).tolist(),
                                    audio=runs(predicted[:150, 1] < .015).tolist())
        print(language, json.dumps(score))
        ids = CHIN + CHECK_LIPS
        observed = interpolate(raw[idx][:, ids, :2], ok)
        projected = ((skin.mesh(measured)[:, ids] @ rot[idx])*scale[idx, None, None] +
                     offset[idx, None])[:, :, :2]
        pack["clips"].append(dict(label=language, start=a, score=score,
            valid=ok.tolist(), observed=stats(observed), fit=stats(interpolate(projected, ok)),
            B=pack_frames(measured, seen, skin, model.base),
            C=pack_frames(combined, seen, skin, model.base),
            D=pack_frames(predicted, gesture, skin, model.base)))
    if export:
        export(pack, samples, model)
    if extra:
        pcm = capture.audio(extra)
        n = int(np.ceil(len(pcm)*FPS/SR))
        controls, gesture, _ = model.predict(features(pcm, n), embeddings(pcm, n, [(0, n//FPS+1)], encoder))
        import wave
        with wave.open(str(CACHE/"eingabe.wav"), "wb") as w:
            w.setparams((1, 2, SR, 0, "NONE", ""))
            w.writeframes((pcm.clip(-1, 1)*32767).astype("<i2").tobytes())
        pack["clips"].append(dict(label="Eigener Ton", start=0, D=pack_frames(controls, gesture, skin, model.base)))
    return pack


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--video", help="Ein durchgehendes Sprechvideo mit Ton, mindestens 15 Sekunden")
    parser.add_argument("--audio", help="Zusätzliche Tonspur für die erste Kalibrierung")
    parser.add_argument("--encoder", help="Python mit lokalem Whisper Base und Transformers")
    args = parser.parse_args()
    takes = [experiment(args.video, None, args.audio, args.encoder)] if args.video else [
        experiment("Diego", DIEGO, args.audio, args.encoder), experiment("Gereon", GEREON, encoder=args.encoder),
        experiment("Carolin", ([(2, 88)], [("Bairisch", 91, 120)]), encoder=args.encoder)]
    edges = vision.FaceLandmarksConnections.FACE_LANDMARKS_TESSELATION
    triangles = [[e.start for e in edges[i:i+3]] for i in range(0, len(edges), 3)]
    result = dict(encoder="Whisper Base" if args.encoder else "Mel", fps=FPS, faces=triangles, takes=takes)
    report = {p["name"]: {c["label"]: c["score"] for c in p["clips"] if "score" in c} for p in takes}
    (CACHE/"messung.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    temp = CACHE/"vergleich.tmp"
    temp.write_text("window.lab=" + json.dumps(result, separators=(",", ":"), allow_nan=False),
                    encoding="utf-8")
    temp.replace(CACHE/"vergleich.js")


if __name__ == "__main__":
    main()
