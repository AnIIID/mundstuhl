---
scope: dir
updated_at: 2026-12-15
context_version: 1
---
## Map
- Eigenständiger Versuch zur Gesichts- und Kieferbewegung. ghoul.py exportiert nur öffentliche Ausschnitte und die beiden Studio-Sätze für den Ghoul.
- lautmarken.py ergänzt nach dem Ghoul-Export die drei deutschsprachigen B-Spuren um CTC-Zeiten. Dafür die lokale Qwen-Umgebung verwenden.
- capture.py vereinheitlicht Bild und Ton und legt Landmarken im lokalen Cache ab.

- rig.py trennt Schädelpose und Gelenk. speech.py lernt Artikulation und Gesten. encoder.py liest optional das lokale Whisper-Modell.
- Labor.cmd startet labor.py. index.html und viewer.js lesen die letzte Auswertung direkt vom Datenträger. README.md beschreibt Bedienung und Quellen.

## Conventions
- Aus dem Projektstamm mit der vorhandenen Python-Umgebung und -I starten. Downloads, private Eingaben und abgeleitete Bewegungsdaten bleiben unter _tools/riglabor.
- Alle Zeiten beziehen sich auf das normalisierte Video. Keine zufällige Aufteilung benachbarter Frames in Training und Prüfung.

## Values
<!-- human-owned: agents propose, never auto-edit -->

## Pointers
- ../CONTEXT.md
- bewegung/CONTEXT.md für den separaten Vergleich von Lautzielen und Trägheit im Ghoul-Porträt.
