"""Erzeugt den Quellclip über Kie (Kling 2.6 Text→Video mit Ton) und lädt ihn herunter.

Aufruf: python kie_t2v.py <ausgabe.mp4>
Der Schlüssel wird aus der Kie-Node-Konfiguration gelesen und nie ausgegeben.
"""
import json
import sys
import time
import urllib.request
from pathlib import Path

KEY = Path(r"C:\Users\User\AppData\Local\Comfy-Desktop\ComfyUI-Installs\Comfy\ComfyUI\custom_nodes\ComfyUI-Kie-API\config\kie_key.txt").read_text(encoding="utf-8").strip()
CREATE = "https://api.kie.ai/api/v1/jobs/createTask"
RECORD = "https://api.kie.ai/api/v1/jobs/recordInfo?taskId="

PROMPT = (
    "Static medium close-up, locked-off camera. A friendly woman in her thirties with dark hair tied back "
    "looks straight into the camera, head almost completely still, face frontal and evenly lit by soft studio light, "
    "plain light grey background. She speaks clearly and calmly to the camera: "
    "\"Hello, my name is Lena. Today we test whether a mouth can be swapped live in the browser.\" "
    "No camera movement, no hand gestures, no music."
)


def call(url, data=None):
    req = urllib.request.Request(url, data=json.dumps(data).encode() if data else None,
                                 headers={"Authorization": f"Bearer {KEY}", "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read())


def main(out):
    res = call(CREATE, {"model": "kling-2.6/text-to-video",
                        "input": {"prompt": PROMPT, "sound": True, "aspect_ratio": "1:1", "duration": "5"}})
    if res.get("code") != 200:
        sys.exit(f"createTask: {res}")
    tid = res["data"]["taskId"]
    print("task", tid, flush=True)
    t0 = time.time()
    while time.time() - t0 < 1500:
        time.sleep(10)
        d = call(RECORD + tid).get("data") or {}
        state = d.get("state")
        print(f"{time.time()-t0:5.0f}s {state}", flush=True)
        if state == "success":
            urls = json.loads(d["resultJson"])["resultUrls"]
            urllib.request.urlretrieve(urls[0], out)
            print("saved", out, d.get("costTime"), flush=True)
            return
        if state == "fail":
            sys.exit(f"fail: {d.get('failCode')} {d.get('failMsg')}")
    sys.exit("timeout")


if __name__ == "__main__":
    main(sys.argv[1])
