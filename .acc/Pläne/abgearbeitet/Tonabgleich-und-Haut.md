# Tonabgleich und Haut für neue Texte

- [x] Fehler an einem langen Satz mit Ziffern im lokalen Qwen-Player nachstellen. Wortzeiten und Mundöffnung in Pausen am selben Ton vergleichen.
- [x] Deutsche Sprechform und Originaltext getrennt halten. Für Qwen, Videoton und Lernabdeckung dieselben normalisierten Anker verwenden. Ausfälle sichtbar machen.
- [x] Aus vermessenen Sprechern automatisch übertragbare Lautbewegungen ableiten. Abschalten, Zurücksetzen und vorhandene Lernwerte respektieren. Keine eigenen Schätzungen als Messung zurückfüttern.
- [x] Lippenkontakt und Wangenbewegung trennen. Schnelle Hautverformungen an beiden Porträts begrenzen und an der Medienzeit reproduzieren.
- [x] Unbekannte Sprecher getrennt prüfen. Ziffern, Wortnavigation, Rückfall, Pausen, Spulen und beide Porträts im Studio testen.

Commits
- Deutsche Sprechformen mit dem Ton abgleichen und die Originalschrift erhalten
- Gelernte Lautbewegungen für beide Figuren nutzen und den Hautzug begrenzen
- Tonabgleich und übertragbare Artikulation am Studio prüfen

## Prüfung am 16.12.2026

- Schnittstelle zum Nutzer-Chrome nicht verbunden. Originalaufnahme laut Bildschirmfoto 21,35 s. Tests im isolierten Chrome mit temporärem Speicher und stummgeschalteter Ausgabe.
- Vorher: Qwen · Uncle Fu, Text vom Bildschirmfoto, 47 Wörter, 27,834 s. Die Ziffern verhinderten den Tonabgleich. Gegenprobe mit demselben PCM und ausgeschriebener Zahl. Abstand der ersten Buchstabenzeiten je Wort im Median 231 ms, maximal 825 ms. Keine handmarkierte Referenz.
- Pausen laut speechPauses, Messung im Abstand von 40 ms ab 90 ms nach Pausenbeginn bis 90 ms vor Ende. Spalt über 1 Modellpixel in 46 von 97 Stichproben mit Schätzung und 0 von 97 mit CTC.
- Verformung auf derselben CTC-Spur mit je denselben Kopfgesten und Standardeinstellungen. 695 Bilder, 2.010 projizierte Netzkanten am Ghoul. Für gerichtete Dreieckskanten mit absteigendem Index den ersten Knoten im Abstand 80 bis 155 Bildpixel zur Mundmitte und in der Höhe −87 bis +25 nehmen, Mundinnenraum und Ruhelängen unter 1 Pixel ausschließen. Betrag der Längenabweichung relativ zur Textur messen. Größter Sprung dieses Betrags von Bild zu Bild über alle Kanten in Prozentpunkten 56,4 ohne Lernen, 48,3 mit Lautpaaren, 8,4 mit zusätzlicher Abfederung. Das ist kein Schärfemaß.
- Endprobe mit neuer Qwen-Ausgabe und aktivem Lernen vollständig bis 25,204 s abgespielt. 47 von 47 Wortknöpfen am jeweiligen ersten CTC-Zeichen, Originalschreibweise erhalten. 24 von 24 errechneten M/B/P-Kontakten am Ziel und am nächsten 25-Hz-Bild geschlossen. Kein offener Mund in 35 Pausenstichproben.
- Drei getrennte Prüfungen mit je zwei Trainingssprechern und einem zurückgehaltenen Sprecher. Mittlerer absoluter Fehler über alle 2.225 Bilder je Kanal, einzeln unten. Modellpixel für Spalt und Breite, Grad für Kiefer. Grundbewegung → Lautpaare mit Abfederung.

| Prüfung | Bilder | Spalt | Breite | Kiefer |
| --- | ---: | ---: | ---: | ---: |
| Diego | 700 | 9,60 → 8,97 | 5,06 → 4,97 | 4,03 → 3,89 |
| Gereon | 800 | 8,55 → 6,96 | 2,92 → 2,62 | 1,90 → 2,09 |
| Carolin | 725 | 10,10 → 9,27 | 6,48 → 6,02 | 3,27 → 2,91 |

- Der Kiefer verschlechtert sich bei Gereon. Nur drei Videos mit automatisch ermittelten Zeichenzeiten und zwei Porträts. Für andere Gesichter bleibt eine Abbildung der normierten Parameter auf das jeweilige Rig erforderlich. Das Modell korrigiert keine Aussprachefehler der Stimme.

- Browserprüfungen erfolgreich in der isolierten Umgebung mit ghoul, ghoul-labor, ghoul-haut, ghoul-hals, ghoul-lernen, ghoul-sprechbewegung, live und qwen-abgleich. Die Live-Instrumentierung reicht die Methoden des Renderers jetzt beim Figurenwechsel weiter.
- Beide Node-Prüfungen für Sprechform und Hautmechanik bestanden. Der zusätzliche Netztest der sieben vorhandenen Clips umfasste 8.318 Bilder. Die Kontrollclips prüfen das bestehende Netz, die neue Artikulation prüft ghoul-sprechbewegung.
