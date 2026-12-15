"""Lokaler Wan-VACE-Durchlauf für den 540x960-Film aus client.py."""
import argparse
import json
import os
from pathlib import Path
import subprocess
import time
import tempfile
from urllib.request import Request, urlopen
from uuid import uuid4

import cv2 as cv
import numpy as np

API = "http://127.0.0.1:8188"
SHARED = Path(os.environ["LOCALAPPDATA"]) / "Comfy-Desktop/ComfyUI-Shared"
MODEL = "wan2.1_vace_1.3B_fp16.safetensors"
TEXT = "umt5_xxl_fp8_e4m3fn_scaled.safetensors"
VAE = "wan_2.1_vae.safetensors"
# Fester Ausschnitt der Sprecherin. Kein Tracking-Jitter bei wechselnden Mundformen.
ROI = np.s_[288:576, 96:480]
WINDOW = 49
CONTEXT = 8


def graph(name, length, steps, denoise):
    nodes = {}

    def add(kind, **inputs):
        key = str(len(nodes) + 1)
        nodes[key] = dict(class_type=kind, inputs=inputs)
        return [key, 0]

    model = add("UNETLoader", unet_name=MODEL, weight_dtype="default")
    model = add("ModelSamplingSD3", model=model, shift=5.0)
    clip = add("CLIPLoader", clip_name=TEXT, type="wan")
    vae = add("VAELoader", vae_name=VAE)
    pos = add("CLIPTextEncode", clip=clip, text="Real footage, close up of a woman speaking German, natural lip movements, realistic teeth, consistent skin texture, steady lighting.")
    neg = add("CLIPTextEncode", clip=clip, text="flicker, double lips, distorted teeth, blur, plastic skin, still image")
    images = add("GetVideoComponents", video=add("LoadVideo", file=name+".mp4"))
    masks = add("GetVideoComponents", video=add("LoadVideo", file=name+"-mask.mp4"))
    mask = add("ImageToMask", image=masks, channel="red")
    control = add("WanVaceToVideo", positive=pos, negative=neg, vae=vae,
                  width=384, height=288, length=length, batch_size=1, strength=1.0,
                  control_video=images, control_masks=mask)
    # Start with the articulated latent so denoising retains the speech timing.
    latent = add("VAEEncode", pixels=images, vae=vae)
    result = add("KSampler", model=model, positive=control, negative=[control[0], 1],
                 latent_image=latent, seed=4231, steps=steps, cfg=3.0,
                 sampler_name="euler", scheduler="simple", denoise=denoise)
    decoded = add("VAEDecode", samples=result, vae=vae)
    add("SaveImage", images=decoded, filename_prefix=name)
    return nodes


def request(path, data=None):
    body = json.dumps(data).encode() if data else None
    with urlopen(Request(API+path, data=body, headers={"Content-Type":"application/json"}), timeout=30) as response:
        return json.load(response)


def generate(name, length, steps, denoise):
    prompt = graph(name, length, steps, denoise)
    job = request("/prompt", {"prompt": prompt})["prompt_id"]
    print("ComfyUI", job, length, "Frames", flush=True)
    for _ in range(3600):
        time.sleep(1)
        item = request("/history/"+job).get(job)
        if item:
            if item["status"]["status_str"] != "success":
                raise RuntimeError(str(item["status"]["messages"])[-1200:])
            save = next(k for k, node in prompt.items() if node["class_type"] == "SaveImage")
            files = item["outputs"][save]["images"]
            if len(files) != length:
                raise RuntimeError(f"ComfyUI lieferte {len(files)} statt {length} Bildern")
            return files
    raise TimeoutError(job)


def window(frames, masks, steps, denoise):
    name = "mundstuhl-"+uuid4().hex
    length = ((len(frames)+2)//4)*4+1
    inputs = []
    for suffix, batch in [("", frames), ("-mask", masks)]:
        path = SHARED/"input"/(name+suffix+".mp4")
        inputs.append(path)
        with subprocess.Popen(["ffmpeg", "-v", "error", "-n", "-f", "rawvideo",
                               "-pix_fmt", "bgr24", "-s", "384x288", "-r", "25",
                               "-i", "-", "-c:v", "libx264", "-crf", "0",
                               "-pix_fmt", "yuv420p", path], stdin=subprocess.PIPE) as proc:
            for i in range(length):
                proc.stdin.write(batch[min(i,len(batch)-1)][ROI].tobytes())
        if proc.returncode:
            raise RuntimeError("Fehler beim Kontrollexport")
    files = generate(name, length, steps, denoise)
    result = []
    for record in files:
        filename = record["filename"]
        if Path(filename).name != filename or not filename.startswith(name+"_"):
            raise ValueError(filename)
        path = SHARED/"output"/filename
        image = cv.imread(str(path))
        if image is None or image.shape != (288,384,3):
            raise ValueError(path)
        result.append(image)
        path.unlink()
    for path in inputs:
        path.unlink()
    return result


def refine(source, mask, target):
    # Feather only the outer boundary. Never mix two lip positions.
    region = mask[ROI][:,:,0]
    alpha = cv.GaussianBlur(cv.dilate(region, np.ones((9,9), np.uint8)), (19,19), 4)
    # filmcheck expands the lip contour by 25% plus 8% of eye distance.
    # Feather the correction into the surrounding skin, preserving lips and teeth.
    distance = cv.distanceTransform((region > 128).astype(np.uint8), cv.DIST_L2, 5)
    ring = np.clip((9-distance)/8, 0, 1)
    weight = (alpha.astype(np.float32)/255 * ring)[:,:,None]
    source[ROI] = np.rint(source[ROI]*(1-weight)+target*weight).astype(np.uint8)


def render(video, mask, output, steps, denoise, limit):
    with tempfile.TemporaryDirectory(dir=output.parent) as folder:
        temp = Path(folder)/"result.mp4"
        encode(video, mask, temp, steps, denoise, limit)
        temp.rename(output)


def encode(video, mask, output, steps, denoise, limit):
    streams = [cv.VideoCapture(str(p)) for p in (video,mask)]
    count = int(streams[0].get(cv.CAP_PROP_FRAME_COUNT))
    for stream in streams:
        if [stream.get(k) for k in (3,4,5,7)] != [540,960,25,count] or not count:
            raise ValueError("Erwartet werden gleich lange Mundstuhl-Videos mit 540×960 und 25 fps")
    total = min(limit or count, count)
    command = ["ffmpeg", "-v", "error", "-n", "-f", "rawvideo", "-pix_fmt", "bgr24",
               "-s", "540x960", "-r", "25", "-i", "-", "-i", str(video),
               "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-crf", "15",
               "-pix_fmt", "yuv420p", "-c:a", "aac" if total < count else "copy", "-movflags", "+faststart"]
    if total < count:
        command += ["-t", str(total/25)]
    written = 0
    frames, masks = [], []
    with subprocess.Popen(command+[str(output)], stdin=subprocess.PIPE) as proc:
        while written < total:
            skip = len(frames)
            for _ in range(min(WINDOW-skip,total-written)):
                for stream, batch in zip(streams,(frames,masks)):
                    ok, frame = stream.read()
                    if not ok:
                        raise ValueError("Unvollständiges Video")
                    batch.append(frame)
            generated = window(frames, masks, steps, denoise)
            for i in range(skip,len(frames)):
                frame = frames[i].copy()
                refine(frame, masks[i], generated[i])
                proc.stdin.write(frame.tobytes())
                written += 1
            frames, masks = frames[-CONTEXT:], masks[-CONTEXT:]
            print(written, "/", total, flush=True)
    if proc.returncode:
        raise RuntimeError("MP4-Export fehlgeschlagen")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for key in ("video","mask","output"):
        parser.add_argument(key,type=Path)
    parser.add_argument("--steps", type=int, default=10)
    parser.add_argument("--denoise", type=float, default=.32)
    parser.add_argument("--limit", type=int)
    args = parser.parse_args()
    if args.output.exists() or (args.limit is not None and args.limit < 1):
        parser.error("Neues Ausgabeziel und positive Bildzahl erforderlich")
    render(**vars(args))
