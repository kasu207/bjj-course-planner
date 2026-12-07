# ADR 0002: Inhalte als validierte Daten

- Status: angenommen
- Datum: 2026-12-06

## Kontext

Der erste Prototyp hatte Spiele, Layout und Timer in einer HTML-Datei. Jede inhaltliche
Änderung war eine Code-Änderung, und Fehler fielen erst auf der Matte auf.

## Entscheidung

Spiele, Einheiten und Prinzipien liegen als JSON in `content/`. Zod-Schemas in
`src/content/schema.ts` definieren die Struktur; `scripts/validate-content.ts` prüft sie vor
jedem Build, in CI und per Claude-Code-Hook nach jeder Änderung an `content/`.

## Konsequenzen

- Inhalte lassen sich ohne Code-Kenntnis ändern, auch von Claude über Slash-Commands.
- Ein Tippfehler bricht den Build statt die Anzeige.
- Dieselben Schemas können später ein API validieren.
