# Unterkiefer und Hautdehnung im Avatarstudio

- [x] Kiefer als starren Körper bewegen, Vorschub aus der Sprachspur entfernen und weiche Lippen und Wangen von der Kinnkontur trennen.
- [x] Lokale Dehnung der 3D-Netzkanten neben dem Mund begrenzen, Naht und Mundöffnung erhalten.
- [x] Oberflächenverformung vor der Kamera im Porträt und Relief anzeigen und vom Skelett unterscheiden.
- [x] Diego1 bei Bild 629 und 682, Extremposen, Spulen, Hals, Lippen und die beiden Netztypen prüfen.

## Ergebnis am 16.12.2026

Der Öffnungswinkel steuert den Hub der gesamten Kinnpartie. Die Bewegung liegt in der lokalen Ebene des Gesichts. Die Kopfrotation kann den projizierten Abstand weiterhin ändern. Der Studio-Regler „Wangen stabilisieren“ ist standardmäßig aktiv.

[Diego1 bei Bild 629](http://127.0.0.1:8775/web/ghoul.html?aufnahme=Diego1&modus=B&bild=629&dehnung=1&zoom=1) und [Bild 682](http://127.0.0.1:8775/web/ghoul.html?aufnahme=Diego1&modus=B&bild=682&dehnung=1&zoom=1) im isolierten Chrome mit Standardeinstellungen verglichen. Die Kamera im Relief verändert die Messergebnisse nicht. Beim Zurückspulen waren die beiden geprüften Porträtausschnitte pixelgleich.

## Prüfung

- Vor dem Umbau im WebGL-Puffer bei Bild 629 bis zu 13,28 % Längenzuwachs unter 315 Kinnkanten gemessen. In diesem Ausschnitt liegen die Kantenanfänge höchstens 68 Modellpixel seitlich der Mitte auf Höhe 634 bis 642. Nach dem Umbau 0,00 %.
- Die neue Anzeige misst 5.055 Kanten am Ghul. Sie vergleicht Längen im 3D-Modell mit der korrigierten Ruheform. Die beiden folgenden Spalten nutzen beide den neuen Kiefer und unterscheiden sich nur bei der Wangenstabilisierung.

| Größte absolute Längenänderung je Bild | Aus | An |
| --- | ---: | ---: |
| Bild 629 | 41,5 % | 21,1 % |
| Bild 682 | 13,9 % | 11,4 % |
| Median über 1.000 Bilder | 19,0 % | 13,8 % |
| 95. Perzentil | 32,2 % | 20,1 % |
| Maximum | 43,4 % | 29,7 % |

- 995 kleinere Spitzen und fünf innerhalb 0,001 Prozentpunkten. Keine größeren Spitzen. Die Kinnkanten blieben über den Clip auf 0,0 %.
- `D:\Projekte\mundstuhl\tests\ghoul-dehnung.mjs` prüft zusätzlich die Abstände im WebGL-Puffer an 481 starr gebundenen Punkten beim Ghul und 141 bei Nora. Maximale Abweichung zum jeweiligen Referenzpunkt unter 0,0001 Pixel, auch mit Ruhekorrektur, animiertem Griff und eigenem Gelenk. Ein Vorschub von 31 Modellpixeln am Eingang änderte den Puffer nicht.
- Zehn Browserprüfungen erfolgreich (ghoul-dehnung, ghoul-haut, ghoul-hals, ghoul-labor, bildrig, relief, rig-ziehen, rig-verbinden, anker-augen und ghoul-sprechbewegung). Die Sprachprobe simuliert den Tonabgleich. Acht Verschlüsse auch am Bildraster geprüft.
- `D:\Projekte\mundstuhl\tests\hautmechanik.mjs` mit --clips prüfte den vorgelagerten Hautzug in 8.318 Posen, davon 1.227 mit geschlossenen Lippen.

Das Relief bleibt aus einem Frontalbild geschätzt. Die Messung erfasst weder eigene nachgelagerte 2D-Werkzeuge noch Noras interne Mundtextur. Die Sichtprüfung ersetzt keine anatomisch vermessene Seitenansicht.
