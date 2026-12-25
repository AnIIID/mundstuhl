"""Optionale Thorsten-Fassung mit Lautdauern. Mit Qwen-Python -I ausführen."""
from pathlib import Path
import json
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
folder = root / "_tools/phonetik"
folder.mkdir(parents=True, exist_ok=True)
sys.path.insert(0, str(folder))
import onnx

base = "https://huggingface.co/rhasspy/piper-voices/resolve/main/de/de_DE/thorsten/high/"
voice = "de_DE-thorsten-high.onnx"
for name in (voice, voice + ".json", "MODEL_CARD"):
    path = folder / ("thorsten-high-card.txt" if name == "MODEL_CARD" else name)
    if not path.exists():
        temp = path.with_suffix(path.suffix + ".part")
        subprocess.run(["curl.exe", "-fLsS", "--retry", "2", base + name, "-o", str(temp)], check=True)
        temp.replace(path)

config = json.loads((folder / (voice + ".json")).read_text("utf8"))
low = json.loads((root / "_tools/piper/de_DE-thorsten-low.onnx.json").read_text("utf8"))
compatible = all(config["phoneme_id_map"].get(c) == ids for c, ids in low["phoneme_id_map"].items())
if not compatible or config["audio"]["sample_rate"] != 22050:
    raise ValueError("Lautinventar oder Abtastrate unerwartet")
graph = onnx.load(folder / voice)
duration, = [node.output[0] for node in graph.graph.node if node.op_type == "Ceil"]
graph.graph.output.append(onnx.helper.make_tensor_value_info(duration, onnx.TensorProto.FLOAT, [1, 1, "tokens"]))
onnx.checker.check_model(graph)
onnx.save(graph, folder / "thorsten-high.onnx")
print(duration, config["audio"])
