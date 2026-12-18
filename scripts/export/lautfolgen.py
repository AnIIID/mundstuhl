"""Deutsche Zeitgewichte für Live. Mit Qwen-Python -I und lokalem onnx ausführen."""
from collections import defaultdict
from itertools import product
from pathlib import Path
import json
import subprocess
import sys

import numpy as np
import onnxruntime as rt

ROOT = Path(__file__).resolve().parents[2]
WORK = ROOT / "_tools/phonetik"
WORK.mkdir(exist_ok=True)
sys.path.insert(0, str(WORK))
import onnx

PIPER = ROOT / "_tools/piper"
VOICE = PIPER / "de_DE-thorsten-low.onnx"
IDS = json.loads(VOICE.with_suffix(".onnx.json").read_text("utf8"))["phoneme_id_map"]
# BAS-Notation auf das lokale deutsche Piper-Inventar abbilden.
IPA = dict(zip(
    "@ C E E: I N O Q S U Z 2: 6 a a: aI aU b d e: f g h i: j k l m n o: p r s t u: v x y: z Y e i o OY 9 u y".split(),
    "ə ç ɛ ɛː ɪ ŋ ɔ ʔ ʃ ʊ ʒ øː ɐ a aː aɪ aʊ b d eː f ɡ h iː j k l m n oː p ɾ s t uː v x yː z ʏ e i o ɔø œ u y".split(),
    strict=True))
TEST = [
    "Meine schöne grüne Wiese blüht im frühen Sommer.",
    "Fünf flinke Füchse springen über den Bach.",
    "Am Mittwoch bringt Papa frische Brötchen mit.",
    "Wie spät fährt der nächste Zug nach München?",
    "Für zwölf Euro bekomme ich Öl und Äpfel.",
    "Heute scheint die Sonne durch die Wolken.",
    "Ich möchte noch einen warmen Kaffee, bitte.",
    "Warum bleibt ihr über Weihnachten zu Hause?",
]


def corpus():
    # Alle geordneten Paare im selben Träger, auch ungewohnte Lautfolgen.
    for a, b in product(IPA.values(), repeat=2):
        yield "ma" + a + b + "əm."
    names = "Peter Mia Jürgen Özlem Paula Franz Uwe Ruth".split()
    actions = ["kauft", "braucht", "prüft", "holt", "sucht", "bringt", "öffnet", "sieht"]
    objects = ["fünf Bücher", "die gelbe Tür", "ein blaues Paket", "zwei Flaschen Saft",
               "einen heißen Tee", "das neue Fahrrad", "frische Brötchen", "die weiße Schachtel"]
    # Zusätzliche Kontexte für Wortanfang, Satzende und verschiedene Betonungen.
    places = ["Heute", "Am Mittwoch", "Morgen", "Dort", "In München", "Zu Hause", "Später", "Jetzt"]
    for i, name in enumerate(names):
        for j, action in enumerate(actions):
            obj = objects[(i+j) % len(objects)]
            yield f"{name} {action} {obj}."
            yield f"{places[j]} {action} {name} {obj}."
            yield f"{action.capitalize()} {name} {obj}?"
            yield f"{name} {action} {obj} und {actions[(j+1)%8]} {objects[i]}."
            yield f"{name} {action} {obj} für {names[(i+j+1)%8]}."


def phonemize(lines):
    js = """
    const dir='./_tools/piper/node_modules/@diffusionstudio/piper-wasm/build/'
    require(dir+'piper_phonemize.js')({noInitialRun:true,locateFile:f=>dir+f,
      print:s=>console.log(JSON.stringify(JSON.parse(s).phonemes.join('').normalize('NFC')))
    }).then(e=>{
      for(const text of JSON.parse(require('fs').readFileSync(0,'utf8')))
        e.callMain(['-l','de','--input',JSON.stringify([{text}]),'--espeak_data','/espeak-ng-data'])
    })
    """
    if len(lines) > 48:
        return [s for i in range(0, len(lines), 48) for s in phonemize(lines[i:i+48])]
    raw = subprocess.check_output(["node", "-e", js], cwd=ROOT, input=json.dumps(lines).encode())
    return [json.loads(s) for s in raw.decode().splitlines()]


def engine():
    graph = onnx.load(VOICE)
    duration, = [node.output[0] for node in graph.graph.node if node.op_type == "Ceil"]
    graph.graph.output.append(onnx.helper.make_tensor_value_info(
        duration, onnx.TensorProto.FLOAT, [1, 1, "tokens"]))
    target = WORK / "thorsten.onnx"
    onnx.save(graph, target)
    options = rt.SessionOptions()
    options.intra_op_num_threads = 2
    return rt.InferenceSession(str(target), options, providers=["CPUExecutionProvider"])


def measure(session, symbols):
    ids = [*IDS["^"], *IDS["_"]]
    symbols = "".join(c for c in symbols if c in IDS)
    for c in symbols:
        ids.extend(IDS[c] + IDS["_"])
    ids.extend(IDS["$"])
    audio, steps = session.run(None, {"input": np.array([ids], np.int64),
        "input_lengths": np.array([len(ids)], np.int64), "scales": np.array([0, 1, 0], np.float32)})
    frames = steps.flatten()
    assert len(frames) == len(ids) and frames.sum()*256 == audio.size and np.isfinite(audio).all()
    # Trennsymbole je zur Hälfte auf die Nachbarn verteilen.
    edges = np.r_[0, frames.cumsum()]
    bounds = np.r_[0, (edges[3:-3:2]+edges[4:-2:2])/2, edges[-1]]
    assert len(bounds) == len(symbols)+1
    return symbols, np.diff(bounds).astype(float)


def main():
    pairs = json.loads((ROOT / "daten/lautabgleich.js").open(encoding="utf8").readline().split("=", 1)[1])["pairs"]
    missing = {c for pair in pairs for c in pair.split()} - IPA.keys()
    assert missing == {"a~", "O~"} and all(c in IDS for s in IPA.values() for c in s)
    print("BAS", sum(all(c in IPA for c in pair.split()) for pair in pairs), len(pairs), missing)
    rows = list(corpus())
    n = len(IPA)**2
    (WORK / "uebung.txt").write_text("\n".join(rows), "utf8")
    inputs = rows[:n] + phonemize(rows[n:] + TEST)
    session = engine()
    singles, double = defaultdict(list), defaultdict(list)
    def feature(key, j):
        if j == 0:
            return "^" + key[j]
        if j == len(key)-1:
            return key[j] + "$"
        return key[j:j+2]
    for i, symbols in enumerate(inputs[:-len(TEST)]):
        key, times = measure(session, symbols)
        for j, (c, dt) in enumerate(zip(key, times)):
            # Nur den Zielbereich der Kunstsilben zählen. Feste Träger
            # verzerren sonst m, a, ə und das Satzende.
            if i < n and not 2 <= j < len(key)-3:
                continue
            singles[c].append(dt)
            double[feature(key,j)].append(dt)
        if i % 500 == 0:
            print(i, key, times, flush=True)
    mean = {k: round(float(np.mean(v)), 3) for k, v in singles.items()}
    weights = {k: round((sum(v)+2*mean[k.strip("^$")[0]])/(len(v)+2), 3) for k, v in double.items() if len(k)==2}
    errors = [[], [], []]
    for symbols in inputs[-len(TEST):]:
        key, times = measure(session, symbols)
        def centers(w):
            return (np.cumsum(w)-np.array(w)/2) * times.sum()/sum(w)
        valid = [c.isalpha() for c in key]
        for out, prediction in zip(errors, [
            np.ones(len(times)), [mean.get(c, 4) for c in key],
            [weights.get(feature(key,j), mean.get(c, 4)) for j, c in enumerate(key)]]):
            out.extend(abs(centers(prediction)-centers(times))[valid]*16)
    print("Test ms MAE / Median / P90", [(np.mean(e), *np.percentile(e, [50, 90])) for e in errors])
    data = {"single": mean, "pair": weights}
    (ROOT / "daten/lautzeiten.js").write_text("const lautZeiten=" + json.dumps(
        data, ensure_ascii=False, separators=(",", ":"), sort_keys=True) + "\n", "utf8")


if __name__ == "__main__":
    main()
