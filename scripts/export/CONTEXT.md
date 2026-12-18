# Training und Export

- kopfpose.py und lippenprofil.py vor videodaten.py ausführen. avatar.py erzeugt Mundatlas und Geometrie, gesichtsdaten.py den WebGL-Atlas.
- bewegung.py trainiert die Bewegungsprognose. synchron.py --collect lädt GRID S1 und trainiert das Tonnetz.
- Vor lautnetz.py --collect mit lautstimmen.ps1 Übungen erzeugen. Qwen-venv mit -I nutzen.
- lautfolgen.py trainiert deutsche Dauergewichte mit Piper und exportiert eine lokale ONNX-Kopie mit Tokenzeiten. Aufruf und Abhängigkeiten im README.
- lautabgleich.py exportiert BAS-Paare und Atlasvergleich. mundvergleich.py prüft die PCA. tiefenprofil.py verändert web/verfluessigen.js.

- humanoit-figur.mjs bündelt Form und Licht. humanoit-relief.mjs setzt Precision-Punkte. humanoit-portrait.mjs projiziert erst nach dem Formen auf die UVs.
- humanoit-halstuch.mjs und humanoit-leder.mjs bilden zusammen den äußeren GLB-Layer. Taschen in der A-Pose anlegen und seitlich auf Abstand und Durchdringung kontrollieren.
- scripts/humanoit-vergleich.ps1 baut die Figur neu und misst die Front im verbundenen ACC-Chrome. -Alle erfasst fünf Ansichten, -Uebernehmen aktualisiert auch Vergleich und Tafeln.
