# Ghoul und Nora direkt im Browser sprechen lassen

- [x] Serverstatus, bisherige Texteingabe und lokale Stimmen prüfen.
- [x] Lokale Stimmen mit Wortgrenzen und Bewegungsprofilen verbinden.
- [x] Abschicken, Unterbrechen und Wiedergabe in die Oberfläche integrieren.
- [x] Startzeit, Markierungen, Wiedergabe, fehlende Stimmen und bisherige Funktionen im Browser prüfen.
- [x] Einstieg dokumentieren und den erreichbaren Studio-Port verifizieren.

## Prüfung am 15.12.2026

- Port 8775 war nicht belegt. Der lokale Studio-Server liefert die fünf geänderten Webdateien bytegleich. Der reguläre Start erkennt ihn wieder.
- Der isolierte Chrome meldete Hedda, Katja und Stefan als lokale deutsche Stimmen. Nach Netztrennung im geladenen Tab kamen die Live-Texte ohne Fetch aus. Ein simulierter rein entfernter Stimmenbestand blieb ungenutzt.
- Beim Wechsel aus der Videoanalyse zu Hedda meldete Chrome nach 71 ms den Start und nach 177 ms das erste Wort. Mit Katja und 500 Zeichen waren es 95 und 181 ms. Gemessen wurden Browserereignisse, nicht die Lautsprecherausgabe.
- Unterbrechen und Wechsel zu Stefan brauchten im Offline-Test 678 ms bis zum Start. Bei sechs aufeinanderfolgenden Eingaben mit Hedda lagen die Startmeldungen zwischen 38 und 761 ms.
- Live-Test mit Ghoul, Nora, Pause, Sprung zu „Köln“, Tempo, Ende und nicht erreichbarem Serena-Server. Die Schätzung folgt den Wortmeldungen. Beim Fortsetzen beginnt der Ton am Wortanfang.
- Bestehende Ghoul-Prüfung mit 96 Videobildern, 32 Paaren, allen Ebenen und 390 px Breite bestanden. Keine veränderten Pixel in den geprüften Rahmen- und Schulterstreifen.
