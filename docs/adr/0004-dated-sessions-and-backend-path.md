# ADR 0004: Datierte Einheiten und Weg zu einem Backend

- Status: angenommen
- Datum: 2026-12-06

## Kontext

Der Trainer plant mehrere Einheiten über die Zeit und will am Trainingstag ohne Suchen die
richtige öffnen. Später sollen Beobachtungen aus dem Rolling die nächste Planung speisen.

## Entscheidung

- Jede Einheit ist eine eigene Datei `content/sessions/<YYYY-MM-DD>-<slug>.json` mit Datum,
  lokaler Startzeit, Dauer und einer Liste von Spiel-ids. Spiele bleiben wiederverwendbar.
- Die App öffnet die laufende oder nächste Einheit nach lokaler Uhrzeit; vergangene bleiben auswählbar.
- Beobachtungen nach dem Training stehen im Feld `notes` der Einheit (über `/session-notes`).

## Weg zu einem Backend

Wenn Planung oder Notizen direkt in der App nötig werden:

1. `api/` als eigenes Paket (z. B. Hono auf Cloudflare Workers oder Node, SQLite/D1 mit Drizzle).
2. Tabellen spiegeln die Schemas: `games`, `sessions`, `session_games`, `notes`.
3. `src/content/load.ts` lädt dann per `fetch` und fällt offline auf den gecachten Stand zurück.
4. Neuer ADR vor dem Start, inklusive Authentifizierung.
