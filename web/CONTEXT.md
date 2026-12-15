# Browserlogik

- createGhoulSkin in kopf.js verteilt lokale Züge vor der Kopfprojektion. Die Wangenkanäle sind Zielversätze. Die Lippennaht bleibt beim Lippenrig, die äußere Doppelreihe teilt Hautknoten.

- wiedergabe.js nutzt den Ton als Zeitbasis bei 25 Bildern/s. Live-Zeiten sind geschätzt.
- puppe.js steuert die Puppe, avatar.js wählt aus acht Kandidaten. gesichtsnetz.js nutzt WebGL 2.
- Die Ansichtsleiste in mundstuhl.html setzt nur #renderer und #jawMode. Verflüssigen 1 = jawMode aus (bildgleich zu a62a668), 2 = Kiefermodus.
- studio.py liest die Freigabeliste beim Start. Neue web/*.js liefert ein laufender Server erst nach einem Neustart aus.
- transfer.html nutzt createNora.transfer mit der Videouhr bei 25 Hz. Der Studio-Clip hat Ton, der eingebettete Quellclip beim Doppelklick ist stumm.
- laute.js verbindet Lautgruppen und Profile. lautdiagnose.js zeigt die Paare. Die Skriptreihenfolge in mundstuhl.html beachten.
- ghoul.html lädt über das Studio. studio.js folgt der Medienzeit. nora.js liefert beiden Ansichten die Videovermessung. kopf.js nutzt Porträtpixel und Winkel in Radiant.
- schaedel.js glättet die Kopfrotation auf der 25-Hz-Spur. Kieferwinkel und Lippenspalt getrennt halten.
- live.js nutzt ausschließlich lokale deutsche Browserstimmen. Wortmeldungen führen die geschätzte Zeitleiste nach. Sprünge starten die Stimme am Wortanfang.
- spur.js zeigt IPA nur für kuratierte Paare. Serena-Aufnahmen nutzen CTC-Buchstabenanker (ß belegt zwei). Live zählt ß als ein Zeichen.
- Die Halskette bewegt den Ghoul-Kopf über einem festen Körper. Importierte PNG-Platten sind gleich große 4∶5-Vollbilder in der Ghoul-Kadrierung. Kopf und vordere Haare brauchen Alpha.
- studio.js speichert Griffgrößen und Rig-Punkte im Browser. Koordinaten in Porträtpixeln, parent ist ein Index pro Figur. Die separate Augenuhr läuft nur außerhalb der Wiedergabe.
- kopf.js nutzt gemeinsame Griffe für Anzeige und Trefferprüfung. Korrekturen speichern je Punkt dx/dy in Porträtpixeln für das Ruhebild und zusätzlich für die volle Mundöffnung.
- Die Lippennaht hat einen gemeinsamen Griff für beide Kanten. Die Halsachse ändert die Rotation, die Schultermarken bleiben fest.

- qwen.js richtet neue Texte vor dem Start über /align am gepufferten Ton aus. Sofortstart und Rückfall schätzen die Zeiten. CTC expandiert ß.
- Blickziel nur per Klick mit lokalem Tracker. Ohne Kamera Blick nach vorn. Verdeckter Tab beendet den Stream.
- Porträt und Relief verwenden dieselben verformten Knoten. Die Reliefkamera folgt nach den Rig-Korrekturen. Ohrseiten sind Bildseiten. Beim Ziehen Zoom und Kameraprojektion zurückrechnen.
- Frei versetzte Anker speichern u/v im gemeinsamen Modellraum. Beim Treffen im Relief die sichtbare Dreiecksfläche zurückprojizieren. Die Korrektur dx/dy bleibt in Porträtpixeln.
- Augenanker f1/f2 verschieben die Lidmasken. Feinversatz in Bildpixeln, Seiten aus Bildsicht. Nur die Vorschau übersteuert den Lidwert ohne Medienzeit.
