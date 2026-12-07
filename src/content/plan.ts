import type { Game, Session } from "./schema.ts";

export interface PlanSlot {
  game: Game;
  start: string;
  end: string;
}

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number) as [number, number];
  return h * 60 + m;
};
const toClock = (min: number) => {
  const m = ((min % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};

/** Wall-clock slots for each game, so the coach sees "19:14" on the mat instead of doing sums. */
export function buildPlan(session: Session, games: Game[]): PlanSlot[] {
  let t = toMin(session.startTime);
  return games.map((game) => {
    const start = t;
    t += game.plannedMin;
    return { game, start: toClock(start), end: toClock(t) };
  });
}

/**
 * Minutes the current game runs past its planned end; 0 while on time.
 * Compared on the day's clock, which is enough for one evening session.
 */
export function overrunMin(slot: PlanSlot, nowHHMM: string): number {
  return Math.max(0, toMin(nowHHMM) - toMin(slot.end));
}
