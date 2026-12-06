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
4. Events der Engine (`switch`, `warning`, `roundEnd`, …) gehen an `signal()` für Ton und Vibration.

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
