# Ghul im Clay-Modus an das Porträt anpassen

- [x] Kamera und Referenz kalibrieren, unveränderte Front und Drehung sichern.
- [x] Nasenhöhle, Augen, Narbe, Wangen und Kiefer anhand der Projektion modellieren.
- [x] Clay und Studio bei gleicher Kamera prüfen, Kiefer und Archiv testen, Vergleich sichern.

## Prüfung

- 254 editierbare Precision-Punkte. An 20 manuell bestimmten Bildmarken sank die mittlere Abweichung von 10,60 auf 0,04 px, die größte von 39,37 auf 0,18 px. Die Marken gehören zur Anpassung. Sie validieren weder die Tiefe noch die gesamte Kontur.
- Im Editor füllte die Vorlage bei gleicher Kamera zunächst 720,33 von 767 Zeilen, nach Korrektur 767 von 767. Unterlid rechts im Bild bei (647,00 / 410,82), Nasenrand bei (579,00 / 451,00).
- Die seitlichen Quellen sind abgeleitete Ansichten. Im Clay-Modus bleiben Narbe und Wangenfurchen weicher als auf dem Porträt.
- Je fünf Ansichten in Clay und Studio. Schieber, Ausschnitte, Differenz und Mobilansicht geprüft. Vertikaler Lippenabstand in mm bei Kiefer 0 / 50 / 100 / 0 Prozent gerundet −0,08 / 15,11 / 28,89 / −0,08. Nur Lippenmitte geprüft.
- Zweiter Build mit gleicher SHA-256 6AF22852449A4401C77352A4BE46C44953A03487DC73DFEF1942DEDDC098CE70.
- Aus dem Projektstamm mit dem Skript `D:\Projekte\mundstuhl\scripts\humanoit-vergleich.ps1` und den Argumenten `-Runde passform -Uebernehmen` wiederholen.
