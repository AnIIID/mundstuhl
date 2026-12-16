# Browserlogik

- 3D-Mesh (haut=3) nutzt createBust in kopf.js. Ringprofile in Porträtpixeln bei 320 px Breite. Front-UVs je Figur, Rückseite geschätzt. Doppelringe an Lidern und Lippen getrennt halten.

- kopf.js verteilt Wangenziele vor der Projektion. cheekSurface begrenzt 3D-Dehnung. Das Lippenrig führt die Naht, die äußere Doppelreihe teilt Hautknoten.
- Haut V2 (haut=2) nur am Ghul. jawV2 folgt Quellwinkel oder Lauten. createSkinV2 ersetzt die Wangenmechanik. ARAP im Porträt, dann 3D-Kanten begrenzen.

- wiedergabe.js folgt dem Ton mit 25 Hz. Live-Zeiten sind geschätzt.
- puppe.js steuert die Puppe, avatar.js wählt aus acht Kandidaten. gesichtsnetz.js nutzt WebGL 2.
- mundstuhl.html setzt #renderer und #jawMode. Verflüssigen 1 = jawMode aus (wie a62a668), 2 = Kiefermodus.
- studio.py lädt Freigaben beim Start. Neue Skripte erfordern einen Neustart.
- transfer.html nutzt createNora.transfer mit der Videouhr (25 Hz). Nur der Studio-Clip hat Ton.
- laute.js verbindet Gruppen und Profile, lautdiagnose.js zeigt Paare. Skriptreihenfolge beachten.
- ghoul.html über Studio. nora.js vermisst Videos. kopf.js nutzt Porträtpixel und Radiant.
- schaedel.js glättet bei 25 Hz. jawRotation übersetzt Winkel für Kinn und Zahnanker um die 3D-Achse. Lippenspalt separat, Seitenspur optional, kein Vorschub.
- live.js nutzt lokale deutsche Stimmen. Wortmeldungen korrigieren die Schätzung. Sprünge starten am Wortanfang.
- spur.js zeigt IPA nur für kuratierte Paare. germanSpeech ordnet Sprechform und Schreibweise einander zu. CTC expandiert ß zu ss, Live zählt es einfach.
- Die Halskette sitzt auf dem Brustkorb. torsoPose folgt der Medienzeit. Haut und Körperplatte teilen den Versatz. PNG-Platten als 4∶5-Vollbilder, Kopf und Vorderhaar mit Alpha.
- Rig-Punkte in Porträtpixeln je Figur speichern. parent ist ein Punktindex, dock eine feste Griff-ID. Beides schließt sich aus. Die Augenuhr läuft nur außerhalb der Wiedergabe.
- Anzeige und Treffer nutzen dieselben Griffe. Korrekturen speichern dx/dy für Ruhe und volle Öffnung in Porträtpixeln.
- Gemeinsamer Griff für beide Lippenkanten. Die Halsachse ändert die Rotation, Schultermarken folgen dem Brustkorb.

- Live (?live=1) startet ohne Satzproben. Piper im Worker liefert Abschnitte, Qwen liefert PCM-Blöcke. Beide laufen über voiceBus. Im Aufnahmestudio wartet Qwen außer bei Stimmproben auf /align.
- Blickziel nur per Klick mit lokalem Tracker. Ohne Kamera Blick nach vorn. Verdeckter Tab beendet den Stream.
- Porträt und Relief teilen Knoten. Reliefkamera nach Rig-Korrekturen. Ohrseiten sind Bildseiten. Beim Ziehen Zoom und Projektion zurückrechnen.
- Frei versetzte Anker speichern u/v im gemeinsamen Modellraum. Beim Treffen im Relief die sichtbare Dreiecksfläche zurückprojizieren. Die Korrektur dx/dy bleibt in Porträtpixeln.
- Augenanker f1/f2 verschieben die Lidmasken. Feinversatz in Bildpixeln, Seiten aus Bildsicht. Nur die Vorschau übersteuert den Lidwert ohne Medienzeit.

- Erster Text lernt aus B. Weitere Lehrer nur aus vermessenen Videos mit Text. Bewegung und Haut nach Medienzeit, nie aus dem letzten Bild.
- Halshaut folgt dem mittleren Halsglied und Fixpunkten. Eigene Bildplatten nutzen Alpha statt Kinnkontur.
