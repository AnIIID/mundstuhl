# Befund: Lip Sync durch Visem-Tausch (Konzept 1+5+6), erster Test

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
$d="D:\Projekte\_Recherche\Artefakte\Lipsync-Client-Test"
uv venv --python 3.12 "$d\_tools\venv"; uv pip install --python "$d\_tools\venv\Scripts\python.exe" mediapipe opencv-python numpy
# face_landmarker.task und Rhubarb nach _tools laden (siehe CONTEXT.md)
& "$d\_tools\venv\Scripts\python.exe" -I "$d\scripts\lipsync_test.py" quelle.mp4 visem.json ton.wav ausgabe.mp4 --landmarks cache.npz
```
