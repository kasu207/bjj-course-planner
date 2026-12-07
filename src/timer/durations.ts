import type { TimerRound } from "./engine.ts";

// Per-device adjustments of round lengths. The planned content stays the reference; the
// coach only stores deviations, so a later content update still reaches untouched rounds.

export interface RoundOverride {
  durationSec?: number;
  restSec?: number;
}

export type GameOverrides = Record<number, RoundOverride>;

export const STEP_SEC = 15;
export const MIN_ROUND_SEC = 15;
export const MAX_ROUND_SEC = 20 * 60;
export const MAX_REST_SEC = 10 * 60;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Applies overrides to the planned rounds. The top/bottom switch keeps its relative position,
 * because "switch halfway" is what the game means, not "switch after 45 seconds".
 */
export function applyOverrides<R extends TimerRound>(rounds: readonly R[], overrides: GameOverrides): R[] {
  return rounds.map((r, i) => {
    const o = overrides[i];
    if (!o) return r;
    const durationSec = o.durationSec ?? r.durationSec;
    const next: R = { ...r, durationSec };
    if (r.switchAtSec !== undefined) {
      next.switchAtSec = clamp(Math.round((r.switchAtSec / r.durationSec) * durationSec), 1, durationSec - 1);
    }
    if (r.restSec !== undefined && o.restSec !== undefined) next.restSec = o.restSec;
    return next;
  });
}

/** Moves one value by `delta` seconds and drops the override once it equals the plan again. */
export function adjust(
  planned: readonly TimerRound[],
  overrides: GameOverrides,
  index: number,
  field: "durationSec" | "restSec",
  delta: number,
): GameOverrides {
  const base = planned[index];
  if (!base) return overrides;
  if (field === "restSec" && base.restSec === undefined) return overrides;
  const current = applyOverrides(planned, overrides)[index]!;
  const value =
    field === "durationSec"
      ? clamp(current.durationSec + delta, MIN_ROUND_SEC, MAX_ROUND_SEC)
      : clamp((current.restSec ?? 0) + delta, 0, MAX_REST_SEC);

  const entry: RoundOverride = { ...overrides[index], [field]: value };
  if (entry[field] === base[field]) delete entry[field];
  const next = { ...overrides };
  if (entry.durationSec === undefined && entry.restSec === undefined) delete next[index];
  else next[index] = entry;
  return next;
}

export function isChanged(overrides: GameOverrides, index: number): boolean {
  return overrides[index] !== undefined;
}

/** Storage may hold anything (older versions, manual edits); keep only valid numbers. */
export function sanitize(raw: unknown): GameOverrides {
  if (!raw || typeof raw !== "object") return {};
  const out: GameOverrides = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const i = Number(k);
    if (!Number.isInteger(i) || i < 0 || !v || typeof v !== "object") continue;
    const { durationSec, restSec } = v as Record<string, unknown>;
    const o: RoundOverride = {};
    if (typeof durationSec === "number" && Number.isFinite(durationSec)) o.durationSec = clamp(Math.round(durationSec), MIN_ROUND_SEC, MAX_ROUND_SEC);
    if (typeof restSec === "number" && Number.isFinite(restSec)) o.restSec = clamp(Math.round(restSec), 0, MAX_REST_SEC);
    if (o.durationSec !== undefined || o.restSec !== undefined) out[i] = o;
  }
  return out;
}
