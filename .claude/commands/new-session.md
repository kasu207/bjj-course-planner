---
description: Datierte Trainingseinheit aus Spielen der Bibliothek planen
argument-hint: <Datum> <Uhrzeit> <Thema oder Problem>
---

Plane eine neue Einheit. Angaben: $ARGUMENTS

1. Lies `content/sessions/` (die letzten Einheiten samt `notes`) und `content/games/`.
   Datumsangaben wie „morgen“ oder „nächsten Montag“ rechnest du vom heutigen lokalen
   Datum aus und nennst das Ergebnis ausdrücklich.
2. Leite das Thema aus den Notizen der letzten Einheiten ab, wenn keins angegeben ist:
   Welches Prinzip tauchte im Rolling nicht auf? Nenne die Notiz, auf die du dich stützt.
3. Baue die Einheit nach der festen Struktur:
   Warm-up-Spiel, 2–3 Spiele, die ein Prinzip isolieren, ein offenes Transferspiel, Abschluss und Rolling.
   Die Summe der `plannedMin` aller Spiele muss `durationMin + rollingMin` ergeben (der Validator prüft das);
   rechne sie aus und zeige den Ablauf mit Uhrzeiten.
4. Fehlt ein passendes Spiel, lege es mit dem Ablauf aus `/new-game` an.
5. Schreibe `content/sessions/<YYYY-MM-DD>-<slug>.json` (id = Dateiname, beginnt mit dem Datum).
6. `npm run validate`, dann zeige mir Datum, Uhrzeit und die Spielfolge mit Zeiten.
