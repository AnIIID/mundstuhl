# Lipsync-Client-Test

Prototyp für Lip Sync durch Visem-Tausch auf einem fertigen Video: Mundbibliothek aus demselben Gesicht, Entzerren in Normlage, Poisson-Blending. Ergebnisse und Messwerte stehen in `BEFUND.md`.

## Inhalt

- `scripts/lipsync_test.py`: Renderer (Bibliothek wählen, Visemfolge abspielen, Zeiten messen).
- `scripts/sync_check.py`: Sync-Indiz, Tonlautstärke gegen neu gemessene Mundöffnung.
- `scripts/kie_t2v.py`: Quellclip per Kie (Kling 2.6 mit Ton); braucht Kie-Guthaben.
- `quelle/`, `audio/`, `ergebnis/`: Eingangsclip, TTS-Sätze mit Rhubarb-JSON, Ausgaben.
- `_tools/`: nicht versioniert (venv Python 3.12, `face_landmarker.task`, Rhubarb 1.14, Landmarken-Cache).

## Konventionen

- Python nur aus `_tools/venv` mit `-I` starten; mediapipe hat keine Wheels für das System-Python 3.14.
- Rhubarb mit `--extendedShapes GHX` und Dialogtext `-d`; die Formen A–H/X sind die Schlüssel der Bibliothek.
- Keine 50/50-Überblendung zwischen Visemen, sie erzeugt Doppel-Lippen.
