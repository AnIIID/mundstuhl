# Diegos GNM-Mimik im Schädellabor

- [x] GNM-Ausdrücke mit den Messzeiten abgleichen und die lokale Probe mit Originalton und Vergleichsbildern exportieren.
- [x] Den Ghoul mit GNM steuern und den Lippenspalt im Schädellabor bildgenau mit MediaPipe vergleichen.
- [x] Quellzeiten, Rig, sichtbare Bewegung, Rücksprung und Aufnahmewechsel im Browser prüfen und Befunde festhalten.

## Prüfung

- Export mit 60 × 383 Eingabewerten. Kiefer und Pucker auf allen 60 Bildern mit der CSV abgeglichen. Originalton umfasst 96 096 Abtastwerte bei 48 kHz.
- `D:\Projekte\mundstuhl\tests\ghoul-gnm.mjs` bestand im ACC-Chrome. 60 Posen, Einzelbilder, Wiedergabe bis zum Ende, Neustart, Wechsel zur 25-Hz-Spur und zurück. Fehlende Probe führt zur Standardaufnahme.
- Bild 47 im Porträt. Konturwechsel bei identischen Kieferkoordinaten und gleicher Zeit änderte 19 843 von 20 000 Pixeln im Mundfenster. Rückwechsel ohne Pixelabweichung. Auch am 3D-Mesh reproduzierbar.
- `D:\Projekte\mundstuhl\tests\ghoul-labor.mjs` und `D:\Projekte\mundstuhl\tests\ghoul-mesh.mjs` bestanden. Einstieg aus dem Live-Dialog und Darstellung bei 390, 1280 und 1920 Pixeln Breite geprüft.
- Messbedingungen und Einschränkungen in `D:\Projekte\mundstuhl\docs\BEFUND.md`.
