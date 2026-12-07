# ADR 0005: Rundenzeiten auf dem Gerät anpassen

- Status: angenommen
- Datum: 2026-12-07

## Kontext

Auf der Matte zeigt sich oft, dass eine Runde zu kurz oder zu lang ist. Der Trainer hat nur
das Handy dabei und soll Zeiten ohne Commit ändern können. ADR 0001 schließt ein Backend aus.

## Entscheidung

- Abweichungen von `durationSec`, `restSec` und `prepSec` (Vorlauf) werden pro Spiel im `localStorage` des Geräts
  gespeichert (`bjj.durations.<spiel-id>`), nur als Differenz zum Plan.
- `src/timer/durations.ts` wendet sie an; der Top/Bottom-Wechsel behält seine relative Lage.
- Schritte von 15 s (Runde, Erholung) bzw. 5 s (Vorlauf); Grenzen 15 s bis 20 min (Runde), 0 bis 10 min (Erholung), 0 bis 60 s (Vorlauf).
- Werte lassen sich auch eintippen: „4“ = 4 min, „4:30“, „45 s“; beim Vorlauf bedeutet eine Zahl Sekunden.
- Vor jeder Runde läuft ein Vorlauf (Standard 10 s, die letzten 3 s mit Piepton). Nach einer Erholung entfällt er, die Erholung ist bereits die Vorbereitung.
- Eine Runde im Vorlauf, laufend oder angehalten wird nicht verändert; die Änderung greift ab dem nächsten Start.

## Konsequenzen

- Sofort nutzbar, offline, ohne Konto.
- Änderungen gelten nur auf diesem Gerät und gehen beim Löschen der Browserdaten verloren.
  Soll eine Zeit dauerhaft gelten, wird sie in `content/games/<id>.json` übernommen.
- `plannedMin` und damit die Uhrzeiten im Ablauf ändern sich durch lokale Anpassungen nicht.
