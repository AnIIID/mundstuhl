# Browserlogik

- wiedergabe.js nutzt den Ton als Zeitbasis bei 25 Bildern/s. Live-Zeiten sind geschätzt.
- puppe.js steuert die Puppe, avatar.js wählt aus acht Kandidaten. gesichtsnetz.js nutzt WebGL 2.
- Die Ansichtsleiste in mundstuhl.html setzt nur #renderer und #jawMode. Verflüssigen 1 = jawMode aus (bildgleich zu a62a668), 2 = Kiefermodus.
- studio.py liest die Freigabeliste beim Start. Neue web/*.js liefert ein laufender Server erst nach einem Neustart aus.
- transfer.html nutzt createNora.transfer mit der Videouhr bei 25 Hz. Der Studio-Clip hat Ton, der eingebettete Quellclip beim Doppelklick ist stumm.
- laute.js verbindet Lautgruppen und Profile. lautdiagnose.js zeigt die Paare. Die Skriptreihenfolge in mundstuhl.html beachten.
- ghoul.html ben?tigt das Studio. studio.js folgt der Medienzeit. nora.js liefert beiden Ansichten die Videovermessung. kopf.js nutzt Portr?tpixel und Winkel in Radiant.
- spur.js zeigt IPA nur f?r kuratierte Paare. Frei erzeugte Spuren enthalten CTC-Buchstabenanker und daraus abgeleitete Mundformen. ? belegt zwei Anker.
