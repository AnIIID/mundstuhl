# Headtracking-Sim

- Eigenständige Browser-Demo, unabhängig vom Mundstuhl-Studio. Einstieg `index.html`, Ablauf und Projektion in `app.js`, Szenenkatalog in `scenes.js`.
- Bildschirm liegt bei z=0, Blickpunkt davor, Szene dahinter. Asymmetrische Projektion, kein lookAt. Fernebene 3000, weil Szenen bis z≈-900 reichen.
- Webcam: One-Euro-Filter, Tiefe am steifsten; Vorhersage nur x/y ab 8 cm/s, max. 60 ms. Wirkung 1.0× ist geometrisch richtig.
- MediaPipe und Modell vom CDN, nicht in Git. Three.js liegt lokal in `vendor/`.
- Aquariumfische: Profile auf flachem #FF00FF in `bilder/fische/`, Kopf nach rechts. `reef()` ist ein O(n²)-Schwarm mit harter Kapseltrennung; ab ~250 Fischen Raster einbauen.
- Nach JS-Änderung den `?v=`-Parameter in `index.html` hochzählen, sonst lädt der Browser alten Code.
- `start-preview.ps1` startet per WMI auf Port 5013, damit der Server das Ende eines Agentenlaufs überlebt. Fremde Prozesse nie beenden.
