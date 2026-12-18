# Satzzeichen und Kopfkontur in Mundstuhl

schreibt: `D:\Projekte\mundstuhl\web\live.js`, `D:\Projekte\mundstuhl\web\spur.js`, `D:\Projekte\mundstuhl\web\qwen.js`, `D:\Projekte\mundstuhl\web\kopf.js`, `D:\Projekte\mundstuhl\web\studio.js`, `D:\Projekte\mundstuhl\web\ghoul.html`, `D:\Projekte\mundstuhl\web\studio.css`, `D:\Projekte\mundstuhl\web\schaedel.js`, `D:\Projekte\mundstuhl\web\CONTEXT.md`, eigene Tests unter `D:\Projekte\mundstuhl\tests`
session: desktop-chat-session-e5ec4309-bd22-46d7-addf-3d248c5c6b9b
zuletzt: 18.12.2026 22:30 MEZ

- [x] Satzgrenzen, Phoneme und Ausgangsbild prüfen.
- [x] Sprechform, Abschnittsgrenzen und Pausen mit Satzzeichen prüfen und korrigieren.
  - Node-Tests zu Satzzeichen und Zahlen, Browserproben mit Systemstimme, Konversation (45 Abschnitte, 322 Verschlüsse) und Sprechbewegung bestanden.
- [x] Kopf einschließlich Haaren, Ohren und Kinn im Porträt vom Hintergrund trennen.
- [x] Figurenwahl zwischen Konversation und Diego GNM erhalten.
- [x] Diego GNM am Porträt prüfen, ebenso Konversation und Wechsel der Figuren.
  - 60 Bilder und vier zusätzliche Posen. In den geprüften Außenflächen und vor dem Rahmen blieben alle Pixel gleich. Haare und Kragen bewegen sich, Konturwechsel ändert 19.573 Pixel im Mundfenster.
  - Browserprüfungen für GNM, Kopf, Hals, Mesh, Labor, Konversation (320 bis 1440 px), Piper und Qwen-Tonabgleich bestanden.
- [ ] Qwen bei unterschiedlichem Sprechtempo anhand gemessener Pausen nachführen. Eric sprach denselben Text bis 5,65 und 8,30 s.
