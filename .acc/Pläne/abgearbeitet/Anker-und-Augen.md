# Gesichtsanker frei setzen und Augen abstimmen

- [x] Anker und Hautzug für Gesicht und Netz trennen, Korrekturen rückgängig machen und je Avatar speichern.
- [x] Blinzelrhythmus, Lidform und Stärke pro Auge mit Vorschau editierbar machen.
- [x] Neusetzen, Bildwirkung, Rücknahme, Speicherung und Wiedergabe in Chrome prüfen.

## Nachweise vom 15.12.2026

- Chrome mit getrenntem Sitzungsspeicher. anker-augen, bildrig, rig-ziehen, relief und ghoul bestanden.
- Beim Neusetzen des Wangengriffs blieb gegenüber dem Bild vor der Korrektur kein Pixel verändert. Der neue Zug betraf beim Ghoul 22.888 und bei Nora 6.780 Pixel.
- Abweichungen zur Mausposition unter einem CSS-Pixel, im Zoom an der Wange und im Relief am Netz. Rücknahme, Ausgangsposition und Neuladen geprüft.
- Einseitiger Lidschluss änderte beim Ghoul links 2.515 und rechts 2.535 Pixel, bei Nora 1.200 und 1.203. Jeweils null auf der Gegenseite. Lage der Lidmaske folgt dem Augenanker.
- 96 Videobilder erkannt, Textmarkierung und Wiedergabe geprüft. Augen bleiben prozedural aus dem Porträt erzeugt.
