# Lipsync-Client-Test

Lokaler Lip-Sync-Versuch mit einem fertigen Video. Erste Messwerte stehen in `BEFUND.md`.

## Inhalt

- `scripts/lipsync_test.py`: Renderer (Viterbi-Auswahl aus allen Quellbildern, Warp, Poisson, Zeiten messen).
- `scripts/sync_check.py`: Sync-Indiz (Tonlautstärke gegen Mundöffnung) und Sprungmaß der Lippen.
- `scripts/treiberton_qwen.py`: Treiberton mit Qwen3-TTS; läuft in der venv `ACC Tauri\output\qwen3-tts-spike\.venv`.
- `scripts/visem_de.py`: deutsche Mundformen aus Whisper-Wortzeiten; läuft in `ACC Tauri\output\tts-hoertest\asr` (CPU).
- `scripts/kie_t2v.py`: Quellclip per Kie (Kling 2.6 mit Ton); braucht Kie-Guthaben.
- `quelle/`, `audio/`, `ergebnis/`: Eingangsclip, TTS-Sätze mit Rhubarb-JSON, Ausgaben.
- `_tools/`: nicht versioniert (venv Python 3.12, `face_landmarker.task`, Rhubarb 1.14, Landmarken-Cache).

## Konventionen

- Python nur aus `_tools/venv` mit `-I` starten; mediapipe hat keine Wheels für das System-Python 3.14.
- Rhubarb mit `--extendedShapes GHX` und Dialogtext `-d` nur für Englisch; für Deutsch `visem_de.py` (gleiches JSON-Format).
- Keine 50/50-Überblendung zwischen Mundbildern, sie erzeugt Doppel-Lippen.
- Skripte nie wie ein importiertes Paket nennen (`qwen_tts.py` verdeckte das Paket `qwen_tts`).
- `mundstudio.html`, `sprecherin.js` und `wiedergabe.js`: Videotracking, Rendererwahl, zwei vertonte Beispiele und lokale Sprachsynthese.
- `videodaten.py` exportiert Gesichtsanker, P/B-Marken und V3-Lautzeiten nach `videodaten.js` für den lokalen Browserstart.
- `mundvergleich.py`: PCA-Gegenprobe mit getrennten Testabschnitten.
- `freistellung.py`: lokale Maskenprobe mit Landmarken und Farbwerten. Erzeugt `mundmasken.png` und `lippenkante.png` mit fünf Varianten der Oberlippenkante.
- `puppe.js`: Lautsteuerung und alte 2D-Puppe mit Foto 304.
- `gesichtsdaten.py` exportiert Nasenanker, neun ausgerichtete Gesichter und eingebettete Videobytes nach `gesichtsdaten.js`. So darf WebGL auch beim lokalen Start das Video lesen.
- `gesichtsnetz.js` verformt das Gesicht über ein gemeinsames WebGL-2-Netz. Die Reihenfolge der Texturen und die Kanten in `forms` entsprechen dem Atlas aus `gesichtsdaten.py`.
- `wiedergabe.js`: Audiodatei als Zeitbasis, 25 Bilder/s. Live-Stimmen liefern keine spulbare Tonspur und nutzen geschätzte Lautzeiten.
- `avatar.py` exportiert aus Clip und Landmarken die Mundbilder in `sprecherin.webp` und Geometrie in `mundbilder.js`. Beide gemeinsam erneuern.
- `avatar.js` wählt im Browser Bewegungsfolgen mit acht Kandidaten. Eigene Audios akzeptieren optional Rhubarb-JSON mit mouthCues.
- `bewegung.py` trainiert die Bewegungsprognose und exportiert Atlas, Merkmale und Gewichte in `bewegungsdaten.js`. `bewegung.js` wählt Bildfolgen und verformt Wangen und Kinn.
- `synchron.py --collect` lädt GRID S1 und trainiert das Tonnetz. `tondaten.js` enthält Gewichte und Beispielspektren. `tonnetz.js` analysiert eigene Dateien im Browser.
