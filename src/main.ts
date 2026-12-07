import "@fontsource/barlow/400.css";
import "@fontsource/barlow/600.css";
import "@fontsource/barlow-condensed/600.css";
import "@fontsource/barlow-condensed/800.css";
import "./styles/main.css";
import { registerSW } from "virtual:pwa-register";
import { loadContent } from "./content/load.ts";
import type { Game, Session } from "./content/schema.ts";
import { defaultSession, localStamp, sessionStatus } from "./content/sessions.ts";
import { signal, unlockAudio } from "./platform/signals.ts";
import { readPref, writePref } from "./platform/storage.ts";
import { createWakeLock, type WakeLockStatus } from "./platform/wakelock.ts";
import { advance, goToRound, initTimer, start, WARNING_MS, type TimerState } from "./timer/engine.ts";
import { clock } from "./ui/format.ts";
import { gameCard, gameTabs, phaseLabel, roundList, sessionMeta, sessionOptions, statusBadge } from "./ui/render.ts";

registerSW({ immediate: true });

const content = loadContent();
const principles = new Map(content.principles.map((p) => [p.id, p]));
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

let session: Session;
let games: Game[] = [];
let gameIndex = 0;
let timer: TimerState;
let running = false;
let lastTick = 0;
let interval: number | undefined;
let soundOn = readPref("bjj.sound", true);

const WAKE_TEXT: Record<WakeLockStatus, string> = {
  off: "Display wach: aus",
  on: "Display bleibt an",
  unsupported: "Display wach: nicht unterstützt",
  blocked: "Display wach: blockiert",
};
const wake = createWakeLock((status) => {
  const b = $("wakelock");
  b.textContent = WAKE_TEXT[status];
  b.classList.toggle("on", status === "on");
});

function selectSession(id: string | undefined): void {
  const now = localStamp(new Date());
  session = content.sessions.find((s) => s.id === id) ?? defaultSession(content.sessions, now)!;
  games = session.games.map((g) => content.gamesById.get(g)!);
  $("session").innerHTML = sessionOptions(content.sessions, session.id, now);
  $("session-meta").textContent = sessionMeta(session);
  const badge = statusBadge(sessionStatus(session, now));
  const status = $("session-status");
  status.textContent = badge.text;
  status.className = badge.className;
  const notes = session.notes ?? [];
  $("notes").hidden = notes.length === 0;
  $("notes-list").replaceChildren(...notes.map((n) => Object.assign(document.createElement("li"), { textContent: n })));
  selectGame(0);
}

function selectGame(index: number, round = 0): void {
  stop();
  gameIndex = index;
  timer = goToRound(initTimer(games[gameIndex]!.rounds), round);
  $("tabs").innerHTML = gameTabs(games, gameIndex);
  $("game").innerHTML = gameCard(games[gameIndex]!, principles);
  paint();
}

function paint(): void {
  const game = games[gameIndex]!;
  const round = game.rounds[timer.index]!;
  $("round-no").textContent = String(timer.index + 1);
  $("round-total").textContent = String(game.rounds.length);
  const time = $("time");
  time.textContent = clock(timer.remainingMs);
  time.classList.toggle("hot", timer.phase === "work" && timer.remainingMs <= WARNING_MS);
  const phase = phaseLabel(timer, running);
  const ph = $("phase");
  ph.textContent = phase.text;
  ph.classList.toggle("alt", phase.alt);
  const box = $("clock");
  box.classList.toggle("rest", timer.phase === "rest");
  box.classList.toggle("done", timer.phase === "done");
  $("rule").textContent = round.rule + (game.rotation && timer.phase !== "done" ? ` · ${game.rotation}` : "");
  const goText = running ? "Pause" : timer.phase === "done" ? "Neu starten" : "Start";
  $("go").textContent = goText;
  $("dock-go").textContent = goText;
  $("dock-time").textContent = time.textContent;
  $("dock-phase").textContent = `R${timer.index + 1}/${game.rounds.length} · ${phase.text}`;
  $("rounds").innerHTML = roundList(game, timer.index);
}

function tick(): void {
  // Elapsed wall time, not a tick count: background tabs throttle intervals to once a minute.
  const now = performance.now();
  const r = advance(timer, now - lastTick);
  lastTick = now;
  timer = r.state;
  for (const e of r.events) signal(e, soundOn);
  if (timer.phase === "done") stop();
  paint();
}

function run(): void {
  unlockAudio();
  const r = start(timer);
  timer = r.state;
  r.events.forEach((e) => signal(e, soundOn));
  running = true;
  lastTick = performance.now();
  interval = window.setInterval(tick, 200);
  if (!wake.wanted) void wake.enable();
  paint();
}

function stop(): void {
  running = false;
  window.clearInterval(interval);
  interval = undefined;
}

$("go").addEventListener("click", () => {
  if (running) {
    stop();
    paint();
  } else run();
});
$("reset").addEventListener("click", () => selectGame(gameIndex, timer.index));
$("next").addEventListener("click", () => selectGame(gameIndex, Math.min(timer.index + 1, games[gameIndex]!.rounds.length - 1)));
$("prev").addEventListener("click", () => selectGame(gameIndex, Math.max(timer.index - 1, 0)));
$("rounds").addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>("[data-round]");
  if (b) selectGame(gameIndex, Number(b.dataset.round));
});
$("tabs").addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>("[data-game]");
  if (b) selectGame(Number(b.dataset.game));
});
$("session").addEventListener("change", (e) => {
  location.hash = (e.target as HTMLSelectElement).value;
});
window.addEventListener("hashchange", () => selectSession(location.hash.slice(1)));
$("wakelock").addEventListener("click", () => void (wake.wanted ? wake.disable() : wake.enable()));
const soundButton = $("sound");
const paintSound = () => (soundButton.textContent = `Ton: ${soundOn ? "an" : "aus"}`);
soundButton.addEventListener("click", () => {
  soundOn = !soundOn;
  writePref("bjj.sound", soundOn);
  paintSound();
});
$("dock-go").addEventListener("click", () => $("go").click());
$("dock-jump").addEventListener("click", () => $("clock").scrollIntoView({ behavior: "smooth", block: "start" }));
// The dock only shows while the big clock is off screen, so time and Start/Pause are never out of reach.
const clockObserver = new IntersectionObserver(([entry]) => {
  $("dock").hidden = entry?.isIntersecting ?? true;
});
clockObserver.observe($("clock"));

document.addEventListener("keydown", (e) => {
  if (e.code === "Space" && !(e.target instanceof HTMLSelectElement)) {
    e.preventDefault();
    $("go").click();
  }
});

paintSound();
selectSession(location.hash.slice(1) || undefined);
