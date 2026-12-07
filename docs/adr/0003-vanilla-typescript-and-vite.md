# ADR 0003: Vanilla TypeScript mit Vite

- Status: angenommen
- Datum: 2026-12-06

## Kontext

Die Oberfläche besteht aus einem Timer, Tabs, einer Auswahl und einer Inhaltskarte. Der
Prototyp war bereits Vanilla JavaScript.

## Entscheidung

TypeScript (strict) ohne UI-Framework, gebaut mit Vite. Rendering über reine Funktionen,
Zustand zentral in `src/main.ts`. Einzige Runtime-Abhängigkeit ist Zod.

## Konsequenzen

- Kleines Bundle, schneller Start auf alten Handys, wenig Wartung bei Updates.
- Wächst die Oberfläche deutlich (Editor, Planung in der App), wird ein Framework neu bewertet.
