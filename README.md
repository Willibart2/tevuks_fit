# Tevuks Fit

Persönliche Trainings-App (Progressive Web App) – lokal, offline, ohne Server.

- **App:** https://willibart2.github.io/tevuks_fit/
- **Projektbeschreibung:** [SPEC.md](SPEC.md) · **Trainingsplan:** [TRAININGSPLAN.md](TRAININGSPLAN.md) · **Videos:** [VIDEOS.md](VIDEOS.md)

## Inhalte ändern (ohne Programmieren)

Alle Trainingsinhalte liegen in `src/data/`:

| Datei | Inhalt |
| --- | --- |
| `exercises.json` | Übungen: Namen (en/de), Technikhinweise (lt/en/de), Videos, Wiederholungen, Pausen |
| `workouts.json` | Einheiten (Kraft A/B, Zirkel, Cardio …) und Cardio-Kombinationen |
| `plan.json` | Phasen, Startdatum, leichte Wochen, Zirkelstufen, Leitern, Tests |
| `mobility_videos.json` | Mobilitätsvideos zur Auswahl |

Oberflächentexte stehen in `src/i18n/lt.json`, `en.json`, `de.json`.
Nach jeder Änderung prüfen die automatischen Tests, ob alles zusammenpasst (z. B. Video-Links, fehlende Übersetzungen).

## Entwicklung

```bash
npm install
npm run dev      # lokal starten
npm test         # Tests
npm run build    # statische Dateien nach dist/
```

Jeder Push auf `main` veröffentlicht die App automatisch über GitHub Actions auf GitHub Pages.
