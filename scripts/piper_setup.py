"""Install local browser runtime and Thorsten voice outside Git."""
from pathlib import Path
import subprocess
import shutil

folder = Path(__file__).resolve().parents[1] / "_tools" / "piper"
folder.mkdir(parents=True, exist_ok=True)
subprocess.run([shutil.which("npm"), "install", "--prefix", str(folder), "--ignore-scripts",
                "--no-audit", "onnxruntime-web@1.18.0", "@diffusionstudio/piper-wasm@1.0.0"], check=True)
name = "de_DE-thorsten-low.onnx"
base = "https://huggingface.co/diffusionstudio/piper-voices/resolve/main/de/de_DE/thorsten/low/"
for file in (name, name + ".json", "MODEL_CARD"):
    temp = folder / (file + ".part")
    subprocess.run(["curl.exe", "-fLsS", "--retry", "2", base + file, "-o", str(temp)], check=True)
    temp.replace(folder / file)
