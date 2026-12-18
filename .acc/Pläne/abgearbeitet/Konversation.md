# Konversation und deutsche Lautfolgen

- [x] Deutsche Übungsfolgen generieren, Dauern aus lokaler Synthese lernen und gegen zurückgehaltene Sätze prüfen. Lippenziele aus echten Aufnahmen getrennt behandeln.
- [x] Diego GNM als Einstieg öffnen, Experimente bündeln und eine reduzierte Live-Ansicht mit Texteingabe rechts und Player darunter anbieten.
- [x] Lange Texte stückweise vorlesen, Zeitmarken je Abschnitt verankern und Abbruch ermöglichen.
- [x] Standard, schmale Displays, Stimmen, Lippenbewegung, Moduswechsel und lange Wiedergabe prüfen.

## Messung

- Lokale Stimme Thorsten. Alle 47 × 47 Übergänge im abbildbaren BAS-Inventar, dazu 320 Sätze. Sechs von 1.761 BAS-Paaren mit nasalen Vokalen sind nicht direkt darstellbar. Doppelvokale werden als Zeichenfolgen verarbeitet.
- Bei acht getrennten Entwicklungssätzen lag der mittlere absolute Fehler der Lautzentren bei vorgegebener Gesamtdauer bei 85,2 ms mit gleich langen Symbolen, 77,1 ms mit Einzelwerten und 66,6 ms mit Folgelaut. Referenz sind interne Piper-Zeiten, keine gefilmten Lippen. Im ersten Versuch mit 64 Sätzen war die Paarvariante schwächer. Die festen Träger der Übungssilben zählen jetzt nicht mehr mit.
- Browserstart über die Wurzel öffnete DiegoGNM. Wechsel zur Konversation mit Texteingabe rechts und Player links unter dem Porträt bei 1920 × 911 geprüft.
- Eric in der Konversation im isolierten Chrome, Ausgabe stumm. 638 Zeichen, elf Abschnitte mit Paarzeiten, 42,46 s im Puffer. Erster Aufruf von AudioBufferSourceNode.start nach 575 ms, Synthese noch aktiv. Einzelmessung ohne Messung der Lautsprecherlatenz.
- Thorsten mit 2.024 Zeichen in 45 Abschnitten, 111,20 s Ton. Alle Abschnitte ohne Lücke auf der Playeruhr. 359 geschlossene M/B/P-Ziele im Rig. Prüft den internen Kontakt zum vorgegebenen Zeitpunkt, keine Bild-Ton-Abweichung an einem Sprecher. Abbruch, Ersetzen und Sprung in den letzten Abschnitt erfolgreich.
- Zweiter kombinierter Browserlauf nach dem Studio-Tonabgleich. Thorsten 112,55 s, Eric 49,89 s. Eric startete bei sofortigem Abschicken nach Stimmwahl in 8,56 s, danach mit geladenem Modell in 622 ms (45 Zeichen). Alle elf Abschnitte des langen Textes in Reihenfolge kontrolliert.
- Unabhängige Prüfung mit zwölf weiteren Sätzen und 427 alphabetischen Lautzeichen. Mittlerer absoluter Fehler der Lautmitten 64,12 ms bei Gleichverteilung, 55,03 ms mit Einzelwerten und 51,46 ms mit Paaren. Als Ziel dienen die Ausgabezeiten des lokalen Thorsten-Modells bei deaktiviertem Rauschen, wie im Training. Keine Messung am Eric-Ton oder an echten Lippen.
- Prüfsätze für diesen Vergleich in Reihenfolge. Wer backt am Sonntag die Waffeln? Bitte ruf mich nach dem Frühstück an. Im Kühlschrank steht eine Flasche Milch. Die Kinder sind draußen im Schnee. Das Gemüse kommt frisch vom Wochenmarkt. Wo hast du den Schlüssel hingelegt? Am frühen Abend wurde der Himmel rot. Obwohl der Wind weht, bleibt es hier warm. Manchmal denke ich an unseren ersten Urlaub. Hörst du die Vögel vor dem Fenster? Auf dem Heimweg fuhr Paul mit dem Fahrrad. Wir würden uns über deinen Besuch freuen.
- Konversation bei 320, 390, 768 und 1440 Pixeln geprüft. Außerdem bestanden die Browserprüfungen für GNM, Piper, Kopftreue, Labor, Mesh, Ghoul, Lernen, Sprechbewegung, lokale Systemstimmen und Qwen-Tonabgleich sowie der Zahlentest. Beim ersten Ghoul-Lauf scheiterte die Messung der drei Kopfwinkel des Videoimports. In isolierter Messung und Wiederholung unauffällig. Die Tests für den Studio-Satz wählen jetzt den expliziten Studioeinstieg, der manuelle CTC-Test startet mit einer direkten Stimmprobe.
- Kein Push. Frühere lokale Commits enthalten Diego-Bildmaterial.

