// The timer is a pure state machine with no DOM, clock or audio inside. That keeps the
// round logic (switch signals, rests, last round) testable without fake timers, and lets
// the UI feed it real elapsed time, which survives browsers throttling background tabs.

export interface TimerRound {
  durationSec: number;
  switchAtSec?: number | undefined;
  restSec?: number | undefined;
}

export type Phase = "ready" | "work" | "rest" | "done";

export type TimerEvent = "start" | "switch" | "warning" | "roundEnd" | "restEnd" | "done";

export interface TimerState {
  rounds: readonly TimerRound[];
  index: number;
  phase: Phase;
  remainingMs: number;
  switched: boolean;
  warned: boolean;
}

export const WARNING_MS = 10_000;

export function initTimer(rounds: readonly TimerRound[], index = 0): TimerState {
  if (rounds.length === 0) throw new Error("a timer needs at least one round");
  const i = Math.min(Math.max(index, 0), rounds.length - 1);
  return { rounds, index: i, phase: "ready", remainingMs: rounds[i]!.durationSec * 1000, switched: false, warned: false };
}

export function start(state: TimerState): { state: TimerState; events: TimerEvent[] } {
  if (state.phase === "done") return start(initTimer(state.rounds));
  if (state.phase !== "ready") return { state, events: [] };
  return { state: { ...state, phase: "work" }, events: ["start"] };
}

function enterWork(state: TimerState, index: number): TimerState {
  return { ...state, index, phase: "work", remainingMs: state.rounds[index]!.durationSec * 1000, switched: false, warned: false };
}

/**
 * Moves the clock forward by dtMs. A large dt (phone was locked for a minute) crosses
 * several boundaries in one call, and every crossed boundary still emits its event.
 */
export function advance(state: TimerState, dtMs: number): { state: TimerState; events: TimerEvent[] } {
  const events: TimerEvent[] = [];
  let s = state;
  let left = dtMs;

  while (left > 0 && (s.phase === "work" || s.phase === "rest")) {
    const round = s.rounds[s.index]!;
    const step = Math.min(left, s.remainingMs);
    const before = s.remainingMs;
    s = { ...s, remainingMs: s.remainingMs - step };
    left -= step;

    if (s.phase === "work") {
      const elapsed = round.durationSec * 1000 - s.remainingMs;
      if (round.switchAtSec !== undefined && !s.switched && elapsed >= round.switchAtSec * 1000) {
        s = { ...s, switched: true };
        events.push("switch");
      }
      // Only warn when the round is long enough for the warning to mean something.
      if (!s.warned && round.durationSec * 1000 > WARNING_MS && before > WARNING_MS && s.remainingMs <= WARNING_MS && s.remainingMs > 0) {
        s = { ...s, warned: true };
        events.push("warning");
      }
    }

    if (s.remainingMs > 0) break;

    if (s.phase === "work" && round.restSec) {
      s = { ...s, phase: "rest", remainingMs: round.restSec * 1000 };
      events.push("roundEnd");
    } else if (s.phase === "rest") {
      events.push("restEnd");
      s = s.index < s.rounds.length - 1 ? enterWork(s, s.index + 1) : { ...s, phase: "done", remainingMs: 0 };
      if (s.phase === "done") events.push("done");
    } else if (s.index < s.rounds.length - 1) {
      // Without a programmed rest the clock stops at the next round: the coach asks the
      // guiding question and rotates partners, then starts the round deliberately.
      events.push("roundEnd");
      s = { ...initTimer(s.rounds, s.index + 1) };
    } else {
      s = { ...s, phase: "done", remainingMs: 0 };
      events.push("done");
    }
  }
  return { state: s, events };
}

/** Jumping to a round always lands in "ready": the coach explains the new rule before the clock runs. */
export function goToRound(state: TimerState, index: number): TimerState {
  return initTimer(state.rounds, index);
}
