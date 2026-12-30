# Lip-Sync-Skripte

- Mundstuhl.cmd startet entkoppelt mit der Qwen-venv auf 127.0.0.1:8775 (Ausweichports 8764, 8766 bis 8774). Für Tests studio.py ohne --open aufrufen. --serve ist intern.
- freisprechen.py auf 127.0.0.1:8786 nutzt die Sopro-venv, TinyASR (de) oder Parakeet und Smart Turn. Nur 512 PCM16-Samples pro Frame. Keine Audioablage.
- Serena (CustomVoice) und CTC laufen nacheinander. Neue Aufnahmen bleiben im Browser bis zum Neuladen.

- Aus dem Elternordner starten. Renderer und Prüfung nutzen Python aus der lokalen venv mit -I.
- align_de.py nutzt die Qwen-venv mit PyTorch und Transformers. WAV und gleichnamige TXT enthalten Ton und wortgetreuen Text.
- check_de.py vergleicht beide deutschen Fassungen an gemeinsamen CTC-Marken. Die Öffnung ist ein Schätzwert. Kontaktbilder visuell prüfen.
- Die Quellbildnummern für --closed sind nullbasiert und gelten nur für das jeweils geprüfte Video.
- client.py ist auf den Clip 8814493 und dessen Fenstergröße abgestimmt. Optional Varianten v4 bis v7 als Argumente übergeben. check_de.py akzeptiert dieselben Versionsnamen.
- paarprobe.py misst lehrer/morgen.mp4 gegen den Quellclip und ergänzt daten/lautabgleich.js um beide Satzproben aus _tools (morgen und transfer, jeweils WAV und v3.json).
- Training und Modellgeneratoren liegen unter export/.

- Qwen3-TTS 0,6B CustomVoice nutzt einen CUDA-Thread. /qwen liefert bei leerem Text nur das Vorwärmen, sonst PCM16-Blöcke als NDJSON. Vor anderen GPU-Aufträgen und nach fünf Minuten Pause freigeben.
- /align rechnet im Serverprozess auf demselben CUDA-Thread und lässt Qwen geladen. Ein eigener Prozess je Satz kostet rund neun Sekunden Importzeit.
- Der Server schreibt nach _tools/studio.log. Aus einem ACC-Agentenlauf über Win32_Process Create starten, sonst endet er mit dem Job des Laufs.
