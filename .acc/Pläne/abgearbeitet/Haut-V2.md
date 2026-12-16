# Haut V2 als getrennte Ansicht für den Ghul

- [x] Reiter neben dem Echtzeitlabor mit eigenen Bereichsgrößen und Kieferverstärkung integrieren. Wechsel ohne Wiedergabestopp ermöglichen.
- [x] Kiefer separat führen, Wangen- und Seitenspur umgehen. Skelett mit und ohne lokalen ARAP-Ausgleich vergleichen.
- [x] Kontakt, Ruheform, Kinn, Verformung und Rechenzeit mit identischen Posen prüfen. Rückkehr zu Standardlayout und Echtzeitlabor testen.

## Vergleich vom 16.12.2026

[Haut V2 mit Diego1 öffnen](http://127.0.0.1:8775/web/ghoul.html?aufnahme=Diego1&modus=B&bild=429&haut=2)

Der Kieferhub startet bei 130 %. Bei 150 % nahm die Verzerrung in der Stichprobe stärker zu. Die Kieferprobe behält ihren kalibrierten Bereich. Die Messung betrifft das Relief des Ghuls. Die menschliche Beurteilung der Bewegung bleibt offen.

Je Bild die größte absolute relative Längenänderung auf denselben 6.735 Kanten vor der Kopfdrehung. Alle 1.000 Bilder aus Diego1 B, identische Quellzeiten. Der Kinnhub ist der Median der Abwärtsbewegung am Kinnanker in Modellpixeln.

| Variante | Kinnhub | Median | P95 | Spitze |
|---|---:|---:|---:|---:|
| Standard | 12,02 | 14,49 % | 19,67 % | 25,64 % |
| V2 Skelett | 15,30 | 14,09 % | 21,91 % | 24,84 % |
| V2 ARAP + Mimik | 15,30 | 13,12 % | 19,37 % | 24,76 % |

- Die neue Browserprüfung vergleicht WebGL-Puffer vor und nach dem Layoutwechsel, prüft Ruheform, Kontakt, unabhängigen Hub, Lautziele, Bindungsanzeige und laufende Wiedergabe. Die bisherigen Prüfungen für Hautmechanik mit sieben Clips, Dehnung und Schädellabor bestanden.
- Kurzer Wiedergabetest im ACC-Chrome mit 60 FPS, 1,99 ms Haut und 3,34 ms Render-CPU einschließlich Haut im Anzeigefenster. Porträt, Karte und schmale Ansicht visuell geprüft.
- Zwei lokale Qwen-Streams mit Serena, je 19 Blöcke, Lautsprecher getrennt. Bis zum ersten Animationsbild mit laufender Audiouhr 5.408 und 801 ms. Rund 60 FPS je Durchlauf. Während der Erzeugung zuletzt 2,01 und 2,16 ms Hautzeit. Kein Hörtest.
- Die Bindung ist modelliert, ARAP läuft in der Porträtebene, die Kantenbegrenzung in 3D. V2-Regler und Bereichsgrößen sind separat. Von Hand bearbeitete Rig-Daten bleiben je Figur gemeinsam.
