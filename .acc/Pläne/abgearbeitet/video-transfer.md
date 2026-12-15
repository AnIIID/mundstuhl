# Video auf Nora übertragen

- [x] Noras WebGL-Netz aus normierten Mundmaßen steuern und Lippenkontakt sichern.
- [x] Video lokal mit MediaPipe vermessen und Vorlage, Netz, Porträt und Ergebnis zeitgleich im Studio zeigen.
- [x] Beispiel und Dateiauswahl, Spulen, erneutes Abspielen und die bestehende Nora-Ansicht im Browser prüfen.

Vorgesehene Commits
- Nora aus gemessener Lippenöffnung und Breite steuern
- Video-Transfer mit MediaPipe und synchroner Gegenprobe ins Studio integrieren
- Video-Transfer im Browser prüfen und Versuch dokumentieren

## Prüfung am 15.12.2026

- Studio im isolierten Chrome über einen vorübergehenden lokalen Port geprüft. Die festen Ports waren belegt. Bestehende Prozesse blieben unverändert.
- 96/96 Beispielbilder erkannt. 89/96 verschiedene Positionen bei normaler Wiedergabe im Testfenster aktualisiert. Die Zahl misst die Anzeige der Bildnummer, keine Monitor-Ausgabe.
- Noras WebGL-Bilder erneut mit MediaPipe vermessen. Mittlere absolute Abweichung vom geglätteten Sollwert 0,93 px, maximal 0,24 px Restöffnung bei 24 Verschlüssen. Bei 67 Öffnungen ab 8 px kein falscher Verschluss.
- Gleicher Detektor für Vorlage und Ergebnis. Die Probe stammt aus LatentSync, die Messung prüft keine subjektive Natürlichkeit oder Synchronität zu Phonemen.
- Zweite Datei mit 206/206 erkannten Bildern, Clipwechsel, Zurückspulen, erneutes Abspielen, Stärke 0 %, 390 px Breite und bestehende Nora-Ansicht im Browsertest geprüft.
- Doppelklick ohne Studio separat geprüft. 313/313 Bilder des stummen Originalclips erkannt und Wiedergabe gestartet.
