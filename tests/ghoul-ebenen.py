"""Ghoul mit Nano Banana 3 zerlegen. Nur --send überträgt das Porträt und kann Kosten auslösen."""
import argparse
import base64
import html
import io
import json
import os
import re
from datetime import datetime
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
MODEL = "gemini-nano-banana-3"
API = "https://generativelanguage.googleapis.com/v1beta/interactions"
NAMES = ("ghoul-koerper.png", "ghoul-kopf.png", "ghoul-vorderhaar.png")


def payload():
    studio = (ROOT / "web/ghoul.html").read_text(encoding="utf-8")
    match = re.search(r'<textarea id="platePrompt"[^>]*>(.*?)</textarea>', studio, re.S)
    if not match:
        raise ValueError("Keine Ebenenvorlage im Studio gefunden.")
    portrait = (ROOT / "quelle/ghoul-lederjacke.png").read_bytes()
    with Image.open(io.BytesIO(portrait)) as im:
        if im.format != "PNG" or im.size != (1122, 1402):
            raise ValueError("Die Porträtvorlage passt nicht zum Ghoul-Rig.")
        im.verify()
    return {
        "model": MODEL,
        "input": [
            {"type": "image", "mime_type": "image/png", "data": base64.b64encode(portrait).decode()},
            {"type": "text", "text": html.unescape(match[1])},
        ],
        "generation_config": {"thinking_level": "medium"},
        "response_format": {"type": "image", "aspect_ratio": "4:5",
                            "mime_type": "image/png", "image_size": "2K"},
    }


def check(layers):
    if len(layers) != len(NAMES):
        raise ValueError(f"{len(layers)} statt 3 Ebenen.")
    size = None
    for name, data in zip(NAMES, layers):
        with Image.open(io.BytesIO(data)) as im:
            size = size or im.size
            if (im.format != "PNG" or im.size != size or im.height > 4096
                    or abs(im.width / im.height - .8) > .005):
                raise ValueError(f"{name} passt nicht zur gemeinsamen 4∶5-Fläche.")
            lo, hi = im.convert("RGBA").getchannel("A").getextrema()
            if (name == NAMES[0] and lo != 255) or (name != NAMES[0] and (lo >= 8 or hi < 128)):
                raise ValueError(f"{name} hat einen unpassenden Alphakanal.")
            print(name, im.size, "Alpha", lo, hi)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--send", action="store_true", help="Einmal kostenpflichtig an Google senden")
    args = parser.parse_args()
    body = json.dumps(payload()).encode()
    print(MODEL, "4:5, 2K,", len(body), "Bytes")
    if not args.send:
        print("Lokaler Test der Anfrage. Keine Übertragung.")
        return
    key = os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY")
    if not key:
        raise SystemExit("Kein Google-Modellschlüssel verfügbar. Kein Bild übertragen.")
    request = Request(API, data=body, headers={
        "x-goog-api-key": key, "Content-Type": "application/json", "Api-Revision": "2026-05-20",
    })
    try:
        with urlopen(request, timeout=300) as response:
            result = json.load(response)
    except HTTPError as exc:
        raise SystemExit(f"Google meldet HTTP {exc.code}. Keine automatische Wiederholung.") from None
    layers = [base64.b64decode(block["data"], validate=True)
              for step in result.get("steps", []) if step.get("type") == "model_output"
              for block in step.get("content", []) if block.get("type") == "image" and block.get("data")]
    if not layers:
        raise SystemExit("Google lieferte keine Bilddaten.")
    # Auch unerwartete Antworten für die Sichtprüfung behalten, ohne einen zweiten Auftrag.
    folder = ROOT / "ergebnis" / datetime.now().strftime("ghoul-nb3-%Y%m%d-%H%M%S")
    folder.mkdir()
    print(folder)
    for i, data in enumerate(layers):
        name = NAMES[i] if len(layers) == 3 else f"ghoul-ebene-{i}.png"
        (folder / name).write_bytes(data)
    check(layers)
    print("Format geprüft. Überdeckung an Haaren, Lippen und Hals im Studio beurteilen.")


if __name__ == "__main__":
    main()
