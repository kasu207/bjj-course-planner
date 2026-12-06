# ADR 0001: Statische PWA ohne Backend

- Status: angenommen
- Datum: 2026-12-06

## Kontext

Ein Trainer plant Einheiten und nutzt sie am Mattenrand auf dem Handy, oft ohne WLAN.
Inhalte ändern sich etwa wöchentlich. Es gibt keine Nutzerkonten und keine geteilten Daten.

## Entscheidung

Die App ist eine statische Progressive Web App auf GitHub Pages. Alle Inhalte werden beim
Build eingebunden und vom Service Worker vorab gecacht. Es gibt kein Backend und keine Datenbank.

## Konsequenzen

- Offline-fähig, kostenlos gehostet, nichts zu betreiben oder abzusichern.
- Neue Einheiten entstehen per Commit (mit Claude Code über `/new-session`), nicht in der App.
- Bearbeiten in der App, Notizen vom Handy oder mehrere Trainer brauchen ein Backend: siehe ADR 0004.
