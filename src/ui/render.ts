import type { PlanSlot } from "../content/plan.ts";
import type { Game, Principle, Session } from "../content/schema.ts";
import { sessionStatus, type SessionStatus } from "../content/sessions.ts";
import type { TimerState } from "../timer/engine.ts";
import { clock, esc, sessionDate, sessionDateShort } from "./format.ts";

// Pure functions: data in, strings out. main.ts owns all state and decides when to call
// them, so the per-tick paint only touches text and classes, never rebuilds buttons.

/* ---------- Session picker ---------- */

export function sessionOptions(sessions: Session[], selectedId: string, now: string): string {
  return sessions
    .map((s) => {
      const st = sessionStatus(s, now);
      const tag = st === "past" ? "" : ` (${statusText(st, s, now)})`;
      return `<option value="${esc(s.id)}"${s.id === selectedId ? " selected" : ""}>${esc(sessionDate(s))} ${esc(s.startTime)} · ${esc(s.title)}${esc(tag)}</option>`;
    })
    .join("");
}

/** "Heute" beats "Kommend" on the day itself: that is the word a coach thinks in. */
export function statusText(status: SessionStatus, s: Session, now: string): string {
  if (status === "current") return "Läuft";
  if (status === "past") return "Vergangen";
  return now.startsWith(s.date) ? "Heute" : "Kommend";
}

export function pickerWhen(s: Session): string {
  return [`${sessionDateShort(s)} ${s.startTime}`, s.format === "no-gi" ? "No-Gi" : "Gi"].join(" · ");
}

/* ---------- Plan strip ---------- */

export function planStrip(plan: PlanSlot[], current: number, done: ReadonlySet<number>, peek = -1): string {
  return plan
    .map((slot, i) => {
      const cls = ["slot", i === current ? "cur" : "", done.has(i) ? "done" : "", i === peek && i !== current ? "peek" : ""].filter(Boolean).join(" ");
      const tick = done.has(i) ? `<svg class="ico" aria-label="erledigt"><use href="#i-check"/></svg>` : "";
      return `<li><button type="button" class="${cls}" data-game="${i}"${i === current ? ' aria-current="step"' : ""}><span class="slot-time">${esc(slot.start)}${tick}</span><span class="slot-name">${esc(shortName(slot.game))}</span></button></li>`;
    })
    .join("");
}

/** "Spiel 2 – Drei Ziele" -> "Drei Ziele": the number adds nothing on a strip that is already in order. */
export function shortName(game: Game): string {
  return game.title.replace(/^Spiel\s+\d+\s+[–-]\s+/, "");
}

/* ---------- Clock: view model ---------- */

export interface Glance {
  label: string;
  lines: string[];
  sub: string;
}

export interface ClockView {
  phase: string;
  primary: string;
  /** What matters on the mat right now. */
  now: Glance;
  /** What the coach announces next: the next round, or the next game's briefing. */
  next: Glance;
}

export function questionFor(game: Game, roundIndex: number): string {
  // The question after round n reflects on round n, so cycle through them in order.
  return game.questions[Math.max(0, roundIndex - 1) % game.questions.length]!;
}

const glance = (label: string, lines: string[], sub = ""): Glance => ({ label, lines, sub });

function nextGameGlance(next: PlanSlot | undefined): Glance {
  return next
    ? glance(`Nächstes Spiel · ${next.start} · ${shortName(next.game)}`, next.game.briefing)
    : glance("Danach", ["Ende der Einheit"]);
}

function nextGlance(t: TimerState, game: Game, next: PlanSlot | undefined): Glance {
  if (t.phase === "done") return nextGameGlance(next);
  const upcoming = game.rounds[t.index + 1];
  if (!upcoming) return nextGameGlance(next);
  return glance(`Danach Runde ${t.index + 2}`, [upcoming.short]);
}

export function clockView(t: TimerState, game: Game, running: boolean, flash: boolean, next: PlanSlot | undefined): ClockView {
  const round = game.rounds[t.index]!;
  const n = t.index + 1;
  const after = nextGlance(t, game, next);
  const inRound = glance(`Runde ${n}`, [round.short], game.rotation ?? "");

  if (flash) return { phase: "Wechsel Top / Bottom", primary: "Anhalten", now: inRound, next: after };
  switch (t.phase) {
    case "prep":
      return { phase: running ? "Fertig machen" : "Vorlauf angehalten", primary: running ? "Anhalten" : "Weiter", now: inRound, next: after };
    case "ready":
      if (t.index === 0) {
        return { phase: "Bereit", primary: "Start", now: glance(`Ansage · ${shortName(game)}`, game.briefing), next: glance("Runde 1", [round.short]) };
      }
      return {
        phase: `Runde ${n} bereit`,
        primary: `Runde ${n} starten`,
        now: glance(`Runde ${n}`, [round.short], `Frage: ${questionFor(game, t.index)}`),
        next: after,
      };
    case "work":
      return {
        phase: !running ? "Angehalten" : round.switchAtSec !== undefined && t.switched ? "Top / Bottom getauscht" : "Läuft",
        primary: running ? "Anhalten" : "Weiter",
        now: inRound,
        next: after,
      };
    case "rest":
      return {
        phase: running ? "Erholung" : "Erholung angehalten",
        primary: running ? "Anhalten" : "Weiter",
        now: glance("Erholung · Frage", [questionFor(game, t.index + 1)]),
        next: after,
      };
    case "done":
      return {
        phase: "Spiel beendet",
        primary: next ? `Weiter: ${shortName(next.game)}` : "Nochmal von vorn",
        now: nextGameGlance(next),
        next: nextGameGlance(next),
      };
  }
}

/** Bullets only when there are several lines; one line reads better as a plain statement. */
export function glanceList(g: Glance): string {
  return g.lines.map((l) => `<li>${esc(l)}</li>`).join("");
}

export function pips(total: number, current: number): string {
  return Array.from({ length: total }, (_, i) => `<i class="${i < current ? "past" : i === current ? "now" : ""}"></i>`).join("");
}

/* ---------- Game card ---------- */

const list = (items: string[]) => `<ul class="list">${items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>`;

export interface RoundRow {
  durationSec: number;
  restSec?: number | undefined;
  prepSec: number;
  rule: string;
  changed: boolean;
}

const secLabel = (sec: number) => (sec < 60 ? `${sec} s` : clock(sec * 1000));

/** Read mode: each round jumps the clock there. Edit mode: steppers per round, nothing jumps. */
export function roundList(rows: RoundRow[], current: number, editing: boolean, defaultPrep: number): string {
  return rows
    .map((r, i) => {
      const flag = r.changed ? `<em class="changed">angepasst</em>` : "";
      const rest = r.restSec !== undefined ? ` + ${clock(r.restSec * 1000)} Erholung` : "";
      const prep = r.prepSec !== defaultPrep ? ` · Vorlauf ${secLabel(r.prepSec)}` : "";
      if (!editing) {
        return `<li><button type="button" class="${i === current ? "cur" : ""}" data-round="${i}"><b>R${i + 1} · ${clock(r.durationSec * 1000)}${esc(rest)}${esc(prep)}</b><span>${esc(r.rule)}${flag}</span></button></li>`;
      }
      // The value is a text field: typing "4" for four minutes beats sixteen taps on "+".
      const stepper = (field: string, label: string, step: number, text: string) => `
        <span class="step-label">${label}</span>
        <div class="stepper" role="group" aria-label="${label} Runde ${i + 1}">
          <button type="button" data-step="${field}" data-round-edit="${i}" data-delta="-${step}" aria-label="${label} ${step} Sekunden kürzer">−</button>
          <input class="step-input" type="text" inputmode="decimal" enterkeyhint="done" autocomplete="off" data-field="${field}" data-round-edit="${i}" value="${text}" aria-label="${label} Runde ${i + 1}, z. B. 4 oder 4:30">
          <button type="button" data-step="${field}" data-round-edit="${i}" data-delta="${step}" aria-label="${label} ${step} Sekunden länger">+</button>
        </div>`;
      return `<li class="edit-row${i === current ? " cur" : ""}">
        <p><b>R${i + 1}</b> ${esc(r.rule)}${flag}</p>
        <div class="steppers">
          ${stepper("prepSec", "Vorlauf", 5, `${r.prepSec} s`)}
          ${stepper("durationSec", "Runde", 15, clock(r.durationSec * 1000))}
          ${r.restSec !== undefined ? stepper("restSec", "Erholung", 15, clock(r.restSec * 1000)) : ""}
        </div>
      </li>`;
    })
    .join("");
}

export function gameCard(
  game: Game,
  slot: PlanSlot,
  position: number,
  total: number,
  principles: Map<string, Principle>,
  rows: RoundRow[],
  defaultPrep: number,
  preview = false,
): string {
  const chips = game.principles
    .map((id) => principles.get(id))
    .filter((p): p is Principle => p !== undefined)
    .map((p) => `<li title="${esc(p.summary)}">${esc(p.title)}</li>`)
    .join("");
  const [a, b] = game.roles;
  // The active game's briefing already sits large under the clock; a preview needs it here.
  const briefing = preview ? `<ul class="briefing">${game.briefing.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>` : "";
  return `
    <p class="game-kicker">${position} von ${total} · ${esc(slot.start)}–${esc(slot.end)} · ${game.plannedMin} min</p>
    <h2>${esc(shortName(game))}</h2>
    ${briefing}
    <details class="details"${preview ? " open" : ""}>
      <summary>Details zum Spiel</summary>
      <p class="lead">${esc(game.lead)}</p>
      <ul class="chips" aria-label="Prinzipien">${chips}</ul>

      <section class="sec">
        <h3>Aufbau</h3>
        <p>${esc(game.setup)}</p>
        <div class="roles">
          <div class="role"><b>${esc(a.label)}</b>${esc(a.text)}</div>
          <div class="role"><b>${esc(b.label)}</b>${esc(b.text)}</div>
        </div>
        <div class="safety"><b>Sicherheit</b>${esc(game.safety)}</div>
      </section>

      <section class="sec">
        <div class="sec-head">
          <h3>Runden</h3>
          <button type="button" class="link-btn" id="edit-times" aria-pressed="false">Zeiten anpassen</button>
        </div>
        <ol class="rounds" id="round-list">${roundList(rows, 0, false, defaultPrep)}</ol>
        <div class="edit-bar" id="edit-bar" hidden>
          <p class="hint">Zeit antippen und eintippen (Runde: 4 = 4 min, 4:30; Vorlauf: 10 = 10 s) oder mit − / + ändern. Gilt für dieses Spiel auf diesem Handy; eine laufende Runde bleibt unverändert.</p>
          <button type="button" class="link-btn" id="reset-times">Standard wiederherstellen</button>
        </div>
        ${game.rotation ? `<p class="lead">${esc(game.rotation)}</p>` : ""}
      </section>

      <section class="sec">
        <h3>Leitfragen</h3>
        ${game.questions.map((q) => `<p class="q">„${esc(q)}“</p>`).join("")}
      </section>
      <section class="sec">
        <h3>Beobachten</h3>
        ${list(game.tips)}
        <p class="ok"><b>Es greift, wenn:</b> ${esc(game.successCriteria)}</p>
      </section>
      ${game.adjustments.length ? `<section class="sec"><h3>Anpassungen</h3>${list(game.adjustments)}</section>` : ""}
    </details>`;
}

/** Banner on a previewed game: the clock keeps running for the other one. */
export function peekBar(active: Game, roundNo: number): string {
  return `<div class="peek-bar" role="note">
    <p>Vorschau. Die Uhr läuft weiter für <b>${esc(shortName(active))}</b>, Runde ${roundNo}.</p>
    <div class="peek-actions">
      <button type="button" class="primary" id="peek-back">Zurück zum laufenden Spiel</button>
      <button type="button" class="link-btn" id="peek-load">Dieses Spiel laden</button>
    </div>
  </div>`;
}
