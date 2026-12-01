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

## Nachrichten vom Sohn (nicht im Repository)

Bei Meilensteinen kann die App eine persönliche Nachricht zeigen. Die Nachrichten liegen **nicht** hier im Repository, sondern in einer eigenen Datei, die in der App unter *Einstellungen → Überraschungen → Nachrichten vom Sohn* eingespielt wird. Sie bleibt nur auf dem Handy (und im Backup).

Aufbau der Datei (z. B. `nachrichten.json`):

```json
{
  "app": "tevuks_fit_messages",
  "messages": {
    "sessions_10": "Schon 10 Einheiten, Tėvuk! Ich bin stolz auf dich.",
    "phase_1": { "lt": "Pirmoji fazė įveikta!", "de": "Phase 1 geschafft!" },
    "weight10": "10 kg pro Hand – stark!",
    "city_klaipeda": "Bis ans Meer gerudert!",
    "week": "Wieder eine Woche geschafft.",
    "birthday": "Alles Gute zum Geburtstag!",
    "big": "Text für alle großen Meilensteine ohne eigene Nachricht"
  }
}
```

Mögliche Schlüssel: `sessions_1`, `sessions_10`, `sessions_25`, `sessions_50`, `sessions_100` … `sessions_1000`; `phase_1` … `phase_6`; `weight10`; `city_trakai`, `city_kaunas`, `city_raseiniai`, `city_klaipeda`, `city_palanga`, `city_siauliai`, `city_panevezys`, `city_utena`, `city_vilnius` (Runde geschafft); `coasters_7`, `coasters_30`, `coasters_50`, `coasters_100` …; `week`; `birthday`; `anniversary_1`, `anniversary_2` …
Statt eines genauen Schlüssels geht auch die Art allein (`sessions`, `phase`, `city`, `coasters`, `anniversary`). Ein Text kann einfach sein oder je Sprache (`lt`, `en`, `de`).

Die Ruderreise (Orte und Kilometer) steht in `src/data/journey.json`, die geheimen Sprüche (5× aufs Logo in den Einstellungen tippen) in `src/data/fun.json`.

## Backup

*Einstellungen → Backup*: speichert alle Einträge und Fotos in einer Datei (auf Android über „Teilen“ z. B. in Google Drive oder per E-Mail). Auf einem neuen Handy die App installieren und unter *Backup einspielen* die Datei wählen. Die App erinnert alle zwei Wochen daran.

## Entwicklung

```bash
npm install
npm run dev      # lokal starten
npm test         # Tests
npm run build    # statische Dateien nach dist/
```

Jeder Push auf `main` veröffentlicht die App automatisch über GitHub Actions auf GitHub Pages.
