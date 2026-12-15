# Headtracking-Sim

Browser-Demo: Der Bildschirm wird zum Fenster. Die Webcam misst die Augen, eine schiefe Projektion (off-axis projection) passt die Perspektive an den Kopf an. Sechs Szenen, zuerst das Hotel-Aquarium mit Fotofischen im Schwarm.

## Starten

1. `start-preview.ps1` ausführen (Windows, Python 3 im Suchpfad). Es startet einen lokalen Server auf Port 5013, losgelöst vom aufrufenden Prozess.
2. http://127.0.0.1:5013/ öffnen, **Webcam starten**, Zugriff erlauben, Vollbild.
3. Bildschirmbreite eintragen. Stimmt der angezeigte Abstand nicht mit dem Maßband, Kamerawinkel anpassen.

Ohne Kamera steuern Maus und Pfeiltasten. Szenen: Tasten 1–6, N für die nächste. Die Webcam braucht localhost oder HTTPS.

## Abhängigkeiten

- Three.js r128 lokal in `vendor/three.min.js`.
- MediaPipe Tasks Vision 0.10.21 und das Face-Landmarker-Modell kommen vom CDN (Internet nötig). Webcam-Bilder bleiben lokal, nichts wird hochgeladen.
- Fisch- und Meeresbilder in `bilder/` wurden mit Codex erzeugt.
