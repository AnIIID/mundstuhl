# Schädellabor mit zeitversetzter Artikulation

- [x] Eigene lokale Variante mit vorhandenen Aufnahmen und Ghoul-Renderer neben dem unveränderten Studio bereitstellen.
- [x] Lautpaare als Ziele für Lippen und Kiefer verwenden, Wangen mit Nachbarzug nachführen und den Lippenschluss sichern.
- [x] Direkte und träge Bewegung zur selben Tonzeit mit einstellbaren Reaktionszeiten, Kurven und Einzelbildern vergleichen.
- [x] Verschlüsse, Bildwirkung, Zeitachse und Trennung vom laufenden Studio prüfen.

Commits
- Lautziele und gedämpfte Artikulation für das Schädellabor berechnen
- Schädellabor für den direkten Vergleich am Ghoul bereitstellen
- Bewegung und Lippenschluss im separaten Schädellabor prüfen

## Prüfung

- [Schädellabor mit Nahansicht bei „probieren“](http://127.0.0.1:8776/?zeit=1.74&tempo=0.5&nah=1) startet pausiert. Die Studio-Instanz auf 8775 blieb im selben Prozess.
- Fünf Rechentests bestanden. In den zwei Studiosätzen schließen alle fünf M-, B- und P-Stellen bei drei Dämpfungseinstellungen. Die Reaktionszeiten sind Annahmen für den Vergleich.
- Browserprüfung mit sieben Aufnahmen, allen 32 Paaren und acht Wortanfängen des ersten Satzes. Bei 1,74 s unterscheiden sich 14.390 von 14.400 Pixeln im Mundausschnitt zwischen direkt und träge. Nach Hin- und Rücksprung sind es null.
- Allein eine längere Reaktion der Wange änderte 5.321 Pixel im Wangenausschnitt. Das Zurücksetzen ergab das Ausgangsbild. Diese Tests messen die Wirkung, keine wahrgenommene Natürlichkeit.
- Drei Fenstergrößen und der Direktlink geprüft. Eigener Text mit lokaler stummgeschalteter Stimme durchgespielt. Die Wortanzeige folgte „Mama probiert Paprika.“. Für eigene Texte sind Lautgruppen und Zeiten geschätzt.
