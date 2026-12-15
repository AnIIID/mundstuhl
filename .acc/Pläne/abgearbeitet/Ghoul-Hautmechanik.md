# Hautbewegung im bestehenden Ghoul-Netz

- [x] Schädelanker, Kiefer und Mundwinkel mit dem vorhandenen Porträtnetz verbinden. Hautzug als eigene Funktion im bestehenden Renderer halten.
- [x] Nachbarwirkung und Lippenschluss am Ghoul prüfen. Öffentliche Bewegungen und Studio-Sätze aus dem Schädellabor durchspielen.
- [x] Nach Abschluss der Studioarbeit den Wangenregler anschließen und den Nachbareinfluss separat schaltbar machen.

Commit für das Modul und seine Tests „Wangenbewegung auf dem Ghoul-Netz aus Kiefer und Muskelzügen verteilen“.

## Prüfung zum Stand 7cdb262

- Zunächst nur im isolierten Tab verbunden. Nach Abschluss der Schädellaborarbeit in 192974f an den bestehenden Ghoul angeschlossen. Der laufende Server lieferte neue Skriptdateien mit HTTP 404. Die Funktion liegt deshalb beim Netzaufbau.
- `node tests/hautmechanik.mjs --clips` prüfte 8.318 Posen aus den fünf Video- und Tonspuren und zwei Studiosätzen. Bei 1.227 geschlossenen Posen blieb die Naht unverändert. Der reine Hautzug ließ mindestens 44,75 % der orientierten Ausgangsfläche jedes geprüften Dreiecks übrig.
- 0,027 px mittlerer Abstand zu den eingespeisten Wangenwerten an den zwei nahen Netzknoten. Das prüft die Übernahme der Vorgaben. Die Daten erlauben so keine unabhängige Aussage zur Genauigkeit der Bewegung.
- Browserprüfungen für Haut, Schädellabor, Relief und Bildrig bestanden. Nach einem Sitzungsabbruch lief der Bildrig-Test im Vordergrund durch. Bei der geschlossenen Testpose ergab die Wiederholung in Porträt und Relief jeweils null abweichende Pixel.
- [Diego, Bild 629](http://127.0.0.1:8775/web/ghoul.html?aufnahme=Diego1&modus=B&bild=629) im Browser verglichen. Lippenspalt und Kieferwinkel null. Maximaler lokaler Versatz 11,17 px bei geregelter Spannung und 11,25 px bei konstanter Kopplung.
- Die Mechanik verwendet angenommene Federstärken und Zugrichtungen. Die visuelle Überlegenheit der Nachbarregelung und die menschlichen Muskelkräfte bleiben offen.

Abschlusscommit „Prüfung der Ghoul-Hautmechanik mit geschlossenem Mund dokumentieren“.
