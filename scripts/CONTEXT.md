# Lip-Sync-Skripte

- Mundstuhl.cmd startet entkoppelt mit der Qwen-venv auf 127.0.0.1:8764, 8766, 8767, 8768, 8769, 8770 oder 8771. Für Tests studio.py ohne --open aufrufen. --serve ist intern.
- Serena (CustomVoice) und CTC laufen nacheinander. Neue Aufnahmen bleiben im Browser bis zum Neuladen.

- Aus dem Elternordner starten. Renderer und Prüfung nutzen Python aus der lokalen venv mit -I.
- align_de.py nutzt die Qwen-venv mit PyTorch und Transformers. WAV und gleichnamige TXT enthalten Ton und wortgetreuen Text.
- check_de.py vergleicht beide deutschen Fassungen an gemeinsamen CTC-Marken. Die Öffnung ist ein Schätzwert. Kontaktbilder visuell prüfen.
- Die Quellbildnummern für --closed sind nullbasiert und gelten nur für das jeweils geprüfte Video.
- client.py ist auf den Clip 8814493 und dessen Fenstergröße abgestimmt. Optional Varianten v4 bis v7 als Argumente übergeben. check_de.py akzeptiert dieselben Versionsnamen.
- paarprobe.py misst lehrer/morgen.mp4 gegen den Quellclip und ergänzt daten/lautabgleich.js um beide Satzproben aus _tools (morgen und transfer, jeweils WAV und v3.json).
- Training und Modellgeneratoren liegen unter export/.
