# Mundstuhl

Unter Windows öffnet `D:\Projekte\mundstuhl\Mundstuhl.cmd` die Sprechproben und startet den lokalen Sprachdienst. Die früheren Experimente bleiben im [Aufnahmestudio](http://127.0.0.1:8766/web/ghoul.html?studio=1) erreichbar. Den Port bei Bedarf an das geöffnete Studio anpassen.

## Freisprechen

1. Links die Figur wählen. Rechts Stimme, Mimik und Lippenbewegung einstellen. Der Ghul stellt sich als Rost vor.
2. Oben auf das Mikrofon klicken, im Browser den Zugriff erlauben und bei „Bereit“ sprechen. Der grüne Ring zeigt erkannte Sprache. Die Geräteauswahl neben dem Mikrofon zeigt den Eingangspegel.
3. Bleibt der Balken beim Sprechen leer, rechts neben der Taste das gewünschte Mikrofon wählen. Der Browser merkt sich die Auswahl. Beim Wechsel bleiben abgeschlossene Gesprächsrunden erhalten. Den letzten angefangenen Satz bitte wiederholen.
4. Du kannst jederzeit dazwischenreden. Mit einem weiteren Klick aufs Mikrofon, Esc oder einem Tabwechsel endet das Gespräch. Der Entwurf und die bisherige Probe bleiben erhalten.

Mundstuhl verarbeitet das Mikrofon auf diesem Rechner. Die Spracheingabe läuft über WebSocket auf 127.0.0.1:8786. Der lokale Ollama-Dienst auf 127.0.0.1:11434 benötigt Qwen3 4B. Der Browser behält bis zu sechs abgeschlossene Gesprächsrunden im Arbeitsspeicher. Gesprächston und Antworten werden nicht als Sprechproben archiviert. Bei Lautsprecherecho helfen Kopfhörer.

Die Erkennung nutzt die Sopro-Umgebung aus `D:\Projekte\ACC Tauri\output\tts-hoertest\sopro`, die lokalen Modelle und zwei Hilfsmodule aus `D:\Projekte\Isacc\Isacc`. Über MUNDSTUHL_OHR_PY, LOTSE_ISACC_HOME und MUNDSTUHL_PARAKEET lassen sich Python-Programm, Isacc-Stamm und Modellordner einstellen. Smart Turn muss lokal im Hugging-Face-Cache liegen. Der Isacc-Server muss dafür nicht laufen.

### Erinnerungen und Plaudern

Unter **Gesprächscharakter** ist das Langzeitgedächtnis zunächst eingeschaltet. Je Figur bleiben bis zu 80 kurze Textauszüge aus beendeten Beiträgen im lokalen Browserspeicher. Wer dieses Browserprofil verwendet, kann sie lesen. **Vergessen** löscht die Notizen der aktuellen Figur nach Bestätigung. Abschalten pausiert das Speichern und Abrufen. Das laufende Gespräch behält seine sechs Runden.

Unter **Plaudern** legt **Beim Mikrofonstart mitplaudern** fest, ob ein Klick aufs Mikro gleich die Eigeninitiative aktiviert. Für durchgängige Beiträge **Quasselstrippe** wählen. Die Pause von 12 bis 22 Sekunden beginnt nach der Wiedergabe. Rechenzeit kommt hinzu. Die beiden ruhigeren Stufen warten nach drei eigenen Beiträgen. „Sei still“ stoppt die Initiative für dieses Gespräch.

Bei **Nur bei erkanntem Gesicht plaudern** startet die Kamera beim Plauderstart mit. Ein leeres Bild unterbricht spontane Geschichten. Nach einer Ansprache kann die Figur einmal nachfragen, ob Du noch da bist. Das geht mit laufender Kamera auch im normalen Gespräch. Ohne Kamera kann ein länger anliegendes Geräusch im Plaudermodus diese Nachfrage auslösen. Es wird keine Person identifiziert.

### Antwortmodell und Rollenprobe

Im [Gesprächscharakter](http://127.0.0.1:8775/web/ghoul.html?live=1&sprechprobe=1&stelle=charakter) gibt es je Figur eine eigene Modellwahl. Das Studio bevorzugt Port 8775. Aufnahmen und Einstellungen anderer Ports bleiben dort erhalten. Die Rolle wirkt auf den Antworttext, die akustische Stimme bleibt separat wählbar. Das zuletzt ausgewählte Modell wird wiederhergestellt. Der Stern merkt sich zusätzlich einen Favoriten, den Du nach dem Ausprobieren eines anderen Modells direkt aufrufen kannst. **Figur auf Standard zurücksetzen** stellt die Einstellungen der Figur zurück und erhält Gesprächsnotizen und Sprechproben.

1. Mit **Antwort testen** eine Frage ohne Mikrofon und ohne Gesprächsverlauf ausprobieren. Die Anzeige nennt die Quelle und die Zeit bis zum ersten vollständigen Textsatz. Die Zeit für Sprache und Wiedergabe kommt im Gespräch dazu.
2. Lokal stehen Qwen3 4B und optional Qwen3 8B zur Wahl. Ollama benötigt dafür das jeweilige Modell. Nur bei Rosts unveränderter Standardrolle mit 4B können bei offenen Erzählwünschen feste Geschichten greifen. Freche Zwischenrufe sind bei dieser Rolle auch mit anderen Modellen möglich.
3. Für [Gemma 4 31B](https://openrouter.ai/google/gemma-4-31b-it:free) oder [Gemma 4 26B A4B](https://openrouter.ai/google/gemma-4-26b-a4b-it:free) einen [OpenRouter-Schlüssel](https://openrouter.ai/settings/keys) als Windows-Benutzervariable `OPENROUTER_API_KEY` hinterlegen. Das Studio liest ihn serverseitig. Nie in den Charakterprompt eintragen. Im laufenden Studio genügt eine erneute Modellwahl.
4. Eine Gratisvariante wählen und **Für diese Figur an OpenRouter senden** aktivieren. Dann erhalten OpenRouter und der Modellanbieter Rolle und Regieformat, die aktuelle Frage und im Gespräch bis zu sechs abgeschlossene Runden sowie gegebenenfalls den bereits gehörten Teil einer unterbrochenen Antwort. Die Spracheingabe bleibt lokal. Die Freigabe bleibt je Figur und Modell bis zum Abwählen oder Zurücksetzen gespeichert. Ältere Auszüge gehen nur mit **Auch ältere Gesprächsnotizen mitsenden** mit. Auch Plaudern und frühe Anfragen können das Gratislimit verbrauchen.
5. Ohne Freigabe antwortet Qwen3 4B lokal. Auch bei fehlendem Schlüssel, ausgeschöpftem [Gratislimit](https://openrouter.ai/docs/api_reference/limits), ungültiger Ausgabe oder über acht Sekunden bis zum ersten Satz springt 4B ein. Nach einem bereits gelieferten Satz wird bei Ausfall keine zweite Antwort angefangen. Die [Datenverarbeitung](https://openrouter.ai/docs/guides/privacy/data-collection) unterscheidet sich je Anbieter.

### Lokale Spracherkennung

Unter „Spracherkennung“ wählst du vor dem Gespräch TinyASR oder Parakeet. Der Browser speichert die Wahl. Eine feste Auswahl hat Vorrang vor der Dienstkonfiguration und wechselt bei Fehlern nicht automatisch. Bei „Automatisch“ gilt die Dienstkonfiguration. Beim ersten Mikrofonzugriff lädt der Sprachdienst standardmäßig TinyASR für Deutsch. Fehlen Bibliothek oder Modell, versucht er Parakeet. Mit MUNDSTUHL_ASR=tinyasr oder MUNDSTUHL_ASR=parakeet lässt sich die Auswahl vor dem Dienststart festlegen. Das Startprotokoll liegt unter `D:\Projekte\mundstuhl\_tools\freisprechen.log`.

Für eine neue Installation mit Git und Rust für Windows in PowerShell ausführen. Der vollständige Download enthält auch die anderen Sprachmodelle und umfasst rund 1,4 GB.

```powershell
git clone --revision=c2e03f26442ab2e4b9e14c3919a85eede2f86d84 https://github.com/dkaraush/tinyasr D:\Projekte\mundstuhl\_tools\tinyasr
Set-Location D:\Projekte\mundstuhl\_tools\tinyasr
cargo rustc --release --features c-api --lib --crate-type cdylib
```


## Ghul · Sprechproben

1. „Sie und Schuh“ ist vorgeladen.
2. **Anhören** spielt die ausgewählte Aufnahme. Mit **A · Bisher**, **B · Vorlauf** und **C · Kontur** die Lippen am laufenden oder pausierten Bild vergleichen. Der Ton bleibt gleich. Die Zoomanzeige wechselt zwischen Nahaufnahme und Ganzbild.
3. Unter **Aussprache** die archivierten Stimmenfassungen wechseln. Für Termin, Messwerte und Abkürzungen gibt es zusätzlich „Nur Sprechform“. Unter **Sprechform und Hörprobe** stehen für Projektaufnahmen zwei automatische Mitschriften. Beide können sich irren.
4. Eigenen deutschen Text einfügen und **Neu sprechen** wählen. Nach der Erzeugung erscheint die Aufnahme im Menü unter **Eigene Aufnahmen**. Ton, Text und Lautmarken liegen in IndexedDB dieses Browserprofils für genau diese Adresse und diesen Port. Löschen der Websitedaten entfernt diese Aufnahmen. Abgebrochene Durchläufe werden nicht archiviert.

Die 30 Projektproben in `D:\Projekte\mundstuhl\ergebnis\vergleich` sind unabhängig vom Browserspeicher. High verwendet bei Neuberechnung das optionale Modell aus `D:\Projekte\mundstuhl\scripts\piper_high.py` und kann langsamer als die Wiedergabe sein. „Deutlich“ und Kontur C sind die Voreinstellung der Live-Konversation mit Piper. Die Systemstimmen verwenden weiterhin Wortzeiten.

## Frühere Textkonversation

1. [Textkonversation](http://127.0.0.1:8766/web/ghoul.html?live=1) öffnen. Rechts die Stimme auswählen, etwa **Qwen · Eric** oder **Piper · Thorsten**. Die Auswahl bleibt in diesem Browser gespeichert.
2. Text einfügen und **Sprechen** oder Enter drücken. Umschalt + Enter fügt einen Absatz ein. Ein neuer Text unterbricht den alten. Unter dem Porträt lassen sich Wiedergabe und Erzeugung stoppen. Auf schmalen Bildschirmen wandert die Eingabe nach unten.
3. Der Browser zerlegt auch lange Texte nach der Zahlenaussprache. Ein einzelner Qwen-Auftrag hat weiterhin eine Grenze von 500 Zeichen. Im Live-Modus kommen kürzere Abschnitte direkt in den Player. Der Speicherbedarf für erneute Wiedergabe wächst mit der Dauer. Der separate Tonabgleich im Aufnahmestudio verarbeitet bis zu 500 Zeichen und 90 Sekunden.

Einmalig auf einem neuen Rechner mit Python, npm und curl.exe das Skript `D:\Projekte\mundstuhl\scripts\piper_setup.py` ausführen. Es lädt die Laufzeit und das Modell nach `D:\Projekte\mundstuhl\_tools\piper`. Danach bleibt das Vorlesen lokal. Piper erzeugt Satzabschnitte nacheinander. Der erste Abschnitt bestimmt die Startzeit.

### Deutsche Lautzeiten

In der Konversation nutzt Thorsten mit dem erweiterten lokalen Modell die Dauerwerte aus seiner Synthese. Eric und die anderen Qwen-Stimmen schätzen die Zeiten aus der deutschen Lautschrift und dem trainierten Folgelautmodell. Jeder Abschnitt bekommt einen neuen Startpunkt im Ton. Fehlt die Lautschrift, bleiben Buchstabenzeiten verfügbar. Systemstimmen melden Wortgrenzen. Die Mundbewegung stammt aus den Rig-Profilen und, wenn aktiviert, den vermessenen Lernclips. Diego GNM ist eine eigene Referenzaufnahme.

Das folgende Training ist optional. Es erzeugt `D:\Projekte\mundstuhl\_tools\phonetik\uebung.txt`, die lokale Modellkopie `D:\Projekte\mundstuhl\_tools\phonetik\thorsten.onnx` mit zusätzlicher Zeitausgabe und die Gewichte `D:\Projekte\mundstuhl\daten\lautzeiten.js`. Die 47 unterstützten BAS-Symbole ergeben 2.209 geordnete Übungspaare, auch künstliche. Zwei nasale Vokale fehlen. Dazu kommen 320 deutsche Sätze. Die acht Vergleichssätze gehen nicht in die Mittelwerte ein.

```powershell
$python = 'D:\Projekte\ACC Tauri\output\qwen3-tts-spike\.venv\Scripts\python.exe'
uv pip install --python $python --target 'D:\Projekte\mundstuhl\_tools\phonetik' --no-deps onnx ml_dtypes protobuf
& $python -I 'D:\Projekte\mundstuhl\scripts\export\lautfolgen.py'
```

## Aufnahmestudio

**Doppelaufnahme** mischt eine um 172 ms verzögerte Stimme hinzu. Versatz, Zweitstimme und Hall lassen sich während der Wiedergabe regeln. Die Effekte gelten für Piper und Qwen. Systemstimmen geben keinen Audiopuffer an die Seite weiter.

Optional vor dem Serverstart GROQ_API_KEY und GROQ_MODEL in der Prozessumgebung setzen. Nur bei gesetztem Haken **Frage an Groq senden** wird der eingegebene Text an Groq übertragen. Die Antwort wird vollständig empfangen und dann vorgelesen.

## Lernen im Ghoul

1. Im Schädellabor **Lernmodus · Lautpaare** öffnen und **Aus 3 Aufnahmen lernen** drücken. **Mund und Kiefer** schaltet die Lernwerte für die beiden Studio-Sätze und neue Texte zu. Die Originalspuren der Videos bleiben unabhängig.
2. Beim Eingeben weist der Ghoul auf seltene Lautübergänge hin. Ein Text allein liefert keine gemessenen Bewegungen. Für eigene Beispiele ein frontales deutsches Sprechvideo mit Ton bis 90 Sekunden laden, den Wortlaut eingeben und **Text zuordnen** drücken. Im Lernmodus **Aus diesem Video lernen** wählen.
3. Der Browser speichert Mittelwerte, Anzahlen, Clip-Kennungen und die Schalter lokal. **Lernwerte zurücksetzen** leert die Kalibrierung. Der experimentelle Wortrhythmus für den Kopf bleibt zunächst aus.
4. Zum Ergänzen der Buchstabenzeiten nach jedem neuen Labor-Export im Projektstamm `D:\Projekte\mundstuhl` ausführen. Dafür muss das deutsche CTC-Modell unter `D:\Projekte\mundstuhl\_tools\de` vorliegen.

```powershell
& "D:\Projekte\ACC Tauri\output\qwen3-tts-spike\.venv\Scripts\python.exe" -I "D:\Projekte\mundstuhl\riglabor\lautmarken.py"
```

Messwerte und Grenzen stehen in `D:\Projekte\mundstuhl\docs\BEFUND.md`.

## Schädellabor im Ghoul

1. Unter dem Porträt **Aufnahmen** öffnen und im **Schädellabor** eine Aufnahme wählen. **Aus Video** überträgt die Messung. **Mund aus Ton** ersetzt Mund und Kiefer. **Alles aus Ton** wählt zusätzlich Gesten aus der Kalibrierung. Die Wiedergabezeit bleibt beim Wechsel erhalten.
2. **Skelett** zeigt Schädel und Hals in Türkis, den Unterkiefer in Orange. **Relief** lässt sich durch Ziehen drehen. Die Tiefe des Porträts ist geschätzt.
3. Auf die Kurve des Lippenspalts klicken oder mit den Pfeiltasten in Einzelschritten springen. [Diego bei Bild 332](http://127.0.0.1:8775/web/ghoul.html?aufnahme=Diego0&modus=D&bild=332&tempo=.5&skelett=1&zoom=1) öffnet die deutsche Passage in halber Geschwindigkeit.

Die beiden Studio-Sätze verwenden die Tonvorhersage mit Diegos Kalibrierung, sofern die Prüfsumme der Tonspur passt. Für neu eingegebene Texte sucht das Studio zu den geschätzten Lippenbewegungen passende Kiefer- und Kopfbewegungen in Diegos deutscher Aufnahme. Bei importierten Videos schätzt MediaPipe die Kieferbewegung. Die fünf öffentlichen Ausschnitte sind in `D:\Projekte\mundstuhl\riglabor\README.md` belegt.

Bei fehlendem Export bleibt das Grundmodell nutzbar. Zum Erneuern der lokalen Daten unter `D:\Projekte\mundstuhl\_tools\riglabor\ghoul` in PowerShell ausführen. Ohne die Option `--encoder` verwendet das Labor Mel-Frequenzbänder. Private Laborläufe bleiben separat.

```powershell
& "D:\Projekte\mundstuhl\_tools\venv\Scripts\python.exe" -I "D:\Projekte\mundstuhl\riglabor\ghoul.py" --encoder "D:\Projekte\ACC Tauri\output\qwen3-tts-spike\.venv\Scripts\python.exe"
```

## Avatarstudio mit lokaler Stimme

Im Browser eine installierte deutsche Stimme unter **Stimme für neue Texte** auswählen. **Abschicken** oder Enter spricht sofort mit Ghoul oder Nora. Umschalt + Enter fügt eine neue Zeile ein. Ein neuer Live-Text unterbricht die Wiedergabe oder eine laufende Videoanalyse.

Nach dem Laden braucht die deutsche Systemstimme keine Serveranfrage. Wortmeldungen der Stimme korrigieren den Lauftext. Die Buchstabenzeiten und die Dauer sind Schätzungen. Beim Fortsetzen, Spulen und Tempowechsel beginnt der Ton am jeweiligen Wortanfang. Im Aufnahmestudio bleibt die Probe unter **Aufnahmen** bis zum Neuladen verfügbar.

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
