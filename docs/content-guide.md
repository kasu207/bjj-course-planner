# Content-Guide

Wie Spiele, Einheiten und Prinzipien geschrieben werden. Das Schema in
`src/content/schema.ts` erzwingt die Struktur; dieser Guide beschreibt den Inhalt.

## Spiel (`content/games/<id>.json`)

| Feld | Inhalt |
| --- | --- |
| `id` | kebab-case, deutsch, beschreibt das Spiel (`drei-ziele`). Gleich dem Dateinamen. |
| `title` / `shortTitle` | Titel auf der Karte / Beschriftung des Tabs (max. ca. 10 Zeichen). |
| `durationLabel` | Zeitangabe als Text, z. B. `12 min`. |
| `plannedMin` | Geplante Minuten inklusive Erklären und Partnerwechsel. Daraus entstehen die Uhrzeiten im Ablauf; die Summe aller Spiele einer Einheit muss `durationMin + rollingMin` ergeben. |
| `lead` | Ein Satz: Was lernen die Spieler durch dieses Spiel? |
| `briefing` | 3–5 Stichpunkte, je höchstens 44 Zeichen. Das ist die Ansage, die groß unter der Uhr steht und vom Boden aus im Stehen gelesen wird. Keine ganzen Sätze, Zahlen statt Wörter („Sweep = 2“). |
| `setup` | Startposition und Ausgangslage (ausführlich, nur in den Details). |
| `roles` | Genau zwei Rollen mit Label und Siegbedingung. Meist `B · Top-Player` und `A · Bottom-Player`. |
| `rounds` | Je Runde Dauer in Sekunden, `short` (Kurzregel, höchstens 44 Zeichen, steht groß unter der Uhr), die ausführliche Regel `rule` (Details), optional `switchAtSec` (Wechsel Top/Bottom innerhalb der Runde), `restSec` und `prepSec` (Vorlauf nach Start, Standard 10 s). Diese Werte sind der Standard; der Trainer kann sie in der App pro Gerät anpassen (ADR 0005). Ohne `restSec` hält der Timer nach der Runde an, damit der Trainer die Leitfrage stellt; mit `restSec` läuft eine Erholung und danach automatisch die nächste Runde (Rolling). |
| `rotation` | Optional, z. B. `Partnerwechsel nach jeder Runde`; erscheint unter der Rundenregel. |
| `principles` | ids aus `content/principles.json`. |
| `constraintLevers` | `task`, `environment`, `individual`: welche Hebel das Spiel nutzt. |
| `questions` | Leitfragen. Nach Runde n zeigt die Uhr Frage n (zyklisch), also in der Reihenfolge der Runden schreiben. |
| `tips` | Worauf der Trainer achtet und wann er eingreift. |
| `adjustments` | Handicaps und Erleichterungen für gemischte Paare. |
| `safety` | Konkrete Verbote für diese Position. |
| `successCriteria` | Beobachtbar oder zählbar auf der Matte. |

## Einheit (`content/sessions/<YYYY-MM-DD>-<slug>.json`)

`date`, `startTime` (lokal), `durationMin` (Kurs), optional `rollingMin`, `title`, `theme`,
`format` (`gi`/`no-gi`), `participants`, `games` (Spiel-ids in Reihenfolge) und `notes`
(Beobachtungen nach dem Training, die die nächste Planung speisen).

## Sprache

- Deutsch, kurze Sätze, die man auf der Matte vorlesen kann.
- Keine Emojis.
- BJJ-Standardbegriffe bleiben englisch: Top-Player, Bottom-Player, Turtle-Player, Guard,
  Open Guard, Half Guard, Butterfly Guard, De La Riva (DLR), Reverse De La Riva (RDLR), X-Guard,
  Pass, Passer, Sweep, Stand-up, Technical Stand-up, Takedown, Guard Recovery, Side Control,
  Mount, North-South, Back Take, Back Control, Seatbelt, Hooks, Underhook, Overhook, Arm Drag,
  Head Control, Collar Tie, Wrist Control, 2-on-1, Frame, Post, Lap, Space, Chest-to-Chest,
  Chest-to-Back, Rolling, Submission, Tap, Leg Locks.
- Rollen heißen A und B, damit Regeln kurz bleiben. A ist im Zweifel unten.

## CLA-Regeln für gute Spiele

1. Regeln erzeugen Verhalten, sie schreiben keine Technik vor.
2. Pro Rundenwechsel ändert sich genau ein Hebel.
3. Beide Rollen haben etwas zu gewinnen.
4. Fortgeschrittene bekommen Handicaps, Anfänger Erleichterungen, nie umgekehrt durch Erklären.
5. Das Erfolgskriterium ist von außen sichtbar.
