---
description: Definition of Done prüfen, bevor committet wird
---

1. `npm run check` (Typecheck, Content-Validierung, Unit-Tests, Build).
2. Wenn sich etwas unter `src/`, `index.html` oder `src/styles/` geändert hat: `npm run test:e2e`.
3. `git diff --stat` und prüfe die Konventionen aus `CLAUDE.md`: keine Emojis, BJJ-Begriffe
   nicht eingedeutscht, Kommentare erklären das Warum, keine lokalen Zeiten über `toISOString()`.
4. Fasse das Ergebnis in höchstens fünf Zeilen zusammen. Bei Fehlern: Ursache und Fix vorschlagen, nicht committen.
