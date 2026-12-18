# Browserlogik

- 3D-Mesh (haut=3) über createBust in kopf.js. Ringprofile in Porträtpixeln bei 320 px Breite. Front-UVs je Figur, Rückseite geschätzt. Doppelringe an Lidern und Lippen trennen.

- kopf.js verteilt Wangenziele vor der Projektion. cheekSurface begrenzt 3D-Dehnung. Lippenrig führt Naht, äußere Doppelreihe teilt Hautknoten.
- Haut V2 (haut=2) nur am Ghul. jawV2 folgt Quellwinkel oder Lauten. createSkinV2 ersetzt Wangenmechanik. ARAP im Porträt, dann 3D-Kanten begrenzen.

- wiedergabe.js folgt dem Ton mit 25 Hz. Live-Zeiten geschätzt.
- puppe.js steuert Puppe, avatar.js wählt aus acht Kandidaten. gesichtsnetz.js nutzt WebGL 2.
- mundstuhl.html setzt #renderer und #jawMode. Verflüssigen 1 = jawMode aus (wie a62a668), 2 = Kiefermodus.
- studio.py liest Skriptfreigaben nur beim Start.
- transfer.html nutzt createNora.transfer mit der Videouhr (25 Hz). Ton nur im Studio-Clip.
- laute.js verbindet Gruppen und Profile, lautdiagnose.js zeigt Paare. Skriptreihenfolge beachten.
- ghoul.html über Studio. nora.js vermisst Videos. kopf.js nutzt Porträtpixel und Radiant.
- schaedel.js glättet bei 25 Hz. jawRotation dreht Kinn und Zahnanker um die 3D-Achse. Lippenspalt separat, Seitenspur optional, kein Vorschub.
- DiegoGNM nutzt indexAt/timeAt für eigene Bildzeiten. Konturwahl ändert nur den Spalt. Kein Lernclip.
- live.js teilt Texte. Systemstimmen melden Wortzeiten. Sprünge zum Wortanfang.
- Qwen-Abschnitte bündeln Kurzsätze bis 55 Zeichen. Vorlauf-Stille fällt je Abschnitt weg. Schätzung rechnet 0,45 s Pause je innerem Satzzeichen.
- spur.js zeigt IPA nur für kuratierte Paare. germanSpeech verknüpft Sprechform und Schrift. CTC expandiert ß zu ss, Live zählt es einfach.
- Halskette am Brustkorb. torsoPose folgt Medienzeit. Haut und Körperplatte teilen Versatz. PNG-Platten als 4∶5-Vollbilder, Kopf und Vorderhaar mit Alpha.
- Rig-Punkte je Figur in Porträtpixeln. Entweder parent (Punktindex) oder dock (feste Griff-ID). Augenuhr nur außerhalb der Wiedergabe.
- Gleiche Griffe für Anzeige und Treffer. Korrekturen dx/dy für Ruhe und volle Öffnung in Porträtpixeln.
- Ein Griff für beide Lippenkanten. Halsachse ändert Rotation, Schultermarken folgen Brustkorb.

- Einstieg DiegoGNM. Konversation (?live=1) nutzt lokale Abschnittszeiten, Piper-Dauern oder IPA-Schätzung. /align nur für kurze Studioaufnahmen.
- Blickziel per Klick mit lokalem Tracker. Ohne Kamera Blick nach vorn. Verdeckter Tab beendet Stream.
- Porträt und Relief teilen Knoten. Reliefkamera nach Rig-Korrekturen. Ohrseiten = Bildseiten. Beim Ziehen Zoom und Projektion zurückrechnen.
- Freie Anker speichern u/v im Modellraum. Beim Treffen im Relief sichtbare Dreiecksfläche zurückprojizieren. dx/dy in Porträtpixeln.
- f1/f2 verschieben Lidmasken. Feinversatz in Bildpixeln, Seiten aus Bildsicht. Nur Vorschau übersteuert Lidwert ohne Medienzeit.

- Erster Text lernt aus B. Weitere Lehrer nur mit Videovermessung und Text. Bewegung und Haut nur nach Medienzeit.
- Halshaut folgt dem mittleren Halsglied und Fixpunkten. Eigene Bildplatten nutzen Alpha statt Kinnkontur.
