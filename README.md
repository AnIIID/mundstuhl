# Mundstuhl

Deutsche Lippenbewegungen im Browser vergleichen. Unter Windows startet `Mundstuhl.cmd` den lokalen Server und öffnet die Oberfläche. Im Abschnitt **Lautpaare** zuerst **Guten Morgen** oder **Wir probieren** wählen, anschließend **Start** drücken.

Die mitgelieferten Beispiele laufen ohne Training. Für den lokalen Server reicht Python 3 mit `python -I scripts/studio.py --open` unter Windows. Der Doppelklick verwendet Andrés Qwen-Umgebung. Neue Sprachaufnahmen brauchen zusätzlich die lokalen Serena-Gewichte und das deutsche CTC-Modell unter `_tools/de`.

## Avatarstudio mit lokaler Stimme

Über `D:\Projekte\mundstuhl\Mundstuhl.cmd` das Studio starten und **Avatarstudio** wählen. Im Browser eine installierte deutsche Stimme unter **Stimme für neue Texte** auswählen. **Abschicken** oder Enter spricht sofort mit Ghoul oder Nora. Umschalt + Enter fügt eine neue Zeile ein. Ein neuer Live-Text unterbricht die Wiedergabe oder eine laufende Videoanalyse.

Nach dem Laden braucht die Live-Stimme keine Serveranfrage. Wortmeldungen der Stimme korrigieren den Lauftext. Die Buchstabenzeiten und die Dauer sind Schätzungen. Beim Fortsetzen, Spulen und Tempowechsel beginnt der Ton am jeweiligen Wortanfang. Die Liste links bewahrt den Live-Text mit seiner Stimme bis zum Neuladen auf.

Für eine Aufnahme mit gemessenen Buchstabenzeiten gibt es weiterhin **Aufnahme · Serena**. Diese Auswahl benötigt den Studio-Server und die lokalen Modelle. Nach der Berechnung die Aufnahme mit Play starten.

## Video → Nora

In der Filmansicht oder im Live-Studio **Video → Nora** öffnen. Das Studio lädt die vertonte LatentSync-Probe „Guten Morgen“. Beim direkten Öffnen von `D:\Projekte\mundstuhl\web\transfer.html` ohne Server läuft als Beispiel der eingebettete stumme Quellclip.

1. Das Beispiel abwarten oder mit **Eigenes Video wählen** einen kurzen, frontalen Clip mit einer Person laden. Der Browser vermisst vor der Wiedergabe 25 Zeitpunkte pro Sekunde.
2. **Start** spielt die Vorlage mit ihrer Tonspur ab. Über der Kurve stehen Vorlage, MediaPipe-Netz, ruhendes Porträt und Übertragung. Die Kurve zeigt den normierten Lippenspalt vor Anwendung der Stärke. Orange markiert fehlende Gesichter.
3. Über die Kurve spulen und mit **−1** und **+1** in 40-ms-Schritten prüfen. Bei 0 % Stärke ruht Nora. 100 % übernimmt die gemessene Bewegung innerhalb der Grenzen ihres Mundatlas.

Die Mundbreite, Neigung der Mundwinkel und Brauenhöhe beziehen sich auf den Median des Clips. Die Öffnung ist auf Noras Augenabstand normiert. Das Netz folgt der Mundbewegung bis zum Kinn. Kopfrotation, Blinzeln und Zunge werden nicht separat übertragen. Bei fehlender Erkennung steht Nora in Ruhe.

Der Studio-Server nutzt das lokale Face-Landmarker-Modell und die mit `npm install --prefix "D:\Projekte\mundstuhl\_tools\transfer" --ignore-scripts @mediapipe/tasks-vision@0.10.21` im Projekt installierte Laufzeit. Beim Doppelklick oder bei fehlenden Ressourcen lädt die Seite die Laufzeit von jsDelivr und das Modell von Google. Eigene Videos bleiben im Browser.

## Film aus Text

Im lokalen Studio bis zu 500 Zeichen eingeben und **Mit Serena als MP4 rendern** wählen. Zahlen ausschreiben. Der Film verwendet immer die Sprecherin des Quellclips, unabhängig vom Vorschau-Modus. Der Download enthält H.264 und AAC mit 540 × 960 Pixeln bei 25 Bildern pro Sekunde. Nach 12,52 Sekunden läuft die Körperbewegung abwechselnd rückwärts und vorwärts. Gesten und Blick stammen aus der Vorlage.

Zusätzlich zur Sprachumgebung müssen FFmpeg und FFprobe im Suchpfad liegen. Die Bildanalyse nutzt Python 3.12 mit MediaPipe und OpenCV. Einmalig im Projektstamm einrichten, falls noch nicht vorhanden.

```powershell
uv venv --python 3.12 _tools/venv
uv pip install --python _tools/venv/Scripts/python.exe mediapipe==1.4.0 opencv-contrib-python==5.1.0.95
Invoke-WebRequest https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task -OutFile _tools/face_landmarker.task
```

Für eine vorhandene WAV mit gleichnamiger v3.json erzeugt der folgende Test den Film und eine separate, bildgenaue Mundmaske für Inpainting. Weiß markiert den bearbeitbaren Bereich. Die Messung schätzt den Lippenabstand an den geplanten M/B/P-Verschlüssen. Sie bewertet weder alle Laute noch die Natürlichkeit.

```powershell
_tools/venv/Scripts/python -I scripts/client.py --voice audio/qwen-de-a.wav _tools/test.mp4
_tools/venv/Scripts/python -I scripts/filmcheck.py _tools/test.mp4 audio/qwen-de-a.v3.json _tools/test-maske.mp4
```

## Wan VACE als Experiment

Comfy Desktop starten und die Option **Wan VACE für die Mundregion testen** vor dem MP4-Export aktivieren. Das Studio erwartet die lokale API auf 127.0.0.1:8188 und die Standardordner unter `C:\Users\User\AppData\Local\Comfy-Desktop\ComfyUI-Shared`. Die Gewichte stammen aus [Comfy-Org](https://huggingface.co/Comfy-Org/Wan_2.1_ComfyUI_repackaged/tree/main/split_files).

- `C:\Users\User\AppData\Local\Comfy-Desktop\ComfyUI-Shared\models\diffusion_models\wan2.1_vace_1.3B_fp16.safetensors`
- `C:\Users\User\AppData\Local\Comfy-Desktop\ComfyUI-Shared\models\text_encoders\umt5_xxl_fp8_e4m3fn_scaled.safetensors`
- `C:\Users\User\AppData\Local\Comfy-Desktop\ComfyUI-Shared\models\vae\wan_2.1_vae.safetensors`

Das Kontrollvideo gibt die artikulierte Bewegung vor. Wan bearbeitet einen 384 × 288 Pixel großen Ausschnitt in Fenstern von bis zu 49 Bildern mit acht Bildern Vorlauf ab dem zweiten Fenster. Zurück in den Film gelangt nur ein weicher Ring um die Lippen. Der Kern der Mundmaske bleibt aus dem Originalrender erhalten. Gestik und Blick bleiben unverändert. VACE kann kurze Verschlüsse verschleifen. Deshalb bleibt der Modus optional.

Für einen direkten Vergleich ohne erneute Sprachsynthese aus dem Projektstamm ausführen. Ein freies Ausgabeziel wählen.

```powershell
_tools/venv/Scripts/python.exe -I scripts/vace.py ergebnis/baecker-v8.mp4 ergebnis/baecker-v8-maske.mp4 _tools/vergleich-vace.mp4
```

## Orientierung

| Ordner | Inhalt |
| --- | --- |
| web | Browserlogik, Renderer und Lautdiagnose |
| daten | Generierte Modelle, Geometrie, Bildatlas und eingebettete Proben |
| scripts | Server, Sprachsynthese, Analyse und Rendering |
| scripts/export | Training und Datenexport |
| tests | Browserprüfungen und Videoexport |
| quelle und audio | Ausgangsclip, Stimmen und Zeitmarken |
| lehrer | Referenzvideos und Messungen |
| ergebnis | Renderfassungen, unter vergleich die direkten Gegenproben |
| docs | Versuchsbericht |

Die Ordneranweisungen stehen jeweils in `CONTEXT.md`. Befehle aus dem Projektstamm ausführen.
