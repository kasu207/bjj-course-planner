---
description: Neues CLA-Spiel als validierte JSON-Datei anlegen
argument-hint: <Idee, Prinzip oder Problem aus dem Rolling>
---

Lege ein neues Spiel für die Bibliothek an. Ausgangsidee: $ARGUMENTS

1. Lies `docs/content-guide.md`, `src/content/schema.ts`, `content/principles.json` und
   zwei bestehende Spiele in `content/games/` als Vorlage für Ton und Detailtiefe.
2. Prüfe, ob ein bestehendes Spiel das Problem schon abdeckt. Falls ja: Schlage eine
   Variante oder neue Runde vor, statt ein Duplikat anzulegen, und frage nach.
3. Kläre nur, was du nicht ableiten kannst (Gi oder No-Gi, Zielgruppe, Dauer). Sonst übernimm
   die Annahmen aus der zuletzt geplanten Einheit in `content/sessions/`.
4. Schreibe `content/games/<id>.json`:
   - `briefing`: 3–5 Stichpunkte, je höchstens 44 Zeichen, lesbar vom Boden aus. Pro Runde `short` (höchstens 44 Zeichen) und die ausführliche `rule`.
   - Siegbedingung für beide Rollen, Runden mit Progression (vom engen zum offenen Spiel).
   - Genau ein Constraint-Hebel pro Rundenwechsel.
   - Leitfragen, Trainer-Tipps, Anpassungen für Anfänger und Fortgeschrittene, Sicherheit,
     beobachtbares Erfolgskriterium.
   - Prinzipien nur aus `content/principles.json`. Fehlt eins, ergänze es dort mit kurzer Zusammenfassung.
5. Lass den Subagenten `cla-reviewer` das Spiel prüfen und arbeite seine Punkte ein.
6. Führe `npm run validate` aus und zeige mir das Spiel als kurze Zusammenfassung.
