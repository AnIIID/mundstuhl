# Ghoul und Kopfbewegung im Transfer-Studio

- [x] Gemeinsame Videovermessung um Kopfpose erweitern, Ghoul mit festem Rumpf und beweglicher Mundpartie einrichten.
- [x] Studio mit lokalen Sprachaufnahmen, Lauftext, Zeitsteuerung, reduzierbaren Parametern, Lautpaaren und Ebenen einbinden.
- [x] Textsynthese, Übertragung, Fixpunkte, Wiederholbarkeit, schmale Ansicht und Nora im Browser prüfen.

Commits
- Ghoul mit Halsgelenk und gemeinsamem Video-Tracking animieren
- Sprachsynthese, Textnavigation und einstellbare Ebenen ins Avatarstudio integrieren
- Avatarstudio im Browser prüfen und Befunde dokumentieren

## Browserpr?fung am 15.12.2026

- ghoul.mjs pr?ft die vier Ebenen, 32 Paare, Lippen?ffnung als einzigen Parameter, Bildschritte, Nora-Wechsel und 390 px Breite. Die Probe erfasst alle 96 Videobilder mit drei variierenden Winkeln.
- Beim Vergleich der Zeitpunkte 0 und 0,15 s ?nderte sich in den gepr?ften Streifen an Rahmen und Schultern kein Pixel. Der Mundausschnitt bei 0,3525 s war nach dem Spulen identisch. Bei 0,657 s waren Morgen und e markiert.
- Zus?tzliche Browserprobe mit ?Mein Name ist Ghoul. Ich gr??e euch!? lieferte 2,56 s, 35 CTC-Marken einschlie?lich Trennern und 24 Formpaare. Import des Beispielvideos mit Wortlaut lieferte 46 Marken in 3,84 s.
- transfer.mjs pr?fte Nora erneut. 24 Verschl?sse, 67 deutliche ?ffnungen ohne Ausfall, 0,93 px mittlerer Fehler. 89 von 96 Positionen beim Abspielen. Zweite Datei mit 206 erkannten Bildern. Der bisherige Einstieg auf 8773 erkannte weiterhin 96 Bilder.
- Sichtpr?fung in ?bersicht und Nahansicht. Die Messung von Noras Lippenspalt gilt nur f?r Nora. Das frontale Ghoul-Portr?t nutzt einen modellierten Mundinnenraum und ein Tiefenrelief f?r kleine Winkel.
