import type { TimerRound } from "./engine.ts";

// Per-device adjustments of round lengths. The planned content stays the reference; the
// coach only stores deviations, so a later content update still reaches untouched rounds.

export interface RoundOverride {
  durationSec?: number;
  restSec?: number;
  prepSec?: number;
}

export type DurationField = keyof RoundOverride;

export type GameOverrides = Record<number, RoundOverride>;

export const STEP_SEC = 15;
export const MIN_ROUND_SEC = 15;
export const MAX_ROUND_SEC = 20 * 60;
export const MAX_REST_SEC = 10 * 60;
export const MAX_PREP_SEC = 60;
/** Long enough to put the phone down and take grips, short enough not to cool down. */
export const DEFAULT_PREP_SEC = 10;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Applies overrides to the planned rounds. The top/bottom switch keeps its relative position,
 * because "switch halfway" is what the game means, not "switch after 45 seconds".
 */
export function applyOverrides<R extends TimerRound>(rounds: readonly R[], overrides: GameOverrides): (R & { prepSec: number })[] {
  return rounds.map((r, i) => {
    const o = overrides[i] ?? {};
    const durationSec = o.durationSec ?? r.durationSec;
    const next: R & { prepSec: number } = { ...r, durationSec, prepSec: o.prepSec ?? r.prepSec ?? DEFAULT_PREP_SEC };
    if (r.switchAtSec !== undefined) {
      next.switchAtSec = clamp(Math.round((r.switchAtSec / r.durationSec) * durationSec), 1, durationSec - 1);
    }
    if (r.restSec !== undefined && o.restSec !== undefined) next.restSec = o.restSec;
    return next;
  });
}

const LIMITS: Record<DurationField, [number, number]> = {
  durationSec: [MIN_ROUND_SEC, MAX_ROUND_SEC],
  restSec: [0, MAX_REST_SEC],
  prepSec: [0, MAX_PREP_SEC],
};

function plannedValue(round: TimerRound, field: DurationField): number | undefined {
  if (field === "prepSec") return round.prepSec ?? DEFAULT_PREP_SEC;
  return round[field];
}

/** Sets one value directly and drops the override once it equals the plan again. */
export function setValue(
  planned: readonly TimerRound[],
  overrides: GameOverrides,
  index: number,
  field: DurationField,
  value: number,
): GameOverrides {
  const base = planned[index];
  if (!base) return overrides;
  const plan = plannedValue(base, field);
  if (plan === undefined) return overrides;
  const [lo, hi] = LIMITS[field];
  const entry: RoundOverride = { ...overrides[index], [field]: clamp(Math.round(value), lo, hi) };
  if (entry[field] === plan) delete entry[field];
  const next = { ...overrides };
  if (Object.keys(entry).length === 0) delete next[index];
  else next[index] = entry;
  return next;
}

/** Moves one value by `delta` seconds. */
export function adjust(
  planned: readonly TimerRound[],
  overrides: GameOverrides,
  index: number,
  field: DurationField,
  delta: number,
): GameOverrides {
  const current = applyOverrides(planned, overrides)[index];
  if (!current) return overrides;
  const value = current[field];
  if (value === undefined) return overrides;
  return setValue(planned, overrides, index, field, value + delta);
}

/**
 * Reads what a coach types into a time field: "4:30" is minutes and seconds, "45 s" seconds,
 * "4 min" minutes. A bare number follows the field: minutes for rounds, seconds for the
 * count-in, because nobody counts in for ten minutes. Returns seconds or null.
 */
export function parseDuration(input: string, bare: "min" | "s" = "min"): number | null {
  const t = input.trim().toLowerCase().replace(",", ".");
  let m = /^(\d{1,2}):([0-5]\d)$/.exec(t);
  if (m) return Number(m[1]) * 60 + Number(m[2]);
  m = /^(\d{1,3})\s*(s|sek|sec)$/.exec(t);
  if (m) return Number(m[1]);
  m = /^(\d{1,2}(?:\.\d+)?)\s*(m|min)$/.exec(t);
  if (m) return Math.round(Number(m[1]) * 60);
  m = /^(\d{1,3}(?:\.\d+)?)$/.exec(t);
  if (m) return Math.round(Number(m[1]) * (bare === "min" ? 60 : 1));
  return null;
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
    const o: RoundOverride = {};
    for (const field of Object.keys(LIMITS) as DurationField[]) {
      const value = (v as Record<string, unknown>)[field];
      if (typeof value === "number" && Number.isFinite(value)) o[field] = clamp(Math.round(value), ...LIMITS[field]);
    }
    if (Object.keys(o).length > 0) out[i] = o;
  }
  return out;
}
