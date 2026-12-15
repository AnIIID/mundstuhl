# Schädellabor

Öffne `D:\Projekte\mundstuhl\riglabor\index.html` für die zuletzt berechneten Beispiele. Ein Doppelklick auf `D:\Projekte\mundstuhl\riglabor\Labor.cmd` berechnet die Beispiele neu und öffnet die Ansicht. Das Studio bleibt geschlossen oder läuft unabhängig weiter.

1. Wähle Diego · Deutsch und starte die Aufnahme. Mit ¼ × oder den Einzelschritten siehst Du bei Bild 73 den ersten klaren Lippenschluss.
2. A bleibt das Original. B verwendet die gemessenen Bewegungen. Die Messpunkte überlagern das Original mit grünen Beobachtungen und orangefarbenen Rekonstruktionen von B.
3. C ersetzt den Mund samt Kiefer durch die Tonvorhersage. D wählt zusätzlich Gesten, Blick und Mimik aus der persönlichen Kalibrierung. Die Position auf der Zeitachse bleibt beim Umschalten erhalten.
4. Drehe die Ansicht für das Profil. Grün markiert die starre Schädelbasis, den Hals und den oberen Zahnanker, Orange das bewegliche Kiefersegment mit dem unteren Zahnanker. Ein Klick in die Kurven springt zum zugehörigen Bild.
5. „Eigener Ton“ zeigt zwei Ansichten desselben Modells. Die deutsche Beispielstimme hat kein Referenzvideo.

## Eigene Aufnahme

Ein durchgehendes Video mit Originalton, einer gut sichtbaren Person und möglichst fester Kamera verwenden. Mindestens 15 Sekunden, besser über eine Minute. Die ersten 70 % liefern die Kalibrierung, nach einer Sekunde Abstand folgt der Test. Das Beispiel lässt sich in PowerShell mit eigenen Eingabepfaden wiederholen.

```powershell
& "D:\Projekte\mundstuhl\riglabor\Labor.cmd" --video "D:\Projekte\mundstuhl\_tools\riglabor\Gereon.webm" --audio "D:\Projekte\mundstuhl\audio\qwen-de-b.wav"
```

Der Lauf ersetzt den lokalen Vergleich. Eingaben bleiben unverändert. Zwischenstände, Bewegungsdaten, Videos und Ton bleiben unter `D:\Projekte\mundstuhl\_tools\riglabor`. Dort liegen auch sensible Daten eigener Aufnahmen. Das Labor lädt ausschließlich fehlende öffentliche Beispiele herunter. Für Text zuerst eine Tonspur erzeugen.

## Voraussetzungen und Prüfung

- Bestehende Umgebung `D:\Projekte\mundstuhl\_tools\venv\Scripts\python.exe` mit NumPy, OpenCV, MediaPipe und `D:\Projekte\mundstuhl\_tools\face_landmarker.task`. FFmpeg und FFprobe müssen im Suchpfad stehen.
- Optional verwendet der Starter `D:\Projekte\ACC Tauri\output\qwen3-tts-spike\.venv\Scripts\python.exe` mit PyTorch und Transformers für lokal gespeichertes Whisper Base. Ohne diesen Interpreter oder Cache arbeitet das Labor mit Mel-Frequenzbändern. Die Oberfläche zeigt das Verfahren an.
- Numerische Prüfung in PowerShell mit `& "D:\Projekte\mundstuhl\_tools\venv\Scripts\python.exe" -I "D:\Projekte\mundstuhl\riglabor\test_rig.py"`.
- Die Messung liegt in `D:\Projekte\mundstuhl\_tools\riglabor\messung.json`. Versuch und Grenzen stehen in `D:\Projekte\mundstuhl\.acc\Pläne\abgearbeitet\Schaedel-Labor.md`.

## Material

[Diego Martins / Wikitongues](https://commons.wikimedia.org/wiki/File:WIKITONGUES-_Diego_speaking_Portuguese,_English,_Spanish,_French,_Italian,_and_German.webm), [Gereon / Bogreudell](https://commons.wikimedia.org/wiki/File:WIKITONGUES-_Gereon_speaking_German.webm) und [Carolin Wunderlich / Wikitongues](https://commons.wikimedia.org/wiki/File:WIKITONGUES-_Carolin_speaking_Bavarian.webm) über Wikimedia Commons. Die drei Referenzen und ihre hier bearbeiteten Fassungen stehen unter [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Bearbeitungen umfassen Umkodierung, Ausschnitte, Punktmessungen und grafische Rekonstruktion. Die SHA-256-Werte der Originale stehen in `D:\Projekte\mundstuhl\riglabor\capture.py`.
