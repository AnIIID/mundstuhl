# Schädel und Sprechbewegung im isolierten Versuch kalibrieren

Eigener Pilot zum offenen Gesamtplan `D:\Projekte\mundstuhl\.acc\Pläne\o_Kalibrierung-Sprache-und-Kopf.md`. Keine Änderung an Studio, Server, vorhandenen Modellen oder Abhängigkeiten.

- [x] Echte Sprechaufnahmen mit Sprachwechsel und zweiter Stimme beschaffen. Zeitbasis, Prüfsummen und Rechte dokumentieren.
- [x] Pose aus starren Punkten herausrechnen, Hals, Schädel und gleitendes Kiefergelenk modellieren, Lippen unabhängig regeln und auf zurückgehaltenen Punkten prüfen.
- [x] Bewegung aus Ton mit zeitlichem Kontext lernen. Kopfgesten separat auswählen. Unbekannte Abschnitte mit einfachen Vergleichsmodellen testen.
- [x] Synchronen Vergleich A/B/C/D, Zeitlupe, Messkurven und Wiederholung mit eigenen Dateien bereitstellen.
- [x] Grenzen anhand der Videos, automatischer Tests und visueller Kontrolle dokumentieren. Unveränderten Studiozustand prüfen.

## Auswertung am 15.12.2026

Versuchsstand 30a343f. Quellen, Urheber, Lizenz und Aufrufe in `D:\Projekte\mundstuhl\riglabor\README.md`. Drei Aufnahmen, 13.223 normalisierte Bilder, davon 13.199 mit brauchbarer Pose. FFmpeg hat Bild und Ton anhand ihrer Zeitstempel auf denselben Ursprung gesetzt, auf 25 Bilder/s und 16 kHz umgerechnet und den kürzeren Strom als Ende verwendet. Kein Klatschsignal zur Prüfung der Aufnahmesynchronität.

Diego liefert Sekunde 7–51 und 137–226 zur Kalibrierung, Gereon 2–90 und Carolin 2–88. Enden jeweils exklusiv. Zeitfenster nach den Sprachangaben der Quelle, keine wortgenaue Prüfung aller Sprachgrenzen. Pro Person ein eigenes Modell. Die Tests fließen nicht in die Parameterschätzung ein. Nach Sichtung der ersten beiden Sprecher wurde die Kontaktregel von 0,50 auf 0,82 für vollständigen Schluss angepasst. Die dritte Aufnahme kam erst danach hinzu. Die Kiefermechanik wurde auch nach Sichtung der dritten Person verändert. Alle Zahlen sind Entwicklungsvergleiche.

## Fehler in Prozent des Abstands der äußeren Augenwinkel

Mittlere euklidische Bildabweichung an fünf Kinnpunkten bei gemessener Kopfpose. Die drei steuernden Punkte sind 175, 199 und 200. Geprüft werden 152, 148, 377, 176 und 400. Sie gehören zum gleichen Tracker und bestimmen in der Kalibrierung die Ruheform. Die Mundöffnung wird als mittlerer absoluter Fehler des lokalen vertikalen Abstands zwischen 13 und 14 bewertet.

| Prüfung in s | Bilder | Kinn starr | vertikal | frei XYZ | Gelenk aus Video | Öffnung aus Pegel | Öffnung mit Whisper |
|---|---:|---:|---:|---:|---:|---:|---:|
| Diego Deutsch 230–258 | 700 | 3,067 | 1,700 | 1,129 | 1,086 | 5,120 | 4,118 |
| Diego Spanisch 55–95 | 1000 | 3,786 | 2,008 | 1,345 | 1,400 | 5,077 | 3,187 |
| Diego Französisch 99–133 | 850 | 3,300 | 2,029 | 1,170 | 1,192 | 3,815 | 2,814 |
| Gereon Deutsch 93–125 | 800 | 2,403 | 1,727 | 1,191 | 1,350 | 4,428 | 2,709 |
| Carolin Bairisch 91–120 | 725 | 4,528 | 2,648 | 2,095 | 2,129 | 6,165 | 4,651 |
| Gewichtet nach Bildzahl | 4075 | 3,42 | 2,02 | 1,37 | 1,42 | 4,89 | 3,44 |

- Das Gelenk rotiert und gleitet entlang beider Schläfen. Der Vorschub und die seitliche Bewegung ergeben sich aus der Abweichung der drei Steuerpunkte vom Drehbogen. Die rein winkelabhängige Gleitbahn war in allen fünf Abschnitten schlechter als die vertikale Verschiebung. Freie XYZ-Verschiebung bleibt in vier Abschnitten genauer. Starre Abstände und getrennte Zahnanker sind der mechanische Nutzen.
- Aus Ton beträgt der Kinnfehler 3,35 %. Die restliche innere Lippenkontur liegt bei 0,39 % mit Video, 2,98 % mit Ton und 3,19 % in mittlerer Stellung. Im französischen Abschnitt ist die Kontur aus Ton schlechter als die mittlere Stellung. Die Öffnung aus Mel-Bändern hat 4,09 % Fehler gegenüber 3,44 % mit Whisper Base.
- Geschlossen bedeutet weniger als 1,5 % Abstand. Von 864 geschlossenen Trackerbildern treffen 316 auf eine geschlossene Vorhersage. Von 481 Vorhersagen sind 165 falsch positiv. Das ist ein Bildvergleich. Auf Diegos ersten sechs deutschen Prüfsekunden wurden vor dem Modellvergleich zwei deutliche Kontakte visuell markiert. Bildintervalle ab Sekunde 230, Ende exklusiv. Sichtbar 73–80 und 99–103, aus Ton 73–90 und 98–109. Beginn 0 und 40 ms zu früh, Lösung 400 und 240 ms zu spät. Weitere falsche Kontakte. Auch der Tracker meldet in Bild 15–19 eine enge Rundung als geschlossen.
- Die zweigliedrige Halskette folgt anteilig der Kopfdrehung. 41 Bilder lange Kalibriersequenzen werden nach Pegel, Stimmhaftigkeit und Tonhöhenverlauf gewählt und überlappt. Kamera und Hals wurden nicht separat vermessen. Die Medianwerte der Drehgeschwindigkeit liegen in allen fünf Ausschnitten unter dem Video. Bei Carolin 11,26 statt 17,60 Grad/s. Kinematik, keine Muskel- oder Gewebesimulation.

## Prüfbelege

- Fünf Tests für Kiefer, Hals, Pose, Fehlbilder, Stille und dreidimensionalen Schluss bestanden. Eigener Eingabepfad mit Gereon und zweiter deutscher Tonspur, reine Mel-Variante und abschließender Whisper-Lauf erfolgreich.
- Browserprüfung in isoliertem Chrome. Alle sechs Beispiele geladen, Wiedergabe stumm angesteuert, Moduswechsel, Überlagerung, Profil und Schritte geprüft. Bei sechs Stichproben lag die angezeigte Bildzeit innerhalb von 33 ms der Medienuhr. Das prüft nur die Wiedergabe. Kein Hörurteil und kein Natürlichkeits-Blindtest.
- Nächste unabhängige Prüfung mit synchroner Seitenansicht und mehreren manuell markierten Verschlüssen. Kontaktbeginn und Lösung getrennt optimieren. Der Gesamtplan bleibt offen.
