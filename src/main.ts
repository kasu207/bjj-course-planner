import "@fontsource/barlow/400.css";
import "@fontsource/barlow/600.css";
import "@fontsource/barlow-condensed/600.css";
import "@fontsource/barlow-condensed/800.css";
import "./styles/main.css";
import { registerSW } from "virtual:pwa-register";
import { loadContent } from "./content/load.ts";
import { buildPlan, overrunMin, type PlanSlot } from "./content/plan.ts";
import type { Game, Session } from "./content/schema.ts";
import { defaultSession, localStamp, sessionStatus } from "./content/sessions.ts";
import { signal, unlockAudio } from "./platform/signals.ts";
import { readPref, writePref } from "./platform/storage.ts";
import { createWakeLock, type WakeLockStatus } from "./platform/wakelock.ts";
import {
  adjust,
  applyOverrides,
  DEFAULT_PREP_SEC,
  isChanged,
  parseDuration,
  sanitize,
  setValue,
  STEP_SEC,
  type DurationField,
  type GameOverrides,
} from "./timer/durations.ts";
import { advance, goToRound, initTimer, start, WARNING_MS, type TimerEvent, type TimerState } from "./timer/engine.ts";
import { clock } from "./ui/format.ts";
import { clockView, gameCard, glanceList, peekBar, pickerWhen, pips, planStrip, roundList, sessionOptions, statusText, type RoundRow } from "./ui/render.ts";

registerSW({ immediate: true });

const content = loadContent();
const principles = new Map(content.principles.map((p) => [p.id, p]));
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

/** How long the switch signal colours the whole clock: long enough to see from across the mat. */
const FLASH_MS = 3500;

let session: Session;
let games: Game[] = [];
let plan: PlanSlot[] = [];
let gameIndex = 0;
let timer: TimerState;
let running = false;
let lastTick = 0;
let interval: number | undefined;
let flashUntil = 0;
let paintedRound = -1;
const doneGames = new Set<number>();
let soundOn = readPref("bjj.sound", true);
let overrides: GameOverrides = {};
let editing = false;
/** Game shown in the card. Differs from gameIndex while the coach previews another game. */
let viewIndex = 0;
let loadArmed = false;
/** Under the clock: the current round, or what to announce next. Remembered per device. */
let glanceMode: "now" | "next" = readPref<string>("bjj.glance", "now") === "next" ? "next" : "now";
let paintedGlance = "";

/** Anything that would be lost by resetting: a count-in, a round or a rest, running or paused. */
const timerBusy = () => running || timer.phase === "prep" || timer.phase === "work" || timer.phase === "rest";
/** Progress worth keeping when the coach only wants to look at another game. */
const hasProgress = () => timerBusy() || timer.index > 0;

const overrideKey = (game: Game) => `bjj.durations.${game.id}`;
const effectiveRounds = () => applyOverrides(games[gameIndex]!.rounds, overrides);
const roundRows = (): RoundRow[] =>
  effectiveRounds().map((r, i) => ({
    durationSec: r.durationSec,
    restSec: r.restSec,
    prepSec: r.prepSec ?? DEFAULT_PREP_SEC,
    rule: r.rule,
    changed: isChanged(overrides, i),
  }));

/* ---------- Wake lock and small feedback ---------- */

let toastTimer: number | undefined;
function toast(text: string): void {
  const t = $("toast");
  t.textContent = text;
  t.hidden = false;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => (t.hidden = true), 6000);
}

const WAKE_LABEL: Record<WakeLockStatus, string> = {
  off: "Display wach halten: aus",
  on: "Display bleibt an",
  unsupported: "Display wach halten wird nicht unterstützt",
  blocked: "Display wach halten blockiert",
};
const wake = createWakeLock((status) => {
  const b = $("wakelock");
  b.setAttribute("aria-pressed", String(status === "on"));
  b.setAttribute("aria-label", WAKE_LABEL[status]);
  b.title = WAKE_LABEL[status];
  $("wake-dot").className = `dot ${status === "on" ? "on" : status === "off" ? "" : "blocked"}`;
  if (status === "blocked" || status === "unsupported") {
    toast("Das Display kann hier nicht wach gehalten werden. Stell die automatische Sperre fürs Training auf „Nie“.");
  }
});

function announce(text: string): void {
  $("announce").textContent = text;
}

/* ---------- Session and game selection (rare: full renders allowed) ---------- */

function selectSession(id: string | undefined): void {
  const now = localStamp(new Date());
  session = content.sessions.find((s) => s.id === id) ?? defaultSession(content.sessions, now)!;
  games = session.games.map((g) => content.gamesById.get(g)!);
  plan = buildPlan(session, games);
  doneGames.clear();
  $("session").innerHTML = sessionOptions(content.sessions, session.id, now);
  $("session-title").textContent = session.title;
  $("session-when").textContent = pickerWhen(session);
  refreshStatus();
  const notes = session.notes ?? [];
  $("notes").hidden = notes.length === 0;
  $("notes-list").replaceChildren(...notes.map((n) => Object.assign(document.createElement("li"), { textContent: n })));
  selectGame(0);
}

function refreshStatus(): void {
  const now = localStamp(new Date());
  const st = sessionStatus(session, now);
  const chip = $("session-status");
  chip.textContent = statusText(st, session, now);
  chip.className = `status ${st}`;
}

function renderPlan(): void {
  $("plan").innerHTML = planStrip(plan, gameIndex, doneGames, viewIndex);
  // Keep the active slot visible without moving the page itself.
  const cur = $("plan").querySelector<HTMLElement>(".cur");
  cur?.parentElement?.scrollIntoView({ block: "nearest", inline: "center" });
}

function selectGame(index: number, round = 0): void {
  stop();
  flashUntil = 0;
  gameIndex = index;
  viewIndex = index;
  editing = false;
  overrides = sanitize(readPref(overrideKey(games[gameIndex]!), {}));
  timer = goToRound(initTimer(effectiveRounds()), round);
  renderPlan();
  showActiveCard();
}

function showActiveCard(): void {
  viewIndex = gameIndex;
  loadArmed = false;
  $("game").classList.remove("peek");
  $("game").innerHTML = gameCard(games[gameIndex]!, plan[gameIndex]!, gameIndex + 1, games.length, principles, roundRows(), DEFAULT_PREP_SEC);
  renderPlan();
  paintedRound = -1;
  paint();
}

/** Look ahead at another game without touching the clock, which keeps running for the active one. */
function previewGame(index: number): void {
  viewIndex = index;
  loadArmed = false;
  editing = false;
  const game = games[index]!;
  const own = sanitize(readPref(overrideKey(game), {}));
  const rows: RoundRow[] = applyOverrides(game.rounds, own).map((r, i) => ({
    durationSec: r.durationSec,
    restSec: r.restSec,
    prepSec: r.prepSec,
    rule: r.rule,
    changed: isChanged(own, i),
  }));
  const card = $("game");
  card.classList.add("peek");
  card.innerHTML = peekBar(games[gameIndex]!, timer.index + 1) + gameCard(game, plan[index]!, index + 1, games.length, principles, rows, DEFAULT_PREP_SEC, true);
  renderPlan();
  card.scrollIntoView({ behavior: "smooth", block: "start" });
}

function renderRounds(): void {
  if (viewIndex !== gameIndex) return;
  $("round-list").innerHTML = roundList(roundRows(), timer.index, editing, DEFAULT_PREP_SEC);
  const toggle = $("edit-times");
  toggle.setAttribute("aria-pressed", String(editing));
  toggle.textContent = editing ? "Fertig" : "Zeiten anpassen";
  $("edit-bar").hidden = !editing;
  paintedRound = -1;
}

/** A round that is counting in, running or paused mid-way keeps its length; everything else updates at once. */
function roundIsActive(index: number): boolean {
  return index === timer.index && (timer.phase === "prep" || timer.phase === "work" || timer.phase === "rest");
}

function changeDuration(index: number, field: DurationField, delta: number): void {
  if (roundIsActive(index)) {
    toast("Die laufende Runde bleibt so. Ändere sie nach der Runde oder nach Reset.");
    return;
  }
  overrides = adjust(games[gameIndex]!.rounds, overrides, index, field, delta);
  storeOverrides();
}

function typeDuration(input: HTMLInputElement): void {
  const index = Number(input.dataset.roundEdit);
  const field = input.dataset.field as DurationField;
  const seconds = parseDuration(input.value, field === "prepSec" ? "s" : "min");
  if (seconds === null) {
    toast("Zeit nicht erkannt. Beispiele: 4 (Minuten), 4:30, 45 s.");
    renderRounds();
    return;
  }
  if (roundIsActive(index)) {
    toast("Die laufende Runde bleibt so. Ändere sie nach der Runde oder nach Reset.");
    renderRounds();
    return;
  }
  overrides = setValue(games[gameIndex]!.rounds, overrides, index, field, seconds);
  storeOverrides();
}

function storeOverrides(): void {
  writePref(overrideKey(games[gameIndex]!), overrides);
  const rounds = effectiveRounds();
  // Ready and done states are rebuilt from the new lengths; an active round keeps its state
  // and only later rounds pick up the change.
  timer = roundIsActive(timer.index) ? { ...timer, rounds } : goToRound(initTimer(rounds), timer.phase === "done" ? 0 : timer.index);
  renderRounds();
  paint();
}

/* ---------- Per-tick paint: text and classes only ---------- */

function paint(): void {
  const game = games[gameIndex]!;
  // Lengths come from the timer (with this device's adjustments), texts from the content.
  const round = timer.rounds[timer.index]!;
  const flash = performance.now() < flashUntil;
  const view = clockView(timer, game, running, flash, plan[gameIndex + 1]);

  const box = $("clock");
  box.dataset.phase = timer.phase;
  box.classList.toggle("flash", flash);
  box.classList.toggle("hot", timer.phase === "work" && timer.remainingMs <= WARNING_MS);
  $("dock").classList.toggle("flash", flash);

  $("round-label").textContent = `Runde ${timer.index + 1} von ${game.rounds.length}`;
  $("phase").textContent = view.phase;
  $("time").textContent = clock(timer.remainingMs);
  paintGlance(glanceMode === "now" ? view.now : view.next);
  $("go").textContent = view.primary;
  $("dock-go").textContent = view.primary;
  $("dock-time").textContent = clock(timer.remainingMs);
  $("dock-phase").textContent = `R${timer.index + 1}/${game.rounds.length} · ${view.phase}`;

  const total =
    timer.phase === "rest" ? (round.restSec ?? 0) * 1000 : timer.phase === "prep" ? (round.prepSec ?? 0) * 1000 : round.durationSec * 1000;
  const elapsed = timer.phase === "done" ? 1 : timer.phase === "ready" ? 0 : 1 - timer.remainingMs / total;
  $("progress").style.width = `${Math.min(100, elapsed * 100).toFixed(2)}%`;
  const mark = $("switch-mark");
  mark.hidden = timer.phase !== "work" || round.switchAtSec === undefined;
  if (round.switchAtSec !== undefined) mark.style.left = `${(round.switchAtSec / round.durationSec) * 100}%`;

  const adjustRow = $("adjust");
  adjustRow.hidden = timer.phase !== "ready";
  const planned = game.rounds[timer.index]!.durationSec;
  const prep = round.prepSec ?? 0;
  $("adjust-label").innerHTML =
    `Rundenzeit ${clock(round.durationSec * 1000)}` +
    (round.durationSec === planned ? "" : ` <span class="changed">statt ${clock(planned * 1000)}</span>`) +
    `<small>${prep > 0 ? `${prep} s Vorlauf` : "ohne Vorlauf"}</small>`;

  paintSchedule();
  // While the clock runs, jumping rounds would throw away the round in progress.
  ($("prev") as HTMLButtonElement).disabled = running || timer.index === 0;
  ($("next") as HTMLButtonElement).disabled = running || timer.index >= game.rounds.length - 1;

  if (paintedRound !== timer.index) {
    paintedRound = timer.index;
    $("pips").innerHTML = pips(game.rounds.length, timer.index);
    if (viewIndex === gameIndex) document.querySelectorAll("#round-list > li > button, #round-list > li.edit-row").forEach((b, i) => b.classList.toggle("cur", i === timer.index));
  }
}

function paintGlance(g: { label: string; lines: string[]; sub: string }): void {
  // Rebuild only on change: the panel is also a tap target and must not flicker under a finger.
  const key = `${glanceMode}|${g.label}|${g.lines.join("|")}|${g.sub}`;
  if (key === paintedGlance) return;
  paintedGlance = key;
  $("glance-label").textContent = g.label;
  const list = $("glance-list");
  list.innerHTML = glanceList(g);
  list.classList.toggle("single", g.lines.length === 1);
  const sub = $("glance-sub");
  sub.textContent = g.sub;
  sub.hidden = g.sub === "";
  $("mode-now").setAttribute("aria-pressed", String(glanceMode === "now"));
  $("mode-next").setAttribute("aria-pressed", String(glanceMode === "next"));
}

function setGlanceMode(mode: "now" | "next"): void {
  glanceMode = mode;
  writePref("bjj.glance", mode);
  paint();
}

function paintSchedule(): void {
  const slot = plan[gameIndex]!;
  const now = localStamp(new Date());
  const live = sessionStatus(session, now) === "current" && timer.phase !== "done";
  const late = live ? overrunMin(slot, now.slice(11)) : 0;
  const el = $("sched");
  el.textContent = late > 0 ? `+${late} min über Plan` : `Plan bis ${slot.end}`;
  el.classList.toggle("late", late > 0);
}

/* ---------- Timer loop ---------- */

const EVENT_TEXT: Partial<Record<TimerEvent, string>> = {
  switch: "Wechsel Top und Bottom",
  roundEnd: "Runde vorbei",
  restEnd: "Erholung vorbei, nächste Runde",
  done: "Spiel beendet",
};

function handleEvents(events: TimerEvent[]): void {
  for (const e of events) {
    signal(e, soundOn);
    if (e === "switch") {
      flashUntil = performance.now() + FLASH_MS;
      // Repaint once the flash is over, also when the coach paused the clock meanwhile.
      window.setTimeout(paint, FLASH_MS + 50);
    }
    const text = EVENT_TEXT[e];
    if (text) announce(text);
    if (e === "done") {
      doneGames.add(gameIndex);
      renderPlan();
    }
  }
}

function tick(): void {
  // Elapsed wall time, not a tick count: background tabs throttle intervals to once a minute.
  const now = performance.now();
  const r = advance(timer, now - lastTick);
  lastTick = now;
  timer = r.state;
  handleEvents(r.events);
  if (timer.phase === "done" || timer.phase === "ready") stop();
  paint();
}

function run(): void {
  unlockAudio();
  const r = start(timer);
  timer = r.state;
  handleEvents(r.events);
  running = true;
  lastTick = performance.now();
  window.clearInterval(interval);
  interval = window.setInterval(tick, 200);
  if (!wake.wanted) void wake.enable();
  paint();
  // Once the clock runs the phone goes down on the mat: show time and glance, not the header.
  $("clock").scrollIntoView({ behavior: "smooth", block: "start" });
}

function stop(): void {
  running = false;
  window.clearInterval(interval);
  interval = undefined;
}

function primaryAction(): void {
  if (running) {
    stop();
    paint();
  } else if (timer.phase === "done") {
    // The next game starts in "ready": the coach explains the rules before the clock runs.
    if (gameIndex < games.length - 1) selectGame(gameIndex + 1);
    else selectGame(0);
  } else {
    run();
  }
}

/* ---------- Wiring ---------- */

$("go").addEventListener("click", primaryAction);
$("dock-go").addEventListener("click", primaryAction);
$("reset").addEventListener("click", () => selectGame(gameIndex, timer.index));
$("next").addEventListener("click", () => selectGame(gameIndex, Math.min(timer.index + 1, games[gameIndex]!.rounds.length - 1)));
$("prev").addEventListener("click", () => selectGame(gameIndex, Math.max(timer.index - 1, 0)));
$("minus").addEventListener("click", () => changeDuration(timer.index, "durationSec", -STEP_SEC));
$("plus").addEventListener("click", () => changeDuration(timer.index, "durationSec", STEP_SEC));
$("game").addEventListener("click", (e) => {
  const target = e.target as HTMLElement;
  if (target.closest("#edit-times")) {
    editing = !editing;
    renderRounds();
    return;
  }
  if (target.closest("#reset-times")) {
    if (roundIsActive(timer.index)) {
      toast("Standard wird nach der laufenden Runde wiederhergestellt. Halte an und tippe Reset.");
      return;
    }
    overrides = {};
    storeOverrides();
    return;
  }
  const step = target.closest<HTMLElement>("[data-step]");
  if (step) {
    changeDuration(Number(step.dataset.roundEdit), step.dataset.step as DurationField, Number(step.dataset.delta));
    return;
  }
  if (target.closest("#peek-back")) {
    showActiveCard();
    $("clock").scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }
  if (target.closest("#peek-load")) {
    // Two taps: loading another game ends the round on the clock, so it must be deliberate.
    if (hasProgress() && !loadArmed) {
      loadArmed = true;
      target.closest<HTMLElement>("#peek-load")!.textContent = "Wirklich laden? Laufende Runde endet";
      return;
    }
    selectGame(viewIndex);
    $("clock").scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }
  const b = target.closest<HTMLElement>("[data-round]");
  if (!b) return;
  if (viewIndex !== gameIndex) return;
  if (running) {
    toast("Die Runde läuft weiter. Zum Springen erst anhalten.");
    return;
  }
  selectGame(gameIndex, Number(b.dataset.round));
  $("clock").scrollIntoView({ behavior: "smooth", block: "start" });
});
// "change" fires on blur and on Enter/Done, so a half-typed value never resets the list.
$("game").addEventListener("change", (e) => {
  const input = (e.target as HTMLElement).closest<HTMLInputElement>(".step-input");
  if (input) typeDuration(input);
});
$("game").addEventListener("keydown", (e) => {
  const input = (e.target as HTMLElement).closest<HTMLInputElement>(".step-input");
  if (input && e.key === "Enter") input.blur();
});
$("game").addEventListener("focusin", (e) => {
  const input = (e.target as HTMLElement).closest<HTMLInputElement>(".step-input");
  input?.select();
});
$("plan").addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>("[data-game]");
  if (!b) return;
  const i = Number(b.dataset.game);
  if (i === gameIndex) {
    if (viewIndex !== gameIndex) showActiveCard();
  } else if (hasProgress()) previewGame(i);
  else selectGame(i);
});
$("session").addEventListener("change", (e) => {
  location.hash = (e.target as HTMLSelectElement).value;
});
window.addEventListener("hashchange", () => selectSession(location.hash.slice(1)));
$("wakelock").addEventListener("click", () => void (wake.wanted ? wake.disable() : wake.enable()));

function paintSound(): void {
  const b = $("sound");
  b.setAttribute("aria-pressed", String(soundOn));
  b.setAttribute("aria-label", soundOn ? "Ton an" : "Ton aus");
  b.title = soundOn ? "Ton an" : "Ton aus";
  $("sound-icon").setAttribute("href", soundOn ? "#i-sound-on" : "#i-sound-off");
}
$("sound").addEventListener("click", () => {
  soundOn = !soundOn;
  writePref("bjj.sound", soundOn);
  unlockAudio();
  paintSound();
});

$("mode-now").addEventListener("click", () => setGlanceMode("now"));
$("mode-next").addEventListener("click", () => setGlanceMode("next"));
$("glance-body").addEventListener("click", () => setGlanceMode(glanceMode === "now" ? "next" : "now"));
$("glance-body").addEventListener("keydown", (e) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    setGlanceMode(glanceMode === "now" ? "next" : "now");
  }
});

$("dock-jump").addEventListener("click", () => $("clock").scrollIntoView({ behavior: "smooth", block: "start" }));
// The dock only shows while the big clock is off screen, so time and the main action are never out of reach.
const clockObserver = new IntersectionObserver(([entry]) => {
  $("dock").hidden = entry?.isIntersecting ?? true;
});
clockObserver.observe($("clock"));

document.addEventListener("keydown", (e) => {
  // Space on a focused control already activates it; handling it here too would toggle twice.
  if (e.code !== "Space" || (e.target as HTMLElement).closest("button, select, input, summary, a, [role=button]")) return;
  e.preventDefault();
  primaryAction();
});

// The status chip and the schedule depend on the wall clock, not only on timer ticks.
window.setInterval(() => {
  refreshStatus();
  if (!running) paintSchedule();
}, 30_000);

paintSound();
selectSession(location.hash.slice(1) || undefined);
