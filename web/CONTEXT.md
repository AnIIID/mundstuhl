# Browserlogik

- kopf.js verteilt Hautzüge vor der Projektion (createGhoulSkin). Wangenwerte sind Zielversätze. Das Lippenrig führt die Naht, die äußere Doppelreihe teilt Hautknoten.

- wiedergabe.js folgt dem Ton mit 25 Hz. Live-Zeiten sind geschätzt.
- puppe.js steuert die Puppe, avatar.js wählt aus acht Kandidaten. gesichtsnetz.js nutzt WebGL 2.
- Die Ansichtsleiste in mundstuhl.html setzt nur #renderer und #jawMode. Verflüssigen 1 = jawMode aus (bildgleich zu a62a668), 2 = Kiefermodus.
- studio.py lädt Freigaben beim Start. Neue Skripte erfordern einen Neustart.
- transfer.html nutzt createNora.transfer mit der Videouhr (25 Hz). Nur der Studio-Clip hat Ton.
- laute.js verbindet Gruppen und Profile, lautdiagnose.js zeigt Paare. Skriptreihenfolge beachten.
- ghoul.html lädt über das Studio. studio.js folgt der Medienzeit. nora.js liefert beiden Ansichten die Videovermessung. kopf.js nutzt Porträtpixel und Winkel in Radiant.
- schaedel.js glättet die Kopfrotation auf der 25-Hz-Spur. Kieferwinkel und Lippenspalt getrennt halten.
- live.js nutzt lokale deutsche Stimmen. Wortmeldungen korrigieren die Schätzung. Sprünge starten am Wortanfang.
- spur.js zeigt IPA nur für kuratierte Paare. Serena-Aufnahmen nutzen CTC-Buchstabenanker (ß belegt zwei). Live zählt ß als ein Zeichen.
- Die Halskette sitzt auf dem Brustkorb. torsoPose folgt der Medienzeit. Haut und Körperplatte teilen denselben Versatz. PNG-Platten als gleich große 4∶5-Vollbilder im Ghoul-Ausschnitt, Kopf und Vorderhaar mit Alpha.
- studio.js speichert Griffgrößen und Rig-Punkte im Browser. Koordinaten in Porträtpixeln, parent ist ein Index pro Figur. Die separate Augenuhr läuft nur außerhalb der Wiedergabe.
- kopf.js nutzt gemeinsame Griffe für Anzeige und Trefferprüfung. Korrekturen speichern je Punkt dx/dy in Porträtpixeln für das Ruhebild und zusätzlich für die volle Mundöffnung.
- Die Lippennaht hat einen gemeinsamen Griff für beide Kanten. Die Halsachse ändert die Rotation, die Schultermarken folgen dem Ghoul-Brustkorb.

- qwen.js richtet neue Texte vor dem Start über /align am gepufferten Ton aus. Sofortstart und Rückfall schätzen die Zeiten. CTC expandiert ß.
- Blickziel nur per Klick mit lokalem Tracker. Ohne Kamera Blick nach vorn. Verdeckter Tab beendet den Stream.
- Porträt und Relief verwenden dieselben verformten Knoten. Die Reliefkamera folgt nach den Rig-Korrekturen. Ohrseiten sind Bildseiten. Beim Ziehen Zoom und Kameraprojektion zurückrechnen.
- Frei versetzte Anker speichern u/v im gemeinsamen Modellraum. Beim Treffen im Relief die sichtbare Dreiecksfläche zurückprojizieren. Die Korrektur dx/dy bleibt in Porträtpixeln.
- Augenanker f1/f2 verschieben die Lidmasken. Feinversatz in Bildpixeln, Seiten aus Bildsicht. Nur die Vorschau übersteuert den Lidwert ohne Medienzeit.

- Ghoul lernt für Sätze und eigene Texte aus B oder vermessenen Videos mit Textzuordnung. Fehlende Messungen überspringen.
- Halshaut folgt dem mittleren Halsglied und Fixpunkten. Eigene Bildplatten nutzen Alpha statt Kinnkontur.
