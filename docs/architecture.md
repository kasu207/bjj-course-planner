# Architektur

## Ziel und Randbedingungen

- Einsatzort ist der Mattenrand: Handy, oft ohne WLAN, Bildschirm muss an bleiben, Signale müssen über Trainingslärm hörbar sein.
- Ein Trainer, wenige Nutzer, Inhalte ändern sich wöchentlich, nicht minütlich.
- Planung über die Zeit: Einheiten sind datiert, die App öffnet die laufende oder nächste.

## Schichten

```
content/*.json  ──►  src/content (Schema, Loader, Einheiten-Logik)
                            │
                            ▼
src/timer (State Machine) ─► src/main.ts (Controller, Zustand) ─► src/ui (Rendering)
                            │
                            ▼
                     src/platform (Wake Lock, Audio, Storage)
```

| Schicht | Verantwortung | Abhängig von |
| --- | --- | --- |
| `content/` | Spiele, Einheiten, Prinzipien als Daten | nichts |
| `src/content/` | Zod-Schemas, Querverweis-Prüfung, Auswahl der Standard-Einheit | Zod |
| `src/timer/` | Runden, Pausen, Top/Bottom-Wechsel, Warnung; rein funktional | nichts |
| `src/platform/` | Browser-APIs mit Fallback, wenn sie fehlen oder blockiert sind | Browser |
| `src/ui/` | reine Render-Funktionen | `content`, `timer` (Typen) |
| `src/main.ts` | hält Zustand, verdrahtet Events, ruft Render-Funktionen | alles oben |

## Datenfluss beim Start

1. `loadContent()` liest alle JSON-Dateien zur Build-Zeit ein (Vite-Glob), parst sie mit Zod und prüft Querverweise.
2. `defaultSession()` wählt die laufende oder nächste Einheit nach lokaler Uhrzeit; `#<session-id>` im URL überschreibt das.
3. Pro Spiel erzeugt `initTimer()` den Timer-Zustand. Ein 200-ms-Intervall füttert `advance()` mit der real vergangenen Zeit.
4. Events der Engine (`switch`, `warning`, `roundEnd`, …) gehen an `signal()` für Ton und Vibration. `switch` färbt die Uhr 3,5 s orange.
5. `buildPlan()` rechnet aus `plannedMin` die Uhrzeiten des Ablaufs; während der Einheit zeigt die Uhr, ob das Spiel über Plan läuft.

## Zustände der Uhr

| Zustand | Farbe | Was die Uhr zeigt | Hauptknopf |
| --- | --- | --- | --- |
| Vorlauf (`prepSec`, Standard 10 s) | Dunkles Gelb, Zeit gelb | „Fertig machen“, Regel der Runde, Pieptöne bei 3-2-1 | Anhalten |
| Bereit, Runde 1 | Mattenblau | Ansage: Regel der Runde | Start |
| Bereit, ab Runde 2 | Mattenblau | Leitfrage, darunter die nächste Regel | Runde n starten |
| Läuft | Mattenblau, letzte 10 s Gelb | Regel der Runde, Fortschritt mit Wechsel-Markierung | Anhalten |
| Wechsel Top/Bottom | Orange, 3,5 s | „Wechsel Top / Bottom“ groß | Anhalten |
| Erholung (nur mit `restSec`) | Schiefer | Leitfrage, danach-Regel | Anhalten |
| Spiel beendet | Grün | nächstes Spiel mit geplanter Uhrzeit | Weiter: nächstes Spiel |

`paint()` ändert pro Tick nur Texte und Klassen. Listen (Ablauf, Runden) werden nur bei Spiel- oder Einheitenwechsel neu gerendert, damit ein Tipp nie auf ein gerade ersetztes Element fällt.

## Qualitätssicherung

| Ebene | Werkzeug | Was es absichert |
| --- | --- | --- |
| Inhalte | `scripts/validate-content.ts` | Schema, Querverweise, Dateiname = id, Datum im Einheiten-id |
| Logik | Vitest | Timer-Übergänge, Aufholen nach Hintergrund, Einheiten-Status über Mitternacht |
| Oberfläche | Playwright (Pixel 7) | Standard-Einheit, Rundenablauf mit gemockter Uhr, 360 px ohne Querscrollen |
| CI | GitHub Actions | alles oben bei jedem Push und Pull Request |

## Erweiterungspfad Backend

Siehe ADR 0004. Die Schemas in `src/content/schema.ts` sind so geschnitten, dass ein späteres
API (z. B. `api/` mit Hono und SQLite) sie direkt für Request-Validierung wiederverwenden kann.
Der Loader ist die einzige Stelle, die wüsste, woher die Daten kommen.

## Bodenansicht

Das Handy liegt beim Training am Mattenrand, der Trainer liest im Stehen aus etwa 1,5 m.
Deshalb zeigt der erste Bildschirm nur: Zeit, Bedienung und ein umschaltbares Feld
„Jetzt / Als Nächstes“ mit 1–5 kurzen Zeilen (`briefing`, `short`) in mindestens 24 px.
Alle ausführlichen Texte liegen hinter „Details zum Spiel“. Die App ist immer dunkel,
weil Hallenlicht auf hellen Bildschirmen stärker blendet. Beim Start scrollt die Uhr nach oben.
