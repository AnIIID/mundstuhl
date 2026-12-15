---
scope: dir
updated_at: 2026-12-15
context_version: 1
---
## Map
- Start.cmd öffnet die eigenständige Variante des Schädellabors. start.py liefert nur freigegebene Dateien über 127.0.0.1:8776.
- artikulation.mjs erzeugt die Ziel- und Bewegungsspuren. labor.mjs nutzt den WebGL-Kopf, die Lautprofile und die Medienzeit für den Vergleich.
- Die Studio-Sätze haben IPA-Paare. letterTimes in öffentlichen Ausschnitten liefert geschätzte Formpaare. Ohne Textmarken steuert die Tonspur des Labors die Ziele.

## Conventions
- Die gemeinsame Zeitbasis ist die Tonaufnahme. Federzustände mit 200 Hz und zusätzlichen Kontaktmarken vorberechnen. Der Renderer bekommt eine Pose pro Medienzeit.
- Studio und Kalibrierung nur lesen. Keine privaten Daten über den Vorschau-Server ausliefern. WebGL im isolierten Browser-Tab prüfen.
- artikulation.test.mjs mit node --test starten. browser.test.mjs über browser-script mit --acc --new --front als file:/// URL ausführen.

## Values
<!-- human-owned: agents propose, never auto-edit -->

## Pointers
- ../CONTEXT.md
- ../../web/CONTEXT.md
