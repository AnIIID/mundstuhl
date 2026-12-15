# Mundstuhl für neue Stimmen, Sprachen und Gesichter kalibrieren

Die gleiche Person spricht denselben Satz zweimal mit anderer Betonung. Welche Bewegung muss sich mit dem Ton ändern, welche bleibt typisch für die Person, welche darf jedes Mal anders aussehen? Diese drei Fragen getrennt messen. Der erste Versuch gilt für eine feste Kamera und kleine Kopfdrehungen.

## Ausgangsmessung am 15.12.2026 · Stand 16b212f

- [x] Aufnahme, Live-Text, Qwen und Videotransfer im Code vergleichen. Im Avatarstudio misst Video die Kopfpose. Bei Text folgen Drehung und Neigung Sinuskurven, Blinzeln wiederholt sich nach 9,4 s. Der Kieferwinkel hängt vom Lippenspalt ab. Das Relief schätzt Tiefe aus einem Bild.
- [x] Die Buchstabenregeln direkt testen. „Papa“ ergibt PAPA, „パパ“ ergibt TT und „妈妈“ ergibt TT. T ist die Restklasse. Die lokale Qwen-Ausgabe fordert Deutsch an.
- [x] Zeitmarken beider deutschen Qwen-Proben vergleichen. Für die Simulation jede WAV als einen PCM-Block behandeln. Den Vorlauf wie bei Qwen bis 35 ms vor dem ersten Betrag über 0,003 kürzen. Das Ende ist das letzte Sample über 0,004 plus eine Abtastperiode. Die geschätzten Zeiten aus liveTrack mit der gekürzten Sprechdauer geteilt durch die geschätzte Dauer ohne 220 ms Auslauf multiplizieren. Abgeschnittenen Vorlauf wieder addieren, Worttrenner entfernen, gleiche Zeichenfolge prüfen und die gespeicherten CTC-Zeiten abziehen. Vor einer Verschlussregel auf Millisekunden runden.

| M, B, P in Textreihenfolge | Differenz in ms, positives Vorzeichen bedeutet später |
| --- | --- |
| A · Guten Morgen | +25, −13, −34, −68, +30, +34, +194, +277, +177, +130 |
| B · Am Wochenende | +3, −97, +5, −121, +121, +26, +120 |

Der absolute Median über 17 Stellen liegt bei 68 ms. Das sind zwei Zeitschätzungen für Buchstaben. Beide können vom sichtbaren Kontakt abweichen. Die Probe misst weder Live-Latenz noch fertige Lippenbewegungen. Der vorhandene 313-Bilder-Quellclip hat keinen Ton. Die vertonte LatentSync-Probe enthält synthetische Lippen.

Belege im aktuellen Stand
- `D:\Projekte\mundstuhl\web\live.js:11`, `D:\Projekte\mundstuhl\web\qwen.js:179`, `D:\Projekte\mundstuhl\web\laute.js:43`, `D:\Projekte\mundstuhl\scripts\studio.py:120`
- `D:\Projekte\mundstuhl\web\studio.js:265`, `D:\Projekte\mundstuhl\web\studio.js:295`, `D:\Projekte\mundstuhl\web\studio.js:698`, `D:\Projekte\mundstuhl\web\nora.js:206`
- `D:\Projekte\mundstuhl\audio\qwen-de-a.wav` und `D:\Projekte\mundstuhl\audio\qwen-de-a.v3.json`
- `D:\Projekte\mundstuhl\audio\qwen-de-b.wav` und `D:\Projekte\mundstuhl\audio\qwen-de-b.v3.json`

## Erster Versuch mit einer realen Person

- [ ] Etwa 90 Sekunden als Pilot aufnehmen. Kamera fest, helles Licht, Gesicht bis Schultern, möglichst 60 Bilder/s mit Originalton. Zum Start und Ende im Bild klatschen, Versatz und Drift prüfen. Für Lippentiefe und Kieferweg möglichst synchron aus 45° mitfilmen und beide Kameras geometrisch kalibrieren. Sonst nur Bildmaße beurteilen.
- [ ] 0–15 s Ruhe, langsam drehen, nicken, blinzeln und Blickziel wechseln. 15–35 s Kiefer öffnen, locker schließen, Lippen bei leicht gesenktem Kiefer schließen, breit lächeln, spitzen, Wangen anspannen. Bewegungen langsam und schnell wiederholen.
- [ ] 35–60 s „ma mi mu“, „pa pi pu“, „ba bi bu“, „fa fi fu“, „sa scha“, „i ü u“, „a pa“, „i pu“, „u pi“ fließend und in zwei Tempi sprechen. 60–75 s „Mia bringt Paul morgen Blumen“ dreimal sprechen, jeweils Mia, Paul oder morgen betonen.
- [ ] 75–90 s vorab als unbekannte Prüfung abtrennen. „Vielleicht kommt Papa um fünf vorbei“ als Frage und Aussage, dann frei antworten. Kein Nachstellen der Parameter an diesem Abschnitt. Weitere unabhängige Clips für eine belastbare Bewertung sammeln.

## Einmal pro Figur

- [ ] Starre Kopfpose aus stabilen Gesichtsbereichen bestimmen und vor der Messung der Verformung herausrechnen. Abstände durch den Augenabstand in der neutralen Frontalansicht teilen. Unsichere und verdeckte Punkte markieren.
- [ ] Erst Kieferweg, dann Lippenkontakt, Breite, Vorstülpung, Mundwinkel links/rechts und Zahnkontakt getrennt anpassen. Oberzähne am Schädel, Unterzähne am Kiefer verankern. Lippen dürfen sich bei bewegtem Kiefer berühren. Zunge und Mundinnenraum nur nach sichtbaren Referenzen beurteilen.
- [ ] Pro Netzpunkt aus mehreren Posen den Einfluss der Bewegungen auf Kinn, Wangen und Hals schätzen. Abweichung der projizierten Punkte und Konturen minimieren, benachbarte Verschiebungen glätten und Kontakt erhalten. Nur wiederholbare Verzögerungen aus schnellen und langsamen Durchgängen übernehmen. Für Ghoul menschliche Bewegung auf eigene Gelenke und Konturen übertragen. Merkmale ohne Referenz als Annahme kennzeichnen.
- [ ] Mit gemessenen Bewegungen die zurückgehaltene Aufnahme auf dem Porträt derselben Person nachstellen. Erst hier stimmen Proportionen für einen direkten Bildvergleich. Bleiben Zähne, Seitenansicht oder Hals falsch, Geometrie oder Material korrigieren.

## Bei jedem neuen Satz

- [ ] Text zuerst mit passender Sprache aussprechen lassen. Vorhandenes Audio direkt verwenden. Die endgültige Tonspur ist die Uhr. Mehrsprachige Lauterkennung mit Zeitintervallen und Unsicherheit einsetzen. Text und Aussprachedaten der Stimme helfen beim Abgleich. Unbekannte oder gemischte Sprache zusätzlich direkt aus akustischen Merkmalen auf Mundbewegungen abbilden und Unsicherheit ausgeben.
- [ ] Überlappende Kurven für Kiefer, Lippenkontakt, Unterlippe an Oberzähnen, Breite und Rundung aus Nachbarlauten und Tempo erzeugen. Bei „pi“ und „pu“ den Verschluss erhalten und schon währenddessen unterschiedliche Folgevokale vorbereiten. Vorlauf pro Ereignis aus echten Clips lernen. [Schwartz und Savariaux](https://pmc.ncbi.nlm.nih.gov/articles/PMC4117430/) zeigen die Abhängigkeit vom Lautkontext.
- [ ] Für Kopf und Blick zusammenhängende Bewegungen aus einer persönlichen Sammlung nach Pausen, Tonhöhenverlauf, Betonung und Blickziel auswählen. Auch Ruhe zulassen. Winkel, Geschwindigkeit und Beschleunigung an Übergängen prüfen. Je Aufnahme eine wiederholbare Variante speichern. [MeshTalk](https://arxiv.org/abs/2104.08223) trennt akustisch gebundene und freie Gesichtsdynamik.
- [ ] Zuerst vollständige Tonspuren prüfen. Danach den gleichen Versuch mit unterschiedlichen Puffern live wiederholen, Startlatenz und verspätete Verschlüsse protokollieren. Bereits gezeigte Bilder nicht durch eine neue Skalierung verschieben.

## Fehler lokalisieren und Natürlichkeit testen

- [ ] Vier Fassungen mit identischem Ton und Bildausschnitt vergleichen. A ist die echte Aufnahme. B übernimmt gemessene Bewegung im Rig. C erzeugt nur den Mund aus Ton und behält die gemessene Kopfbewegung. D erzeugt auch Kopf, Blick und Mimik. A/B prüft Darstellung und Tracking, B/C Artikulation, C/D den zusätzlichen Eindruck der Gestik. Den bisherigen Textmodus als Vergleich mitführen.
- [ ] Sichtbaren Beginn, Dauer und Lösung der Kontakte unabhängig von der Steuerung von Hand markieren. Fehlende und falsche Verschlüsse, Median und 90. Perzentil der absoluten Zeitfehler, normierte Konturfehler und sichtbare Durchdringungen ausweisen. Als erstes Entwicklungsziel bei 25 Bildern/s höchstens ein Bild Median und zwei Bilder beim 90. Perzentil ansetzen. Diese Zielwerte sind keine Wahrnehmungsschwellen.
- [ ] Neue Stimmen, Sprechtempi, Zahlen, Namen und Sprachwechsel testen. Mit Deutsch und Englisch beginnen, dann eine andere Schrift und eine komplett zurückgehaltene Sprache prüfen. Je Sprache getrennt berichten. [MultiTalk](https://www.isca-archive.org/interspeech_2024/sungbin24_interspeech.html) dokumentiert Qualitätsverluste beim Sprachwechsel.
- [ ] Clips mit gleichem Zuschnitt, Auflösung und Kompression blind und zufällig zeigen. Erst stumm auf Mechanik prüfen, dann mit Ton auf Synchronität. Für den Realitätstest echte und erzeugte Aufnahmen derselben Person paarweise unterscheiden lassen. Vorher Toleranz um 50 % und Stichprobengröße festlegen. Unsicherheit über Personen und Clips angeben. Ein breites Intervall um Zufallsniveau bleibt unentschieden. Für Ghoul nur Bewegungsplausibilität bewerten.
