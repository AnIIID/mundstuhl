# Browserlogik

- 3D-Mesh (haut=3) über createBust. Ringprofile bei 320 px Breite. Front-UVs je Figur, Rückseite geschätzt. Doppelringe an Lidern und Lippen trennen.

- kopf.js verteilt Wangenziele vor der Projektion. cheekSurface begrenzt 3D-Dehnung. Lippenrig führt Naht, äußere Doppelreihe teilt Hautknoten.
- Haut V2 (haut=2) nur am Ghul. jawV2 folgt Quellwinkel oder Lauten. createSkinV2 ersetzt Wangenmechanik. ARAP im Porträt, dann 3D-Kanten begrenzen.

- wiedergabe.js folgt dem Ton mit 25 Hz. Live-Zeiten geschätzt.
- puppe.js steuert Puppe, avatar.js wählt aus acht Kandidaten. gesichtsnetz.js nutzt WebGL 2.
- mundstuhl.html setzt #renderer und #jawMode. Verflüssigen 1 = jawMode aus (wie a62a668), 2 = Kiefermodus.
- Das Studio prüft JS unter web und daten sowie WebP direkt unter quelle/ebenen pro Abruf. Neue PNG-Vorschauen in scripts/studio.py freigeben und das Studio aktualisieren.
- transfer.html nutzt createNora.transfer mit der Videouhr (25 Hz). Ton nur im Studio-Clip.
- laute.js verbindet Gruppen und Profile, lautdiagnose.js zeigt Paare. Skriptreihenfolge beachten.
- ghoul.html über Studio. nora.js vermisst Videos. kopf.js nutzt Porträtpixel und Radiant.
- figuren.js beschreibt Figuren mit eigenen Ebenen (ghulfrau, fiete). Gewichte rechnen im Rigraum des Ghuls, k und mouth legen ihn ins Porträt. Fotos nie auf Ghul-Anker ziehen.
- layered trennt Kulisse, Körper und Kopf. front legt den Kragen vor das Kinn. Neue Figur: Eintrag in figures, avatarIds, Knopf und Option.
- figur=vault nutzt in kopf.js die 1199×1312-Kontur mit Haarmaske und fester Kulisse.
- schaedel.js glättet bei 25 Hz. jawRotation dreht Kinn und Zahnanker um die 3D-Achse. Lippenspalt separat, Seitenspur optional, kein Vorschub.
- DiegoGNM behält Ghul oder Vault. indexAt/timeAt für Bildzeiten. Konturwahl ändert nur den Spalt. Kein Lernclip.
- live.js teilt Texte. Systemstimmen melden Wortzeiten. Sprünge zum Wortanfang.
- Sprechproben mit Qwen nutzen CTC vor Wiedergabe. Direktstream schätzt per Lautpaaren und Pausen.
- spur.js zeigt IPA für kuratierte Paare. germanSpeech normalisiert Zahlen vor Satzzeichen. CTC expandiert ß zu ss, Live nicht.
- Halskette am Brustkorb. torsoPose folgt Medienzeit. Haut und Körperplatte teilen Versatz. PNG-Platten als 4∶5-Vollbilder, Kopf und Vorderhaar mit Alpha.
- Rig-Punkte je Figur in Porträtpixeln. Entweder parent (Punktindex) oder dock (feste Griff-ID). Augenuhr nur außerhalb der Wiedergabe.
- Anzeige und Treffer teilen Griffe, beide Lippenkanten einen. dx/dy in Ruhe und offen in Porträtpixeln. Halsachse dreht, Schultern folgen Brustkorb.

- Einstieg Sprechproben. Mikrofon in sprechprobe.js. Im Dialog korrigiert Qwen nur künftige Laute. /align bis 500 Zeichen und 90 s.
- Blickziel per Klick mit lokalem Tracker. Ohne Kamera Blick nach vorn. Verdeckter Tab beendet Stream.
- Porträt und Relief teilen Knoten. Kamera nach Rig-Korrekturen. Ohrseiten = Bildseiten. Zoom und Projektion zurückrechnen.
- Freie Anker mit u/v im Modellraum. Im Relief sichtbares Dreieck zurückprojizieren. dx/dy in Porträtpixeln.
- f1/f2 verschieben Lidmasken. Feinversatz in Bildpixeln, Seiten aus Bildsicht. Nur Vorschau übersteuert Lidwert ohne Medienzeit.

- Erst aus B lernen. Weitere Lehrer mit Videovermessung und Text. Bewegung und Haut nach Medienzeit.
- Halshaut folgt Halsmitte und Fixpunkten. Eigene Platten mit Alpha statt Kinnkontur.
