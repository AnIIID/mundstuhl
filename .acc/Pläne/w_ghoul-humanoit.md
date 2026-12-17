# Ghoul in Humanoit

- [x] Humanoit-Editor lokal installieren und Charakterdaten prüfen. Stand c2bf0ab, 0/15 Pflichtdateien.
- [x] Editor und Companion gemeinsam starten. Wiederaufruf mit unveränderten Prozess-IDs, Fremdport und Dienststart separat getestet. ACC-Chrome meldet „Companion is running“.
- [x] Editierbaren Entwurf mit 31 Reglern, vier Kleidungsstücken und Frontreferenz erstellen. Reglerbereiche, Garderobe, Referenzposition und Prüfsummen mit dem Generator kontrolliert.
- [x] GLB-Lader und Gesichtssteuerung in Mundstuhl ergänzen. Das separate Prüfmodell verwendet die Originalvorlage und 24 eigene Formen.
- [x] Dieselbe Aufnahme im Browser zwischen beiden 3D-Ansichten wechseln. Alle 12 Prüfungen des neuen Tests und 12 des bisherigen 3D-Mesh-Tests bestanden.
- [x] Lippenabstand am Prüfmodell an 35 Punktpaaren messen. Maximal 24,25 mm bei A, 0 mm bei M/B/P. Deutscher Beispielsatz 3,76 s bis zum Ende abgespielt, Kiefer bei M/B/P und zum Schluss geschlossen.
- [x] Originalbild an der Humanoit-Schablone ausrichten, Haut und Lippen übertragen, Scheitel und Silhouette formen und das Archiv lokal prüfen.
- [x] Lokalen Zustand prüfen. Companion im ACC-Profil verbunden, Paketprüfung 15/15, Import der Figur im Editor erfolgreich. Keine Anbieterbedingungen durch den Agenten bestätigt.
- [x] Figur in Humanoit importieren und frontal und gedreht abgleichen. Hautfarbe und Normalen an den Kopf binden, seitliche Haut ergänzen, Halstuch als eigene Geometrie anpassen. Nasenhöhle teilweise durch Textur angedeutet.
- [x] Projekt erneut erzeugen und SHA-256 vergleichen. Identisch. Bei auf Augenhöhe und Kinn ausgerichteter Frontprojektion 168 px Augenabstand und Lippenmitte bei Zeile 573. Vertikaler Abstand der zentralen Lippenmarken in mm bei Kiefer 0 / 50 / 100 / 0 Prozent gemessen (0,08 / 15,26 / 29,05 / 0,08).
- [ ] Nach separater Zustimmung zum Export im Editor „Joints and shapes“ lokal exportieren, den echten Humanoit-Ghoul in Mundstuhl mit beiden Aufnahmen prüfen und den Lippenschluss neu vermessen.

## Wiederholen

- `D:\Projekte\mundstuhl\Humanoit.cmd` startet Companion und Editor bei Bedarf und öffnet http://localhost:5848/editor. Mit `-NoOpen` entfällt das Öffnen des Browsers.
- Beim ersten Start „Connect“ wählen, http://localhost:5848 im zweiten Fenster prüfen und „Allow connection“ bestätigen. „Remember this connection“ gilt pro Browserprofil und Adresse.
- Das Projekt `D:\Projekte\mundstuhl\ergebnis\ghoul-lederjacke.humanoit` unter „Open → Import file“ als Kopie öffnen. Der Generator `D:\Projekte\mundstuhl\scripts\export\humanoit-figur.mjs` braucht die verifizierten Companion-Pakete und die lokale Python-Umgebung mit Pillow. Er erzeugt die Figur aus dem Original und prüft das Archiv sowie den Kiefer.
- Mundstuhl über `D:\Projekte\mundstuhl\Mundstuhl.cmd` starten. Für den Vergleich „Humanoit“ wählen und „GLB laden“. Alternativ den lokalen Export als `D:\Projekte\mundstuhl\_tools\ghoul-humanoit.glb` ablegen. Private Modelle bleiben lokal.
- Browser-Test mit MUNDSTUHL_URL und browser-script --acc --new --front über `D:\Projekte\mundstuhl\tests\ghoul-humanoit.mjs`. Die geometrische Nahtmessung ist spezifisch für das Prüfmodell.
