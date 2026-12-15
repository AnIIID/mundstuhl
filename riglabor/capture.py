"""Acquire and cache synchronized, constant-rate video observations. Local files only."""
from pathlib import Path
import hashlib
import subprocess as sp
import urllib.request

import mediapipe as mp
import numpy as np
from mediapipe.tasks.python import vision

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / "_tools" / "riglabor"
TASK = ROOT / "_tools" / "face_landmarker.task"
FPS, SR = 25, 16000
SOURCES = {
    "Carolin": ("2/2c/WIKITONGUES-_Carolin_speaking_Bavarian.webm",
                "7ecd808d59b49c117a62509c55b74c56deaa077664ad07178cef396415e74927"),
    "Diego": ("c/c3/WIKITONGUES-_Diego_speaking_Portuguese,_English,_Spanish,_French,_Italian,_and_German.webm",
              "e459b43ebc099d2cb6700cd5815d1e0ca1899ae714b7f3d15a1102220de26099"),
    "Gereon": ("2/20/WIKITONGUES-_Gereon_speaking_German.webm",
               "502cf2c6d85c6120b7a17d8405f45855b5c32e1a767d178ac43aa96d9db54466"),
}


def digest(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def source(name):
    if name not in SOURCES:
        return Path(name).resolve(strict=True)
    suffix, expected = SOURCES[name]
    path = CACHE / (name + ".webm")
    CACHE.mkdir(parents=True, exist_ok=True)
    if not path.exists():
        req = urllib.request.Request("https://upload.wikimedia.org/wikipedia/commons/" + suffix,
                                     headers={"User-Agent": "Mundstuhl/1.0 (local audiovisual experiment)"})
        with urllib.request.urlopen(req, timeout=90) as r:
            data = r.read()
        if hashlib.sha256(data).hexdigest() != expected:
            raise ValueError(f"{name}: neue Quelldatei prüfen")
        path.write_bytes(data)
    if digest(path) != expected:
        raise ValueError(f"SHA256 stimmt nicht für {path}")
    return path


def audio(path):
    pcm = sp.check_output(["ffmpeg", "-v", "error", "-i", path, "-map", "0:a:0", "-af",
                           f"aresample={SR}:async=1:first_pts=0", "-ac", "1", "-f", "f32le", "-"])
    return np.frombuffer(pcm, "<f4").astype(float)


def capture(name):
    path = source(name)
    CACHE.mkdir(parents=True, exist_ok=True)
    key = digest(path)[:16] + "-" + digest(TASK)[:10] + "-" + mp.__version__
    movie = CACHE / (key + ".mp4")
    cache = CACHE / (key + ".npz")
    if not movie.exists() or not cache.exists():
        sp.run(["ffmpeg", "-v", "error", "-y", "-i", path, "-map", "0:v:0", "-map", "0:a:0",
                "-vf", f"fps={FPS}:start_time=0,scale=768:-2,setsar=1,format=yuv420p",
                "-af", f"aresample={SR}:async=1:first_pts=0", "-ac", "1", "-c:a", "aac",
                "-c:v", "libx264", "-threads", "4", "-preset", "veryfast", "-crf", "15",
                "-g", str(FPS), "-shortest", movie], check=True)
        height = int(sp.check_output(["ffprobe", "-v", "error", "-select_streams", "v:0",
                                      "-show_entries", "stream=height", "-of", "csv=p=0", movie]))
        opts = vision.FaceLandmarkerOptions(base_options=mp.tasks.BaseOptions(model_asset_path=str(TASK)),
                                             running_mode=vision.RunningMode.VIDEO)
        frames = []
        cmd = ["ffmpeg", "-v", "error", "-i", movie, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]
        with vision.FaceLandmarker.create_from_options(opts) as detector, sp.Popen(cmd, stdout=sp.PIPE) as pipe:
            while raw := pipe.stdout.read(768 * height * 3):
                pixels = np.frombuffer(raw, np.uint8).reshape(height, 768, 3)
                frame = mp.Image(image_format=mp.ImageFormat.SRGB, data=pixels)
                faces = detector.detect_for_video(frame, len(frames) * 1000 // FPS).face_landmarks
                pts = [[p.x, p.y, p.z] for p in faces[0][:478]] if faces else np.full((478, 3), np.nan)
                frames.append(np.array(pts) * [768, height, 768])
                if len(frames) % 1000 == 0:
                    print(name, len(frames), flush=True)
            if pipe.wait() or not frames:
                raise RuntimeError("Videodekodierung fehlgeschlagen")
        np.savez_compressed(cache, xyz=np.float32(frames), height=height)
    with np.load(cache) as data:
        return movie, data["xyz"].astype(float), int(data["height"]), audio(movie)


if __name__ == "__main__":
    for key in SOURCES:
        video, points, h, samples = capture(key)
        print(video, len(points), np.isfinite(points[:, 0, 0]).sum(), len(samples) / SR, flush=True)
