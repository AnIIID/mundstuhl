# Mundstuhl

Deutsche Lippenbewegungen im Browser vergleichen. Unter Windows startet `Mundstuhl.cmd` den lokalen Server und öffnet die Oberfläche. Im Abschnitt **Lautpaare** zuerst **Guten Morgen** oder **Wir probieren** wählen, anschließend **Start** drücken.

Die mitgelieferten Beispiele laufen ohne Training. Für den lokalen Server reicht Python 3 mit `python -I scripts/studio.py --open` unter Windows. Der Doppelklick verwendet Andrés Qwen-Umgebung. Neue Sprachaufnahmen brauchen zusätzlich die lokalen Serena-Gewichte und das deutsche CTC-Modell unter `_tools/de`.

## Orientierung

| Ordner | Inhalt |
| --- | --- |
| web | Browserlogik, Renderer und Lautdiagnose |
| daten | Generierte Modelle, Geometrie, Bildatlas und eingebettete Proben |
| scripts | Server, Sprachsynthese, Analyse und Rendering |
| scripts/export | Training und Datenexport |
| tests | Browserprüfungen und Videoexport |
| quelle und audio | Ausgangsclip, Stimmen und Zeitmarken |
| lehrer | Referenzvideos und Messungen |
| ergebnis | Renderfassungen, unter vergleich die direkten Gegenproben |
| docs | Versuchsbericht |

Die Ordneranweisungen stehen jeweils in `CONTEXT.md`. Befehle aus dem Projektstamm ausführen.
