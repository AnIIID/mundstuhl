# Befund: Lip Sync durch Visem-Tausch (Konzept 1+5+6)

## Zweiter Durchlauf (v2), 2026-12-12

André hat v1 verworfen: Der Mund sprang, die Lippen bewegten sich kaum. Geändert wurde:

- **Ton:** Qwen3-TTS 1.7B CustomVoice (Sprecherin „serena“), lokal auf der RTX 3060, zwei deutsche Sätze und ein englischer (`scripts\treiberton_qwen.py`).
- **Mundformen für Deutsch:** Rhubarb lieferte für Deutsch fast nur B/C. Jetzt kommen die Wortzeiten aus Whisper und die Formen aus Buchstabenregeln (`scripts\visem_de.py`). Englisch bleibt bei Rhubarb.
- **Renderer:** Statt 9 Einzelbildern mit harten Wechseln wählt ein Viterbi-Lauf aus allen 313 Quellbildern eine Folge: nah am Ziel (Öffnung, Breite), ähnliche Kopfneigung wie das Basisbild, bevorzugt der natürliche Nachfolger des vorigen Bilds. Dazu geglättete Landmarken, ein einziger Warp, Nachrichten an der Nase per Phasenkorrelation und eine feste Maske.

| Messung | v1 (Windows-TTS) | v2 (Qwen, deutsch) | Originalclip |
|---|---|---|---|
| Lippenweg je Bild, p95 (% Augenabstand) | 6,92 | 2,17 | 2,13 |
| Sprünge über 4 % | 44 von 249 | 3 von 205 | 5 von 205 |
| Sync-Indiz r passend / vertauscht | 0,56 / 0,09 | 0,29 / 0,13 | 0,10 |
| Warp + Poisson, ms je Bild | 6,4 | 8,4 | – |

- Die Bewegung ist jetzt so ruhig wie im Original; rund die Hälfte der Bildwechsel sind echte Nachfolgebilder.
- Der Mund folgt den Formen: gemessene Öffnung bei Lippenschluss (A) 0,02, bei „a“ (D) 0,09–0,11; bei „u“ (F) ist der Mund schmaler (0,50 gegen 0,56).
- **Das Sync-Indiz ist schwächer als in v1.** Lautstärke gegen Öffnung passt schlecht zu deutschen Lauten (u, o, i sind laut, aber eng). Ob der Mund zum Ton passt, ist damit nicht belegt; das muss ein Mensch oder SyncNet beurteilen.
- Der Viterbi-Lauf kennt den ganzen Satz (ca. 100 ms für 8 s). Für Live-Betrieb bräuchte er ein kurzes Vorausschaufenster.
- Die Sprecherin öffnet den Mund im Clip nie weit; weiter als ihr Maximum kann die Bibliothek nicht.

Ergebnis: `ergebnis\qwen-de-a-lipsync.mp4`, `ergebnis\qwen-de-b-lipsync.mp4`, `ergebnis\qwen-en-a-lipsync.mp4`, Vergleich `ergebnis\qwen-vergleich-links-passend-rechts-vertauscht.mp4`.

## Erster Durchlauf (v1)

Stand 2026-12-12. Quelle ist ein echter Stock-Clip statt H3, weil Kie kein Guthaben hatte (HTTP 402).

## Aufbau

- **Quelle:** Pexels-Clip 8814493 (Frau spricht frontal in die Kamera, 540×960, 25 fps, 12,5 s, leichte Kopfbewegung), `quelle\pexels-8814493.mp4`.
- **Mundbibliothek:** Aus demselben Clip wurden automatisch 9 Bilder für die Rhubarb-Formen A–H und X gewählt, nach Mundöffnung und Mundbreite in Normlage (`ergebnis\visem-bibliothek.png`). Ohne Handarbeit und ohne Generierung.
- **Treiberton:** Windows-TTS (Zira, englisch), zwei Sätze. Daraus hat Rhubarb 1.14 die Visemfolgen erzeugt (`audio\`).
- **Renderer** (`scripts\lipsync_test.py`): MediaPipe-Landmarken → Ähnlichkeitstransform über Augen und Nasenrücken in die Lage von Bild 0 → Visem-Bild zurückverzerren → Maske aus Mund und Kinn → `cv2.seamlessClone` (Poisson). Der Quellclip läuft im Ping-Pong als Basis.

## Messwerte (CPU, ein Kern-Pfad, Python/OpenCV)

| Stufe | ms pro Bild |
|---|---|
| Landmarken (MediaPipe, im Client entbehrlich, wenn der Server sie mitliefert) | 7,1 |
| Warp + Maske | 1,3 |
| Poisson-Blending | 4,5–5,1 |
| **Summe ohne Landmarken** | **≈ 6,4** (Budget bei 25 fps: 40) |

Sync-Probe (`scripts\sync_check.py`): Korrelation zwischen Tonlautstärke und **im Ergebnis neu gemessener** Mundöffnung.

| Variante | r |
|---|---|
| passende Viseme (Satz A unter Ton A) | **+0,56** |
| vertauschte Viseme (Satz B unter Ton A) | +0,09 |
| Originalclip unter Ton A | −0,10 |

Bestes r beim passenden Video bei +1 Bild Versatz: Der Mund läuft dem Ton etwa 40 ms hinterher. Das ist nah an der Erkennungsschwelle von ca. 45 ms für vorauslaufenden Ton (ITU-R BT.1359). Der Unterschied zu Versatz 0 ist klein (0,578 gegen 0,561).

## Was man sieht

- Die Viseme folgen der Rhubarb-Folge sichtbar (`ergebnis\satz-a-mund-folge.png`), und im Standbild wirkt das Gesicht natürlich (`ergebnis\vergleich-standbild.png`).
- **Fehler 1, behoben:** Eine 50/50-Überblendung beim Visemwechsel erzeugt Doppel-Lippen. Harte Schnitte wirken besser. Für weichere Übergänge bräuchte man Morphing statt Überblenden.
- **Fehler 2, offen:** Leichte Halos an Wange und Kinn, wenn das Bibliotheksbild eine andere Kopfneigung hat als das Basisbild. Die Ähnlichkeitstransform gleicht Drehung in der Tiefe nicht aus.
- Form G (f/v, Zähne auf der Unterlippe) gab es im Clip nicht. Gewählt wurde ein geschlossener Mund.

## Grenzen dieses Tests

- Kein H3-Clip und kein Browser: Die Zeiten stammen von Python/OpenCV auf der CPU, WebGL/WebGPU auf einem Handy ist nicht gemessen.
- Die Sync-Probe ist ein Indiz (Lautstärke gegen Öffnung), kein SyncNet und kein Zuschauertest.
- Die Quelle ist ruhig und frontal, genau der günstige Fall. Profil, Verdeckung und harte Schatten sind ungetestet.
- Englische TTS-Stimme: Für Deutsch braucht Rhubarb den phonetischen Erkenner, die Qualität dort ist ungeprüft.

## Ausführen

```powershell
$d="D:\Projekte\mundstuhl"
uv venv --python 3.12 "$d\_tools\venv"; uv pip install --python "$d\_tools\venv\Scripts\python.exe" mediapipe opencv-python numpy
# face_landmarker.task und Rhubarb nach _tools laden (siehe CONTEXT.md)
& "$d\_tools\venv\Scripts\python.exe" -I "$d\scripts\lipsync_test.py" quelle.mp4 visem.json ton.wav ausgabe.mp4 --landmarks cache.npz
```

## Dritter Durchlauf

Gleiche Qwen-Tonspuren und gleicher Quellclip. Deutsche CTC-Zeichenzeiten aus dem vorgegebenen Text, heuristischer Vorlauf von 55 ms für P/B und 25 ms sonst. Die Zeichen sind keine phonetische Transkription. Die Auswahl begrenzt den Lippenweg bei Schnitten. FFV1 als Zwischenformat.

Beide Versionen mit check_de.py neu gemessen. Als geschlossen zählt am Zielbild ein Lippenabstand unter 2 % des Augenabstands. Die Zeitmarken stammen aus demselben Modell wie die Steuerung. Damit prüft der Test die Umsetzung, keine unabhängige Lauterkennung. Die Kontaktstreifen zeigen oben v2, unten v3.

| Maß | A v2 | A v3 | B v2 | B v3 |
|---|---:|---:|---:|---:|
| M/B/P geschlossen | 6/10 | 9/10 | 4/7 | 7/7 |
| Lippenweg p95 | 2,17 | 2,07 | 2,52 | 2,35 |
| Sprünge über 4 % | 3 | 1 | 1 | 2 |
| RMS gegen Öffnung ohne Versatz | 0,24 | 0,32 | 0,19 | 0,43 |

Modell jonatasgrosman/wav2vec2-large-xlsr-53-german mit config.json, vocab.json und pytorch_model.bin lokal unter _tools/de. Aus dem Testordner in PowerShell ausführen.

~~~powershell
& 'D:/Projekte/ACC Tauri/output/qwen3-tts-spike/.venv/Scripts/python.exe' -I scripts/align_de.py audio/qwen-de-a.wav audio/qwen-de-b.wav
foreach($n in 'qwen-de-a','qwen-de-b'){
    & _tools/venv/Scripts/python.exe -I scripts/lipsync_test.py quelle/pexels-8814493.mp4 audio/$n.v3.json audio/$n.wav ergebnis/$n-v3.mp4 --landmarks _tools/landmarks-8814493.npz --closed 25 61 81 146 147 148 149 214 263 279
}
& _tools/venv/Scripts/python.exe -I scripts/check_de.py
~~~

## Lehrerlauf mit LatentSync 1.5

Dieselbe Quelle und dieselben Qwen-Tonspuren, neu vertont mit LatentSync 1.5 (256 px, 20 Schritte, DeepCache) lokal auf der RTX 3060: rund 0,6 s je Bild, 9,5 GB VRAM. Ausgaben in `lehrer\`. Vergleich gegen `ergebnis/vergleich/lautprofil-a.mp4` und `ergebnis/vergleich/lautprofil-b.mp4` mit `scripts\lehrer_vergleich.py`; alle Zahlen in `lehrer\lehrer-messung.json`. Maße in % des Augenabstands.

| Maß | Satz A | Satz B |
|---|---:|---:|
| r Öffnung eigen gegen Lehrer | 0,31 | 0,59 |
| bester Zeitversatz eigen gegen Lehrer (Bilder) | 0 | 0 |
| r Öffnung eigen gegen **Quelle** | 0,48 | 0,81 |
| r Öffnung Lehrer gegen Quelle | 0,17 | 0,39 |
| r Breite Lehrer gegen Quelle | 0,91 | 0,85 |
| Hub Öffnung Lehrer / eigen | 12,3 / 8,6 | 12,7 / 10,0 |
| Bilder mit Öffnung unter 2 %, Lehrer / eigen | 16 % / 34 % | 23 % / 33 % |
| Öffnung bei Konsonanten relativ zu Vokalen, Lehrer / eigen | 1,05 / 0,89 | 0,95 / 0,83 |

- Kein globaler Zeitversatz. Das eigene Ergebnis folgt in der Öffnung stärker dem Originalclip als dem Lehrer: Die alte Sprechbewegung scheint durch.
- Der Lehrer hält den Mund durch s, t, d, n, g, k, ch offen und schließt nur bei m, b, p (0,4–0,8) und f, w (0,6–0,9). Das eigene Ergebnis fällt zwischen den Vokalen zu und schließt bei f, w nicht (2,5–2,9).
- Der Lehrer übernimmt die Mundbreite weitgehend aus der Quelle. Breite ist also kein sauberes Lehrersignal.
- Buchstaben sind keine Laute: „u“ in „eu“ und „au“ ist beim Lehrer offen (7,8), das eigene Ergebnis rundet (4,6).

Verflüssigungsprobe: Quelle per Thin-Plate-Spline auf die Landmarken des Lehrers verzogen, mittlerer Pixelfehler gegen den Lehrer (0–255), `lehrer\lehrer-verfluessigungsprobe-a.png` (oben Quelle, Mitte verzogen, unten Lehrer).

| Bereich | ohne Verziehen | verzogen | Boden (unveränderte Nasenwurzel) |
|---|---:|---:|---:|
| Haut und Lippen | 5,7 | 5,4 | 3,8 |
| Mundinneres (3 % der Fläche) | 30–31 | 25–26 | – |

Die Lippenkontur trifft das Verziehen sichtbar, Zähne und Mundhöhle werden gestreckt statt neu gezeigt. Der Pixelfehler ist ein grobes Maß, weil der Lehrer die untere Gesichtshälfte neu erzeugt.

Die Verschiebungen des Lehrers (69 Steuerpunkte, beide Sätze) sind niedrigdimensional: 3 Hauptachsen erklären 87 %, 6 erklären 95 % (`lehrer\lehrer-verschiebung.npz`). Stichprobe: 404 Bilder, eine Sprecherin.

## Ghoul · Lernmodus und Halshaut am 15. Dezember 2026

Der Lernmodus trainiert im Browser auf der B-Spur von Diego (Deutsch), Gereon und Carolin. Der lokale CTC-Lauf liefert 957 Zeichenmarken einschließlich Wortgrenzen. Daraus entstehen 727 Übergänge in 90 gerichteten Gruppenpaaren. Das sind Näherungen an die Aussprache. Fehler der automatischen Erkennung und der Gesichtsmessung gehen in die Lernziele ein. Ein eigener Clip braucht einen zugeordneten Text und gültige Gesichtsmessungen. Derselbe Dateiinhalt zählt nur einmal.

Pro Lautgruppe lernt eine lineare Einheit den Mittelwert von Lippenöffnung, Breite und Kieferwinkel. Ein Paar lernt zusätzlich die Werte beider Enden. Der gemeinsame Knoten nutzt sechs Stimmen für die Einzelgruppe und je bis zu 18 für die angrenzenden Paare. Das Mischgewicht zum vorhandenen Rig beträgt bis zu 72 %. In Pausen greift die Grundbewegung, ein vorgegebener Lippenschluss bleibt bestehen. Die Hautfedern bleiben fest. Die Wangen folgen beim Lernen dem mechanischen Zug ohne zugemischte Wangenposition aus einem zweiten Clip.

### Gegenprobe

Jeweils zwei Sprecher trainieren das Modell. Die dritte Aufnahme wird komplett zurückgehalten. Bei der Prüfung der Textsteuerung ersetzen automatisch erkannte Zeichenzeiten die eingegebenen Zeichenzeiten. Die Grundkurve stammt aus den voreingestellten Lautprofilen. Der Vergleich nutzt keine zusammengesetzten Gesten aus Diego und keine vorhergesagte D-Spur. Gemessen wird der mittlere absolute Fehler der Lippenöffnung in Rig-Einheiten vor der Projektion, auf 0 bis 24 begrenzt. Die Kontrollvariante mit einem Mittelwert kennt dieselben Zeitfenster und Verschlussregeln.

| Prüfung | Bilder | Grundkurve | Ein Mittelwert | Einzelgruppen | Mit Paaren |
|---|---:|---:|---:|---:|---:|
| Diego | 700 | 9,603 | 9,084 | 9,025 | 8,978 |
| Gereon | 800 | 8,552 | 7,520 | 7,179 | 6,996 |
| Carolin | 725 | 10,100 | 9,400 | 9,270 | 9,279 |
| Nach Bildzahl gewichtet | 2.225 | 9,387 | 8,625 | 8,441 | 8,364 |

Das ergibt 10,9 % weniger Fehler als die Grundkurve und 0,9 % weniger als Einzelgruppen. Die Paarvariante verliert bei Carolin leicht. Alle 853 von der Grundkurve verlangten Nullöffnungen blieben erhalten, einschließlich Pausen. Das misst keine Trefferquote für echte Verschlüsse.

Bei der Breite ergaben sich 4,755 / 4,507 / 4,527 für Grundkurve, Einzelgruppen und Paare. Beim Kieferwinkel sind es 3,016° / 3,000° / 3,017° gegen die einfache Ableitung aus dem Lippenspalt. Kein belegter Vorteil für den Kiefer. Das optionale Kopfmodell mittelt kurze Winkelabweichungen je Wortdauer und vorangehender Pause. Verglichen mit der gemessenen Abweichung vom Mittel der acht Bilder früher und später lieferte es 1,161° Fehler gegen 1,143° ohne Zusatzbewegung. Die Option bleibt aus. Drei kurze Clips lassen keine Aussage zur Natürlichkeit oder zu Ryans tatsächlicher Mundbewegung zu.

Ein lokaler Ryan-Lauf mit „Bunte Blumen blühen im Mai. Mama probiert warme Brötchen.“ lieferte bei 4,458 s Länge 55 ausgerichtete Marken. Die Lernwerte änderten die Öffnung in 63 Bildern. Die stumme Prüfung trennt nur die Lautsprecherausgabe ab, der Offline-Audiopuffer muss für den Abgleich verbunden bleiben.

### Hals

Beim Ghoul mit Lederjacke folgt die obere Halshaut dem mittleren Halsglied und einem Anteil der Kopfrotation. Die Kinnkante wird im bewegten Bild ausgewertet. Fehlende Bildbereiche unter dem Kinn werden aus benachbarten Texturen angenähert. Die Schätzung kann bei starken Drehungen weich wirken. Eigene Bildplatten und Nora behalten ihre getrennten Pfade.

Bei ±0,18 rad Drehung, ±0,15 rad Nicken und ±0,105 rad Neigung mit 0,36 rad Kieferöffnung blieben beide Jackenfenster und das Schalstück pixelgleich. Der Hals bewegte sich beim Kopfdrehen. Bei konstantem Kopf änderte das Öffnen des Kiefers im unteren Halsfenster keinen Pixel. Dieselbe Pose war nach dem Wechsel pixelgleich. Der zusätzliche Rig-Test prüft gesetzte Fixpunkte, eigene Gelenke und die Reihenfolge der PNG-Platten.

### Diego mit GNM Prediction v3

Isolierter Versuch mit Google GNM 1acea7d27b074e1e9d70e1f411b67ef383344b11. Lokale Einrichtung und Aufruf in PowerShell

```powershell
Set-Location D:\Projekte\mundstuhl
git clone https://github.com/google/GNM D:\Projekte\mundstuhl\_tools\gnm\src
git -C D:\Projekte\mundstuhl\_tools\gnm\src checkout 1acea7d27b074e1e9d70e1f411b67ef383344b11
uv venv D:\Projekte\mundstuhl\_tools\gnm\env --python 3.12
$python = 'D:\Projekte\mundstuhl\_tools\gnm\env\Scripts\python.exe'
uv pip install --python $python 'D:\Projekte\mundstuhl\_tools\gnm\src[predict]' mediapipe==1.4.0 ai-edge-litert==2.5.0
foreach ($model in 'glr','gmr') {
    $suffix = if ($model -eq 'glr') {'_small'} else {''}
    $dir = "D:\Projekte\mundstuhl\_tools\gnm\$model"
    New-Item -ItemType Directory -Force $dir
    foreach ($file in 'metadata.json','model.tflite') {
        curl.exe -fsSL "https://huggingface.co/google/$model-v4/resolve/main/v4_0/tflite/${model}_head$suffix/$file" -o "$dir\$file"
    }
}
& $python -I D:\Projekte\mundstuhl\scripts\gnm_vergleich.py
```

Der letzte Befehl reicht für die eingerichtete Umgebung mit gesetztem $python. Er benötigt FFmpeg, `D:\Projekte\mundstuhl\_tools\riglabor\Diego.webm` und `D:\Projekte\mundstuhl\_tools\face_landmarker.task`. Der OpenXR-Mapper wird beim ersten Lauf geladen. Die 383 Ausdruckskoeffizienten pro Bild bleiben lokal in `D:\Projekte\mundstuhl\_tools\gnm\diego-expressions.npy`.

Das stumme Video zeigt denselben Ausschnitt dreimal, links die Quelle, mittig MediaPipe im Videomodus und rechts GLR edge_xxs mit Einzelbilddetektion. Die Bildmitte folgt MediaPipe. Für die Messung zählen die Originalkoordinaten. Der vertikale Lippenspalt nutzt MediaPipe 14 minus 13 und näherungsweise GLR 233 minus 226. Kopfneigung und seitliche Ansicht beeinflussen diese Projektion. Die Steuersignale stammen separat aus GMR vit_large und dem OpenXR-Mapper ohne Fitter oder zeitliche Glättung. Für die Rundung wird der Mittelwert beider Pucker-Kanäle verwendet.

#### Auswertung von 15,015 bis 16,984 Sekunden

60 Bilder mit 33 oder 34 ms Abstand. Bei 16,583 s ist ein offener Mund mit sichtbaren Zähnen zu erkennen. MediaPipe meldet 2,40 px Spalt und GLR 12,52 px. Bei 15,248 s liegen beide Konturen nahe beieinander auf geschlossenen Lippen. Im gesamten Ausschnitt fallen 31 bzw. 6 Bilder unter 2 px. Diese Schwelle ist eine Vergleichshilfe, kein Nachweis für Kontakt.

Der Median der absoluten zweiten Differenz des Spalts beträgt 0,205 bzw. 0,863 px pro Bild². Das Maß enthält echte Bewegungen und reagiert auf die verschiedene Glättung. Die Pearson-Korrelation beträgt 0,30 für den Spalt, 0,08 für Kieferöffnung und −0,13 für Rundung. Der kurze Ausschnitt erlaubt keine allgemeine Rangfolge. Zahnpositionen, Zunge und rigabhängige Skalierung sind ungeprüft. Vor der Übernahme in Ghoul oder Nora beide Signalwege an markierten Kontaktbildern kalibrieren.

#### Diego im Schädellabor

Die lokale Probe lässt sich nach dem Vergleich aus dem Projektstamm mit PowerShell erneuern.

```powershell
Set-Location 'D:\Projekte\mundstuhl'
& 'D:\Projekte\mundstuhl\_tools\gnm\env\Scripts\python.exe' -I 'D:\Projekte\mundstuhl\scripts\export\gnm_labor.py'
```

Der Export braucht die lokalen Ausdrücke, den zwischengespeicherten OpenXR-Mapper, den Vergleich als CSV und MP4, die Originalaufnahme sowie FFmpeg und FFprobe. Das Studio lädt nur die abgeleitete Probe `D:\Projekte\mundstuhl\_tools\gnm\diego-labor.json` auf Abruf. Die 60 Bildzeiten beziehen sich auf den Videobeginn. Der Ton startet bei 15,022 s im Container, da das erste Bild 7 ms nach dem Ton beginnt. Dauer 2,002 s. Quelle des gekürzten Tons und der Mundbilder ist [Diego Martins / Wikitongues](https://commons.wikimedia.org/wiki/File:WIKITONGUES-_Diego_speaking_Portuguese,_English,_Spanish,_French,_Italian,_and_German.webm), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

Im Startdialog „Schädellabor · Diego mit GNM“ wählen oder im Aufnahmestudio unter „Aufnahmen“ das Schädellabor aufklappen. „Schluss“ und „Öffnung“ springen zu Bild 7 und 47. Die farbigen Kurven und Zahlen zeigen den Spalt in Quellpixeln. Ein Klick auf eine Kontur schaltet ausschließlich den Spalt um.

GNM liefert über OpenXR Kieferöffnung, Lippenrundung und -breite, Mundwinkel, Brauen und Lider für das Porträt. Rundung kombiniert Funneler und Pucker. Die Kopfrotation bleibt neutral. Die Skalierung ist ein Versuch am Ghoul. Der Spalt im Rig ist das 1,5-Fache des Anteils über 2 px, begrenzt auf 24. Der Kiefer nutzt 1,35 × jaw_drop vor der Hebelkorrektur. Die Grenze ist keine anatomisch validierte Kontaktschwelle. Die Probe geht nicht ins Lauttraining ein.

Bei 15,248 s ergibt sich mit beiden Konturen ein geschlossener Mund bei 2,1° modellierter Kieferöffnung. Bei 16,583 s ergeben 12,52 px GLR bzw. 2,40 px MediaPipe am Ghoul 15,8 bzw. 0,6 Rig-Einheiten bei jeweils 4,1°. Im Porträt sind mit GLR die Zähne sichtbar. Die Differenz hängt auch von der Skalierung ab. Die Wiedergabe nutzt die bestehenden Ghoul-Modelle. Sie rekonstruiert weder Diegos Zahnstellung noch seine Zunge.

## 26.12.2026 · Ghul mit freien deutschen Texten

Der Einstieg über **Experimente → Ghul · Sprechproben** spielt 30 Aufnahmen von neun Texten. „Original“ entspricht der bisherigen Piper-Konversation. „Nur Sprechform“ isoliert die Textaufbereitung bei drei Proben. „Deutlich“ nutzt die erweiterte Sprechform, 0,50 / 1,14 / 0,35 als Piper-Skalen, längere Abschnitte und Satzpausen. „High“ verwendet dafür das größere Modell. Die vier Fassungen sind unabhängige Synthesen. Für den Bewegungsvergleich bleibt der Ton jeweils derselbe.

In der Live-Konversation nutzen Piper und Qwen die vorhandene deutsche Normalisierung für Zahlen, Einheiten, Kürzel und Webadressen. Ein negatives Vorzeichen vor Dezimalzahlen wird vorab ausgeschrieben. Bei fehlender Bibliothek bleibt die einfachere Sprechform verfügbar. Die Zeitwerte von Qwen sind weiter Schätzungen. Der Bildtest verwendet ausschließlich Piper mit Dauerwerten.

### Ergebnisse

- A nutzt die bisherige Bewegung. B berücksichtigt die Lautschrift auch nach dem Lernmodell. Vor einem gerundeten Vokal kann die Rundung bis zu 185 ms früher beginnen. C schließt die Öffnung zusätzlich von außen nach innen und reduziert die sichtbare Zahnfläche. Fenster und Stärke sind Gestaltungswerte.
- Bei „Sie sucht sieben Schuhe“ in der Fassung „Deutlich“ misst die Projektion am Sch-Ziel 121 / 105 / 68 px Öffnungsbreite für A / B / C. Beim ersten „Sie“ sind es 116 / 107 / 107 px. Gemessen wird die Breite zwischen Netzpunkten mit mindestens einem Pixel Spalt. Bildtafel unter `D:\Projekte\mundstuhl\ergebnis\vergleich\ghul-lautvergleich.png`.
- C schloss an 167 von 167 M/B/P-Zielen aus den Piper-Spuren. Gemessen wurde der größte Abstand der beiden WebGL-Kanten im Mundbereich mit 0,01 px Toleranz. Kontrollöffnung beim A bis 31,06 px. Zwei stille Messpunkte mit exakt null Audioverstärkung hatten keinen Spalt. Das prüft die Geometrie an den Zielzeiten.
- Zweite Zeitbasis aus dem vorhandenen deutschen Wav2Vec2-Modell mit vorgegebenem Sprechtext. Nur identische M/B/P-Folgen in eindeutig zugeordneten Wörtern zählen. Bei den vier Kürzelproben wich die Wortzahl ab. 117 Paare, Median der absoluten Differenz 19 ms, Maximum 141 ms. Die Buchstabenzeiten sind keine Messung realer Lippen.
- Für den Kontaktvergleich wurden dieselben Vorläufe wie im Rig angesetzt, 22 ms für M und 52 ms für B/P. Vier Randpunkte entfielen. Bei weniger als 1 px Öffnung traf A 78 von 113 Punkten und C 86 von 113. Bei um 180 ms versetzter Bildabfrage traf A 12 und C 15. Ein längeres Schließen kann die Trefferquote erhöhen. Der Vergleich allein belegt keine höhere Natürlichkeit.
- Zwei lokale Whisper-Durchläufe ohne Textvorgabe. Bei „Deutlich“ erkannten beide das Minus und 12,50 Euro. Bei High schrieben beide 12,15 Euro. Turbo erkannte „Wirklich?“ im Original, bei „Deutlich“ schrieb es „Wir clear“. Unsichere Stellen nachhören. Eine menschliche Hörstudie fehlt.
- Der Browser-Export für neun „Deutlich“-Proben dauerte rund 7,6 s, für neun High-Proben rund 54,8 s einschließlich Laden und Schreiben. Alle archivierten WAVs sind Mono-PCM mit 16 kHz, auch die vom 22,05-kHz-Modell. Die Zeiten sind Einzelbeobachtungen.
- Langtest mit 2.024 Zeichen in 45 Abschnitten. Abspielen vor Syntheseende, Zeitgrenzen, Abbruch, Ersetzen und vier Fensterbreiten geprüft. Im Probenmodus zusätzlich eigene Aufnahme mit 14:30 Uhr, Umschalten bei laufendem Ton, Stopp, erneutes Laden aus IndexedDB und bildgleicher Rücksprung.

### Wiederholung

1. Optional High mit `D:\Projekte\mundstuhl\scripts\piper_high.py` über die Qwen-Umgebung mit -I installieren. Benötigt das lokale ONNX-Paket unter `D:\Projekte\mundstuhl\_tools\phonetik`. Das Modell bleibt außerhalb von Git.
2. `D:\Projekte\mundstuhl\tests\sprechproben-export.mjs` im isolierten Browser mit MUNDSTUHL_URL des Studios und MUNDSTUHL_STIL original, neu, klar oder hoch ausführen. Bestehende Proben werden übersprungen. Der Zufallsanteil der Synthese kann neue Durchläufe verändern.
3. `D:\Projekte\mundstuhl\tests\sprechproben-ton.py` mit -I ausführen. Modus ctc über die Qwen-Umgebung, asr, turbo und danach einbetten über die lokale Spracherkennungsumgebung. Turbo verwendet CUDA. Die beiden Mitschriften beziehen sich auf das archivierte Audio. Nach Änderungen des Tons neu erzeugen.
4. `D:\Projekte\mundstuhl\tests\sprechproben.mjs` im isolierten Browser mit MUNDSTUHL_URL und mindestens 180 Sekunden Zeitlimit ausführen. Der Test erzeugt die Vergleichstafel und prüft zusätzlich 14 Sprechformen. Die Messdaten liegen unter `D:\Projekte\mundstuhl\docs` in den JSON-Dateien mit dem Präfix ghul-.

## 26.12.2026 · Zahnreihen und Lippenkontakt beim Ghul

Im [Standbild beim A](http://127.0.0.1:8766/web/ghoul.html?live=1&sprechprobe=1&stelle=offen) die alte Zahnverformung ein- und ausschalten. Im [Standbild beim F](http://127.0.0.1:8766/web/ghoul.html?live=1&sprechprobe=1&stelle=zahn) zwischen C und D wechseln. Die Standbildtasten springen innerhalb der Aufnahme zum nächsten passenden Laut und am Ende wieder zum ersten. Das funktioniert auch mit selbst gespeicherten Piper-Proben.

### Geometrie

Bisher hing die Schneidekante vom relativen Abstand zwischen den Lippen ab. Jetzt tragen der Schädel und der Unterkiefer jeweils eine starre, prozedural gezeichnete Zahnreihe. Die Projektion folgt den Kieferachsen. Die Lippen bestimmen Ausschnitt und Schatten. Das Porträt und das Relief nutzen dafür zwei ebene Zahnflächen. Für extreme Seitenansichten wäre ein räumlich ausgeformter Zahnbogen nötig. Das separate Büstenexperiment und Humanoit verwenden eigene Renderer.

- Bei festem Kopf und Kiefer sowie vier Öffnungen und Breiten lag die obere Zahnkante an x = 569 vorher auf den Bildzeilen 577, 575, 572, 569. Jetzt liegt sie viermal bei 573. Gemessen wurde der erste Grünwert über 80 von unten. Bei geschlossener Naht waren beide Bilder identisch.
- Bei drei Kieferwinkeln folgte die untere Zahnkante dem Anker mit 1,0 bis 1,6 px Abstand. An 41 Stellungen einschließlich seitlicher Verschiebung und schiefer Gelenkachse blieb der maximale Längenfehler unter 0,000001 px. In 54 Porträt- und Reliefbildern änderten Lippenöffnung, Rundung und Breite bei gleicher Pose keine der beiden Projektionsmatrizen.

### Sprechbewegung

D behält die Kontur aus C. Bei /f/ und /v/ führt D die Lippen nach oben, bis die Unterlippe die Schneidekante leicht überdeckt. Prüfkriterium im lokalen Raum der oberen Zahnreihe ist ein Abstand der Unterlippenmitte von −1,2 ± 1,5 px zum Anker bei mehr als 1 px Öffnung. Dieses Gestaltungsziel prüft die Umsetzung. Es ersetzt keine Messung der tatsächlichen Kontaktfläche im menschlichen Mund.

- Über 30 Aufnahmen erreichte C das Ziel einmal von 126, D zunächst 124-mal. Zweimal lag das W von „Wirklich?“ durch den gekürzten Tonvorlauf vor dem ersten Bild. Nach Begrenzung auf den Abschnittsbeginn traf D alle 126 Ziele.
- Kurze Vokale vor Verschlüssen erhalten ein früheres Öffnungsziel. Eine vom verbleibenden Zeitabstand abhängige Grenze verhindert abruptes Schließen aus großer Öffnung. Beim zweiten P von „Papa“ sank die größte Änderung über 10 ms in den letzten 90 ms von 12,68 auf 6,99 px. Bei „hüpfen“ blieb das Ü-Ziel selbst in der P-Phase. Die Zeitreihen sind im Bericht enthalten.
- D schloss an 167 von 167 Piper-Zielen für M/B/P. Bei den extern geschätzten Zeitpunkten trafen C und D jeweils 86 von 113, um 180 ms versetzt jeweils 15. Die Tondateien blieben gleich.
- Gegenprobe an 318 Videobildern bis 120 ms um M/B/P, jeweils mit den beiden anderen Personen trainiert. Für die Artikulation wurden die Lautgruppen aus den Buchstabenmarken vereinfacht nachgebildet. Der mittlere absolute Spaltfehler änderte sich bei Diego von 7,61 auf 7,60, bei Gereon von 4,07 auf 4,02, bei Carolin von 6,58 auf 6,63. Das zeigt keinen einheitlichen Vorteil. D ist wegen des sichtbaren Zahnkontakts voreingestellt.
- Standbilder, Umschalten bei laufender Wiedergabe, erneutes Laden einer eigenen Aufnahme und Langtext mit 2.024 Zeichen in 45 Abschnitten geprüft. Bei schmalen Fenstern lässt sich das Formular vertikal scrollen.

### Belege und Wiederholung

1. Im isolierten Browser mit MUNDSTUHL_URL des Studios die Tests `D:\Projekte\mundstuhl\tests\ghul-zaehne.mjs` und `D:\Projekte\mundstuhl\tests\ghul-kontakt.mjs` ausführen. Beide erzeugen die Messwerte und Vergleichstafeln erneut.
2. Messwerte unter `D:\Projekte\mundstuhl\docs\ghul-zahnreihen.json` und `D:\Projekte\mundstuhl\docs\ghul-kontakt.json`.
3. Bilder unter `D:\Projekte\mundstuhl\ergebnis\vergleich\ghul-zahnreihen.png`, `D:\Projekte\mundstuhl\ergebnis\vergleich\ghul-kontakt.png` und `D:\Projekte\mundstuhl\ergebnis\vergleich\ghul-sprachlabor.png`.

## Ghul – Trägheit, Lippenkontur und Luftdruck (26.12.2026)

[Sprachlabor beim ersten P von „Papa“](http://127.0.0.1:8766/web/ghoul.html?live=1&sprechprobe=1&stelle=druck). Mit „Von vorn“ die ganze Aufnahme abspielen. D, E und F wechseln bei gleicher Tonspur. Für Druck allein bei P/B zwischen E und F wechseln. M dient als Gegenprobe.

D korrigiert die Lautziele nach der bisherigen Gewebebegrenzung. Zusätzliche Sprünge entstehen am Abschnittsbeginn und durch den Pegel. E führt die korrigierten Ziele mit kritisch gedämpften Federn im 5-ms-Raster. Vorgriff, Geschwindigkeitsbegrenzung an der Naht, ein langsamerer Zug an den Seiten und ein über 96 ms gemitteltes Pegelsignal begrenzen die Bewegung. Die Lippenmitte kann sich vor den Seiten öffnen. Für F/W bleibt die Zahnkante maßgeblich.

F ist beim Ghul für die Live-Ausgabe mit Lautzeitmarken voreingestellt. Die Lautprofile für P und B speisen bei kleinem Spalt eine modellierte Luftkammer. Beim Öffnen fällt der Druck ab. Die Wölbung folgt verzögert, die Restkraft unterstützt die Öffnung. M führt keine Luft zu. Am ersten M, P und B der Kontaktprobe ergaben sich 0, 65 und 32 % auf der Modellskala. Die Parameter sind Gestaltungsannahmen. Ein [Versuch zum Luftstoß bei „pa“](https://pmc.ncbi.nlm.nih.gov/articles/PMC2677263/) beschreibt den raschen Druckabfall. Aus der Wellenform wird hier kein Mundinnendruck rekonstruiert. Die Synthese und die Zahnprojektion bleiben unverändert.

### Ergebnisse mit den 30 vorhandenen Aufnahmen

| Maß | D · Kontakt | E · Gewebe | F · Druck |
|---|---:|---:|---:|
| Größte Änderung des Spalts in 10 ms | 12,791 | 3,184 | 3,184 |
| 95. Perzentil der Änderung in 10 ms | 2,253 | 2,025 | 2,005 |
| 95. Perzentil der zweiten Differenz in 10 ms | 1,637 | 0,801 | 0,803 |
| Mittlerer Spalt an Vokalzielen | 11,104 | 9,816 | 9,816 |
| Größte Änderung am Netz in 10 ms bei „Mama, Papa“ in px | 8,321 | 3,612 | 3,612 |
| M/B/P am Ziel geschlossen | 167/167 | 167/167 | 167/167 |
| F/W an der Schneidekante | 126/126 | 126/126 | 126/126 |
| Verschluss an extern geschätzten Zeitpunkten | 86/113 | 86/113 | 86/113 |
| Gegenprobe 180 ms später | 15/113 | 14/113 | 14/113 |

Die ersten vier Zeilen beziehen sich auf die errechnete Öffnung (0 bis 24) nach Tonpegel, vor individuellen Reglern. Je Variante 13.347 Differenzen einschließlich Satzwechseln. Die zweite Differenz misst die Änderung des Wegs zwischen aufeinanderfolgenden Zeitschritten. Für die fünfte Zeile 121 Einzelbilder der ersten 1,2 s von „Lippenschluss · Deutlich“ aus dem WebGL-Puffer abgetastet. Kontakt wie bei D gemessen. Der erste Versuch traf nur 75/113 externe Zeitpunkte. Bei „Hör mal genau hin“ sprang die Öffnung am Abschnittsanfang um 12,78 Einheiten. Danach Nahkontakt, Anfangsgeschwindigkeit und Pegelverlauf korrigiert.

Bei 25 Hz lag das 95. Perzentil der absoluten Spaltänderung in den drei Referenzvideos zwischen 6,89 und 8,58. D lag bei 7,82, F bei 6,74. Die entsprechende zweite Differenz lag beim Menschen zwischen 6,68 und 9,09, bei D bei 9,66 und bei F bei 6,85. Texte und Sprechtempo unterscheiden sich. Die Beispiele dienten auch zum Lernen. Die Werte zeigen eine ruhigere Bewegung, keinen Nachweis höherer Natürlichkeit. Die Vokalöffnung sinkt im Mittel um 11,6 %. Der Druck verändert vor allem die Wölbung. Der größte Teil der Dämpfung ist schon in E vorhanden.

### Wiederholung und Archiv

- Mit dem Browser-Skript im isolierten Profil und MUNDSTUHL_URL des Studios `D:\Projekte\mundstuhl\tests\ghul-lippendruck.mjs` ausführen. Die Messung prüft auch Medienuhr und Rücksprung. `D:\Projekte\mundstuhl\tests\sprechproben.mjs` prüft das Umschalten bei laufender neuer Aufnahme und erneutes Laden. `D:\Projekte\mundstuhl\tests\konversation.mjs` prüft Streaming, Unterbrechen und Ersetzen mit lokalem Piper (2.024 Zeichen, 45 Abschnitte, 109,63 s). Kein Qwen-Test in diesem Versuch.
- Erster Versuch unter `D:\Projekte\mundstuhl\docs\ghul-lippendruck-v1.json` und `D:\Projekte\mundstuhl\ergebnis\vergleich\ghul-lippendruck-v1.png`. Zwischenstand vor der letzten Konturkorrektur im Commit 393f489.
- Endfassung unter `D:\Projekte\mundstuhl\docs\ghul-lippendruck.json` und `D:\Projekte\mundstuhl\ergebnis\vergleich\ghul-lippendruck.png`.

## Ghul mit ruhigem Blick und schiefem Biss

In Konversation und Sprechproben steuert „Ausdruck“ den Ghul unabhängig von A bis F. „Bisher · Worttakt“ behält die frühere Bewegung, „Ruhiger Blick“ ändert das obere Gesicht und den Oberkörper. „Ghul · Schiefer Biss“ ergänzt den einseitigen Kieferzug. Die Messspuren im Studio bleiben erhalten. [Kiefer mit Skelett](http://127.0.0.1:8766/web/ghoul.html?live=1&sprechprobe=1&stelle=skelett) und [Lid-Standbild](http://127.0.0.1:8766/web/ghoul.html?live=1&sprechprobe=1&stelle=blick) verwenden die bei der Prüfung aktive Studioadresse.

### Bewegungsmodell

[VOCA](https://voca.is.tue.mpg.de/) lernt die Bewegung eines 3D-Gesichts aus Sprache. Die [Veröffentlichung, Abschnitt 8](https://download.is.tue.mpg.de/voca/voca_paper_final.pdf) beschreibt die schwache Bindung von Blick, Brauen und Kopf an den Ton. Hier dient das als Vergleich für die Trennung von Artikulation und Blick. Keine VOCA-Gewichte, Scanfolgen oder FLAME-Modelle übernommen.

Der Ghul nutzt ein eigenes Skelett mit Schultergürtel, Hals, Schädel, drehbarem Unterkiefer und starren Zahnankern. Im Porträt bleiben die Augen zwei im Shader berechnete Kugelausschnitte mit Lidmasken. Die Brauen bewegen Hautknoten. Das eingeblendete Skelett zeigt diese lokalen Verformungen nicht einzeln.

Vorher summierten sich bei kurzen Wörtern die Akzente für Nicken und Brauen. Zusätzlich bewegten Sinuskurven Kopf und Oberkörper. Jetzt setzen die Augen kurze seitliche Blickwechsel an. Der Kopf folgt mit 110 ms Verzögerung, die Brauen bewegen sich selten und unterschiedlich weit. Die Phasen sind aus Text und Medienzeit reproduzierbar. Die Bewegung interpretiert keine Emotion. Die Ruhe kann bei sehr kurzen Sätzen statisch wirken.

Bei E und F zieht der Kiefer beim Öffnen gefedert nach links im Bild und löst den Zug langsamer. Die Oberlippe hebt sich einseitig über der Eckzahnregion. Kleine Öffnungen und Zahnkontakt unterdrücken den zusätzlichen Lippenzug. A bis D nutzen eine einfachere Kopplung an den Spalt. F bleibt voreingestellt. Der stärkste Seitenschub bei „Lippenschluss · Deutlich“ betrug 5,52 Porträtpixel.

### Vergleich bei gleichem Ton

30 Projektaufnahmen, 3.357 Zeitpunkte bei 25 Hz. Maxima der Steuerkurven über alle Aufnahmen. Geschwindigkeit als Länge der Änderung von Drehen, Nicken und Neigen je Zeitschritt, ohne Sprünge zwischen Aufnahmen.

| Messgröße | Worttakt | Schiefer Biss |
|---|---:|---:|
| Nicken absolut | 5,123° | 0,344° |
| Brauen absolut in Rig-Einheiten | 5,346 | 0,810 |
| Geschwindigkeit der Kopfwinkel | 30,051°/s | 4,189°/s |

Bei „Lippenschluss · Deutlich“ sank die Summe der vertikalen Wege eines kopffesten Referenzpunkts zwischen den Augen von 69,48 auf 5,70 Porträtpixel. Das ist der Weg über die gesamte Aufnahme. Es ist keine Messung der Pupillen. Die drei menschlichen Vergleichsspuren erreichen alle die Kappung für Nicken und Brauen. Ihre Spitzen sind als Zielwert ungeeignet. Ob der Ghul natürlicher wirkt, bleibt eine Frage der Sichtung.

Im WebGL-Netz schließen 167 von 167 M/B/P-Zielen und 126 von 126 F/W-Zielen erreichen die Zahnkante. Der unabhängige CTC-Vergleich bleibt bei 86 von 113 Verschlüssen, 180 ms später bei 14 von 113. Dieselben Grenzwerte wie bei F. Direkter Wechsel behält die Medienuhr. Rücksprung zum gleichen Bild ergab gleiche Pixel.

### Lidschluss und Gegenprobe

Die Standardkurve schließt in 85 ms, hält mindestens 44 ms und öffnet in 150 ms. In einer Minute simulierter Medienzeit für „Lippenschluss · Deutlich“ waren alle 14 vollen Schließungen auch bei 25 Hz enthalten. Das prüft das Abtastraster. Bei ausgelassenen Browserbildern kann ein Lidschlag kürzer erscheinen.

Bei fixiertem Kopf wurde der Blick zwischen −0,9 und +0,9 gewechselt. Gezählt wurden je Auge die Pixel mit mehr als vier Stufen Differenz im Rotkanal. Offen 899/1.010, halb geschlossen 494/538, bei 99,9 % und 100 % geschlossen jeweils 0/0, danach wieder 899/1.010. Das prüft auf durchscheinende Blickbewegung. Die Vergleichstafel zeigt zusätzlich die Lidhaut. Kurz vor dem Schluss war noch ein Rest der Irisbewegung sichtbar. Er wird jetzt auf den letzten fünf Prozent weich ausgeblendet.

### Wiederholung

- `D:\Projekte\mundstuhl\tests\ghul-ausdruck.mjs` im isolierten Browser mit MUNDSTUHL_URL des Studios. Ergebnis unter `D:\Projekte\mundstuhl\docs\ghul-ausdruck.json` und `D:\Projekte\mundstuhl\ergebnis\vergleich\ghul-ausdruck.png`.
- Vorversuch unter `D:\Projekte\mundstuhl\ergebnis\vergleich\ghul-biss-ohne-lippenzug.png`. Oben ruhig, unten Seitenschub ohne zusätzlichen Lippenzug bei 166, 922 und 2.880 ms.
- `D:\Projekte\mundstuhl\tests\anker-augen.mjs` prüft Lidseiten, Anker, Zeitregler und Speicherung. Bei Nora lag das alte Klickziel auf f15. Die Gegenprobe setzt f7 auf freie Haut. Beide Figuren bestanden.
- `D:\Projekte\mundstuhl\tests\konversation.mjs` mit Piper, 2.024 Zeichen, 45 Teile, 109,48 s. Streaming, Zeitmarken, Unterbrechen und Ersetzen bestanden. Qwen wurde in dieser Runde nicht geprüft.

## Ghul · Nachlauf und Mimik

Im Sprachlabor öffnet die Stelle „mimik“ die gespeicherte Probe „Frage und Pause“ bei „Wirklich?“. „Zum Akzent“ springt weiter zu „Hör mal“. „Szenentext einsetzen“ füllt das Eingabefeld mit sechs Sätzen, „Neu sprechen“ erzeugt die Aufnahme. Im Ausdruck „Ghul · Schiefer Biss“ lassen sich zwei Einflüsse getrennt vergleichen.

- Nachlauf von 0 bis 160 Prozent, voreingestellt auf 100. E und F mit Lautzeiten treiben die Haut über Änderungen der Öffnung, Kieferdrehung und Rundung an. F überträgt zusätzlich die Wölbung durch den modellierten Munddruck. Gedämpfte Schwinger mit 200 Hz, ortsfeste Gewichte im Porträt. Keine direkte Übertragung der akustischen Frequenzen. Hautbewegung und Strömung sind künstlerisch angenähert.
- Mimik automatisch, aus oder manuell. Deutsche Wortmuster und Fragezeichen steuern fünf Haltungen. Pro Satz erhält ein Wort einen Akzent mit einem Höhepunkt 190 ms nach dem geschätzten Wortbeginn. Bei abweichender Zahl der Wortmarken wird proportional zugeordnet. Neue Aufnahmen behalten den Abschnittstext. Ein kurzer Vorlauf ist möglich, wenn der nächste Teil bereits vorliegt. Das Verfahren kann Kontext, Verneinung und Ironie verfehlen. Die Stimme bleibt unverändert.
- Fixierung reduziert spontane Blickwechsel und die folgende Kopfbewegung. Die Kamera behält Vorrang. Beim genervten Akzent kann das Lid 108 ms geschlossen bleiben. Zusätzliche langsame Lidschläge liegen mindestens 3,2 s auseinander. Die vorhandenen spontanen Lidschläge bleiben erhalten.

### Bewegung am Netz

„Lippenschluss · Deutlich“, F mit ausgeschalteter Stimmung. Die ersten 1,1 s mit 10 ms Schrittweite zweimal zur gleichen Medienzeit abgetastet. Je ein Hautknoten pro Region, größte 2D-Distanz zwischen 0 und 100 Prozent Nachlauf in Porträtpixeln.

| Region | Versuch 1 | Versuch 2 |
|---|---:|---:|
| Untere Wange | 2,831 | 2,738 |
| Obere Wange | 2,323 | 2,170 |
| Nasenrand | 1,246 | 1,190 |
| Kinn | 1,851 | 1,851 |
| Auge und Lippenmitte | je 0 | je 0 |

Das Maximum der Kreuzkorrelation der vertikalen Differenzen zwischen oberer und unterer Wange lag zuerst bei 10 ms, nach zusätzlicher Verzögerung und schwächerer Feder bei 30 ms. Im Ruhefenster von 590 bis 650 ms blieb der vertikale Zusatzweg der unteren Wange unter 0,05 px. Die zweite Fassung verstärkt beim Spott auch den einseitigen Zug am Mundwinkel. Das sind Beobachtungen an der Figur. Es gibt keinen physiologischen Sollwert aus diesem Versuch.

### Kontrollen und Wiedergabe

- Automatik mit 100 Prozent Nachlauf über 30 Projektproben. 167/167 M/B/P-Verschlüsse und 126/126 F/W-Kontakte im WebGL-Netz. An den unabhängigen CTC-Marken 86/113, um 180 ms versetzt 14/113. Die bisherige Trefferquote bleibt erhalten.
- „Lippenschluss“ und „Ü, Ö und F“ mit 160 Prozent. In allen fünf einzeln eingestellten Haltungen jeweils 15 Verschlüsse und sieben Zahnkontakte ohne Ausfall. Beim Rücksprung zum Akzent kamen dieselben Netzwerte zurück. Wechsel der Stimmung behielt Ton und Zeit.
- Der langsame Lidschlag schloss im Szenentest beide Lider. Bei der separaten Gegenprobe mit fixiertem Kopf veränderte ein Blickwechsel bei 99,9 und 100 Prozent Lidschluss auf beiden Seiten null Pixel. Die höchste kombinierte Winkelgeschwindigkeit der Szenenprobe betrug 6,33°/s, die stärkste seitliche Neigung 1,83°. Piper kann die Zeiten bei jeder Synthese leicht ändern.
- Die Konversation bestand mit 2.024 Zeichen, 45 Teilen, 109,554 s, Unterbrechung und Ersetzen sowie Layouts von 320 bis 1.440 px. Geprüft mit Piper. Qwen und Systemstimmen wurden hier nicht eigens abgehört.
- Wiederholung mit `D:\Projekte\mundstuhl\tests\ghul-mimik.mjs` im isolierten Browser wie bei den bisherigen Gesichtsprüfungen. MUNDSTUHL_MIMIK_VIDEO=1 exportiert zusätzlich den direkten Vergleich mit gemeinsamem Ton unter `D:\Projekte\mundstuhl\ergebnis\vergleich\ghul-mimik-szene.mp4`. 189 Bilder bei 25 Hz, 1.200 × 720, AAC-Ton. Links schiefer Biss ohne Nachlauf und Stimmung, rechts 100 Prozent und Automatik.
- Erste Fassung unter `D:\Projekte\mundstuhl\docs\ghul-mimik-v1.json` und `D:\Projekte\mundstuhl\ergebnis\vergleich\ghul-mimik-v1.png`. Zweite Fassung unter `D:\Projekte\mundstuhl\docs\ghul-mimik.json` und `D:\Projekte\mundstuhl\ergebnis\vergleich\ghul-mimik.png`.

## Ghul · Haarbewegung im Live-Porträt

[Frage und Pause mit sichtbarem Scheitel](http://127.0.0.1:8766/web/ghoul.html?live=1&sprechprobe=1&stelle=haar) öffnet „Wirklich?“. Über „Anhören“ oder „Von vorn“ die ganze Probe abspielen. Die Auswahl „Haare“ ist auch in der Konversation verfügbar.

- Starr zeigt das ursprüngliche Porträt. Nur Nachlauf ergänzt 42 freie Haare an 14 Leitkurven und bewegt die Haarbereiche des Kopfnetzes. Mit Luftzug ist voreingestellt und ergänzt einen schwachen, zeitversetzten Luftzug.
- Seitliche Strähnen, Stirnlocke und Deckhaar nutzen vier gedämpfte Antworten auf die letzte Sekunde der Kopfbewegung. Die 20 Segmente jedes freien Haars drehen sich im Raum. Der dichte Teil bleibt im Porträt gebunden. Die Bewegung ist für diesen Bildausschnitt gestaltet. Es gibt keine Einzelhaarkollisionen oder gemessenen Windkräfte.
- Die Medienzeit bestimmt die Bewegung. Im automatischen Leerlauf läuft die Augenuhr bei feststehendem Kopf weiter. Beim manuellen Anhalten bleibt das Bild stehen. Im Test war die Haarpartie links 1,1 und 1,75 s nach Ende ohne Luftzug identisch, mit Luftzug unterschiedlich. Zurückspulen lieferte dasselbe Bild und der Wechsel behielt den Player samt Zeitpunkt.
- 84 Bilder bei 25 Hz, „Frage und Pause · Deutlich“. Gegenüber Starr betrug der größte zusätzliche Versatz am Kopfnetz links 9,37 px und rechts 10,54 px. Ohne Luftzug maximal 9,05 px, der Anteil des Luftzugs gegenüber Nur Nachlauf maximal 4,74 px. Gemessen in Porträtpixeln vor der Skalierung, ohne freie Haarspitzen.
- Die erste Bindung verschob Pixel am Scheitel und an den Ohren. Nach engeren Gewichten und angepassten freien Kurven blieben fünf feste Bildausschnitte über alle 84 Bilder pixelgleich (Rahmen oben, Scheitel, Gesichtsmitte und beide Ohren). Dreiecksflächen im oberen Netz relativ zur starren Fassung zwischen 0,594 und 1,376. Diese Stichprobe belegt keine Kollisionsfreiheit für andere Posen.
- 30 Aufnahmen mit der neuen Voreinstellung. 167/167 M/B/P-Verschlüsse und 126/126 F/W-Kontakte. CTC 86/113, um 180 ms versetzt 14/113. Im separaten Lidtest blieb der Blickwechsel bei geschlossenen Augen unsichtbar.
- Langtext mit Piper in der Konversation bestanden, 2.024 Zeichen in 45 Teilen, 110,30 s, Unterbrechen und Ersetzen. Layoutprüfung bei 320, 390, 768 und 1.440 Pixeln Breite. Haaransicht zusätzlich bei 390 × 800 und am Desktop angesehen.
- Reproduktion über `D:\Projekte\mundstuhl\tests\ghul-haare.mjs` im isolierten Browser wie bei den Mimiktests. MUNDSTUHL_HAAR_VIDEO=1 erzeugt `D:\Projekte\mundstuhl\ergebnis\vergleich\ghul-haare-frage.mp4` mit gemeinsamem Ton und zwei Ansichten (1.400 × 776). Messwerte in `D:\Projekte\mundstuhl\docs\ghul-haare.json`.

## Ghul · Nahaufnahme mit Atmung und feinen Strähnen

[Experimente → Ghul · Nahaufnahme](http://127.0.0.1:8766/web/ghoul.html?live=1&sprechprobe=1&stelle=nah) lädt „Frage und Pause“ in der Einstellung „Deutlich“. Erst den Blick abwarten, dann „Anhören“. „Zum Akzent“ hält „Wirklich?“ und „Hör“ an. Der alte Stand ist über „Ghul · Schiefer Biss“ und „Mit Luftzug“ erreichbar.

- Die Vorgabe „Ghul · Wachsam“ verbindet Atmung, Blick, Kopfneigung, einen einseitigen Brauenzug und das Zusammenziehen über dem Nasenrücken. Der Shader verstärkt vorhandene Furchen lokal. Textakzente haben Vorrang. Beim Einsatz aus der Ruhe klingt die vorherige Haltung über 620 ms ab. Ein manueller Sprung ruft die reine Medienpose auf.
- „Feine Strähnen“ bindet 151 räumliche Fäden mit 32 Segmenten an 34 Leitkurven. Acht gedämpfte Reaktionen auf die Kopfbewegung, kein Wind. Der dichte Teil bleibt Porträthaut. Das ist eine Näherung für die Frontansicht ohne Einzelhaarkollisionen. Der erste Versuch mit punktiert wirkenden Spitzen ist in `D:\Projekte\mundstuhl\ergebnis\vergleich\ghul-straehnen-v1.png` gesichert. Jetzt nimmt an den Spitzen vor allem die Deckung ab.
- Die alte Haargrenze blendete die Wirkung unter dem Ohr weitgehend aus. Jetzt folgen die unteren Locken der Bewegung verzögert. In 84 Sprechbildern betrug die maximale zusätzliche Verschiebung der dortigen Netzknoten gegenüber starren Haaren links 5,36 und rechts 5,45 Porträtpixel. In der anschließenden Pause ab einer Sekunde nach Tonende waren es 2,80 und 2,25 px. Bei ruhendem Kopf blieben die Seiten bei 1,3 und 3,8 s im Prüflauf identisch. Der Test erlaubt eine Farbstufe Rundungsdifferenz und fordert identische Netze.
- Anfangs verschoben sich am Rand der Ohrfenster noch Pixel. Nach engerer Bindung blieben bei identischer Kopfpose alle fünf Fenster beim Haarwechsel über 234 Bilder unverändert. Geprüft wurden oberer Rahmen, Scheitel, Gesichtsmitte und beide Ohren. Relative Dreiecksflächen im untersuchten Netz zwischen 0,738 und 1,219. Gegenüber deaktiviertem Brauenzug maximal 8,94 px an den Brauen und 6,00 px an der Stirn bei jedem vierten Bild. Keine Messung des subjektiven Realismus.
- Standbild und Rücksprung bestanden. Bei allen 30 Proben 167/167 M/B/P-Verschlüsse und 126/126 F/W-Kontakte. CTC 86/113, mit 180 ms Zeitversatz 14/113. Ein Blickwechsel änderte bei geschlossenen Lidern in der isolierten Prüfung beidseitig null Pixel. Piper-Langtext mit 2.024 Zeichen, 45 Teilen, 109,60 s und 315 geprüften Verschlüssen ohne Leck. Unterbrechen, Ersetzen und vier Layoutbreiten bestanden.
- Wiederholung mit `D:\Projekte\mundstuhl\tests\ghul-nahaufnahme.mjs` im isolierten Browser wie bei den bisherigen Mimiktests. MUNDSTUHL_NAH_VIDEO=1 exportiert auch `D:\Projekte\mundstuhl\ergebnis\vergleich\ghul-nahaufnahme.mp4` mit gemeinsamem Ton und sechs Sekunden Stille. Links die vorige Vorgabe, rechts die neue. Messwerte in `D:\Projekte\mundstuhl\docs\ghul-nahaufnahme.json`.

## Ghul · SCH, Qwen und Sprechatmung

[Vergleich mit Qwen Ryan](http://127.0.0.1:8766/web/ghoul.html?live=1&sprechprobe=1&stelle=sch&stimme=ryan) öffnet eine vorhandene Aufnahme. „Anhören“ spielt das Archiv, „Neu sprechen“ erzeugt mit der oben gewählten Stimme eine neue Fassung. Der Versuch hat eine eigene Stimmenpräferenz. Neue Proben bleiben in der IndexedDB dieses Browserprofils und dieser Adresse. Die Projektproben sind in Mundstuhl versioniert.

### Stimmen und SCH

- Das Labor erzwang Piper, deaktivierte das Auswahlfeld und blendete es aus. Die Konversation besaß bereits neun lokale Stimmen von Qwen3-TTS 0,6B CustomVoice. Jetzt bietet auch das Labor diese Stimmen an. Aufnahmen behalten die Stimme beim erneuten Laden. Der lokale GPU-Dienst braucht beim Kaltstart mitunter über eine Minute.
- „SCH“ allein wurde zu „ess zeh hah“, „Sch“ von eSpeak ebenfalls buchstabiert. In „Schule, Fisch und Tisch“ liefert Piper drei ʃ. Für den einzelnen Laut verwenden beide Sprachwege im Live-Modus dasselbe 390-ms-Sample inklusive Ausklang aus dem stimmlosen Teil von „Schuhe“ in der älteren Thorsten-Probe. Die drei Marken halten die Mundform während eines einzigen Lauts. „S C H“ mit Leerzeichen bleibt getrennt.
- Bei neuen Piper-Aufnahmen mit „Deutlich“ und „High“ hebt ein 5-ms-Raster geräuschhafte Anteile um gemessene ʃ-Marken an. Die Obergrenze beträgt knapp 4 dB. Bei den A/B-Proben „Piper bisher“ und „Piper betont“ sind Tonbasis und Zeitmarken identisch. Pegeländerungen in 170-ms-Fenstern von 100 ms vor bis 70 ms nach den vier Marken betragen +0,82, +3,78, +0,55 und +1,78 dB. Außerhalb der lokalen Fenster unveränderte Samples. Das misst die akustische Änderung, keine Hörpräferenz.
- Satz „Sie sucht sieben Schuhe. Schöne Schiffe schwimmen im See.“ Bei Ryan geben Whisper Small und Turbo den ganzen Satz wieder. Bei Eric erkennt Small „Schäfer“ statt „Schiffe“, Turbo den ganzen Satz. Bei beiden Piper-Proben hören beide Modelle „in See“ statt „im See“. Das ist eine einzelne Stichprobe pro Qwen-Stimme. Die fünf neuen WAVs mit Zeitmarken liegen in `D:\Projekte\mundstuhl\ergebnis\vergleich`.
- Die vier ʃ-Zeitpunkte von Eric verschoben sich beim lokalen CTC-Abgleich gegenüber dem Stream um −9, +55, +513 und +737 ms. Bei Ryan um +61, +63, +83 und +147 ms. Die Projektproben verwenden den Abgleich. Die ursprünglichen Schätzungen stehen in liveMarks. CTC schätzt Buchstabenzeiten, die Zuordnung zur Lautschrift interpoliert innerhalb der Wörter. Das sind keine gemessenen Lippenkontakte.
- „Lippen am Ton ausrichten · Kopie“ ist für passende Qwen-Aufnahmen mit Lautspur bis 90 Sekunden und 500 Zeichen Sprechform verfügbar. Die ursprüngliche Fassung bleibt erhalten. Bei unterschiedlichen Wortzahlen, ungeeigneten Abschnittsgrenzen oder dauerhaft belegter GPU erfolgt kein Austausch der Zeitmarken. Ein laufender Stream verwendet weiter Schätzungen.

### Bewegung und Gegenproben

- Bei „Ghul · Wachsam“ treibt die PCM-Energie in 10-ms-Schritten einen gedämpften Atemverlauf. Die Nase folgt dem Einströmen, Hals und Oberkörper dem Füllstand, der Kopf folgt leicht. Im Leerlauf geht der Ghul in freie Atmung über. Ohne Haken bleibt der bisherige Rhythmus. Der Ton erhält keine zusätzlichen Atemgeräusche.
- Beim Prüfsignal lösten 100 ms Stille keinen Atemzug aus. In 500 ms Stille stieg der relative Modellwert von −0,282 auf +0,632. Nach einer Sekunde Ton sank er auf +0,080. Bei Ryan sank er im ersten Satz von +0,680 auf −0,064 und stieg in der Pause auf −0,006. Der Wert kann auch in langen, leisen Stellen ansteigen, die keine Atempausen sind.
- 30 bisherige Projektproben mit 167/167 M/B/P-Verschlüssen und 126/126 F/W-Kontakten am Ziel. Von 113 unabhängigen Zeitmarken trafen 86 einen Verschluss, bei 180 ms Zeitversatz 14. Bei Lidschluss beidseitig null veränderte Irispixel. Piper mit 2.024 Zeichen, 45 Teilen, 109,81 s, 316 geprüften Verschlüssen ohne Leck, Stopp und Ersetzen bestanden. Eric mit 638 Zeichen in 11 Anfragen, erste Wiedergabe nach 813 ms bei warmem Modell, 43,51 s Ton.
- Reproduktion über `D:\Projekte\mundstuhl\tests\ghul-sch.mjs` mit Node sowie `D:\Projekte\mundstuhl\tests\ghul-stimme.mjs` im isolierten Browser. Der Schalter --sch bei `D:\Projekte\mundstuhl\tests\sprechproben-ton.py` beschränkt die Whisper-Prüfung auf die vier neuen Sätze. Die Buchstabenzeiten stammen aus dem lokalen deutschen Wav2Vec2-Modell. Messwerte in `D:\Projekte\mundstuhl\docs\ghul-stimme.json`.
- Ein Durchlauf mit neu erzeugter Ryan-Aufnahme, lokalem Tonabgleich, unabhängiger Kopie und Wiedergabe des Originals nach Neuladen gelang. Beim zusätzlichen Samplevergleich war der Dienst durch weitere Qwen-Anfragen belegt (HTTP 409). Bei Dauerlast bleibt der Abgleich nach begrenztem Warten verfügbar und das Original erhalten. Den erweiterten Vergleich deshalb separat mit der archivierten Ryan-Aufnahme, den vorberechneten CTC-Marken und einer simulierten 409-Antwort geprüft. Der zweite Versuch gelang. Nach Neuladen waren die beiden Tonspuren samplegenau identisch. Die Live-Messdatei enthält den ersten erfolgreichen Lauf.

## Satzregie und Überzeichnung des Ghuls

[Standbild bei „Wirklich?“](http://127.0.0.1:8766/web/ghoul.html?live=1&sprechprobe=1&stelle=regie) öffnen. Bei Satz 2 etwa „Wütend“ wählen und auf „Auto“ zurückstellen. Bei gleichem Wortlaut bleiben Ton und Position erhalten. Für einen geänderten Wortlaut „Neu sprechen“ wählen. Damit wird im Sprechlabor auch die Satzregie als eigene Aufnahme im Browser gespeichert.

- Pro Satz oder Zeile eine Entscheidung aus zehn Stimmungen und Ruhe. Deutsche Signalwörter, einige Verneinungen, Fragezeichen und Emojis liefern lokale Vorschläge. Ironie und gemischte Gefühle sind unsicher. Der globale Modus „Automatisch · Text“ lässt die Satzregie wirken. Eine feste globale Mimik übersteuert sie.
- Schreibweise am Satzanfang etwa [wütend] Jetzt hör mir zu! Die Erkennung entfernt bekannte Anweisungen vor der Sprachnormalisierung. Andere Klammertexte können gesprochen werden. Qwen nutzt weiter geschätzte Wortzeiten. Die Anweisungen verändern die Gesichtsanimation. Die Stimme erhält keine Emotionssteuerung.
- „Überzeichnung“ verstärkt getrennt den inneren und äußeren Brauenzug, die Stirnfalten und die Lidbewegung. 0 % behält die Grundmimik. 100 % ist die Voreinstellung. In der ersten Fassung streckte die Augenöffnung die Iris. Die neue Fassung verschiebt die Lidgrenzen im Shader. Bei „Wirklich? Wow“ löst sich der vorherige Ausdruck vor dem zweiten Höhepunkt. Beim „Wow“ erreicht der zusätzliche Öffnungswert jetzt 6 statt rechnerisch 3,32 Porträtpixel. Das ist ein Steuerwert.
- Geprüft mit Piper Thorsten und Qwen Ryan. Beide bekamen dieselben fünf Sätze ohne den Regietext. Misstrauen, Überraschung, Wut, Trauer und Freude in gleicher Reihenfolge. Die Piper-Probe behielt die Anweisung nach erneutem Laden. Bei 160 % und allen zehn Stimmungen blieben bei vollständig geschlossenen Lidern im Testfeld null geänderte Irispixel. Über 30 Projektproben 167 M/B/P-Verschlüsse und 126 F/W-Kontakte. Unabhängige Zeitmarken 86/113, um 180 ms versetzt 14/113.
- Der Griff unter dem Textfeld änderte die Höhe bei 390 Pixeln Fensterbreite von 84 auf 144 und 70 Pixel, bei 1344 von 132 auf 192 und 118. Konversation bei 320, 390, 768 und 1440 Pixeln bestanden. 2024 Zeichen, 45 Teile, 109,14 Sekunden, 318 Verschlüsse ohne Leck, Stopp und Ersetzen bestanden.
- Vergleichstafel unter `D:\Projekte\mundstuhl\ergebnis\vergleich\ghul-regie.png`, Vorversuch unter `D:\Projekte\mundstuhl\ergebnis\vergleich\ghul-regie-v1.png`. Videos mit identischem Ton pro Bildpaar, links 0 %, rechts 100 %. Piper in `D:\Projekte\mundstuhl\ergebnis\vergleich\ghul-emotionsregie.mp4`, Ryan in `D:\Projekte\mundstuhl\ergebnis\vergleich\ghul-emotionsregie-ryan.mp4`. Frühere Übergänge in Commit 815fa1f. Beide Endfassungen mit FFmpeg vollständig dekodiert.
- Messwerte in `D:\Projekte\mundstuhl\docs\ghul-regie.json`. Browserprüfung über `D:\Projekte\mundstuhl\tests\ghul-regie.mjs` mit MUNDSTUHL_REGIE_QWEN=1 und MUNDSTUHL_REGIE_VIDEO=1. Neue Synthesen können andere Dauern ergeben.

## Kurze Reaktionen des Ghuls

[Beispiel mit elf Ausrufen](http://127.0.0.1:8766/web/ghoul.html?live=1&sprechprobe=1&stelle=reaktionen) öffnen und „Neu sprechen“ drücken. In den Sprechproben setzt „Na gut …“ den Beispieltext wieder ein. „Zum Akzent“ springt in einer fertigen Aufnahme zur nächsten Reaktion. Bei einer festen Mimik zeigt die Zusammenfassung die globale Wahl an. Die Haltung wirkt auch bei 0:00.

- „Na gut.“ spielt erst einen Seitenblick mit angehobener Braue, dann einen kleinen Kopfsenker mit gegenläufigem Zug der Mundwinkel. „Na gut?“ ist als misstrauische Rückfrage inszeniert. „Na gut, dann freue ich mich.“ wechselt innerhalb desselben Satzes die Haltung. „[widerwillig]“ erzwingt sie. Die lokalen Textregeln sind eine Interpretation, besonders bei Ironie. Die Stimme bleibt unabhängig.
- Überzeichnung steuert zusätzlich beide Mundwinkel, Breite, Lippenkompression und Wangen. Staunen verstärkt eine vorhandene Öffnung. In der ersten Fassung wirkten einige offene Münder dreieckig. Deshalb senkt der Ghul die Winkel bei großem Spalt weniger stark. Erste Tafel in `D:\Projekte\mundstuhl\ergebnis\vergleich\ghul-reaktionen.png`, zweite in `D:\Projekte\mundstuhl\ergebnis\vergleich\ghul-kurzreaktionen.png`.
- Für den direkten Vergleich in `D:\Projekte\mundstuhl\ergebnis\vergleich\ghul-kurzreaktionen.mp4` sprechen beide Seiten mit demselben Piper-Ton. Links Grundmimik mit 0 %, rechts 100 %. 231 Bilder bei 25 Hz, komplett mit Ton dekodiert. Beim einzelnen „Na gut.“ lag der Akzent bei 394 ms von 546 ms. Die beiden Werte 4 und −12 in `D:\Projekte\mundstuhl\docs\ghul-kurzreaktionen.json` sind Steuerwerte des linken Mundwinkels vor der Gewebebegrenzung.
- `D:\Projekte\mundstuhl\tests\ghul-reaktionen.mjs` prüft die Beispielszene und drei separate Eingaben. Bei 160 % Überzeichnung und Nachlauf traf jede der elf fest gewählten Haltungen auf zwei Kontaktproben jeweils 15 Verschlüsse und 7 Zahnkontakte. Der Videoexport wird mit MUNDSTUHL_REAKTION_VIDEO=1 zugeschaltet.
- `D:\Projekte\mundstuhl\tests\ghul-regie.mjs` mit MUNDSTUHL_REGIE_QWEN=1 und MUNDSTUHL_REGIE_NAME=ghul-regie-kurzreaktionen. Fünf Regiesätze mit Piper und Ryan, keine sichtbare Irisbewegung bei geschlossenen Lidern in allen elf Stimmungen. 30 Projektproben mit 167 M/B/P-Verschlüssen und 126 F/W-Kontakten. Schätzmarken 86/113, verschoben 14/113. Messwerte in `D:\Projekte\mundstuhl\docs\ghul-regie-kurzreaktionen.json`. Diese Prüfungen messen keine emotionale Glaubwürdigkeit.
- Ryan mit MUNDSTUHL_REAKTION_QWEN=1 und MUNDSTUHL_REAKTION_NAME=ghul-kurzreaktionen-ryan. Alle elf Wechsel und drei Einzelproben bestanden. Der Akzent für „Na gut.“ lag bei 334 ms von 1.040 ms. Die Wortzeiten sind bei Qwen geschätzt. `D:\Projekte\mundstuhl\ergebnis\vergleich\ghul-kurzreaktionen-ryan.mp4` vollständig dekodiert, 266 Bilder bei 25 Hz. Daten in `D:\Projekte\mundstuhl\docs\ghul-kurzreaktionen-ryan.json`.

## Ghul in Nahaufnahme und Kontext

[Zwei Szenen mit identischem Lob](http://127.0.0.1:8766/web/ghoul.html?live=1&sprechprobe=1&stelle=kontext) mit „Neu sprechen“ abspielen. Unter „Emotionen“ schaltet „Zusammenhang auswerten“ zwischen Textregeln und lokaler Analyse um. „Mimik“ muss auf „Automatisch · Text“ stehen. „Lederjacke“ bei „Ghul · Wachsam“ separat umschalten.

- WebGL wählt das Mundmaterial pro Dreieck. Bei schmalen Öffnungen reduziert der Kontaktschatten die Zahnhelligkeit anhand der projizierten Spaltbreite. Gegenprobe mit außerhalb des Munds verschobenen Zahnprojektionen bei Spalt 0, 0,2, 0,5 und 1 ohne sichtbare Änderung. Bei 6 und 19 änderten sich 614 und 2136 Pixel. Schwelle jeweils mehr als vier Stufen im Rotkanal.
- Ein gemeinsamer sichtbarer Bereich begrenzt die Iris zwischen beiden Lidkanten. Bei 21 Schließgraden fiel die Zahl der Pixel mit sichtbarer Blickbewegung von 1868 auf 0, bei jeder Stufe weniger. Bei maximaler Überzeichnung blieben die geschlossenen Lider bei allen elf Stimmungen dicht. Keine Garantie für beliebige Anker oder Zoomstufen.
- Schulter, Lederteil, Ärmel und Kragen werden in der Körpertextur um eigene Drehpunkte geführt. Die Posen folgen der Bewegung mit bis zu 390 ms Vorgeschichte. Weiche Übergänge an Nähten, lokale Lichtänderung und Schatten. Das Porträt enthält keine verdeckte Rückseite. 32 Zeitpunkte der Ruheatmung mit und ohne Jackenbewegung. Änderungen beidseitig, keine oberhalb Bildzeile 535 oder in den geprüften Randstreifen. Dasselbe Bild nach Zeitsprung.
- Bildproben in `D:\Projekte\mundstuhl\ergebnis\vergleich\ghul-uebergaenge-vorher.png` und `D:\Projekte\mundstuhl\ergebnis\vergleich\ghul-uebergaenge.png`. Messung über `D:\Projekte\mundstuhl\tests\ghul-uebergaenge.mjs` in `D:\Projekte\mundstuhl\docs\ghul-uebergaenge.json`. Die erste Zeile zeigt die feste Haltung „Bedrohlich“, danach folgen isolierte Testposen.
- Nach 720 ms Eingabepause oder beim Abschicken wertet der Browser die Szene mit Ollama und qwen3:4b auf dem Browserrechner aus. Die Stimme bleibt unabhängig. Eine Leerzeile trennt Szenen. Bis zu acht Einheiten pro Anfrage, bei längeren Szenen mit Nachbarsätzen. Im Test 1,55 s mit warmem Modell. Bei fehlendem Modell, ungültiger Antwort oder Zeitlimit von 22 s greift die bisherige Regie mit dem Hinweis „Ersatzregeln“. Manuelle Regie hat Vorrang. Ausbleibende und verspätete Antworten wurden simuliert.
- Dasselbe Lob nach Datenverlust und Rettung ergab mit den Regeln zweimal Freude, mit Kontext Spott und Freude. Bei durchgehendem Absatz hat ein Vorversuch beide Reaktionen als Spott gelesen. Auch das Wasserbeispiel war zuerst inkonsistent. Vor einem unklaren Wechsel aus Angst oder Trauer prüft das Modell jetzt gesondert, ob die Situation anhält. „Das Wasser steigt. Die Tür geht nicht mehr auf.“ bleibt ängstlich. „Aber das Boot hat uns erreicht“ ergibt einen Wechsel. Kleine Stichprobe, keine allgemeine Erkennungsquote.
- Vergleich mit einer Piper-Tonspur in `D:\Projekte\mundstuhl\ergebnis\vergleich\ghul-kontext.mp4`. Links Textregeln und bisherige Jacke, rechts Kontext und neue Jacke. 275 Bilder bei 25 Hz einschließlich zwei Sekunden Nachlauf, mit Ton dekodiert. Videoexport über `D:\Projekte\mundstuhl\tests\ghul-kontext.mjs` mit MUNDSTUHL_KONTEXT_VIDEO=1. Exportmessung vor der Zusatzprüfung in `D:\Projekte\mundstuhl\docs\ghul-kontext.json`, Schlussprüfung mit identischen vier Haltungen in `D:\Projekte\mundstuhl\docs\ghul-kontext-pruefung.json`.
- Regietest mit MUNDSTUHL_REGIE_NAME=ghul-kontext-regie und Vordergrundtab. Textfeld bei 390 und 1344 Pixeln, stumme Anweisung, manuelle Wahl, Speichern und Wiederabspielen bestanden. `D:\Projekte\mundstuhl\docs\ghul-kontext-regie.json`. 30 Proben mit 167 M/B/P-Verschlüssen und 126 F/W-Kontakten. Schätzmarken 86/113, verschoben 14/113.

## Ghul · Wortzeiten im Glatthaut-Monolog

Am 26.12.2026 mit 1.913 Zeichen und 307 Wörtern bei zusammengezählten Bindestrichkomposita geprüft. Zwei neue Aufnahmen, keine Rekonstruktion einer früheren Wiedergabe. Zwischen den Commits 13268df und 13afee4 änderten sich die Regie und die Mundverformung. Die Qwen-Zeitberechnung blieb gleich. Thorsten liefert interne Dauern. Im Direktstream schätzt Mundstuhl für Qwen die Laute und korrigiert an Pausen. Ein zusätzliches Ausatmen vor einem Satz kann diese Zuordnung weit verschieben.

### Messung am gleichen Ton

Whisper Small erhielt die jeweilige WAV-Datei ohne Text. Verglichen wird die Mitte zwischen erster und letzter Lautmarke mit der Mitte des erkannten Wortintervalls. Längste gemeinsame Wortfolge nach Vereinheitlichung von Schreibweise und Satzzeichen. Wörter ohne Entsprechung fallen heraus. CTC ist Teil der Korrektur und dient hier nicht als unabhängige Referenz.

| Spur | Gleiche Wörter | Median absolut | 90. Perzentil | Über 150 ms |
| --- | ---: | ---: | ---: | ---: |
| Ryan im Direktstream | 291 | 97 ms | 311 ms | 101 |
| Dieselbe Aufnahme mit CTC | 291 | 51 ms | 113 ms | 12 |
| Thorsten mit Piper-Zeiten | 265 | 67 ms | 123 ms | 11 |

Die Ryan-Fassungen sind direkt vergleichbar. Die Stichproben der beiden Stimmen unterscheiden sich. Whisper ordnet mitunter eine Pause dem nächsten Wort zu. Bei „Die alte Anzeigetafel“ umfasst „Die“ laut Whisper 1,08 s mit einer Erkennungssicherheit von 0,17. Dort bleibt die größte Abweichung von 504 ms. Die Zahlen messen weder die exakte Lippenposition noch die Aussprachequalität.

- Erste Stelle „Tag Zeit“. Das Zischen wird in der Ryan-Wellenform um 7,06 s vom Vokal abgelöst, der bis etwa 7,34 s reicht. Größte Öffnung des gerenderten Lippennetzes bei 6,97 s zuvor und 7,14 s danach. Zweite Stelle „ganze Zeit“ mit Vokal etwa 19,50 bis 19,64 s und größter Öffnung bei 19,41 bzw. 19,53 s. Sichtprüfung in 10-ms-Schritten mit deaktivierter emotionaler Mimik. Vokalbereiche aus 20-ms-Fenstern mit Pegel und Energie der ersten Differenz, am Ton gegengehört.
- Vor „Was zum Teufel“ liegen zwei Atemgeräusche. Die geschätzte Mitte von „Was“ lag bei 76,258 s, nach Abgleich bei 79,157 s, bei Whisper bei 79,090 s. Vor dem ersten Wort eines abgeglichenen Abschnitts mit über 500 ms Vorlauf steuert ein gedämpfter Pegel eine kleine Öffnung im Druckmodus. Das ist keine Klassifikation von Atemgeräuschen. Die freie Bewegung endet 200 ms vor der ersten Lautmarke. Gemessene Spalte von 8,60 und 6,43 px, dazwischen 0,02 px.
- Im Sprachlabor und in der Konversation wird bei Qwen jeder Abschnitt vor der Wiedergabe am lokal erzeugten Ton ausgerichtet. Maximal 110 Zeichen pro Syntheseabschnitt. Die Modellgrenzen gelten pro Anfrage. Bei Ausfall bleiben die Schätzzeiten für diesen Abschnitt aktiv. Die Oberfläche zeigt den Anteil abgeglichener Abschnitte. Ohne Haken startet der Direktstream. Alte Laboraufnahmen mit Abschnittstext und Lautpaaren lassen sich als Kopie korrigieren.
- Separater Browserlauf mit neu erzeugtem Ryan-Ton, 125,66 s, 24 von 24 Abschnitten abgeglichen. Der erste Abschnitt war nach 4,81 s aktiv. Die Messung beginnt unmittelbar vor der Synthese und enthält keine vorherige Szenenanalyse. Die Aufnahme wurde komplett berechnet, während der Wiedergabe bei 82,39 s angehalten und aus der lokalen Datenbank erneut geladen. Samples und Lautzeiten stimmten überein.
- Kopie des 123,92 s langen Direktstreams bei identischen Samples und intaktem Original. Beide „Zeit“-Links springen mit 500 ms Vorlauf. Abbruch während des Abgleichs und Fehler 422 simuliert. Layout bei 390 und 1.344 px. Piper-Langtest über 2.024 Zeichen mit 316 Verschlüssen ohne Leck. Bei den 30 bisherigen Proben blieben 167 Verschlüsse, 126 Zahnkontakte und 86 von 113 geschätzten Kontaktzeiten erhalten.

### Material und Wiederholung

- Text in `D:\Projekte\mundstuhl\tests\glatthaut.txt`. Einmaliger Browserexport mit MUNDSTUHL_MONOLOG=1 über `D:\Projekte\mundstuhl\tests\sprechproben-export.mjs`. Archivierte Ausgangsfassungen unter `D:\Projekte\mundstuhl\ergebnis\vergleich\ghul-glatthaut-ryan.wav` und `D:\Projekte\mundstuhl\ergebnis\vergleich\ghul-glatthaut-thorsten.wav`, jeweils mit gleichnamigen JSON-Daten.
- `D:\Projekte\mundstuhl\tests\glatthaut-asr.py` mit der Whisper-Umgebung ausführen, für --ctc mit der Qwen-Umgebung. `D:\Projekte\mundstuhl\tests\glatthaut-zeiten.mjs` wertet die unveränderten Aufnahmen und Zeitmarken mit Node aus. Ergebnisse je Wort in `D:\Projekte\mundstuhl\docs\ghul-wortzeiten.json`.
- Browserprüfungen in `D:\Projekte\mundstuhl\tests\glatthaut-live.mjs`, `D:\Projekte\mundstuhl\tests\glatthaut-kopie.mjs` und `D:\Projekte\mundstuhl\tests\glatthaut-mund.mjs`. Letztere mit MUNDSTUHL_VIDEO=1 für `D:\Projekte\mundstuhl\ergebnis\vergleich\ghul-wortzeiten.mp4`. Drei Ausschnitte mit identischem Ton, links ursprüngliche Schätzung und rechts Tonabgleich. 388 Bilder bei 25 Hz, 15,52 Sekunden. Netzwerte in `D:\Projekte\mundstuhl\docs\ghul-zeit-mund.json`.

## 26.12.2026 · Ghul – Schleier bei Blickbewegungen

Im eingebauten Porträt wanderte beim Blick nach unten der fotografierte Oberlidschatten durch die Iris. Beim seitlichen Blick blieb eine verwaschene Fläche zurück. Das neue Auge nutzt den freien unteren Irisring als Farbvorlage, zeichnet die Pupille separat und führt einen einzelnen Hornhautreflex mit. Der Schatten folgt der Lidkante. Individuelle Bildplatten und andere Figuren behalten den allgemeinen Fotomodus.

- `D:\Projekte\mundstuhl\tests\ghul-augen.mjs` vergleicht beide Verfahren bei identischer Pose. Beim Blick nach unten fällt die mittlere gewichtete RGB-Helligkeit über zwölf Bildpunkte je Auge von Zeile 389 bis 392 früher um 36 bzw. 34 Stufen, jetzt um 1 bzw. 5. Die Probe erfasst den lokalen Streifen, keine allgemeine Bildschärfe.
- `D:\Projekte\mundstuhl\ergebnis\vergleich\ghul-augen-vorher.png` und `D:\Projekte\mundstuhl\ergebnis\vergleich\ghul-augen.png` zeigen oben das Original, dann Mitte, links, rechts, oben, unten und drei Lidstellungen. Die verdeckte Iris ist aus der sichtbaren Hälfte ergänzt. Bei extremer Vergrößerung begrenzt das Foto die Details.
- `D:\Projekte\mundstuhl\tests\ghul-uebergaenge.mjs` mit MUNDSTUHL_ALT=-augen. Über 21 Lidstellungen sinkt die Zahl veränderter Pixel beim Blickwechsel von 2037 auf 0.
- `D:\Projekte\mundstuhl\tests\ghul-regie.mjs` mit MUNDSTUHL_REGIE_NAME=ghul-regie-augen. Alle elf Haltungen bei 160 Prozent mit geschlossenem Lid ohne sichtbare Blickänderung. Bei den 30 Kontaktproben bleiben 167 Lippenverschlüsse und 126 Zahnkontakte erhalten. `D:\Projekte\mundstuhl\tests\anker-augen.mjs` bestand bei Ghul und Nora.

## Freisprechen mit der gewählten Figur

`D:\Projekte\mundstuhl\tests\freisprechen.mjs` speist in einem eigenen Tab gesprochene Piper-Fragen über ein virtuelles Mikrofon ein. Der Worklet liefert 512 PCM16-Samples bei 16 kHz. Die Lautsprecherausgabe geht stumm durch einen Analyser. Parakeet, Silero, Smart Turn, Qwen3 4B und die beiden Ausgabestimmen liefen lokal. Das reale Raumverhalten bleibt offen.

Die Messung beginnt am letzten Eingangssample über 0,01 Amplitude und endet am ersten beobachteten Ausgangspegel über 0,004. Die Werte enthalten die Pausenerkennung. Audiohardware, Erlaubnisdialog und erstmaliges Laden der Modelle sind nicht enthalten. Die drei Spalten entsprechen Vorstellung, Namensfrage und einem Einwurf während der Antwort.

| Durchlauf | Vorstellung | Rückfrage | Einwurf |
|---|---:|---:|---:|
| Aiden mit vollständigem Abgleich vor dem Sprechen, warm | 3571 ms | 4232 ms | 4246 ms |
| Aiden mit laufendem Abgleich, warm | 1228 ms | 1532 ms | 1785 ms |
| Aiden mit laufendem Abgleich, Wiederholung | 1699 ms | 1776 ms | 1967 ms |
| Thorsten mit Lautdauern, warm | 1480 ms | 1110 ms | 1550 ms |

Die Antworten variieren. Die Messreihe erlaubt keine feste Latenzzusage. Beim ersten Versuch mit kaltem Abgleich brach der Test nach 17 Sekunden ohne Audio ab. Im Gespräch startet Qwen jetzt mit geschätzten Zeiten. Für Abschnitte mit mindestens 200 ms Restzeit versucht der Player den Abgleich mit 600 ms Zeitbudget. Bereits gezeigte Lautziele bleiben stehen. Ist die GPU belegt, bleibt die Schätzung. Die archivierten Sprechproben verwenden weiter den bisherigen vollständigen Abgleich.

Silero erkennt den Beginn nach vier Sprachblöcken. Parakeet liefert Zwischenstände und nach 160 ms Pause einen Entwurf. Nach etwa 416 oder 1248 ms Stille gibt Smart Turn die Wiedergabe frei. Nach spätestens 24 Sekunden zusammenhängendem Eingang wird ein Abschnitt abgeschlossen. Ein noch ungesprochener Beitrag kann mit der Fortsetzung zusammengeführt werden. Der Text der ersten automatischen Mitschrift war gelegentlich falsch. Beide Stimmen beantworteten die Namensfrage mit „Martin“. Freie Modellausgabe lieferte im ersten Versuch englische Kommentare. Die Synthese übernimmt jetzt nur vollständige Satzfelder aus dem strukturierten Antwortstrom.

Geprüft wurden alle drei Figuren in der Auswahl, 1440, 390 und 320 Pixel Fensterbreite, Entwurf und Aufnahme nach Rückkehr, Abbruch beim Einwurf, Mikrofon aus per Taste und Esc, verspätete Freigabe bei simuliertem Tabwechsel sowie verweigerter Zugriff. Die bisherige Prüfung über 30 Proben traf 167 von 167 geplanten Verschlüssen und 86 von 113 unabhängigen Marken. Der 2024-Zeichen-Test lieferte 45 Abschnitte und 317 geprüfte Verschlüsse ohne Spalt.

- `D:\Projekte\mundstuhl\ergebnis\vergleich\ghul-figurenauswahl.png` zeigt den Einstieg.
- `D:\Projekte\mundstuhl\ergebnis\vergleich\ghul-freisprechen.png` zeigt das Gespräch.

### Mikrofonwahl und Gegenprobe mit einem stummen Kanal

Im Browser lieferte eine virtuelle Stereoquelle mit 48 kHz und einem Prüfton ausschließlich rechts vor der Korrektur 69 stumme Blöcke, obwohl der Gesprächsdienst bereit war. Nach der Korrektur erreichte derselbe Versuch einen Spitzenwert von 32.766 in 69 Blöcken. Pro 32 ms verwendet Mundstuhl den Kanal mit der höchsten Signalenergie. Bei mehreren gleichzeitig besprochenen Eingängen kann dieser wechseln. Die Pegelanzeige folgt den tatsächlich gesendeten Samples.

`D:\Projekte\mundstuhl\tests\freisprechen.mjs` beginnt mit einem stummen Standardgerät. Nach dem Hinweis wechselt der Test auf die rechte Spur, stellt Martin vor, wechselt zweimal den Eingang, fragt nach dem Namen und unterbricht die Antwort. In der ersten vollständigen Messung lieferte Thorsten nach 1.896, 1.020 und 1.525 ms Antwortton, Aiden nach 1.421, 1.417 und 2.063 ms. Beide nannten Martin. Messpunkte wie oben, Ausgabe vor dem Lautsprecher abgegriffen.

Bei einem verschwundenen oder belegten gespeicherten Gerät versucht der Browser einmal den Standard. Bei verweigerter Freigabe endet der Versuch. Die Prüfungen verwenden virtuelle Eingänge. Welches Signal am realen Mikrofon im betroffenen Tab anlag, lässt sich daraus nicht ableiten.

### Rost im Freisprechmodus

Der Browser hat beim Übergang vom Zuhören zum Sprechen die Atemstellung verworfen, mehrere Bilder synchron gezeichnet und die Zufallsfolge für Blick und Kopf aus dem wachsenden Antworttext abgeleitet. Jetzt gilt die letzte gezeigte Pose als Anfangswert. Der erste Satz bleibt die Grundlage für den Blick. Beim Abbruch klingt die Stimme über 12 ms aus.

Für die Vergleichsreihe verwendet `D:\Projekte\mundstuhl\tests\redefluss.mjs` ein simuliertes Gespräch mit derselben dreiteiligen Antwort. Der Test misst die Änderung des Atemwerts und den euklidischen Abstand der drei Kopfwinkel zwischen benachbarten Bildern über die ersten vier Zeichenvorgänge. Der Bildabstand misst Renderaufrufe im Browser, nicht die tatsächliche Bildausgabe am Bildschirm. Die Tonprüfung vergleicht Startzeiten und Dauern aufeinanderfolgender Web-Audio-Quellen. Stille in den Samples zählt nicht als Lücke.

Im Ausgangszustand hatte Aiden bei der ersten Messung Lücken von 25, 51 und 42 ms, bei der zweiten 22 ms. Die maximale Änderung des Atemwerts am Anfang betrug 1,41 bzw. 1,40. Bei Thorsten lag sie bei 1,27 ohne Lücke im Ton. Die erste Korrektur mit 480 ms Vorrat bestand die kurze Probe, im längeren Mikrofontest brach der Puffer mehrfach ein, einmal um 1.160 ms. Das vollständige Vorladen der Antwort vermied diese Lücken, verzögerte den ersten Ton aber einmal um 18,9 Sekunden.

Qwen schätzt deshalb aus zwei Lieferintervallen das Verhältnis von Rechenzeit zu erzeugter Tondauer. Bei gutem Durchsatz reichen mindestens 600 ms Ton nach drei Paketen, sonst wächst die Reserve mit dem Rückstand. Ist die Antwort vorher fertig, kann sie direkt starten. Im Gespräch hat bei knapper Reserve das nächste Stück Sprache Vorrang vor dem nachträglichen Lautabgleich. Die normalen Sprechproben behalten ihr Verfahren.

| Feste Antwort mit drei Sätzen | Tonblöcke | Lücken über 1 ms | Max. Atemänderung am Start | Max. Winkeländerung am Start | Größter Bildabstand |
|---|---:|---:|---:|---:|---:|
| Aiden | 22 | 0 | 0,106 | 0,034° | 34,6 ms |
| Thorsten | 3 | 0 | 0,110 | 0,021° | 37,7 ms |
| Simulierter Engpass | 15 | 0 | 0,017 | 0,020° | 33,6 ms |

Beim Engpass mit `MUNDSTUHL_LANGSAM=1` trifft alle 260 ms ein Testblock für 200 ms ein. Erst nach allen 15 Paketen begann die Wiedergabe. Bei der echten Aiden-Probe blieben zwei der drei Abschnitte mit nachträglichem Lautabgleich, einer lief mit geschätzten Paarzeiten.

Die Mikrofonprobe in `D:\Projekte\mundstuhl\tests\freisprechen.mjs` misst den ersten Ton nach der Eingabe am Ausgang des Kompressors. Die Wiedergabe ist im Test stummgeschaltet. Das virtuelle Mikrofon liefert Sprache rechts. Der Ablauf umfasst Vorstellung, Gerätewechsel, Namensfrage, Unterbrechung und einen Erzählwunsch. Die Messwerte stammen aus einzelnen lokalen Durchläufen.

- Aiden brauchte 1.737, 2.215 und 1.586 ms. In einem weiteren Durchlauf waren es 2.377, 2.103 und 5.514 ms. Die Texte und Rechenlast unterschieden sich.
- Thorsten brauchte 1.215, 1.403 und 883 ms.
- In den abschließenden sechs Antworten gab es keine gemessenen Lücken über 1 ms. Beide Stimmen nannten Martin, stoppten beim Einwurf und erzählten nach „Ey, unterbrich mich nicht, Glatthaut!“ die Geschichte vom Parkautomaten. Zwei aufeinanderfolgende Einwürfe, eine zurückgenommene Mitschrift und eine leere Erkennung wurden zusätzlich mit kontrollierten Sprecherwechseln geprüft.
- Die 30 archivierten Proben behielten 167 geplante Verschlüsse und 86 von 113 unabhängigen Zeitmarken. Speichern und Wiederabspielen der Browserprobe bestanden.

Rost hat fünf geschriebene Erinnerungen und sechs wechselnde Konter. Freie Fragen beantwortet weiter das lokale Sprachmodell. Es hat in mehreren Versuchen grammatisch oder inhaltlich schwache Geschichten geliefert. Deshalb haben offene Erzählwünsche zu Bunker und Wüste eigene Szenen mit festgelegter Mimik. Bekannte Varianten der Erkennung wie „Erzählen wir“ werden dabei berücksichtigt. Die Konter gelten nur bei einem Einwurf während laufender Ausgabe nach mindestens 140 ms. Ein vorläufiges Transkript schaltet den nächsten Spruch nicht frei.

Die Prüfung erfasst weder Raumhall noch Rückkopplungen am echten Mikrofon. Fällt die Liefergeschwindigkeit erst nach Wiedergabebeginn stark ab, können weiterhin Lücken entstehen.

## Ghul-Frau und Fiete Funk auf dem Stand des Ghuls (28.12.2026)

Die Ghul-Frau lief mit einem Porträt, das zeilenweise auf die Anker des Ghuls gezogen war. Ihre Augen lagen dadurch neben den Lidmasken, der Blick bewegte sich kaum und die Kulisse drehte sich mit dem Kopf.

- Jede Figur hat ein eigenes Netz im Maßstab ihres Porträts (Ghul-Frau 1,29, Fiete 1,60). Muskelzüge, Kiefer und Lippenphysik rechnen weiter im Rigraum des Ghuls.
- Kulisse, Körper und Kopf sind getrennte Ebenen mit Haarmaske. Fietes Rollkragen liegt vor dem Kinn.
- Augenmaß, Irisgröße, Lidfalte, Zahnform, Haaransatz, freie Strähnen und Kieferzug stehen je Figur in `web/figuren.js`.
- `tests/figuren.mjs` prüft alle drei gleich: 18 von 18 M-, B- und P-Verschlüssen, keine Irisbewegung bei geschlossenem Lid, keine Bewegung der Kulisse, starre Zahnreihen.
- Der Ghul ist in acht festen Haltungen pixelgleich mit dem Stand vor dem Umbau.
- Geschlossene Lider zeigten gedehnte Fotofalten. Jetzt bleibt die Lidfalte stehen, die Lidhaut darunter entsteht aus gemitteltem Farbton und unverzerrten Poren (`pores` je Figur). Der Ghul ist dabei in sechs Lidstellungen pixelgleich geblieben.
- `tests/figuren-mimik.mjs` zeigt elf Stimmungen und sieben Grenzhaltungen je Figur. Der größte Hub je Stimmung liegt bei allen drei zwischen 14 und 28 Rigpixeln.

Grenzen: `ghul-kontakt.mjs` und `bildrig.mjs` schlagen auch ohne diese Änderungen fehl. `ghul-mimik.mjs` findet einen zusätzlichen Spott-Akzent, mit altem und neuem Lid gleich. Stimme und Persönlichkeit der beiden Figuren sind nicht auf Rosts Umfang ausgebaut. Bei Drehungen weit über den Sprechbewegungen fehlen weiterhin Seitenflächen.

## Overall, Strähnen und Gesprächscharakter (28.12.2026)

Die Ghul-Frau trug die Verformung und Glanzwechsel der Lederjacke. Ihr Overall nutzt jetzt eine gemeinsame Schulterachse, mit Nachlauf an Ärmeln und Kragenspitzen. Der linke Flicken sitzt am Ärmel, die 13 auf einer zusammenhängenden Stoffbahn. Die Körperplatte bleibt eine einzelne Fotoebene.

Gegenprobe „Frage und Pause“ mit 159 Bildern bei 25 Hz inklusive drei Sekunden Nachlauf. Der Film `D:\Projekte\mundstuhl\ergebnis\vergleich\ghulfrau-stoff-haar.mp4` zeigt links den Ausgangsstand und rechts die neue Fassung mit derselben Tonspur. Die Einzelfilme tragen die Endungen „vorher“, „overall“ (Zwischenstand) und „neu“.

`D:\Projekte\mundstuhl\tests\ghulfrau-stoff.py` verfolgt pro Ausschnitt bis zu 18 markante Punkte ab Bild null mittels Lucas-Kanade. Maximale absolute Änderung der paarweisen Punktabstände in Pixeln, einschließlich Kompressions- und Messfehlern.

| Ausschnitt | Vorher | Neu |
|---|---:|---:|
| Flicken links | 7,86 | 0,41 |
| Kragen links | 9,92 | 0,70 |
| Kragen rechts | 8,35 | 0,75 |
| Reißverschluss | 0,89 | 0,30 |
| Aufdruck | 0,20 | 0,37 |
| Ärmel rechts | 0,78 | 0,79 |

Die beiden Kragenspitzenbereiche heben und senken sich weiterhin um 6,07 und 7,52 px. Am Aufdruck lag der erste Versuch bei 1,20 px Abstandsänderung. Kleinere Abstandsänderungen sind ein Indiz für Formtreue, kein Beweis für natürlich wirkende Bewegung.

34 Leitkurven folgen den fotografierten roten Locken. `D:\Projekte\mundstuhl\tests\ghulfrau-stoff.mjs` vergleicht dieselben Netzpunkte bei starren und feinen Haaren. Die stärkste zusätzliche Bewegung betrug am Scheitel 6,94 px, links 7,46, rechts 7,90, im inneren Haarbereich 4,33 und unten links 6,92. Im geprüften Gesichtsrechteck blieb sie bei null, vor der Eingrenzung bei 5,10 px. Die Haarbewegung ist bei erneutem Anfahren desselben Zeitpunkts reproduzierbar. Dreiecksflächenverhältnisse zwischen 0,64 und 1,40. Keine Einzelhaarkollisionen.

Im Browser bestanden der Menüwechsel und die Wiedergabe beider neuen Figuren. Bei Ghul, Ghul-Frau und Fiete jeweils 18/18 Verschlüsse und keine Irisbewegung bei geschlossenen Lidern.

Der Gesprächscharakter gilt für den Mikrofonmodus. Die vier Satzgrenzen sind 1, 2, 4 und 6. Qwen kann kürzer antworten. Die Vorgabe für einzelne Satzlängen ist weich. Der Browser speichert Rolle und Länge pro Figur lokal. Eigene Rollen ersetzen bei Rost auch die fest hinterlegten Geschichten, Beispiele und Konter. Ein leeres Feld verwendet die Standardrolle. Der Sprechtext, die akustische Stimme und die Mimik bleiben separat einstellbar.

`D:\Projekte\mundstuhl\tests\gespraechscharakter.mjs` prüft die an Qwen3 4B übergebene Rolle und Satzgrenze, echte Antworten, Neuladen, Figurenwechsel, Zurücksetzen und 320 bis 1.344 px Breite. Die Testmechanikerin antwortete auf dieselbe Bitte in der knappen Einstellung mit einem Satz, in der erzählerischen in zwei Läufen mit sechs bzw. vier. Der Prompt steuert die Rolle, garantiert aber weder Grammatik noch eine schlüssige Erzählung. Der separate Freisprechtest mit virtuellem Mikrofon und Thorsten bestand einschließlich Namensrückfrage und Unterbrechung.

## Antwortmodelle und Rollentreue am 30.12.2026

Der [OpenRouter-Katalog](https://openrouter.ai/api/v1/models) und die jeweiligen Endpunkte führten `google/gemma-4-31b-it:free` und `google/gemma-4-26b-a4b-it:free` mit Preis null für Eingabe und Ausgabe und mit JSON-Modus. Feste Modelle erleichtern den Vergleich derselben Rolle. [OpenRouter Free](https://openrouter.ai/openrouter/free) kann je Anfrage ein anderes Modell wählen. Im Test stand kein API-Schlüssel zur Verfügung. Latenz, Verfügbarkeit und Rollentreue der beiden Anbieterantworten bleiben offen.

`D:\Projekte\mundstuhl\tests\antwortvergleich.mjs` vergleicht lokal denselben Stromausfall und eine Rückfrage zum Geschenk der Schwester. Das Testgespräch nennt Jule und eine rote Thermoskanne. Beide Modelle erinnerten sich bei beiden Figuren an den Namen. Bei der Ghul-Frau lag die Zeit bis zum ersten vollständigen Textsatz zur Stromfrage im letzten Durchlauf bei 1,07 s mit Qwen3 4B und 2,57 s mit Qwen3 8B. Einzelmessung, ohne Tonausgabe. Unterschiedliche Ladezustände und wechselnder Wortlaut erlauben keine allgemeine Rangfolge.

| Fiete Funk | Antwort auf die Frage nach Namen und Verwendung des Geschenks |
| --- | --- |
| Qwen3 4B | Du bist Jule. Bei mir käme die Thermoskanne gut in die Kasse, um warmes Wasser für die Fischbrötchen zu haben. |
| Qwen3 8B | Du heißt Jule. Mit der Thermoskanne würde ich bestimmt einen Kaffee für den Hafenmeister machen. |

Beim Versuch mit zusätzlichen Beispieldialogen griff die Ghul-Frau einen Witz über ihre dritte Hand als vermeintliche Tatsache auf. Die Endfassung hält die Anweisung kurz und gibt bei eigenen Rollen keine fremden Beispieldialoge mit. Grammatik und logische Plausibilität bleiben auch bei 8B wechselhaft.

`D:\Projekte\mundstuhl\tests\antwortmodell.py` prüft am lokalen HTTP-Server mit simuliertem Anbieter die Herkunft der Anfrage, Modellbeschränkung, Preisgrenzen, Schlüsseltrennung, Streamfilter und Fehlercodes. `D:\Projekte\mundstuhl\tests\antwortmodell.mjs` prüft im Browser mit simulierten Antworten die Freigabe, Fragmente, Abbruch, Gratislimit, ungültige Ausgabe und verspäteten Ausfall. Zwei vorläufige Fassungen mit Sprechfortsetzung lösten vor dem bestätigten Ende keine externe Anfrage aus. Danach ging genau eine Anfrage an das Testdouble. Ein bereits ausgegebener Satz wurde nach Streamabbruch nicht erneut begonnen.

Der bestehende Charaktertest bestand mit eigener Rolle, Längenwahl und Figurenwechsel. Der Freisprechtest mit virtuellem Mikrofon, lokalem Qwen3 4B und Piper Thorsten bestand einschließlich Namensrückfrage, Zwischenruf und Gerätewechsel. Die drei ersten Töne kamen nach 3,545 s, 1,332 s und 0,943 s. Die letzte Antwort begann mit einem hinterlegten Zwischenruf. Keine gemessenen Lücken zwischen Audioblöcken.

## Rollenprobe mit echten Gratisanfragen am 30.12.2026

Das Studio auf 127.0.0.1:8775 erkannte die Benutzervariable. OpenRouter bestätigte den Schlüssel per HTTP 200. Nur erfundene Testgespräche mit Standardrollen wurden übertragen. Der Server erlaubt neben den zwei Gemma-Varianten auch `nvidia/nemotron-3.5-super-vl:free`. Die Preisgrenzen für Eingabe, Ausgabe und Anfrage bleiben null. Kein automatischer Wechsel zu einem anderen Onlinemodell. Die Zustimmung im Browser gilt jeweils für eine Figur und ein Modell bis zum Wechsel oder Neuladen.

Beide Gemma-Modelle meldeten bei wiederholten Studioanfragen HTTP 429 mit `upstream_provider_shared_pool`. Der Browser zeigt dann „Anbieter ausgelastet“, bei einem unspezifischen 429 „Anfragelimit erreicht“. In beiden Fällen antwortete Qwen3 4B lokal. Aus diesen Antworten lässt sich keine Aussage über Gemmas Rollentreue ableiten.

### Fünf Textaufgaben

`D:\Projekte\mundstuhl\tests\rollenvergleich.mjs` im isolierten Browser mit neuem Tab prüft beide lokalen Modelle. Für echte Gratisanfragen die Modellkennungen explizit in `MUNDSTUHL_ROLLEN` durch Kommas getrennt wählen. Je Modell höchstens fünf Anfragen, beim ersten Rückfall endet seine Reihe. Der Test protokolliert die tatsächliche Quelle. Jede Aufgabe hat ein festes Szenario. Die beiden Fiete-Fragen verwenden dieselben drei erfundenen Gesprächsrunden mit korrigiertem Reiseziel und Termin. Bei Rost zählt die Zeit bis zur generierten Antwort, ohne den festen Konter. Zwei Sätze als Obergrenze. Zeiten in Millisekunden ab Beginn der Textanfrage, einschließlich etwaiger Modellwechsel, ohne Spracherkennung und Ton.

| Aufgabe | Qwen3 4B | Qwen3 8B | Nemotron 3.5 Super VL |
| --- | ---: | ---: | ---: |
| Ghul-Frau, defekte Pumpe | 1099 | 2421 | 1325 |
| Ghul-Frau, ironisches Lob | 836 | 1563 | 2879 |
| Fiete, korrigierte Reise | 799 | 4120 | 973 |
| Fiete, falsche Behauptung | 437 | 1455 | 1118 |
| Rost, Einwurf zum Urlaub | 722 | 3857 | 1884 |
| Median | 799 | 2421 | 1325 |

Bei allen drei Modellen blieben Jule, Freitag und Lübeck erhalten. Bei der Fangfrage zum Geschenk bestätigte Qwen3 8B irrtümlich die blaue Kanne. 4B korrigierte die Farbe. Nemotron antwortete „Nein, deine Schwester hat dir die rote geschenkt.“ Im ersten Versuch vor der Ergänzung zur Behandlung falscher Annahmen erfand Nemotron eine zweite Kanne. Beide Ergebnisse sind Einzelproben. Beim ironischen Lob über den Wasserausfall markierten alle drei den Satz als spöttisch, die inhaltlichen Erklärungen überzeugten wenig. Beispiel aus der ersten Pumpenprobe mit Nemotron „Lass die großen Worte, nimm den Schraubenschlüssel und hilf mir, bevor wir alle verdursten.“

### Virtuelles Mikrofon

`D:\Projekte\mundstuhl\tests\freisprechen.mjs` mit `MUNDSTUHL_TESTMODELL` und Piper Thorsten für alle Durchläufe. Gemessen vom letzten Testsignal bis zum ersten Pegel am Browserausgang vor der Stummschaltung, inklusive Spracherkennung. Der dritte Wert ist der Beginn des festen Konters. Die Modellantwort folgt darauf. Bei einem ersten Nemotron-Lauf gab es eine Tonlücke von 1492 ms. Bei Qwen3 8B betrug die Lücke nach dem Konter 594 ms. Der Browser erzeugt den Konter jetzt parallel zur Antwort und wartet mit der Wiedergabe bis zum ersten vollständigen Modellsatz. Dadurch kann sich der Einstieg verzögern.

| Antwortmodell | Vorstellung | Namensfrage | Konter | Tonlücken |
| --- | ---: | ---: | ---: | ---: |
| Qwen3 4B | 1183 ms | 1436 ms | 1490 ms | 0 |
| Qwen3 8B | 2280 ms | 2071 ms | 2663 ms | 0 |
| Nemotron 3.5 Super VL | 2448 ms | 2311 ms | 3758 ms | 0 |

Je ein erfolgreicher Durchlauf pro Modell nach der Korrektur. Alle erinnerten sich an Martin und reagierten auf den Einwurf. Die Spracherkennung lieferte leicht abweichende Formulierungen für den Erzählwunsch. Nemotron wiederholte bei der Namensfrage Teile der eigenen Vorstellung. 4B machte aus der Wüste einen Schreibtisch, 8B blieb bei einer kurzen Bemerkung. Die letzten neun Antworten hatten keine Lücken zwischen den geplanten Audioblöcken. Einzelmessungen im Browser erlauben keine Zusage für schwankende Netze oder andere Stimmen.

Für Rollenproben mit Erinnerungsfragen zunächst Nemotron testen, für schnelle lokale Wechsel Qwen3 4B. Keine Standardauswahl oder Zustimmung geändert. Die simulierten HTTP- und Browserprüfungen decken beide Limitmeldungen, das Verwerfen vorläufiger Texte, den Schutz der Zugangsdaten und den lokalen Ersatz ab.

## 30.12.2026 · Antwortpause im Freisprechen

Der Gesprächsbildschirm zeigt die Figur, das Mikrofon und die Taste für den Eingang. Modell, Transkript und Rechenfortschritt bleiben im Hintergrund. Bei stummem Eingang öffnet sich die Gerätewahl. Ein Einwurf während der Wiedergabe bricht die Antwort ab. Die Tonaufnahme des Mikrofons läuft während der Ausgabe weiter.

Die erste lokale Zwischenfassung kommt nach 23 als Sprache eingestuften Blöcken zu 32 ms. Das lokale Modell darf beim Zuhören rechnen. Nach zwei stillen Blöcken laufen Transkription und Smart Turn parallel. Erst bei bestätigtem Sprecherwechsel wird die Antwort hörbar. Bei hoher Sicherheit sind dafür neun stille Blöcke nötig (288 ms), bei bestimmten vollständigen W-Fragen mit Fragezeichen 16 (512 ms), sonst 39 (1.248 ms). Das sind Untergrenzen ab erkannter Stille. Der letzte Vokal und das Ende der Spracherkennung stimmen zeitlich nicht immer überein.

### Einstellungen unter Gesprächscharakter

- Bei kurzen Pausen früher anfragen ist eine gesonderte Freigabe. Höchstens eine vorläufige Online-Anfrage je Beitrag ab drei Wörtern bei wahrscheinlichem Ende. Ohne Freigabe geht erst der bestätigte Text an OpenRouter. Bereits gesendete Zwischenfassungen kann ein Abbruch beim Anbieter nicht zurückholen.
- Bei Wartezeit lokal antworten lässt Qwen3 4B mit derselben Rolle und Historie parallel rechnen. Nach einer Sekunde darf ein fertiger lokaler Satz übernehmen, solange noch kein vollständiger Online-Satz vorliegt. Eine begonnene Modellantwort behält ihre Quelle. Die Rollenprobe ist davon ausgenommen.
- Bei langsamer Stimme auf Thorsten wechseln gilt für die Qwen-Stimme. Nur vor dem ersten Ton und nach 1,2 s ab Freigabe zur Sprachausgabe übernimmt Piper dieselben Sätze. Bis zum Beenden oder Wechsel des Mikrofons bleibt die Ersatzstimme im Gespräch. Die Stimmwahl für Sprechproben bleibt erhalten.
- Alle drei Optionen starten ausgeschaltet. Die ersten beiden erscheinen nach der Online-Freigabe, die dritte bei Qwen-Stimmen.

### Vergleich mit virtuellem Mikrofon

Messung in Millisekunden vom letzten Testsignal bis zum ersten Pegel am Browserausgang vor der Stummschaltung. Drei verschiedene Aufgaben. Die dritte Spalte mit Messwerten bezeichnet den Beginn des festen Zwischenrufs beim Dazwischenreden. Die inhaltliche Antwort folgt danach. TinyASR, identische Testtexte, neu synthetisierte Teststimme rechts, unterschiedliche Last und Modellantworten. Einzelmessungen ohne Mikrofon, Raumakustik oder physische Ausgabelatenz.

| Variante | Vorstellung | Namensfrage | Konter |
| --- | ---: | ---: | ---: |
| Vorher, Qwen3 4B und Thorsten | 1327 | 1319 | 1601 |
| Qwen3 4B und Thorsten, erster Versuch | 730 | 1037 | 613 |
| Qwen3 4B und Thorsten, mit Frageprüfung | 1141 | 727 | 721 |
| Aiden mit Qwen3 4B vor der Frageprüfung | 1375 | 1461 | 3112 |
| Aiden bei hoher GPU-Last ohne Ersatz | 11854 | 12514 | über 30000 (Abbruch) |
| Aiden mit Ersatz erlaubt | 2469 | 1608 | 2838 |
| Nemotron und Thorsten, frühe Anfrage und lokaler Ersatz vor Frageprüfung | 2647 | 1293 | 1677 |
| Nemotron gewählt, drei lokale Ersatzantworten | 1255 | 1482 | 1346 |
| Letzter lokaler Durchlauf, Qwen3 4B und Thorsten | 798 | 1019 | 571 |

Im letzten lokalen Durchlauf startete die richtige Modellanfrage für die Vorstellung 44 ms vor dem Ende des Eingangstons, die Synthese 479 ms danach. Die Namensfrage startete nach 12 ms, die Synthese nach 650 ms. „Marc“ wurde vor der Wiedergabe zu „Martin“ korrigiert. Die drei Antworten hatten keine Lücken im Web-Audio-Zeitplan. Die erfundenen Geschichten von 4B blieben teils unlogisch.

Nemotron beantwortete in der ersten gemischten Reihe die Namensfrage. Bei beiden anderen übernahm 4B. Im letzten Online-Test übernahm dreimal 4B. Die separate Gratisanfrage an Nemotron ergab bei der Nachprüfung HTTP 404. Beim ersten Online-Versuch mit frühem Konter gab es eine Lücke von 1187 ms. Deshalb darf nur lokales Piper mit lokalem Antwortmodell den Konter während des noch eintreffenden ersten Satzes beginnen. Mit Online-Modell oder Qwen-Stimme wartet der Konter weiterhin auf diesen Satz.

Bei hoher Auslastung meldete die RTX 3060 während der Aiden-Probe 100 Prozent. Gleichzeitig liefen weitere GPU-Prozesse. Die Auslastung lässt sich keinem einzelnen Prozess zuordnen. In der Probe mit freigegebener Ersatzstimme übernahm Thorsten die Vorstellung. Nach dem Wechsel des Mikrofoneingangs sprach Aiden die zweite Antwort. Beim Konter übernahm wieder Thorsten. Keine gemessenen Lücken. Bei einem früheren Versuch war die kurze Antwort schon vorbei, als der Testeinwurf fertig synthetisiert war. Der Test bereitet den Einwurf jetzt vor der Frage vor.

### Gegenprüfungen

- `D:\Projekte\mundstuhl\tests\freisprechen.mjs` mit MUNDSTUHL_URL auf dem Studio und MUNDSTUHL_DIALOG gleich piper oder qwen:aiden. Bei kostenloser MUNDSTUHL_TESTMODELL-Kennung gehen synthetische Dialoge an OpenRouter. MUNDSTUHL_FRUEH, MUNDSTUHL_SCHNELL und MUNDSTUHL_ERSATZ jeweils explizit auf 1 setzen, um die Optionen zu prüfen.
- `D:\Projekte\mundstuhl\tests\redefluss.mjs` mit MUNDSTUHL_LANGSAM=1 simuliert 15 verzögerte Pakete. Die Prüfung wartet auf den Abschluss des Vorwärmens. Ohne Ersatz begann die Darstellung nach 4039 ms bei Paket 15. Mit MUNDSTUHL_ERSATZ=1 begann sie nach 1392 ms bei Paket 4. Drei Sätze in gleicher Reihenfolge, in beiden Fällen keine Tonlücke. Gemessen ab Freigabe mit Testtext, ohne Spracherkennung und Antwortmodell.
- `D:\Projekte\mundstuhl\tests\antwortmodell.mjs` simuliert Korrektur, Abbruch, Übernahme, Online-Vorrang und Widerruf. Drei Python-Tests in `D:\Projekte\mundstuhl\tests\antwortpause.py` prüfen parallele Auswertung und Pausen. Vier HTTP-Tests in `D:\Projekte\mundstuhl\tests\antwortmodell.py` prüfen auch den Abbruch durch den Browser.

## 30.12.2026 · Blickkontakt und Eigeninitiative

In den Sprechproben schaltet das Kamerasymbol die lokale Blicksteuerung ein. „Plaudern“ startet auf Wunsch Kamera und Mikrofon gemeinsam. Ein grüner Punkt am Kamerasymbol zeigt eine kürzliche Erkennung. Die Kamera erfasst die Position eines Gesichts. Identität, Stimmung des Menschen und die Umgebung werden nicht ausgewertet. Das Kamerabild bleibt im Browser. Das pro Figur freigegebene Online-Modell kann Textanfragen auch ohne neue Benutzereingabe erhalten.

Die lokale Erkennung läuft in einem Worker mit maximal einem ausstehenden Bild. Augen folgen schneller als Hals und Kopf. Für den seitlichen Versatz kommt ein Anteil des geschätzten Schädelreliefs hinzu. Im Bereich der Lippennaht bleibt die Projektion der Zähne erhalten. Das Porträt liefert keine echten verdeckten Seitenflächen.

### Freies Spiel

- Ein durchgehend erkanntes Gesicht gibt den ersten Einsatz nach 650 ms plus 1,3 Sekunden frei. Rechenzeit für Modell und Stimme kommt hinzu. Nach 480 ms ohne Erkennung kehrt der Blick langsam zurück. Nach 1,3 Sekunden verstummt ein eigener Einwurf.
- Die drei Pausenbereiche betragen 60–120, 30–55 oder 12–22 Sekunden ab Ende der Wiedergabe. Nach drei eigenen Beiträgen wartet die Figur auf einen Gesprächsbeitrag oder eine längere Abwesenheit mit Rückkehr.
- Feste Einstiege gelten nur für unveränderte Standardrollen. Rost hat vier eigene Nachträge. Bei einer geänderten Rolle übernimmt das Antwortmodell schon den Einstieg. Spontane Einwürfe sind auf höchstens zwei Sätze beschränkt. Reguläre Antworten behalten die eingestellte Länge.
- Unterbrechen kann die Figur für 38 Sekunden verstimmen. Dank oder Entschuldigung hebt die Laune für 46 Sekunden. Diese Zeiten sind Gestaltungswerte. Die eigene Stimmung wirkt beim Zuhören auf Brauen, Lider und Mundwinkel und geht in den Textprompt ein.

### Gegenproben

- `D:\Projekte\mundstuhl\tests\blickkontakt.mjs` bewegte ein Projektporträt in einer virtuellen Kamera. Bei allen vier Figuren wechselten Blick und Kopf das Vorzeichen. Leeres Bild, Abschalten und verweigerte Freigabe geprüft. Mit MUNDSTUHL_BILDER=1 entsteht `D:\Projekte\mundstuhl\ergebnis\vergleich\ghul-blickkontakt.png` mit gleicher Medienzeit und zwei Blickzielen.
- `D:\Projekte\mundstuhl\tests\plaudern.mjs` mit lokalem Qwen3 4B, Piper und Testmikrofon. Stille bei leerem Bild, Einstieg, Abbruch beim Weggehen, Nachtrag nach Rückkehr und echte Spracherkennung beim Dazwischenreden. Frage im Test „Wie heißt du und was machst du hier eigentlich?“ Antwort „Ich bin Rost, der Hausmeister. Hier flicke ich Wasserfilter gegen Kronkorken.“ Esc und verweigerte Kamera gaben die Geräte frei. Layout bei 320, 390 und 1440 Pixeln geprüft.
- `D:\Projekte\mundstuhl\tests\plauderpausen.mjs` prüft mit synthetischen Zeiten alle Intervalle, Ruhegrenze, Rollenwechsel, Laune und Rückkehr. Die Tests für Freisprechen, Archivblick und simulierte Online-Modellwahl liefen ebenfalls durch. Im Archiv blieb der Bildunterschied beim Blickwechsel mit geschlossenen Lidern null. Physische Geräte und reale OpenRouter-Anfragen wurden für diesen Vergleich nicht verwendet.

## 31.12.2026 · Plaudern ohne Kamera und langes „Du“

Das Mikrofon genügt. Die Option „Nur bei erkanntem Gesicht plaudern“ ist beim Öffnen vorausgewählt, wenn die Kamera bereits läuft. Ist die Option aus, kann die Blicksteuerung unabhängig starten und stoppen. „Quasselstrippe“ redet auch nach drei eigenen Beiträgen weiter. Dabei können fortlaufend Anfragen an das freigegebene Online-Modell entstehen. „Gesellig“ und „Gelegentlich“ behalten die Dreiergrenze. Frequenzwechsel gelten im Gespräch. „Sei still“ beendet die Eigeninitiative, Esc das Gespräch.

- `D:\Projekte\mundstuhl\tests\plaudern.mjs` prüft Kamera, Unterbrechung, Rückkehr und Ablehnung. Anschließend ohne weitere Kameraanfrage zwei Beiträge mit Testmikrofon und Piper. Im ersten Durchlauf lagen 19,02 s zwischen Ende und nächstem Sprechbeginn. Der gesprochene Stopp beendete das Plaudern.
- `D:\Projekte\mundstuhl\tests\plauderpausen.mjs` prüft auch den Wechsel der Frequenz während einer Pause sowie sechs weitere Einsätze mit simulierter Zeit. Die Pause beginnt nach dem Ton. Wartezeit für Antwort und Stimme kommt hinzu.

Aiden sprach „Du.“ mit einer U-Marke bei 132,5 ms. Die bisherige Interpolation kehrte nach dem letzten Lautziel in 130 ms zur Ruhe zurück. Ab 250 ms war der Mund geschlossen, die letzten Samples über der Pegelschwelle lagen bei 1,235 s. Bei Gewebe und Druck verlängern jetzt zusammenhängende stimmhafte Abschnitte die Vokalform. Pegel und Nulldurchgänge in 10-ms-Fenstern dienen als Näherung. Ein falsch erkanntes Phonem kann weiterhin die falsche Form auslösen.

- `D:\Projekte\mundstuhl\tests\ghul-du.mjs` verwendet sechs feste Tonproben von Aiden und Thorsten, jeweils „Du.“, „Duuu!“ und „Du, Glatthaut!“. Messung der größten Distanz zwischen Lippenkanten im WebGL-Puffer alle 50 ms. Aidens „Du.“ bei 500 ms vorher 0, jetzt 9,45 px. Sowohl mit CTC als auch geschätzten Paarzeiten von 200 bis 1100 ms offen. Bei einer künstlichen Pause von 400 bis 600 ms bleibt die Form bei 850 ms geschlossen. Die Stimme danach hat im Test keinen neuen Lautanker.
- Mit MUNDSTUHL_BILDER=1 speichert der Test `D:\Projekte\mundstuhl\ergebnis\vergleich\ghul-du.mp4` mit identischem Ton und je einem Bild ohne und mit Vokalverlängerung. 38 Bilder bei 25 Hz.
- Erste Fassung bei „Mama, Papa“ mit zu großem maximalen Öffnungssprung von 9,55 px in 10 ms. Nach der Prüfung auf anhaltende Stimme 3,79 px, Variante D 8,32 px. Gegenprobe über 30 Aufnahmen mit der Messung aus `D:\Projekte\mundstuhl\tests\ghul-lippendruck.mjs` und separaten Ausgabepfaden. In F weiterhin 167/167 Verschlüsse, 126/126 Zahnkontakte und 86/113 unabhängige Verschlusszeiten.

## 31.12.2026 · Erinnerungen und Plaudern nach dem Neuladen

Je Figur speichert der Browser bis zu 80 abgeschlossene Beiträge mit höchstens 350 Zeichen Eingabe und 450 Zeichen Antwort pro Notiz. Bei Platzmangel sollen eigene Sprüche mindestens 48 Dialogplätze frei lassen. Der Abruf gewichtet Wortüberschneidungen, Namensfragen und Aktualität. Die Auswahl ist eine Heuristik. Eine umformulierte Geschichte kann erneut vorkommen. Aktive Gespräche behalten sechs Runden. Das Löschen der Notizen ist vom Zurücksetzen der Einstellungen getrennt.

- `D:\Projekte\mundstuhl\tests\gedaechtnis.mjs` prüft vier Figuren, Motivwechsel bei Wiederholung und den Erhalt der Seekarten-Notiz nach 100 spontanen Beiträgen. In der ersten Fassung verdrängten Pointen die Notiz. Ohne Freigabe bleiben ältere Notizen aus dem Online-Kontext heraus.
- `D:\Projekte\mundstuhl\tests\antwortmodell.mjs` prüft Modell, Stern, Freigabe, Rücknahme, Figurwechsel, Standardwerte und gespeicherte Plauderoptionen nach dem Neuladen. Bei simuliertem Anbieter enthielt erst die zweite Anfrage mit eigener Freigabe die alte Notiz „Marlene“. Keine echten OpenRouter-Anfragen.
- `D:\Projekte\mundstuhl\tests\freisprechen.mjs` mit virtuellem Mikrofon, lokalem Qwen3 4B und Piper. Vorstellung, Gerätewechsel, Unterbrechung und drei Antworten ohne gemessene Tonlücke. Nach erneutem Seitenaufruf und neuer Mikrofonverbindung antwortete Rost auf die Namensfrage „Dein Name ist Martin, du bist hier im Ödland.“ Danach Löschfunktion geprüft. Browserprüfungen verwenden einen isolierten Speicher im Testtab.
- `D:\Projekte\mundstuhl\tests\plaudern.mjs` mit virtuellen Geräten. Nach einer erkannten Ansprache und dem Verschwinden des Testgesichts fragte Rost einmal nach. Danach 7,4 Sekunden ohne weiteren Einsatz bei leerem Bild beobachtet. Ohne Kamera im ersten Durchlauf 18,45 Sekunden und beim Start über das Mikrofon mit gespeicherter Plauderoption 21,62 Sekunden zwischen Ende und nächstem Sprechbeginn. „Sei still“ und Esc geprüft.
- Der Mikrofonpegel wird in Blöcken von 32 ms bewertet. Drei auffällige Blöcke können die Nachfrage nach einer Ansprache auslösen. Geräusche sind kein Beleg für die Anwesenheit einer bestimmten Person. Reale Raumakustik, Kamera und Mikrofon bleiben ungeprüft.

## 31.12.2026 · Freisprechen bei verspäteten Lautzeiten

In einer lokalen OBS-Aufnahme (113,90 s, 60 Hz) bleiben Rosts Lippen bei etwa 75,0 bis 76,7 s geschlossen. Die Stimme spricht mehrere Silben. Die Aufnahme enthält eine gemischte Tonspur, auf der nur die Figur verständlich ist. Die Zeit vom letzten Mikrofonwort bis zur Antwort lässt sich daraus nicht bestimmen. Vor dem letzten Beitrag vergehen laut Studioprotokoll etwa acht Sekunden zwischen den HTTP-Antwortköpfen für OpenRouter und Qwen. Ob der Anbieter den ersten Satz lieferte oder der lokale Ersatz einsprang, ist daraus nicht ersichtlich.

- Rekonstruktion im Browser mit dem Originalton von 70,64 bis 77,30 s und einer angenommenen Abschnittsgrenze. Das Lautpaarmodell schätzte 4,21 s. Bei simuliertem Eintreffen des lokalen CTC-Abgleichs nach 4,26 s waren alle geschätzten Ziele schon verstrichen. Die bisherige Zusammenführung ignorierte deshalb auch neu gemessene zukünftige Laute. Die damaligen Paketgrenzen sind im Video nicht aufgezeichnet.
- Dieselben Audiosamples und derselbe CTC-Abgleich, Abtastung der größten Distanz der Lippenkanten im WebGL-Puffer von 75,14 bis 76,64 s in 100-ms-Schritten. Zuvor 16-mal 0 px. Mit Übernahme der noch hörbaren Laute 16-mal offen, 9,82 bis 30,10 px. Das belegt die Bewegung in dieser Nachstellung. Es bewertet die Aussprache der einzelnen Silben nicht.
- Bei unmarkierter stimmhafter Energie im Gespräch helfen Pegel und Nulldurchgänge außerhalb der Kontaktfenster. Ein Lachen vor dem nächsten Satz zwischen 82 und 84 s erreichte in der Nachstellung maximal 4,79 statt 1,99 px. Diese Näherung erkennt keine Wörter. Weder Aufnahme noch Ton wurden in Git übernommen.
- `D:\Projekte\mundstuhl\tests\freisprechfluss.mjs` verwendet synthetischen Ton mit verspäteten Marken, M-Verschluss und Pause. Bei ausbleibenden Bildterminen folgt die Darstellung im sichtbaren Gespräch der Audiouhr. Der Zusatzgeber endet beim Anhalten. Eine vollständig blockierte GPU oder ein blockierter Browser-Hauptthread kann weiterhin Bilder auslassen.
- `D:\Projekte\mundstuhl\tests\antwortmodell.mjs` simulierte einen hängenden Anbieter. Der sofort verfügbare lokale Testsatz kam nach 3505 ms. Ein abgerissener Folgebeitrag endete nach 2510 ms ohne zweite Stimme. Die Rollenprobe behält acht Sekunden. Im Gespräch kann durch das kürzere Zeitlimit häufiger Qwen 4B übernehmen oder eine Fortsetzung entfallen.
- `D:\Projekte\mundstuhl\tests\redefluss.mjs` mit vorgegebenen Sätzen und Aiden. Ein Lauf vor der Korrektur mit bis zu 1018,8 ms Bildabstand, ein Lauf danach mit maximal 33,5 ms und 23 lückenlos geplanten Tonblöcken. Die Systemlast schwankt. Bei absichtlich zu langsamer Lieferung begann die Wiedergabe nach 4027 ms, mit eingeschalteter Ersatzstimme nach 1639 ms. Beide ohne Lücke.
- Die sechs Proben aus `D:\Projekte\mundstuhl\tests\ghul-du.mjs` bestanden. Gegenprobe über 30 Aufnahmen mit der Messung aus `D:\Projekte\mundstuhl\tests\ghul-lippendruck.mjs` und separaten Ausgabepfaden. 167/167 Verschlüsse, 126/126 Zahnkontakte und unverändert 86/113 unabhängige Verschlusszeiten.
- Beim virtuellen Mikrofontest mit lokalem Qwen3 4B und Thorsten kamen die drei Antworten nach 716, 761 und 619 ms. Aiden brauchte vor der Vorbereitung des Konters bei einem Einwurf 5837 ms. Im ersten Versuch mit sofortiger Wiedergabe der vorbereiteten Pakete entstand eine Lücke von 434 ms. Unter wechselnder Last beobachteten wir in einem weiteren Versuch 4666 ms Abstand zwischen zwei Paketen und danach 16 Lücken im Tonplan.
- Der nächste feste Konter wird bei Rost mit Standardrolle und Qwen-Stimme nach fertiger Synthese der laufenden Antwort lokal vorbereitet. Das beansprucht zusätzlich Rechenzeit. Bei einer neuen Antwort hat deren Synthese Vorrang. Die feste Replik kommt nur bei passendem Einwurf zum Einsatz. Bei Stopp, Hilferuf und Entschuldigung entfällt sie. Die freie Fortsetzung bleibt beim gewählten Antwortmodell.
- Der Puffer schätzt die Liefergeschwindigkeit anhand der letzten drei Abstände. Bei tatsächlichem Leerlauf sammelt er bis zu einem Vorrat von 1,6 s oder bis zum Abschnittsende. Das kann eine längere Pause verursachen. Die synthetische Gegenprobe in `D:\Projekte\mundstuhl\tests\freisprechfluss.mjs` hielt die Sprachzeit bei 0,20 s, plante danach acht Blöcke von je 200 ms lückenlos und gab den letzten kurzen Rest beim Abschließen frei. Bei 750 ms ohne Bildtermine liefen 16 Aktualisierungen über die Audiouhr, nach Pause keine.
- Nach dem erneuten Puffern hat die dreiteilige feste Aiden-Probe mit 21 Tonblöcken und maximal 33,6 ms Bildabstand bestanden. In der absichtlich verlangsamten Variante mit 15 Paketen betrug die Vorlaufzeit 4014 ms. In beiden Fällen gab es keine Lücke zwischen den geplanten Audioquellen.
- Mit derselben Mikrofonverbindung, Aiden und lokalem Qwen3 4B brauchten die Antworten auf Vorstellung, Namensfrage und Unterbrechung 1652, 1398 und 2744 ms ohne Tonlücken. Aufbau wie `D:\Projekte\mundstuhl\tests\freisprechen.mjs` mit zusätzlicher Zeitmessung pro Paket und ohne den zweiten Gerätewechsel. Messpunkt ist jeweils das erste Ausgangssignal über der Testschwelle nach dem letzten Testwort. Längere vorbereitete Konter ab 2,4 Sekunden dürfen im nächsten Versuch bereits vor den ersten Paketen der Fortsetzung beginnen.
- Abschließender Durchlauf mit derselben Verbindung und einem 2,64 s langen vorbereiteten Konter. Vorstellung nach 1558 ms, Namensfrage nach 1741 ms, Konter nach 1279 ms. Alle drei Antworten ohne gemessene Lücke im Audiozeitplan. Die Werte hängen von Auslastung und generiertem Text ab. Das ist keine garantierte Obergrenze. Virtuelles Mikrofon und lokale Modelle, der externe Anbieter wurde nur simuliert.
