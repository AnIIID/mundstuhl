# Ghoul in Humanoit am Porträt ausarbeiten

- [x] Vergleich in gleicher Auflösung erfassen und wiederholbare Stapelaufnahme bauen.
- [x] Stirn, Augen und Nase modellieren und die Haut am geformten Kopf ausrichten.
- [x] Lederjacke, Halstuch und Licht abstimmen.
- [x] Detailvergleich, Ansichten, Wiederholbarkeit und Kiefer prüfen. Vorgehen zur Wiederverwendung sichern.

## Wiederholung und Prüfung

Der Aufruf `pwsh -File D:\Projekte\mundstuhl\scripts\humanoit-vergleich.ps1 -Runde leder -Uebernehmen` erzeugt das Archiv neu, öffnet eine Kopie im verbundenen lokalen Editor, nimmt fünf Ansichten auf und prüft die Vergleichsseite. Ohne Übernahme entstehen nur Prüfbilder im Werkzeugordner, das Archiv wird dennoch neu geschrieben. Manuelle Änderungen vorher unter anderem Namen sichern.

161 Precision-Punkte. SHA-256 nach zwei Durchläufen 0FAD6FE46391635128FAC7B2848A16835D3E12539B17BB0A562FBFC916F6CD16.
Lippenmitte in mm bei Kiefer 0 / 50 / 100 / 0 Prozent −0,03 / 15,13 / 28,89 / −0,03. Das belegt keine vollständige Naht.

1122 × 1402 Pixel, feste Bildbereiche, frühere Ansicht um 16 Pixel angehoben. Mittlerer absoluter Grauwertfehler und SSIM in der Frontalansicht.

| Bereich | Fehler alt → neu | SSIM alt → neu |
| --- | --- | --- |
| Stirn | 23,0 → 9,9 | 0,168 → 0,762 |
| Augen | 22,2 → 17,0 | 0,370 → 0,638 |
| Nase | 36,3 → 20,3 | 0,145 → 0,466 |
| Mund | 15,4 → 12,8 | 0,431 → 0,598 |
| Brustbereich inkl. Tuch | 22,6 → 22,2 | 0,272 → 0,267 |

Die Projektion nutzt dasselbe Original. Der Bildabgleich misst daher vor allem Ausrichtung, Licht und Material. Seitliche Sichtprüfung separat anhand der abgeleiteten Perspektiven. Der zusätzliche mittige Verschluss verzog sich durch die Körperbindung. Die asymmetrische Jacke behält ihren eigenen Verschluss. Die Taschenklappen sind in der Seitenansicht noch ausgeprägter als in der Vorlage.

Sechs Ausschnitte, drei Vergleichsmodi, fünf Blickwinkel und schmale Ansicht geprüft. Der separate Plan zum Sprach-Export bleibt offen.
