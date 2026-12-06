# BJJ Course Planner

Kursplaner und Rundentimer für BJJ-Einheiten nach dem Constraint-Led Approach, gebaut für
das Handy am Mattenrand.

- Öffnet automatisch die laufende oder nächste geplante Einheit, frühere bleiben auswählbar.
- Rundentimer mit Signaltönen für Start, Wechsel Top/Bottom, 10 Sekunden vor Schluss und Rundenende, dazu Vibration.
- Hält das Display wach, solange der Timer läuft.
- Pro Spiel: Aufbau, Siegbedingungen, Rundenregeln, Leitfragen, Trainer-Tipps, Anpassungen, Sicherheit.
- Läuft nach dem ersten Öffnen offline.

## Auf dem Handy installieren

Die App läuft unter `https://kasu207.github.io/bjj-course-planner/`.

- **iPhone (Safari):** Teilen, dann „Zum Home-Bildschirm“.
- **Android (Chrome):** Menü, dann „App installieren“.

Als installierte App startet sie im Vollbild und funktioniert auch ohne WLAN in der Halle.

## Einheiten planen

Einheiten sind Dateien in `content/sessions/`, Spiele in `content/games/`. Am einfachsten
plant man mit Claude Code, auch vom Handy aus über Claude Code im Browser oder in der App:

```
/new-session 2026-12-14 19:00 Guard Retention gegen Standing Passer
/new-game Spiel, in dem der Bottom-Player nur mit den Füßen Kontakt halten darf
/session-notes 2026-12-07 Spiel 2 war für die Anfänger zu schwer, Stand-ups kamen im Rolling oft vor
```

Jede Änderung geht als Pull Request durch die Prüfungen und wird nach dem Merge automatisch veröffentlicht.

## Entwicklung

```bash
npm ci
npm run dev        # http://localhost:5173
npm run check      # Typecheck, Content-Validierung, Unit-Tests, Build
npm run test:e2e   # Playwright im Handy-Viewport (nach npm run build)
```

Architektur und Entscheidungen: `docs/architecture.md`, `docs/adr/`.
Regeln für Inhalte: `docs/content-guide.md`. Arbeitsanweisungen für Claude Code: `CLAUDE.md`.

## Erste Einrichtung von GitHub Pages

Einmalig unter Settings, Pages, Source „GitHub Actions“ wählen. Danach veröffentlicht jeder Push auf `main` die App.
