# Browserprüfungen

- figuren.mjs prüft Ghul, Ghul-Frau und Fiete gleich (FIGUR wählt eine). Lider, Zähne, M/B/P, Haare, Kleidung, Kulisse.
- figuren-mimik.mjs legt je Figur eine Tafel mit allen Stimmungen und Grenzhaltungen nach ergebnis/vergleich/.
- ghoul-mesh.mjs prüft Büsten, Player und Wechsel zu Haut V2.
- konversation.mjs wie bildrig.mjs mit lokalem Piper-Zeitmodell und GNM. MUNDSTUHL_ERIC=1 testet zusätzlich Qwen.
- freisprechen.mjs nutzt ein Testmikrofon, lokale Modelle und MUNDSTUHL_DIALOG (piper oder qwen:aiden).

- ghoul-haut-v2.mjs wie ghoul-dehnung.mjs starten. Prüft Layout, Kontakt, Kinn und Kanten.

- ghoul-dehnung.mjs wie bildrig.mjs mit --timeout 180000. Prüft Kinnnetze, Kiefer und Wangen über Diego1.

- ghoul-blick.mjs nutzt ein Testvideo statt der Kamera. qwen-abgleich.mjs braucht Qwen und das lokale CTC-Modell. Beide wie bildrig.mjs starten.
- ghoul-haut.mjs prüft Wangenregler und Nachbarspannung im Porträt und Relief. node tests/hautmechanik.mjs prüft den Hautzug, mit --clips auch den lokalen Ghoul-Export.

- Mit browser-script --acc --new ausführen. tonnetz-test.mjs braucht _tools/pred-a.txt aus synchron.py.
- transfer.mjs und ghoul.mjs brauchen MUNDSTUHL_URL des aktuellen Studios und --timeout 180000. Absolute Testpfade an browser-script übergeben.
- live.mjs braucht eine lokale deutsche Stimme. Der Test trennt den Test-Tab nach dem Laden vom Netz und prüft Abschicken, Wechsel, Spulen und Fehlerfälle. MUNDSTUHL_URL wie bei ghoul.mjs setzen.
- bewegung-video.mjs schreibt mit FFmpeg nach ergebnis/vergleich/. Für Lautprofile MUNDSTUHL_LIQUID=1 setzen.
- bildrig.mjs mit --acc --new --front ausführen. Er leitet localStorage im Test-Tab auf sessionStorage um und prüft Kiefer, Lider, Anfasser, Persistenz und PNG-Reihenfolge.
- rig-ziehen.mjs wie bildrig.mjs starten. Zieht Punkte im Zoom und vergleicht WebGL ohne Overlay.
- rig-verbinden.mjs wie bildrig.mjs starten. Prüft Drag & Drop, Andocken an Haut, Netz und Körper, Punktmenü, Rücknahme und die Wirkung auf das WebGL-Bild.
- ghoul-ebenen.py prüft lokal die Anfrage. Nur --send nutzt GEMINI_API_KEY oder GOOGLE_API_KEY und überträgt das Porträt kostenpflichtig an Google. PNG-Ausgabe unter ergebnis/.
- relief.mjs wie rig-ziehen starten. Prüft Zoom, Tiefenprojektion, Ohrseiten und Mauszug im gedrehten Relief. qwen.mjs benötigt die lokale GPU und testet den Stream ohne Lautsprecherausgabe.
- anker-augen.mjs wie rig-ziehen starten. Trennt Griff und Hautzug, vergleicht beide Bildhälften ohne Overlay und prüft Blinzelzeiten, Rücknahme und Speicherung.

- ghoul-labor.mjs wie bildrig.mjs starten. Benötigt Export aus riglabor/ghoul.py. Prüft Studio, fünf Aufnahmen, Zeitachse, Gelenke und Archiv.
- ghoul-gnm.mjs ebenso mit lokalem Diego-Export. Prüft Bildzeiten, Konturwechsel, Rig, 3D-Mesh und Rückfall.

- node tests/sprechform.mjs prüft Zahlen. ghoul-sprechbewegung.mjs wie bildrig.mjs starten. Er simuliert CTC und vergleicht drei getrennte Sprecher. qwen-abgleich.mjs prüft den echten Tonabgleich.
- ghoul-lernen.mjs und ghoul-hals.mjs wie bildrig.mjs starten. Der Lerntest braucht den um CTC-Zeiten ergänzten Export und ein freies Studio für die Zuordnung des Testvideos.
