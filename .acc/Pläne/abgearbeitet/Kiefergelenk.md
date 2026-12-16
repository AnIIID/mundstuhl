# Unterkiefer um beide Gelenke drehen und Wangenzug führen

- [x] Kieferachse, Seitenspur und sichtbaren WebGL-Puffer getrennt messen.
- [x] Kiefer, Zahnanker und korrigierte Kinnfläche um die Gelenkachse drehen. Die Seitenspur separat schaltbar machen.
- [x] Haut am Kiefer mitnehmen, Muskelzüge an den Mundwinkeln begrenzen und die Lippennaht erhalten.
- [x] Gelenke, Abstände, seitliche Abweichung, Hals und Lippen in Browser und Modell prüfen. Diego1 durchmessen.

## Ausgangslage

Im Standardrig verschiebt ein Winkel von 0,2 rad die Gelenke um 21,65 Modellpixel nach unten. Der Kinnpunkt bei (562, 646) ändert seine Tiefe um 0. Bei reiner Öffnung mit Lippenspalt 12 erzeugt der Ausgleich bis zu 0,26 Pixel seitlichen Versatz. Diego1 liefert zusätzlich in Bild 629 eine Seitenspur von 10,91 Pixeln bei Winkel und Spalt 0.

## Ergebnis

[Diego1 im Relief mit Kieferprobe öffnen](http://127.0.0.1:8775/web/ghoul.html?aufnahme=Diego1&modus=B&bild=892&skelett=1&relief=1&kieferprobe=75)

- Die zwei korrigierbaren Gelenke definieren die Achse. Das Modell nimmt für die Tiefe bis zum Kinn den Abstand der äußeren Augenwinkel an. Der alte Kinnweg dient als Kalibrierung für den neuen Winkel. Kein geschätzter Vorschub. Die Seitenspur ist separat zuschaltbar.
- Die starre Kinnfläche rotiert samt Ruhekorrekturen. Haut und Unterlippe folgen dem Kiefer anteilig. Drei modellierte Zugrichtungen steuern am Mundwinkel Heben, Senken und Spreizen. Nora teilt die Kiefermechanik und nutzt weiterhin eigene Mundfotos.
- Die Kieferprobe pausiert die Aufnahme. Mit Skelett zeigt die gestrichelte Kontur die Ruheform. Die Probe verläuft bei voller Öffnung am Kinnanker 35,92 Modellpixel nach unten und 36,60 nach hinten. Die Drehachse blieb im Standardrig fest.

## Prüfung am 16.12.2026

1. Im WebGL-Puffer des Ghuls und von Nora bewegten sich bei reiner Öffnung keine Punkte lokal seitwärts. 481 und 141 starre Kinnpunkte folgten dem Drehwinkel mit weniger als 0,001 Pixel Abweichung. Geschlossene Lippen blieben in Kontakt. Auch beide experimentellen Wangenverfahren zeigten bei reiner Öffnung keinen Querzug.
2. Gleiche Messfläche in beiden Versionen, Diego1 B, 1.000 Bilder, Standardwerte. Je Bild der größte Betrag der relativen Kantenlängenänderung vor Kopf- und Kameradrehung. Für den Vergleich im Test-Tab den Rig- und Rendererstand afda561 mit seiner Seitenspur ausgeführt und beim neuen Renderer nur die Auswertung auf die alten 5.055 Kanten beschränkt. Keine Einschränkung der neuen Stabilisierung. 783 kleinere und 217 größere Ausschläge bei einer Toleranz von 0,001 Prozentpunkten.

| Größe | afda561 | Gelenkdrehung |
| --- | ---: | ---: |
| Median | 13,75 % | 12,78 % |
| 95. Perzentil | 20,11 % | 17,99 % |
| Maximum | 29,66 % | 24,44 % |
| Bild 629 | 21,12 % | 15,19 % |
| Bild 682 | 11,44 % | 12,32 % |

3. Die aktuelle Diagnose erfasst zusätzlich Gewebe unter der Unterlippe und entlang der Mundwinkel. Auf allen 6.735 Kanten derselben neuen Version sank der Median mit Stabilisierung von 18,37 auf 14,49 %, die Spitze von 43,46 auf 25,64 %. 998 Bilder besser, zwei innerhalb der Toleranz. Die Kinnabweichung blieb unter 3 × 10⁻¹⁴.
4. Modellprüfung mit sieben Clips und 8.318 Posen bestanden. Zehn Browserprüfungen deckten Kieferprobe, Dehnung, Haut, Hals, Labor, Bildrig, Relief, Ziehen, Verbindungen, Artikulation und Wiedergabe ab. Die Prüfung der Dehnungsfarben liest jetzt die tatsächliche WebGL-Fläche. Porträt und Relief bei 0, 50 und 100 % visuell verglichen.
5. Die laufende Instanz auf 8775 antwortete für die Vault-Boy-Bilddatei mit HTTP 404. Im isolierten Test-Tab lokal geladen, auch dort ohne seitlichen Versatz. Kein Serverneustart.

Die Messungen prüfen Geometrie und Reproduzierbarkeit. Die Tiefe des Reliefs und die Faseransätze sind Annahmen. Natürlichkeit bleibt visuell zu beurteilen.
