# Training und Export

- kopfpose.py und lippenprofil.py vor videodaten.py ausführen. avatar.py erzeugt Mundatlas und Geometrie, gesichtsdaten.py den WebGL-Atlas.
- bewegung.py trainiert die Bewegungsprognose. synchron.py --collect lädt GRID S1 und trainiert das Tonnetz.
- Vor lautnetz.py --collect mit lautstimmen.ps1 Übungen erzeugen. Qwen-venv mit -I nutzen.
- lautabgleich.py exportiert BAS-Paare und Atlasvergleich. mundvergleich.py prüft die PCA. tiefenprofil.py verändert web/verfluessigen.js.
