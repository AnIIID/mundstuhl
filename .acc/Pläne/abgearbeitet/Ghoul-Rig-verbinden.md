# Eigene Rig-Punkte direkt im Porträt bearbeiten und verbinden

- [x] Bestehende eigene Punkte lesbar halten und gerichtete Verbindungen pro Figur speichern. Anker festhalten und Drehungen entlang verbundener Gelenke im Hautnetz weitergeben.
- [x] Setzen, Bewegen, Verbinden und Typwechsel im Bild ermöglichen. Vorschau, Abbruch, Trennen und Rücknahme einbauen.
- [x] Browserprüfungen für Ghoul und Nora mit isoliertem Speicher ausführen. WebGL-Wirkung getrennt von Hilfslinien messen. Bestehende Rig-Tests wiederholen.
- [x] Nur die eigenen Änderungen sichern und die parallele Hautmechanik getrennt lassen.

Commits
- Eigene Rig-Punkte im Porträt verbinden und Gelenkbewegung weitergeben
- Direkte Rig-Bedienung und verbundene Bewegung bei Ghoul und Nora prüfen

## Prüfung am 15.12.2026

- [x] Eigene Punkte in einem isolierten Chrome-Tab aus der Leiste ziehen, verknüpfen, verzweigen und über das Plus erweitern. Anker, Folgepunkt, Radius, Abbruch, Trennung, Rücknahme, Löschen, Zoom und Neuladen bei beiden Figuren prüfen.
- [x] Das WebGL-Bild am dritten Punkt auf 32 × 32 Pixeln vergleichen. Durch die Verbindung änderten sich bei der Testpose am Ghoul-Ärmel 1.024 Pixel und bei Nora 1.022. In Ruhe und mit einem Anker dazwischen jeweils 0. Die Körperplatte erhält nur den Versatz aus eigenen Gelenken.
- [x] Bild-Rig, Ziehen, Haut, Schädellabor, Relief, Anker und Augen im Browser sowie den lokalen Hauttest prüfen. Bei reiner Kieferöffnung blieben beide Halsausschnitte pixelgleich.
- [x] Im Bearbeitungsmodus 32 verkettete Gelenke anlegen und den ersten Punkt fünfmal um je einen Porträtpixel versetzen. Die synchronen paint-Aufrufe dauerten lokal im Mittel rund 77 ms vor und 3 ms nach der verzögerten Berechnung. Die erste Drehung berechnet die Gewichte. Die Messung erfasst keine vollständigen GPU-Bildzeiten.

Ein Punkt kann mehrere Nachfolger und höchstens einen Vorgänger haben. Eine neue Verbindung ersetzt den bisherigen Vorgänger. Geschlossene Kreise sind ausgeschlossen.
