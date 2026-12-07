import { describe, expect, it } from "vitest";
import type { Game, Session } from "./schema.ts";
import { buildPlan, overrunMin } from "./plan.ts";

const game = (id: string, plannedMin: number) => ({ id, plannedMin }) as Game;
const session = { startTime: "19:00" } as Session;

describe("plan", () => {
  it("assigns wall-clock slots from the session start", () => {
    const plan = buildPlan(session, [game("a", 6), game("b", 8), game("c", 50)]);
    expect(plan.map((s) => `${s.start}-${s.end}`)).toEqual(["19:00-19:06", "19:06-19:14", "19:14-20:04"]);
  });

  it("wraps past midnight", () => {
    const [slot] = buildPlan({ startTime: "23:50" } as Session, [game("a", 20)]);
    expect(slot?.end).toBe("00:10");
  });

  it("reports overrun only after the planned end", () => {
    const [slot] = buildPlan(session, [game("a", 6)]);
    expect(overrunMin(slot!, "19:05")).toBe(0);
    expect(overrunMin(slot!, "19:09")).toBe(3);
  });
});
