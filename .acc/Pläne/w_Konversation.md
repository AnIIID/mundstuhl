# Konversation und deutsche Lautfolgen

- [x] Deutsche Übungsfolgen generieren, Dauern aus lokaler Synthese lernen und gegen zurückgehaltene Sätze prüfen. Lippenziele aus echten Aufnahmen getrennt behandeln.
- [x] Diego GNM als Einstieg öffnen, Experimente bündeln und eine reduzierte Live-Ansicht mit Texteingabe rechts und Player darunter anbieten.
- [x] Lange Texte stückweise vorlesen, Zeitmarken je Abschnitt verankern und Abbruch ermöglichen.
- [ ] Standard, schmale Displays, Stimmen, Lippenbewegung, Moduswechsel und lange Wiedergabe prüfen.

## Messung

- Lokale Stimme Thorsten. Alle 47 × 47 Übergänge im abbildbaren BAS-Inventar, dazu 320 Sätze. Sechs von 1.761 BAS-Paaren mit nasalen Vokalen sind nicht direkt darstellbar. Doppelvokale werden als Zeichenfolgen verarbeitet.
- Bei acht getrennten Entwicklungssätzen lag der mittlere absolute Fehler der Lautzentren bei vorgegebener Gesamtdauer bei 85,2 ms mit gleich langen Symbolen, 77,1 ms mit Einzelwerten und 66,6 ms mit Folgelaut. Referenz sind interne Piper-Zeiten, keine gefilmten Lippen. Im ersten Versuch mit 64 Sätzen war die Paarvariante schwächer. Die festen Träger der Übungssilben zählen jetzt nicht mehr mit.
- Browserstart über die Wurzel öffnete DiegoGNM. Wechsel zur Konversation mit Texteingabe rechts und Player links unter dem Porträt bei 1920 × 911 geprüft.
- Eric in der Konversation im isolierten Chrome, Ausgabe stumm. 638 Zeichen, elf Abschnitte mit Paarzeiten, 42,46 s im Puffer. Erster Aufruf von AudioBufferSourceNode.start nach 575 ms, Synthese noch aktiv. Einzelmessung ohne Messung der Lautsprecherlatenz.
- Thorsten mit 2.024 Zeichen in 45 Abschnitten, 111,20 s Ton. Alle Abschnitte ohne Lücke auf der Playeruhr. 359 geschlossene M/B/P-Ziele im Rig. Prüft den internen Kontakt zum vorgegebenen Zeitpunkt, keine Bild-Ton-Abweichung an einem Sprecher. Abbruch, Ersetzen und Sprung in den letzten Abschnitt erfolgreich.

