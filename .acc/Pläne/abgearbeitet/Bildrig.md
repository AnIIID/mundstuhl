# Mundstuhl · Bildrig und Arbeitsfläche

- [x] Ausgangsstand 6e69c51 als lokalen Zweig checkpoint/avatarstudio-live-6e69c51 sichern.
- [x] Bildbewegung mit Lidern, Blick, unterem Kiefer und Haaren vom Hals trennen.
- [x] Nano Banana 3 anhand der Primärquelle prüfen und ausgerichtete PNG-Ebenen lokal einlesen.
- [x] Bewegte Werte anzeigen und eigene Punkte und Gelenke pro Figur bearbeiten.
- [x] Seitenleisten, Abschnitte, Korpus, Player und Eingabe in der Größe verstellbar machen.
- [x] Browser, Sprachausgabe, Rücksprünge und feste Bereiche prüfen.

## Prüfung am 15.12.2026

- Browser-Skript im isolierten Chrome, Port 8775. bildrig.mjs, ghoul.mjs und live.mjs erfolgreich. Rahmen und Schultern in den Stichproben unverändert. 96 von 96 Videobildern erkannt. Offline-Stimmen liefen mit Textwechsel und Spulen.
- Kiefer isoliert bei Öffnung 0 und 24 mit Faktor 1,6. Über die volle Bildbreite keine Unterschiede im Halsstreifen beim Ghoul (y 725 bis 834) und bei Nora (y 455 bis 511). Im Streifen durch das Kinn des Ghouls änderten sich 10.051 Pixel.
- Im sichtbaren Test-Tab 60 Renderaufrufe bei 2,36 Sekunden Medienzeit. Kein Nachweis der Ausgabe durch den Monitor. Die synthetische Augenuhr lief auch bei Position null und stoppte beim Spulen.
- Mausprüfung für Seitenleisten, Wiedergabe, Textfeld und BAS-Korpus. Höhenänderung des Korpus um 90 px, interne Liste anschließend 310 px hoch. Punkt, Gelenk und Größen nach Neuladen erhalten. Drei lokale PNG-Testflächen in korrekter Reihenfolge gerendert.
- [Google-Dokumentation zur Ebenentrennung](https://docs.cloud.google.com/gemini/platform/models/capabilities/transparent-images) geprüft. PNG, Hintergrund AUTO, Ebenen von hinten nach vorn. Keine Übertragung an Google, keine kostenpflichtige Bildgenerierung. Qualität der Freistellung und tatsächliche Ausrichtung an der Ghoul-Vorlage bleiben offen.
- Bei den Originalbildern bleibt die Kontur geschätzt. Starke Drehungen können Haaransatz und Übergang am Kiefer verziehen. Eigene Ebenen gelten nur für das aktuelle Ghoul-Rig und bleiben im Tab.
