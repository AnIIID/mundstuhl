# Ghoul im vorhandenen Studio

- [x] Qwen-Texte vor der Wiedergabe am lokal erzeugten Ton ausrichten, Stream als Option erhalten. Ryan-Beispiel und Rückfall prüfen.
- [x] Ausschläge der Kopfpose unabhängig vom Abspielverlauf dämpfen, Haut an Kiefer und Hals prüfen.
- [x] Augäpfel unter den Lidern drehen, ohne Kamera nach vorne schauen. Freiwillige lokale Verfolgung der Augenposition einbauen.
- [x] Browser, Spulen, Kamerastopp und bestehende Rig-Funktionen prüfen.

Commits nach den Arbeitsschritten für Tonabgleich, Kopf und Haut, Blick sowie Prüfung.

## Prüfungen am 15.12.2026

- Browserprüfungen für Ghoul, Labor, Bildrig, Wangen, Relief, Augenanker, Blick und Qwen-Tonabgleich erfolgreich. Nur lokales Testvideo für den Kamerapfad. Keine reale Kamera geprüft.
- Diego Spanisch, Gierwinkel nach Begrenzung, größter 40-ms-Schritt von 3,58° auf 1,80°. 3,6 s ab Bild 625 im Testbrowser mit 214 Aufrufen, kein Rücklauf der Medienzeit. Keine Garantie für jedes Gerät.
- Hautprüfung über 8.318 Posen, 1.227 mit geschlossenen Lippen. Die Flächenkontrolle betrifft den isolierten Wangenanteil. Die Kinnbindung und der feste Hals wurden zusätzlich geprüft.
- Ryan-Text neu erzeugt. Letzter Lauf 17,68 s. 237 Buchstaben vor Wiedergabestart ausgerichtet. Maximal 521 ms Unterschied zur linearen Schätzung. Kein Vergleich mit manuell gesetzten Lautgrenzen.
- Sofortstart, Fehler beim Abgleich und Pufferunterlauf mit simulierten Audioblöcken geprüft. Das eigene Video zur Kameraerkennung wurde aus dem Nora-Porträt gespeist.
