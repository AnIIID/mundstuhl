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
- spur.js zeigt IPA nur für kuratierte Paare. germanSpeech ordnet Sprechform und Schreibweise einander zu. CTC expandiert ß zu ss, Live zählt es einfach.
- Die Halskette sitzt auf dem Brustkorb. torsoPose folgt der Medienzeit. Haut und Körperplatte teilen den Versatz. PNG-Platten als 4∶5-Vollbilder, Kopf und Vorderhaar mit Alpha.
- Rig-Punkte in Porträtpixeln je Figur speichern. parent ist ein Punktindex, dock eine feste Griff-ID. Beides schließt sich aus. Die Augenuhr läuft nur außerhalb der Wiedergabe.
- Anzeige und Treffer nutzen dieselben Griffe. Korrekturen speichern dx/dy für Ruhe und volle Öffnung in Porträtpixeln.
- Gemeinsamer Griff für beide Lippenkanten. Die Halsachse ändert die Rotation, Schultermarken folgen dem Brustkorb.

- qwen.js nutzt für Synthese und /align dieselbe Sprechform. Sofortstart und Rückfall schätzen die Zeiten. Erneuter Abgleich nutzt den vorhandenen Ton.
- Blickziel nur per Klick mit lokalem Tracker. Ohne Kamera Blick nach vorn. Verdeckter Tab beendet den Stream.
- Porträt und Relief verwenden dieselben verformten Knoten. Die Reliefkamera folgt nach den Rig-Korrekturen. Ohrseiten sind Bildseiten. Beim Ziehen Zoom und Kameraprojektion zurückrechnen.
- Frei versetzte Anker speichern u/v im gemeinsamen Modellraum. Beim Treffen im Relief die sichtbare Dreiecksfläche zurückprojizieren. Die Korrektur dx/dy bleibt in Porträtpixeln.
- Augenanker f1/f2 verschieben die Lidmasken. Feinversatz in Bildpixeln, Seiten aus Bildsicht. Nur die Vorschau übersteuert den Lidwert ohne Medienzeit.

- Beide Figuren lernen beim ersten eigenen Text aus B. Weitere Lehrer nur aus vermessenen Videos mit Text. Bewegung und Haut an der Medienzeit abtasten, nie aus dem letzten Bild.
- Halshaut folgt dem mittleren Halsglied und Fixpunkten. Eigene Bildplatten nutzen Alpha statt Kinnkontur.
