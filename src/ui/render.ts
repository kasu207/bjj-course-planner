import type { Game, Principle, Session } from "../content/schema.ts";
import { sessionStatus, type SessionStatus } from "../content/sessions.ts";
import type { TimerState } from "../timer/engine.ts";
import { clock, esc, sessionDate, STATUS_LABEL } from "./format.ts";

// Render functions only turn data into markup. All state lives in main.ts, so a
// re-render is always safe and never loses where the coach is in a round.

export function sessionOptions(sessions: Session[], selectedId: string, now: string): string {
  return sessions
    .map((s) => {
      const status = sessionStatus(s, now);
      const tag = status === "past" ? "" : ` · ${STATUS_LABEL[status]}`;
      return `<option value="${esc(s.id)}"${s.id === selectedId ? " selected" : ""}>${esc(sessionDate(s))} ${esc(s.startTime)} – ${esc(s.title)}${esc(tag)}</option>`;
    })
    .join("");
}

export function sessionMeta(s: Session): string {
  const parts = [
    `${sessionDate(s)} · ${s.startTime} Uhr`,
    `${s.durationMin} min Kurs${s.rollingMin ? ` + ${s.rollingMin} min Rolling` : ""}`,
    s.format === "no-gi" ? "No-Gi" : "Gi",
  ];
  if (s.participants) parts.push(`${s.participants} Teilnehmer`);
  if (s.theme) parts.push(s.theme);
  return parts.join(" · ");
}

export function statusBadge(status: SessionStatus): { text: string; className: string } {
  return { text: STATUS_LABEL[status], className: `status ${status}` };
}

export function gameTabs(games: Game[], selected: number): string {
  return games
    .map((g, i) => `<button type="button" role="tab" aria-selected="${i === selected}" data-game="${i}">${esc(g.shortTitle)}</button>`)
    .join("");
}

export function roundList(game: Game, current: number): string {
  return game.rounds
    .map(
      (r, i) =>
        `<li><button type="button" class="${i === current ? "cur" : ""}" data-round="${i}"><b>R${i + 1} · ${clock(r.durationSec * 1000)}</b>${esc(r.rule)}</button></li>`,
    )
    .join("");
}

export function phaseLabel(t: TimerState, running: boolean): { text: string; alt: boolean } {
  const round = t.rounds[t.index]!;
  switch (t.phase) {
    case "ready":
      return { text: "Bereit", alt: false };
    case "rest":
      return { text: "Pause", alt: true };
    case "done":
      return { text: "Spiel beendet", alt: false };
    case "work":
      if (!running) return { text: "Pausiert", alt: false };
      return { text: round.switchAtSec !== undefined && t.switched ? "Nach Wechsel Top/Bottom" : "Läuft", alt: false };
  }
}

const list = (items: string[]) => `<ul>${items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>`;

export function gameCard(game: Game, principles: Map<string, Principle>): string {
  const chips = game.principles
    .map((id) => principles.get(id))
    .filter((p): p is Principle => p !== undefined)
    .map((p) => `<li title="${esc(p.summary)}">${esc(p.title)}</li>`)
    .join("");
  const [a, b] = game.roles;
  return `
    <h2>${esc(game.title)}</h2>
    <p class="lead">${esc(game.durationLabel)} · ${esc(game.lead)}</p>
    <ul class="chips" aria-label="Prinzipien">${chips}</ul>
    <h3>Aufbau</h3><p>${esc(game.setup)}</p>
    <div class="duo">
      <div><h3>${esc(a.label)}</h3>${esc(a.text)}</div>
      <div><h3>${esc(b.label)}</h3>${esc(b.text)}</div>
    </div>
    <div class="cols">
      <div>
        <h3>Leitfragen</h3>${game.questions.map((q) => `<p class="q">„${esc(q)}“</p>`).join("")}
        <h3>Trainer-Tipps</h3>${list(game.tips)}
      </div>
      <div>
        ${game.adjustments.length ? `<h3>Anpassungen</h3>${list(game.adjustments)}` : ""}
        <h3>Sicherheit</h3><p class="safe">${esc(game.safety)}</p>
        <h3>Woran du erkennst, dass es greift</h3><p>${esc(game.successCriteria)}</p>
      </div>
    </div>`;
}
