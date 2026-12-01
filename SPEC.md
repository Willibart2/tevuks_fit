# Projektbeschreibung: Trainings-App für Papa

Nov 29, 2026 · @Willbart

## Ziel und Nutzer

Gebaut wird eine persönliche Trainings-App als Progressive Web App (PWA) für einen einzigen Nutzer: einen 50-jährigen Trainingseinsteiger, Muttersprache Litauisch, der beruflich viel reist. Die App führt ihn durch einen festen Trainingsplan, misst Zeiten für ihn, speichert seine Leistungen und sagt ihm, wann er steigern soll. Er soll nie überlegen müssen, was als Nächstes kommt.

**Die drei wichtigsten Aufgaben der App:**

1. **Durch das Training führen:** Übung zeigen, Technikvideo mit einem Tipp öffnen, Sätze und Pausen per Timer steuern.
2. **Fortschritt festhalten und sichtbar machen:** Wiederholungen, Gewichte, Ruderwerte, Körpermaße als einfache Kurven.
3. **Konstanz fördern:** Wochenziele, Kurzversionen für schlechte Tage, Lob statt Druck.

**Grundsätze für alle Entscheidungen:**

- Saubere Technik geht vor Gewicht. Die App ermutigt zur Steigerung erst, wenn die Regeln erfüllt sind, und fragt pro Satz nach sauberer Ausführung.
- Eine kurze Einheit ist besser als keine. Jede Einheit hat eine Kurzversion, die voll zählt.
- Einfache Bedienung mit einer Hand, während er trainiert: große Knöpfe, wenig Text, Ton und Vibration.
- Die App soll mehrere Jahre halten. Trainingsinhalte liegen deshalb als Daten vor, nicht im Code verstreut, und lassen sich später leicht erweitern (Langhantel, gemeinsames Training mit dem Sohn).

Die fachliche Grundlage ist das Dokument „Fitness- und Gesundheitsplan für Papa“. Diese Beschreibung übersetzt es in Anforderungen an die App.

## Technische Vorgaben

Version 1 ist eine rein lokale, offline fähige PWA ohne Server, ohne Login und ohne laufende Kosten. Alle Daten bleiben auf dem Gerät des Nutzers.

| Bereich | Vorgabe |
| --- | --- |
| Gerüst | Vite + React + TypeScript, Ausgabe als statische Dateien |
| PWA | `vite-plugin-pwa`: Manifest, App-Symbol, Service Worker. Nach dem ersten Laden voll offline nutzbar. Bei neuer Version Hinweis „Update verfügbar“ mit Neuladen-Knopf |
| Speicher | IndexedDB über Dexie.js. Beim ersten Start `navigator.storage.persist()` anfragen, damit der Browser die Daten nicht löscht |
| Fotos | Vor dem Speichern im Browser verkleinern (längste Seite 1280 px, JPEG ca. 75 %), als Blob in IndexedDB |
| Diagramme | Leichte Bibliothek (z. B. Chart.js oder uPlot) oder eigenes SVG. Funktioniert offline |
| Timer | Auf Zeitstempeln basierend, nicht auf gezählten Intervallen, damit er nach Sperrbildschirm oder App-Wechsel stimmt. Screen Wake Lock während eines Workouts. Signalton über Web Audio, Vibration wo vom Gerät unterstützt (iPhone-Safari unterstützt keine Vibration). Die App muss auf dem iPhone (Safari) und auf Android (Chrome) voll funktionieren |
| Videos | YouTube-Links öffnen in der YouTube-App oder einem neuen Tab. Kein Einbetten in Version 1 |
| Hosting | GitHub Pages aus dem Repository, automatisches Veröffentlichen per GitHub Actions bei jedem Push auf `main`. Basis-Pfad in der Vite-Konfiguration passend setzen |
| Sicherheit | Keine externen Anfragen außer beim Antippen eines Videolinks. Keine Analyse- oder Tracking-Dienste, keine Cookies. HTTPS über GitHub Pages |
| Backup | Menüpunkt „Backup exportieren“: eine Datei (ZIP mit JSON + Fotos, z. B. über JSZip), teilbar über das Teilen-Menü des Handys. „Backup importieren“ stellt alles wieder her. Erinnerung alle 30 Tage |
| Tests | Unit-Tests (Vitest) für Progressionslogik, Timer-Ablauf und Wochenziele. Diese drei Teile müssen fehlerfrei sein |

**Bewusst nicht in Version 1:** Synchronisation zwischen Geräten, Konto und Login, automatische Erkennung von Zahlen auf Fotos, Push-Benachrichtigungen, Anbindung an Garmin (keine API, siehe „Garmin-Uhr“). **Vorgemerkt für Version 2:** Import von Garmin-`.fit`-Dateien (Puls, Dauer, Distanz einer Einheit). Der Code soll so aufgebaut sein, dass eine Synchronisation (z. B. Supabase) später nachgerüstet werden kann: alle Datenzugriffe über eine eigene Datenschicht, jeder Eintrag mit eindeutiger ID und Änderungszeitpunkt.

**Geräte:** Er hat ein iPhone (Arbeit) und ein Android-Handy (privat). Weil die Daten nur lokal liegen, gibt es **ein Hauptgerät fürs Training: das private Android-Handy** (dort gehen auch Vibration und Installation am einfachsten). Beim ersten Start fragt die App, ob dies das Hauptgerät ist. Auf einem zweiten Gerät zeigt sie dauerhaft den Hinweis „Nicht das Hauptgerät: Einträge hier landen nicht im Verlauf“. Ein Gerätewechsel geht über Backup exportieren und importieren.

## Sprachen

Die App gibt es auf Litauisch, Englisch und Deutsch. Standard ist Litauisch, umschaltbar in den Einstellungen.

| Sprache | Oberfläche und Hinweise | Übungsnamen |
| --- | --- | --- |
| Litauisch (`lt`, Standard) | Litauisch | **Englisch** |
| Englisch (`en`) | Englisch | Englisch |
| Deutsch (`de`) | Deutsch | Deutsch |

- Alle Texte liegen in drei Übersetzungsdateien (`lt.json`, `en.json`, `de.json`). Im Code steht kein fester Text.
- Jede Übung hat `name.en` und `name.de`. Die Sprache `lt` nutzt `name.en`. Technikhinweise (`cue`) gibt es in allen drei Sprachen.
- Zahlen, Datum und Einheiten richten sich nach der Sprache (z. B. 1.200 m auf Deutsch, 1 200 m auf Litauisch).
- Die litauischen Texte sollte vor dem ersten Einsatz ein Muttersprachler gegenlesen (Vater oder Sohn). Fehlende Übersetzungen fallen auf Englisch zurück.

## Funktionen

### 1. Heute-Bildschirm (Startseite)

**Ganz oben: Phase und Woche**, z. B. „Phase 2 · Aufbau · Trainingswoche 6 von 16“, mit einem Balken bis zum nächsten Test, dem Hinweis „leichte Woche“, wenn eine ansteht, und dem voraussichtlichen Datum für das Phasenende. Antippen öffnet den Phasenplan mit den Zielen jeder Phase und dem aktuellen Stand.

- Oben die **Wochenziele** als Fortschrittsringe oder Balken: Kraft 0/3, Zirkel 0/2–3, Rudern 0/2, langes Cardio 0/1 (jeweils mit aktueller Dauer, z. B. „je 20–25 Min“), Mobilität und Gehen als Tageshäkchen. Welche Ziele erscheinen, richtet sich nach der Trainingswoche aus `plan.json`: z. B. Zirkel erst ab Woche 3, Intervalle ab Phase 3.
- Darunter **ein großer Vorschlag für die nächste Einheit**, abhängig von Tageszeit, Wochenfortschritt und den Regeln (z. B. morgens nur leise Einheiten, keine Kraft an zwei Tagen hintereinander). Daneben „Andere Einheit wählen“.
- Schnell-Knöpfe: „Spaziergang eintragen“ (Minuten, ein Tipp), „Mobilität erledigt“, „Alkoholfreier Tag“.
  - **Spaziergang eintragen:** kein Zähler, nur Eintragen. Antippen öffnet die Auswahl 10 / 15 / 20 / 30 / 45 / 60 Min oder „Andere“ (eigene Zahl, z. B. 50 Min Mittagspause), dazu ein Schalter **„mit Stöcken (Nordic Walking)“**, der sich die letzte Wahl merkt. Jeder Gang wird einzeln gespeichert und pro Tag zusammengezählt („Heute: 3 Gänge · 80 Min“), Nachtragen für gestern ist möglich. Gehen und Nordic Walking zählen **nie** als Cardio-Einheit für das Wochenziel, nur als Tagesgewohnheit.
- Umschalter **Zuhause / Hotelzimmer / Hotelgym**. Er bestimmt, welche Varianten vorgeschlagen werden.

### 2. Ampel vor jeder Einheit

Vor dem Start wählt er Grün, Gelb oder Rot (Schlaf, Rücken, Energie):

- **Grün:** volle Einheit.
- **Gelb:** Kurzversion (Kraft: 1 Satz pro Übung; Zirkel: 2 Runden auf aktueller Stufe; Cardio: 15 Min).
- **Rot:** Vorschlag Spaziergang und Mobilität. Zählt als erledigt.
- Bei Gelb wegen Rücken schlägt die App beim Cardio das Fahrrad statt des Rudergeräts vor.

### 3. Workout-Player

- Eine Übung pro Bildschirm: Name, Satz X von Y, Ziel-Wiederholungen, vorgeschlagenes Gewicht, 1–2 Technikhinweise, großer Knopf **„Video“** (bei mehreren Videos Auswahl „Video 1 / 2 / 3“).
- **Kraft:** Nach jedem Satz trägt er Wiederholungen ein, vorbelegt mit dem Ziel (hat er das Ziel geschafft, genügt „Satz fertig“). Schnell ändern: Die große Zahl ist ein **Eingabefeld** (antippen, die Zifferntastatur öffnet sich, die neue Zahl ersetzt die alte), daneben **Plus/Minus-Knöpfe**, langes Drücken zählt schnell weiter. Bei Bedarf das Gewicht (Tipp auf die Gewichtskachel). Dazu ein Schalter **„Sauber ausgeführt?“** (Standard: ja). Danach startet automatisch der Pausentimer mit der Pausenzeit der Übung.
- **Zirkel:** automatischer Ablauf Arbeit → Pause → nächste Übung → … → Rundenpause, mit Countdown, Ansage der nächsten Übung und Signaltönen 3-2-1. In Runde 1 trägt er nach jeder Übung kurz die Wiederholungen ein (optional überspringbar).
- **Cardio:** Timer für die Gesamtdauer mit Abschnitten (z. B. 20 Min Rudern, dann 10 Min Rad, Wechsel-Signal). Für Intervalle ein Ablauf mit Belastung und Erholung.
- **Mobilität:** Auswahl aus mehreren YouTube-Mobilitätsvideos (z. B. kurz, sanft, Rücken) je nach Tagesform. Das Video öffnet sich in YouTube, danach tippt er „Erledigt“. Ohne Internet: eingebauter Ablauf mit den 6 Ersatzübungen, je 30 Sekunden mit Timer.
- Immer verfügbar: Pause, Übung überspringen, Übung tauschen (Alternativübung aus den Daten), Einheit vorzeitig beenden.
- **Wann eine Einheit zählt:** Übersprungene Übungen zählen nicht als geschafft. Eine Einheit zählt für die Wochenziele nur, wenn mindestens die Hälfte ihrer Arbeit erledigt ist: bei Kraft die Hälfte der Arbeitssätze, beim Zirkel die Hälfte der Stationen, beim Cardio die Hälfte der Minuten. Dann zählt sie als Kurzversion, egal ob vorzeitig beendet oder viel übersprungen. Darunter wird sie im Verlauf als „angefangen“ gespeichert (die eingetragenen Sätze zählen für die Progression), aber nicht für das Wochenziel. Die App sagt das freundlich, z. B. „Gut angefangen. Für das Wochenziel zählt es ab der Hälfte.“ Getauschte Übungen zählen voll.
- Vor dem Start zeigt jede Einheit ihre **Dauer**. Er kann wählen: **Kurz**, **Normal** oder **Mehr** (Mehr = 1 Satz oder 1 Runde zusätzlich, nur bei Grün).

### 4. Nach jeder Einheit

- Kurze Zusammenfassung mit Lob: was geschafft wurde, was besser war als beim letzten Mal.
- **Steigerungsvorschlag**, wenn die Regel erfüllt ist: „Goblet Squat: alle Sätze mit 20 sauberen Wiederholungen. Nächstes Mal 14 kg statt 12 kg.“ Er kann annehmen oder ablehnen.
- Optional: Anstrengung 1–10 und eine Notiz.

### 5. Cardio eintragen mit Foto

Nach jeder Rudereinheit fotografiert er das Display. In der App: „Foto hinzufügen“ öffnet Kamera oder Galerie, das Foto wird an die Einheit gehängt. Darunter Felder für **Meter**, **Dauer** und optional **Durchschnittspuls**. Er tippt die Werte vom Foto ab. Die App rechnet daraus das Tempo pro 500 m.

**Garmin-Uhr:** Er trägt eine Garmin-Uhr. Es gibt **keine API-Anbindung** (kein Server, kein Konto). Stattdessen:

- Nach **jeder Cardio-Einheit** (Rudern, Rad, Laufband, Crosstrainer, Intervalle) ein Feld **Durchschnittspuls** (optional, von der Uhr abgelesen).
- Im **4-Wochen-Test** Felder für **VO2max**, **Ruhepuls** und optional **Schlaf** (durchschnittliche Schlafdauer der letzten 7 Tage in Stunden), abgelesen in Garmin Connect.
- Jeder dieser Werte bekommt im Verlauf eine **eigene Kurve**: Durchschnittspuls pro Cardio-Einheit, VO2max, Ruhepuls, Schlaf.
- **Tagesschritte (optional):** In den Einstellungen der Schalter „Tagesschritte erfassen“, standardmäßig aus. Ist er an, erscheint auf dem Heute-Bildschirm ein Schnell-Knopf „Schritte“: einmal am Tag die Zahl von der Uhr eintippen, auch nachträglich für gestern. Der Schrittwert aus dem Plan (`steps` in `plan.json`, z. B. 8.000+ in Phase 2) erscheint nur als freundlicher Hinweis. Er zählt nicht für „Woche geschafft“, kein Tag gilt deswegen als verpasst. Im Verlauf eine eigene Kurve mit Wochenschnitt.
- **Version 2:** Import von `.fit`-Dateien aus Garmin Connect, damit Puls und Dauer nicht mehr abgetippt werden müssen.

### 6. Übungsbibliothek

Liste aller Übungen mit Suche, gruppiert nach Bereich (Beine, Drücken, Ziehen, Rumpf, Haltung, Mobilität, Cardio). Jede Übung: Name, Technikhinweise, Videolinks, letzte Leistung, Bestwert. Der wichtigste Zugang für „wie ging das nochmal?“, auch außerhalb eines Workouts.

### 7. Verlauf und Körpermaße

- Einfache Kurven: Körpergewicht (7-Tage-Durchschnitt), Taillenumfang, Rudern (Meter pro Einheit, Tempo pro 500 m), Durchschnittspuls pro Cardio-Einheit, VO2max, Ruhepuls, Schlaf, Gewicht und Wiederholungen pro Hauptübung, Zirkel-Wiederholungen in Runde 1.
- Einträge für Körpergewicht (täglich möglich), Taille (alle 2 Wochen), Haltungsfoto (alle 4 Wochen), Ruhepuls und Rückenschmerz am Morgen in Minuten (früher „Morgensteifigkeit“; lt „Nugaros skausmas ryte“).
- Kalenderansicht der Woche und des Monats mit allen Einheiten. Serie der alkoholfreien Tage.
- **Erinnerung „alkoholfreier Tag“:** Echte Push-Benachrichtigungen brauchen einen Server und sind in Version 1 bewusst nicht enthalten. Stattdessen fragt die App beim **ersten Öffnen des Tages** mit einer kleinen Karte oben auf dem Heute-Bildschirm: „War gestern alkoholfrei?“ mit den Knöpfen **Ja** / **Nein** / später. Ein Tipp genügt, die Antwort lässt sich im Kalender nachträglich ändern. Abschaltbar in den Einstellungen („Nach alkoholfreien Tagen fragen“, Standard: an). Keine Vorwürfe bei „Nein“, nur ein neutrales „Danke, notiert“. Echte Benachrichtigungen sind für eine spätere Version mit Synchronisation vorgemerkt.
- Alle 4 Wochen (in der leichten Woche) ein geführter **Test** mit den Messungen aus dem Trainingsplan, ergänzt um VO2max, Ruhepuls und optional Schlaf (Werte von der Garmin-Uhr).
- **2.000-m-Rudertest** im Test: Er rudert 2.000 m zügig, aber kontrolliert (6–7 von 10, gleiche Klappe) und trägt **Zeit** und **Durchschnittspuls** ein. Die App vergleicht beide Werte mit dem letzten Test und bewertet sie zusammen: schneller bei gleichem oder niedrigerem Puls = fitter („8 Sekunden schneller bei gleichem Puls – du bist fitter“). Schneller mit deutlich höherem Puls wird nicht als Fortschritt gewertet, sondern neutral benannt („diesmal härter gezogen“). Im Verlauf: Kurve für Zeit und Kurve für Puls.

### So funktioniert's (Hilfe)

Ein einfacher Bereich „So funktioniert's“, erreichbar über ein Fragezeichen auf dem Heute-Bildschirm (an der Wochenziel-Karte) und in den Einstellungen. Kurze Erklärungen in allen drei Sprachen, je ein Bildschirm pro Thema, ohne Fachbegriffe:

- **Wochenziel:** was für „Woche geschafft“ zählt (mind. 2 × Kraft + 2 weitere Einheiten), dass Mobilität und Gehen Tagesgewohnheiten sind und nicht mitzählen, dass Kurzversionen voll zählen und eine Einheit erst ab der Hälfte zählt.
- **Trainingswochen:** warum der Plan geschaffte Wochen zählt, was bei einer nicht geschafften Woche passiert, leichte Wochen und Test.
- **Reisen und Orte:** die Regeln für gemischte Wochen und Reisewochen von oben, mit einem Beispiel.
- **Steigern:** wann die App mehr Gewicht vorschlägt und warum „sauber ausgeführt“ wichtig ist.
- **Ampel:** was Grün, Gelb und Rot bedeuten.

Wo eine Regel greift, verlinkt die App direkt auf das passende Thema (z. B. „Warum Reisewoche?“ unter dem Wochenziel). Die Texte liegen in den Übersetzungsdateien, die Zahlen darin (z. B. „2 × Kraft“) kommen aus `plan.json`, damit Hilfe und Logik nie auseinanderlaufen.

### 8. Einstellungen

Sprache, Hantel-Ausstattung zu Hause: verstellbare Kurzhanteln (Griffgewicht und vorhandene Scheiben) sowie Langhantel (Stangengewicht und Scheiben). Daraus berechnet die App alle möglichen Gewichte, schlägt das nächstmögliche vor und zeigt, welche Scheiben pro Seite aufgesteckt werden (z. B. „je Seite 1 × 2 + 1 × 1 kg“). Sie unterscheidet Übungen mit **einer** Kurzhantel (Goblet Squat, einarmiges Rudern) und mit **zwei** Kurzhanteln gleichzeitig, weil die Scheiben dann auf beide Hanteln verteilt werden müssen. Weitere Einstellungen: **Anzeige im Training** mit drei Schaltern, standardmäßig alle an (Video-Knopf anzeigen, Technikhinweise anzeigen, „Letztes Mal“ anzeigen; ausgeblendetes bleibt in der Übungsbibliothek sichtbar), **Darstellung** (Hell, Dunkel, Wie das Handy), Ton und Vibration an/aus, Backup exportieren/importieren, aktuelle Trainingsphase (wird automatisch nach Wochen gezählt, kann manuell gesetzt werden).

**Ausstattung zu Hause (Startwerte, in den Einstellungen änderbar):**

| Gerät | Bestand |
| --- | --- |
| Kurzhanteln | 2 verstellbare Griffe à 2 kg. Scheiben insgesamt: 4 × 2 kg und 8 × 1 kg (also 2 Paare à 2 kg und 4 Paare à 1 kg) |
| Langhantel | Stange 15 kg. Scheiben: 4 × 10 kg und 2 × 4 kg |
| Sonstiges | Flachbank mit Langhantel-Ablage und Dip-Station, Matte, Widerstandsbänder, Rudergerät, Fahrrad-Ergometer |

Daraus ergeben sich (Scheiben immer paarweise, je Seite gleich):

- **Eine Kurzhantel** (Goblet Squat, einarmiges Rudern): 2–18 kg in 2-kg-Schritten. 18 kg = alle Scheiben auf einer Hantel.
- **Zwei Kurzhanteln gleichzeitig** (Bankdrücken, Kreuzheben, Schulterdrücken, Seitheben, Curls, Farmer's Walk): 2–10 kg pro Hantel in 2-kg-Schritten. Rechnung: 16 kg Scheiben verteilt auf zwei Hanteln = 8 kg + 2 kg Griff = 10 kg pro Hantel.
- **Langhantel:** 15, 23, 35, 43, 55 und 63 kg (Stange + je Seite 4 / 10 / 10 + 4 / 2 × 10 / 2 × 10 + 4 kg).
- Die **Obergrenze** (Progressionsregel 5) und die **Freischaltung der Langhantel** richten sich nach diesen Werten, nicht nach festen 16 kg.

## Trainingsinhalte als Daten

Alle Inhalte liegen in Datendateien (`src/data/exercises.json`, `src/data/workouts.json`, `src/data/plan.json`), nicht im Code. Eine neue Übung oder ein neues Video hinzuzufügen soll nur eine Änderung in einer Datei sein.

### Datenformat (Beispiel)

```json
{
  "id": "goblet_squat",
  "name": { "en": "Goblet Squat", "de": "Goblet-Kniebeuge" },
  "group": "legs",
  "equipment": ["dumbbell", "bench"],
  "reps": { "min": 12, "max": 20 },
  "restSec": 90,
  "tempo": "3-1-1",
  "cues": {
    "lt": ["..."],
    "en": ["3 seconds down, tap the bench", "Long spine, chest up"],
    "de": ["3 Sek runter, Bank antippen", "Rücken lang, Brust raus"]
  },
  "videos": [{ "url": "VIDEO_URL_1", "label": "Technik" }],
  "alternatives": ["box_squat"],
  "progression": { "type": "double", "weightStepKg": 2 }
}
```

Die Videolinks trägt der Sohn selbst ein. Bis dahin Platzhalter, die Video-Schaltfläche wird dann ausgeblendet.

### Übungen

| ID | Englisch | Deutsch | Wdh. / Zeit | Pause | Gerät |
| --- | --- | --- | --- | --- | --- |
| goblet\_squat | Goblet Squat | Goblet-Kniebeuge | 12–20 | 90 s | Kurzhantel, Bank |
| push\_up | Push-up (incline to floor) | Liegestütz (erhöht bis Boden) | 8–15 | 60 s | – |
| db\_bench\_press | Dumbbell Bench Press | Kurzhantel-Bankdrücken | 12–20 | 60 s | Kurzhanteln, Bank |
| db\_deadlift | Dumbbell Deadlift | Kreuzheben mit Kurzhanteln | 12–15 (max. 15) | 90 s | Kurzhanteln |
| one\_arm\_db\_row | One-Arm Dumbbell Row | Einarmiges Kurzhantelrudern | 12–20 je Seite | 60 s | Kurzhantel, Bank |
| lateral\_raise | Lateral Raise | Seitheben | 15–25 | 45 s | Kurzhanteln |
| biceps\_curl | Biceps Curl | Bizepscurls | 15–25 | 45 s | Kurzhanteln |
| dead\_bug | Dead Bug | Dead Bug | 6–8 je Seite | 45 s | Matte |
| split\_squat | Split Squat | Split Squat | 10–15 je Bein | 60 s | optional Kurzhanteln |
| standing\_db\_press | Standing Dumbbell Shoulder Press | Kurzhantel-Schulterdrücken im Stehen | 10–15 | 60 s | Kurzhanteln |
| prone\_y\_t\_raise | Prone Y-T Raise | Y-T-Heben in Bauchlage | 8–12 | 45 s | Matte, später 1–2 kg |
| db\_romanian\_deadlift | Dumbbell Romanian Deadlift | Rumänisches Kreuzheben mit Kurzhanteln | 12–15 (max. 15) | 90 s | Kurzhanteln |
| side\_plank | Side Plank (knees to feet) | Seitstütz | 20–40 s je Seite | 45 s | Matte |
| farmers\_walk | Farmer's Walk | Farmer's Walk | 30–40 m | 60 s | Kurzhanteln |
| box\_squat | Box Squat (bodyweight) | Kniebeuge zur Bank/Bettkante | 10–20 | – | Bank, Bett, Stuhl |
| band\_row | Band Row | Band-Rudern | 12–20 | – | Band |
| glute\_bridge | Glute Bridge | Hüftheben | 12–20 | – | Matte |
| band\_pull\_apart | Band Pull-Apart | Band Pull-Apart | 15–20 | – | Band |
| band\_curl | Band Curl | Band-Curl | 15–25 | – | Band |
| band\_lateral\_raise | Band Lateral Raise | Band-Seitheben | 15–25 | – | Band |
| bird\_dog | Bird Dog | Bird Dog | 6–8 je Seite | 45 s | Matte |
| tibialis\_raise | Tibialis Raise | Tibialis Raise (Zehenheben an der Wand) | 15–25 | 45 s | Wand |

**Langhantel-Übungen (später freigeschaltet):** `barbell_bench_press` Barbell Bench Press / Langhantel-Bankdrücken (12–20, 90 s), `barbell_floor_press` Barbell Floor Press / Langhantel-Bodendrücken (Alternative ohne Ablage), `barbell_deadlift` und `barbell_romanian_deadlift` als spätere Stufen der Kurzhantel-Varianten. Verfügbare Langhantel-Gewichte: Stange 15 kg + Scheiben 4 × 10 kg und 2 × 4 kg (siehe „Ausstattung zu Hause“). Die Bank zu Hause hat eine Langhantel-Ablage, Bankdrücken mit der Langhantel ist also möglich. Allein immer mit 2–3 Wiederholungen Reserve. \`dips\` (an der Dip-Station der Bank) ist als spätere Übung vorgesehen, frühestens nach 6–12 Monaten und nur bei schmerzfreien Schultern.

**Mobilität: In erster Linie Videos aus \`src/data/mobility\_videos.json\` (Titel, Link, Dauer in Minuten, Typ wie kurz, sanft oder Rücken; beliebig erweiterbar). Offline-Ersatz, je 30 s oder 6–8 Wdh.:** `cat_cow` Cat-Cow / Katze-Kuh, `open_book` Open Book / Offenes Buch, `half_kneeling_hip_flexor_stretch` Hip Flexor Stretch / Hüftbeuger-Dehnung, `doorway_chest_stretch` Doorway Chest Stretch / Brustdehnung im Türrahmen, `wall_slide` Wall Slide / Wall Slides, `chin_tuck` Chin Tuck / Kinn zurück (nur schmerzfrei).

**Cardio-Geräte:** `rower` Rowing Machine / Ruderergometer, `bike` Exercise Bike / Fahrrad-Ergometer, `treadmill_walk` Treadmill Incline Walk / Laufband gehen mit Steigung (5–10 %), `elliptical` Elliptical / Crosstrainer, `walk` Brisk Walk / Zügiges Gehen.

### Einheiten

| ID | Inhalt | Ort | Dauer normal / kurz |
| --- | --- | --- | --- |
| strength\_a | goblet\_squat, Drück-Leiter push\_up → db\_bench\_press → barbell\_bench\_press, db\_deadlift, one\_arm\_db\_row, lateral\_raise, biceps\_curl, dead\_bug, optional farmers\_walk | Zuhause, Hotelgym | 40–45 / 15–20 Min |
| strength\_b | split\_squat, one\_arm\_db\_row oder band\_row, standing\_db\_press, prone\_y\_t\_raise, db\_romanian\_deadlift, side\_plank, optional lateral\_raise und biceps\_curl, am Ende tibialis\_raise | Zuhause, Hotelgym | 40–45 / 15–20 Min |
| circuit | box\_squat oder split\_squat, push\_up (erhöht), band\_row, glute\_bridge, band\_pull\_apart, dead\_bug, side\_plank, optional band\_curl, band\_lateral\_raise und tibialis\_raise | Zuhause morgens, Hotelzimmer | je nach Stufe 12–43 / 12 Min |
| cardio\_easy | lockeres Cardio, Zone 2 | Zuhause, Hotelgym | 25–40 / 15 Min |
| cardio\_long | lange lockere Einheit | Zuhause, Hotelgym | 45–60 / 30 Min |
| cardio\_intervals | ab Phase 3, bevorzugt Fahrrad | Zuhause, Hotelgym | 30–35 Min |
| mobility | die 6 Mobilitätsübungen | überall | 10 / 5 Min |
| walk | zügiger Spaziergang, nur eintragen | überall | 10–20 Min |

Sätze pro Übung hängen von der Phase ab: Woche 1–4 zwei Sätze, ab Woche 5 drei, ab Woche 13 bei den Hauptübungen bis vier. Seitheben, Curls und Tibialis Raise bleiben bei zwei Sätzen und stehen immer am Ende.

### Cardio-Kombinationen

Rudern ist das Hauptgerät. Damit es nicht eintönig wird, kann jede Cardio-Einheit aufgeteilt werden. Die App bietet vor dem Start eine Auswahl:

| Variante | Ablauf (Beispiel 30 Min) |
| --- | --- |
| Nur Rudern | 30 Min Rudern |
| Rudern + Rad | 20 Min Rudern, 10 Min Rad |
| Halb/halb | 15 Min Rudern, 15 Min Rad |
| Wechsel | 3 × (5 Min Rudern + 5 Min Rad) |
| Rücken-Tag | 30 Min Rad |
| Hotelgym | jedes verfügbare Gerät oder eine Kombination |

Die Gesamtdauer kommt aus der Phase. Die Aufteilung skaliert mit. Pro Woche soll Rudern mindestens die Hälfte der Cardio-Zeit ausmachen. Die App zeigt das als Hinweis an, nicht als Zwang.

### Orte

- **Zuhause:** alle Einheiten. Morgens schlägt die App nur leise Einheiten vor (Mobilität, Zirkel, Gehen), weil das Rudergerät Familienmitglieder weckt. Uhrzeit-Grenze in den Einstellungen anpassbar (Standard: vor 8 Uhr leise).
- **Hotelzimmer:** Zirkel, Mobilität, Gehen.
- **Hotelgym:** Kraft A und B mit den vorhandenen Kurzhanteln. Er trägt die dort verwendeten Gewichte ein, die Steigerungsvorschläge gelten weiter. Cardio auf jedem verfügbaren Gerät. Fehlt eine Bank: Liegestütz statt Bankdrücken, Rudern mit der Hand auf einer Ablage abgestützt.
- Auf Reisen gilt: nichts nachholen. Das Wochenziel während einer Reise ist „täglich gehen + 2–3 Einheiten“.

## Progressionslogik

Die Steigerung folgt festen, nachvollziehbaren Regeln in einem eigenen Modul (`src/logic/progression.ts`) mit Unit-Tests. Dafür ist keine KI nötig. Jeder Vorschlag zeigt in einem Satz, warum er kommt.

### Kraft: doppelte Progression

1. Ein **Arbeitssatz** zählt nur, wenn „sauber“ aktiv ist.
2. **Steigern:** Alle Arbeitssätze der letzten Einheit erreichen `reps.max` und sind sauber → Vorschlag: nächstes verfügbares Gewicht (aus der Hantelliste in den Einstellungen), Ziel wieder `reps.min`.
3. **Halten:** Sonst gleiches Gewicht, Ziel = letzte Wiederholungen + 1 pro Satz (bis `reps.max`).
4. **Zurücknehmen:** Zwei Einheiten hintereinander unter `reps.min` oder mehrere unsaubere Sätze → Vorschlag: ein Gewicht leichter, mit freundlichem Hinweis auf Technik.
5. **Obergrenze erreicht** (schwerstes mögliches Gewicht laut Ausstattung, z. B. 10 kg pro Hantel bei zwei Kurzhanteln oder 18 kg bei einer): Statt mehr Gewicht schlägt die App langsameres Tempo (4 Sekunden ablassen), eine Pause in der Dehnposition oder die einbeinige Variante vor.
6. Kreuzheben und rumänisches Kreuzheben haben `reps.max` = 15, auch wenn er mehr schafft.

### Körpergewicht und Zeit

- **Liegestütz-Leiter:** hoch erhöht (Bank) → niedrig erhöht → Boden → Füße erhöht. Aufsteigen, wenn alle Sätze 15 saubere Wiederholungen haben. Danach Ziel wieder 8.
- **Seitstütz:** +5 Sekunden pro Einheit bis 40 Sekunden, dann von Knien auf Füße, Start wieder bei 20 Sekunden.

* **Drück-Leiter:** Liegestütz-Leiter bis Boden → Kurzhantel-Bankdrücken → Langhantel-Bankdrücken. Die App schlägt die Langhantel erst vor, wenn alle Sätze Kurzhantel-Bankdrücken mit der schwersten Hantel 20 saubere Wiederholungen haben. Vor der ersten Langhantel-Einheit fragt sie: „Hast du eine Ablage oder einen Partner zur Sicherung?“ Bei Nein schlägt sie Bodendrücken vor. Gleiche Logik für Kreuzheben: Kurzhantel → Langhantel.

### Zirkel-Stufen

| Stufe | Arbeit / Pause | Runden | Rundenpause |
| --- | --- | --- | --- |
| 1 | 30 / 15 s | 2 | 90 s |
| 2 | 30 / 15 s | 3 | 90 s |
| 3 | 40 / 15 s | 3–4 | 90 s |
| 4 | 45 / 15 s | 4–5 | 120 s |

Aufsteigen, wenn die letzten zwei Zirkel vollständig geschafft wurden und die Anstrengung höchstens 7 von 10 war. Zirkel sind ab Woche 3 verfügbar.

### Cardio

| Phase (Wochen) | Locker | Lang | Intervalle |
| --- | --- | --- | --- |
| 1 (1–4) | 20–25 Min | 30 Min | – |
| 2 (5–8) | 30–35 Min | 40–45 Min | – |
| 3 (9–12) | 35–40 Min | 50 Min | 6 × 1 Min zügig / 2 Min locker |
| 4 (13–16) | 40 Min | bis 60 Min | 5 × 2 Min / 2 Min |
| ab Woche 17 | 40 Min | 60 Min | 4 × 3 Min, später 4 × 4 Min / 3 Min |

Innerhalb einer Phase +5 Minuten pro Woche bis zum oberen Wert, wenn die letzte Einheit mit höchstens 6 von 10 bewertet wurde.

### Nach Woche 16: Der Plan läuft weiter

Der Plan endet nie. Nach den ersten vier Phasen folgen zwei Aufbauphasen und danach ein Dauerbetrieb in wiederkehrenden Zyklen. Alle Phasen stehen in `plan.json` und lassen sich später anpassen, ohne Code zu ändern.

| Phase | Trainingswochen | Schwerpunkt | Kraft | Cardio | Zirkel |
| --- | --- | --- | --- | --- | --- |
| 5 Kraft aufbauen | 17–24 | Gewichte steigern, Langhantel nach den Leitern freischalten | 3×, Hauptübungen 3–4 Sätze, Grundübungen 10–15 Wdh., Isolation 12–20 | 2× 40 Min + 1× 60 Min, 1× pro Woche Intervalle 4 × 3 Min | 2×, Stufe 4 |
| 6 Festigen | 25–36 | Technik unter höherer Last, gemeinsames Training vorbereiten | 3×, optional 4. Einheit (Ober-/Unterkörper), Grundübungen 8–12 Wdh. | wie Phase 5, Intervalle 4 × 4 Min | 1–2× |
| 7+ Dauerbetrieb | ab 37, endlos | Zyklen von 8 Trainingswochen | Wochen 1–3 Volumen (12–15 Wdh.), Wochen 4–6 Kraft (8–10 Wdh.), Woche 7 leicht, Woche 8 Test | 2–3× locker + 1× intensiv | 1–2× oder auf Reisen |

- **Schwere Sätze (6–8 Wdh.)** gibt es nur bei Langhantel-Übungen und nur, wenn in der Einheit „mit Partner“ aktiv ist. Diesen Schalter gibt es ab Phase 6 vor jeder Krafteinheit.
- **Übergang zwischen Phasen:** Am Ende jeder Phase zeigt die App einen Bildschirm mit den Testergebnissen im Vergleich zum Phasenbeginn und erklärt in drei Punkten, was neu ist. Er kann wählen: „Weiter zu Phase X“ oder „Phase wiederholen“.
- **Im Dauerbetrieb** zählt die App Zyklen („Zyklus 3 · Woche 5 · Kraft“). Die Progressionsregeln gelten unverändert. Beim Wechsel vom Kraft- in den Volumenblock nimmt sie das Gewicht etwa 10 % zurück.
- **Neue Übungen** (z. B. Dips, Klimmzüge mit Band, Langhantel-Kniebeuge) lassen sich als Daten ergänzen und über Leitern freischalten.
- Die Phasen 5–7 sind ein Startvorschlag. Vor Woche 17 sollten Sohn und Vater sie anhand der ersten vier Monate gemeinsam prüfen und in `plan.json` anpassen.

### Leichte Wochen und Pausen

- **Wochen 4, 8, 12 und 16** sind leichte Wochen (danach jede vierte Woche, in der Konfiguration änderbar): 1 Satz weniger, 1 Zirkelrunde weniger, Cardio × 0,7. Am Ende der leichten Woche führt die App den Test durch.
- **Nach 10 oder mehr Tagen ohne Training** (Krankheit, lange Reise): Neustart mit 90 % der letzten Gewichte und eine Zirkelstufe tiefer, mit einer freundlichen Willkommen-zurück-Nachricht.

### Trainingswochen statt Kalenderwochen

Der Plan zählt **geschaffte Trainingswochen**, nicht Kalenderwochen. Verzögert sich etwas (viel Arbeit, Krankheit, Reise), verschiebt sich der Plan automatisch, statt ihn zu überfordern.

1. **Eine Woche zählt als geschafft**, wenn bis Sonntag mindestens 2 Krafteinheiten und mindestens 2 weitere Einheiten (Rudern, Zirkel oder lange Einheit) erledigt sind. Kurzversionen zählen voll.
2. **Nicht geschafft:** Die nächste Kalenderwoche wiederholt dieselbe Trainingswoche mit denselben Zielen. Nichts wird nachgeholt. Die App sagt das freundlich: „Wir machen Woche 6 noch einmal. Kein Problem.“
3. **Gemischte Wochen und Reisewoche:**
   - Der **Ort gilt pro Tag.** Der Umschalter stellt den heutigen Ort ein und bleibt so, bis er geändert wird. Jede Einheit speichert ihren Ort. Der Vorschlag richtet sich nach dem Ort des Tages (Zuhause: alles, morgens nur Leises; Hotelzimmer: Zirkel, Mobilität, Gehen; Hotelgym: Kraft A/B und Cardio auf jedem Gerät).
   - **0–2 Hoteltage** (Zimmer oder Gym) in der Woche: normales Wochenziel. Kraft im Hotelgym zählt als Kraft, ein Zirkel im Hotelzimmer als weitere Einheit.
   - **Ab 3 Hoteltagen** wird die Woche automatisch zur **Reisewoche**, Ziel: täglich gehen + 2–3 beliebige Einheiten. Er kann eine Woche auch vorab mit einem Tipp als Reisewoche markieren.
   - **Es zählt immer das Bessere:** Schafft er trotz Reise das normale Ziel, zählt die Woche als normale Trainingswoche. Schafft er nur das Reiseziel, wird die Trainingswoche wiederholt, ohne Rückschritt: Gewichte und Stufen bleiben, und sie gilt nicht als „nicht geschafft“ (löst also keine leichte Wiedereinstiegswoche aus).
   - Der Heute-Bildschirm sagt immer, welches Ziel gerade gilt, z. B. „Reisewoche: noch 1 Einheit + täglich gehen“.
4. **Leichte Woche:** jede 4. geschaffte Trainingswoche. Folgen zwei nicht geschaffte Wochen aufeinander, wird die nächste Woche automatisch eine leichte Wiedereinstiegswoche.
5. **Nach 10 oder mehr Tagen ohne Training** gilt weiter die Neustart-Regel oben.
6. **Wochenende zählt:** Die Bewertung läuft am Sonntagabend (bzw. beim ersten Öffnen danach). Bis dahin zeigt die App, was für „geschafft“ noch fehlt.
7. **Von Hand korrigierbar:** In den Einstellungen kann er die aktuelle Trainingswoche setzen, eine Woche als geschafft markieren oder wiederholen.

**Startdatum:** Beim ersten Start fragt die App nach dem Beginn von Trainingswoche 1 (Standard: Montag, 30.11.2026).

**Einheiten nachtragen:** Im Verlauf kann er Einheiten mit Datum nachtragen, z. B. wenn er ohne App trainiert hat. Nachgetragene Einheiten zählen für Wochenziele und Progression wie normale.

### Ton der Nachrichten

Nur ermutigend und konkret, nie vorwurfsvoll. Beispiele: „Drei saubere Sätze mit 20 Wiederholungen. Zeit für 14 kg.“ – „Kurze Einheit erledigt. Das zählt voll.“ – „5 Minuten länger gerudert als vor einem Monat.“

## Design und Bedienung

Die App soll ruhig, warm und motivierend wirken, eher wie ein guter Trainer als wie ein Fitness-Werbespot. Er soll sie gern öffnen und jahrelang nutzen.

- **Groß und klar:** Grundschrift mindestens 18 px, Knöpfe mindestens 56 px hoch, Timer-Ziffern aus 2 m lesbar. Bedienbar mit einer Hand und mit verschwitzten Fingern.
- **Wenig auf einmal:** Ein Bildschirm, eine Aufgabe. Im Workout nur das Nötigste, Details per Antippen.
- **Farben:** heller und dunkler Modus. In den Einstellungen wählbar: **Hell** (Standard, Wunsch des Vaters), **Dunkel** oder **Wie das Handy**. Eine warme Akzentfarbe, Grün/Gelb/Rot nur für die Ampel. Hoher Kontrast.
- **Fortschritt sichtbar:** Fortschrittsringe für die Wochenziele, kleine Feier-Animation bei erreichtem Wochenziel oder neuem Gewicht. Dezent, kurz, ohne Ton, wenn Ton aus ist.
- **Kein schlechtes Gewissen:** keine roten Warnungen für verpasste Tage, keine gebrochenen Serien. Stattdessen „Diese Woche: 4 von 6“.
- **Navigation:** untere Leiste mit vier Punkten: Heute, Übungen, Verlauf, Einstellungen.
- **Zugänglichkeit:** Bedienelemente beschriftet, Fokus sichtbar, keine Information nur über Farbe.
- **Easter Eggs und Meilenstein-Überraschungen (Etappe 5):** kleine Freuden, die er nach und nach entdeckt.
  - Nachrichten vom Sohn bei Meilensteinen (z. B. 10. Einheit, erste Phase geschafft, erstes Mal 10 kg pro Hantel). Sie liegen als importierbare Datei vor, **nicht im Repository**, und werden in den Einstellungen eingespielt.
  - Rudermeter als Reise auf der Karte: Vilnius → Kaunas → Klaipėda → … Jeder erreichte Ort wird gefeiert.
  - Basketball-Animation bei erreichtem Wochenziel.
  - Bierdeckel-Sammlung für alkoholfreie Tage.
  - Geheimer Spruch bei 5× Tippen aufs Logo.
  - Fanfare mit Konfetti bei neuem Bestwert.
  - Überraschung zum Geburtstag und zum Jahrestag des Trainingsbeginns.
  - Regeln: nur eigene Sounds, **nie während eines Workouts**, die Ton-Einstellung wird immer beachtet.
- **Musik:** keine geschützten Songs im Repository. Stattdessen:
  1. Bei großen Meilensteinen ein Knopf „Siegersong“, der einen hinterlegten YouTube- oder Spotify-Link öffnet.
  2. In den Einstellungen lassen sich eigene Sounds vom Handy wählen. Sie werden nur lokal gespeichert.
  - Eingebaute Jingles sind nur selbst erzeugte Töne (Web Audio) oder ausdrücklich gemeinfreie Aufnahmen (CC0).
- Für die Gestaltung im Projekt den Design-Skill von Claude Code nutzen, falls verfügbar, und zuerst 2–3 Entwürfe für Heute-Bildschirm und Workout-Player zeigen lassen.

## Umsetzung in Etappen

Jede Etappe endet mit einer Version, die auf dem Handy getestet wird. Erst danach kommt die nächste.

| Etappe | Inhalt | Fertig, wenn |
| --- | --- | --- |
| 1 Grundgerüst | Projekt, PWA, Datendateien, drei Sprachen, Übungsbibliothek mit Videolinks, Veröffentlichung über GitHub Pages | App lässt sich auf dem Startbildschirm installieren, funktioniert im Flugmodus, Sprachwechsel funktioniert, Litauisch zeigt englische Übungsnamen |
| 2 Workout-Player | Kraft, Zirkel, Cardio und Mobilität mit Timern, Eintragen von Wiederholungen und Gewicht, Kurz/Normal/Mehr, Einheiten mit Datum nachtragen | Eine komplette Einheit A lässt sich ohne Blick auf eine Uhr durchtrainieren. Timer stimmt nach 1 Minute Sperrbildschirm |
| 3 Plan und Logik | Heute-Bildschirm mit Phasenanzeige, Wochenziele, Trainingswochen-Zählung, Ampel, Orte, Progression, leichte Wochen | Tests für Progression und Wochenziele laufen grün. Nach einer Einheit mit allen Sätzen am oberen Wert erscheint der Steigerungsvorschlag |
| 4 Verlauf | Cardio mit Foto, Körpermaße, Kurven, Kalender, Test alle 4 Wochen, alkoholfreie Tage | Foto vom Ruderdisplay lässt sich anhängen, Meter erscheinen in der Kurve |
| 5 Schliff | Backup Export/Import, Erinnerung, Design-Feinschliff, Feier-Animationen, Review der litauischen Texte | Backup auf einem zweiten Gerät eingespielt zeigt alle Daten und Fotos |

**Gesamte Abnahme:** Vater nutzt die App eine Woche lang (zu Hause und auf einer Reise) und kann ohne Hilfe eine Einheit starten, ein Video öffnen, Werte eintragen und ein Backup machen.

## Startprompt für Claude Code

Vorgehen: Dieses Dokument als Markdown exportieren und als `SPEC.md` ins neue Repository legen. Den Trainingsplan ebenfalls als `TRAININGSPLAN.md` dazulegen. Dann diesen Text in Claude Code einfügen:

```text
In diesem Repository liegen SPEC.md (Projektbeschreibung) und TRAININGSPLAN.md (fachliche Grundlage).
Baue daraus die Trainings-App für meinen Vater als Progressive Web App.

So arbeiten wir:
1. Lies beide Dateien vollständig. Stell mir danach nur die Fragen, die du wirklich brauchst.
2. Schlag mir einen kurzen Umsetzungsplan für Etappe 1 vor und warte auf mein Okay.
3. Arbeite Etappe für Etappe wie in SPEC.md beschrieben. Nach jeder Etappe: committen,
   auf GitHub Pages veröffentlichen (GitHub Actions) und mir erklären, wie ich es auf dem Handy teste.
4. Halte dich an die technischen Vorgaben: keine Server, keine externen Dienste, alle Daten lokal,
   alle Texte in lt/en/de, Trainingsinhalte nur in den Datendateien.
5. Schreibe Tests für Progressionslogik, Timer und Wochenziele.
6. Zeig mir vor dem Design-Feinschliff 2–3 Entwürfe für den Heute-Bildschirm und den Workout-Player.

Ich bin kein Entwickler. Erkläre Schritte, die ich selbst machen muss (z. B. Einstellungen auf GitHub),
kurz und Schritt für Schritt.
```

**Videolinks:** Am einfachsten nach Etappe 1 an Claude Code schicken, z. B. „Goblet Squat: Link 1, Link 2“. Claude trägt sie in `exercises.json` ein.
