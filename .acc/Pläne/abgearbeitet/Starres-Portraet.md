# Kopfbewegung im Porträt stabilisieren

- [x] Versatz zwischen Haaren und Gesicht im WebGL-Netz reproduzieren.
- [x] Gemeinsame Kopfbewegung für die Porträts umsetzen und Mimik lokal begrenzen.
- [x] Gegenprobe mit Sprechposen, Rahmen, Körper, Rig und 3D-Ansicht im Browser durchführen.

## Prüfung im lokalen Studio

- Bei der ersten Gegenprobe zog die Sprechpose die Nasenspitze des Ghuls bis zu 4,99 Porträtpixel mit. Im korrigierten Netz blieben die geprüften Nasen-, Haar- und Ohrbereiche im Bild bei reiner Mimik pixelgleich.
- ghoul-kopftreue prüft im Live-Modus 5.815 Knoten je Pose bei Ghul, Haut V2 und Vault sowie 1.828 bei Nora. Maximale Abweichung vom gemeinsamen Versatz mit Neigung unter 0,001 px. Die separate Teststrähne änderte bei Mimik 0 Pixel.
- Diego1, Modus B, jedes zehnte Bild von 0 bis 990. Dieselbe Artikulation mit und ohne Kopfpose, jeweils 5.815 Knoten. Größte Abweichung nach Abzug von Neigung und Versatz 0,000097 px. Sichtprobe ab Bild 595 bei halbem Tempo. DiegoGNM enthält keine Kopfdrehung.
- 13 Browserprüfungen erfolgreich, darunter beide Hautmodelle über 1.000 Bilder, Hals, Bildplatten, Rig, Augen, Relief, 3D-Mesh, Labor und GNM. Auch die Node-Tests für Hautmechanik und Kiefer bestanden.
- Die Messung gilt für die Standard-Rigs. Manuelle Fixpunkte und Gelenke können Bereiche weiterhin bewusst verschieben. Im Foto werden Drehung und Nicken als Versatz dargestellt. Räumliche Perspektive im Relief und 3D-Mesh prüfen.
