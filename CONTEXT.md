# Mundstuhl

- Oben bleiben Einstieg, Startdatei, Projektübersicht und Konfiguration. Neue Dateien nach Funktion einordnen. Die nächste CONTEXT.md enthält die jeweiligen Arbeitsregeln.
- Der Einstieg führt zu web/ghoul.html. mundstuhl.html bleibt im Nora-Archiv. Bei neuen Ressourcen auch die Freigabeliste in scripts/studio.py prüfen.
- scripts/ enthält Server und Analyse, scripts/export/ die Modellpipeline. tests/ enthält Browserprüfungen.
- quelle/ und audio/ liefern Eingaben, lehrer/ die Referenzen. Renderfassungen nach ergebnis/, Gegenproben nach ergebnis/vergleich/. Befunde unter docs/ dokumentieren.
- headtracking-sim/ ist eine eigenständige Browser-Demo (Kopftracking-Fenster) mit eigener CONTEXT.md, kein Teil des Studios.
- _tools/ bleibt lokal. Dazu gehören venv, face_landmarker.task, Rhubarb, Modellgewichte und Landmarken-Cache.
- Für Bildanalyse _tools/venv mit -I verwenden. Für Serena und CTC die Qwen-venv nutzen. Skripte vom Projektstamm starten.
- Keine 50/50-Überblendung zwischen Mundbildern, sie erzeugt Doppel-Lippen. Skripte nie wie ein importiertes Paket nennen.
