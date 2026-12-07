# BJJ Course Planner

Kursplaner und Rundentimer für BJJ-Einheiten nach dem Constraint-Led Approach (CLA).
Der Trainer öffnet die App am Mattenrand auf dem Handy: Sie zeigt die nächste geplante
Einheit, deren Spiele, einen Rundentimer mit Signaltönen und pro Spiel Regeln, Leitfragen,
Tipps und Sicherheitshinweise. Sie läuft offline als PWA und hält den Bildschirm wach.

## Befehle

```bash
npm run dev          # Dev-Server auf http://localhost:5173
npm run validate     # Inhalte gegen das Schema prüfen (läuft auch vor jedem Build)
npm run test         # Unit-Tests (Vitest)
npm run typecheck    # TypeScript strict
npm run check        # alles davon + Build: Definition of Done
npm run test:e2e     # Playwright im Handy-Viewport (vorher npm run build)
```

Lokal ohne Playwright-Browser: `PW_CHROME_PATH=/pfad/zu/chrome npm run test:e2e`.

## Architektur in einem Absatz

Statische PWA ohne Backend (siehe `docs/adr/0001`). Inhalte sind Daten, nicht Code:
`content/` enthält JSON-Dateien, `src/content/schema.ts` beschreibt sie mit Zod. Die UI
rendert nur, was dort steht. Die Timer-Logik ist eine reine State Machine in
`src/timer/engine.ts` ohne DOM und Uhr. Browser-APIs (Wake Lock, Audio, Storage) liegen
gekapselt in `src/platform/`. Details: `docs/architecture.md`.

```
content/            Spiele, Einheiten, Prinzipien (JSON, validiert)
  games/<id>.json   ein Spiel, wiederverwendbar in vielen Einheiten
  sessions/<datum>-<slug>.json   eine datierte Einheit, verweist auf Spiel-ids
  principles.json   Prinzipien-Katalog, auf den Spiele verweisen
src/content/        Schema, Loader, Einheiten-Logik (nächste Einheit, Status)
src/timer/          Timer-State-Machine, lokale Rundenzeit-Anpassungen + Tests
src/platform/       Wake Lock, Signaltöne, localStorage
src/ui/             Rendering (reine Funktionen: Daten rein, Markup raus)
src/main.ts         Controller: hält den Zustand, verdrahtet Events
scripts/            Build-Zeit-Werkzeuge (Content-Validator)
tests/e2e/          Playwright
docs/               Architektur, Content-Guide, ADRs
```

## Konventionen

- **Sprache:** UI-Texte und Inhalte auf Deutsch. Code, Bezeichner, Commits auf Englisch.
- **BJJ-Begriffe nicht eindeutschen:** Top-Player, Bottom-Player, Guard, Open Guard, Pass,
  Sweep, Stand-up, Side Control, Mount, North-South, Back Take, Seatbelt, Hooks, Underhook,
  Head Control, Collar Tie, Wrist Control, Frame, Post, Lap, Space, Chest-to-Chest,
  Chest-to-Back, Rolling. Vollständige Regeln: `docs/content-guide.md`.
- **Keine Emojis**, weder in UI, Inhalten, Code noch Commits.
- **Kommentare erklären das Warum, nicht das Was.** Kein Kommentar, der nur wiederholt, was der Code tut.
- **Datumswerte** als lokale Strings (`YYYY-MM-DD`, `HH:MM`). Nie `toISOString()` für lokale
  Zeiten, nie `new Date("YYYY-MM-DD")` (wird als UTC geparst). Helfer: `src/content/sessions.ts`.
- **Kein Framework, keine neue Runtime-Abhängigkeit** ohne ADR in `docs/adr/`.
- **Neue Logik bekommt Tests.** Timer- und Einheiten-Logik sind rein und werden direkt getestet.
- **Content-Dateinamen = id.** Einheiten-ids beginnen mit ihrem Datum, damit sie chronologisch sortieren.

## Typische Aufgaben

- Neues Spiel anlegen: `/new-game <Idee>`
- Neue Einheit planen: `/new-session <Datum> <Uhrzeit> <Thema>`
- Beobachtungen nach dem Training festhalten: `/session-notes <Einheit oder Datum>`
- Vor jedem Commit: `/check`
- Inhaltliche Qualität eines Spiels prüfen: Subagent `cla-reviewer`

## Definition of Done

1. `npm run check` ist grün.
2. Bei UI-Änderungen: `npm run build && npm run test:e2e` grün, Layout bei 360 px Breite ohne horizontales Scrollen.
3. Neue Spiele hat `cla-reviewer` ohne offene Punkte geprüft.
4. Änderung auf einem Branch, Pull Request gegen `main`, Conventional Commits (`feat:`, `fix:`, `content:`, `docs:`, `chore:`).

## Nicht tun

- `dist/`, `dev-dist/`, `node_modules/` nie bearbeiten oder committen.
- Kein Backend und keine Datenbank einführen, solange ADR 0001 gilt. Wenn eine Anforderung
  es verlangt (Bearbeiten in der App, mehrere Trainer), zuerst einen neuen ADR vorschlagen.
- Keine Inhalte erfinden, die Sicherheitsregeln aufweichen (z. B. Leg Locks für Anfänger).
