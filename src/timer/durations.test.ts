import { describe, expect, it } from "vitest";
import { adjust, applyOverrides, MIN_ROUND_SEC, sanitize } from "./durations.ts";

const planned = [
  { durationSec: 90, switchAtSec: 45, rule: "a" },
  { durationSec: 300, restSec: 60, rule: "b" },
];

describe("round duration overrides", () => {
  it("leaves planned rounds untouched without overrides", () => {
    expect(applyOverrides(planned, {})).toEqual(planned);
  });

  it("keeps the switch at the same relative point", () => {
    const [r] = applyOverrides(planned, { 0: { durationSec: 120 } });
    expect(r).toMatchObject({ durationSec: 120, switchAtSec: 60, rule: "a" });
  });

  it("steps in both directions and forgets the override once back at the plan", () => {
    let o = adjust(planned, {}, 0, "durationSec", 15);
    expect(o).toEqual({ 0: { durationSec: 105 } });
    o = adjust(planned, o, 0, "durationSec", -15);
    expect(o).toEqual({});
  });

  it("clamps to a minimum round length", () => {
    let o = {};
    for (let i = 0; i < 20; i++) o = adjust(planned, o, 0, "durationSec", -15);
    expect(applyOverrides(planned, o)[0]!.durationSec).toBe(MIN_ROUND_SEC);
  });

  it("adjusts rests only where the plan has one", () => {
    expect(adjust(planned, {}, 0, "restSec", 15)).toEqual({});
    const o = adjust(planned, {}, 1, "restSec", -15);
    expect(applyOverrides(planned, o)[1]).toMatchObject({ durationSec: 300, restSec: 45 });
  });

  it("drops invalid stored data", () => {
    expect(sanitize({ 0: { durationSec: "x" }, 1: { durationSec: 99.6 }, foo: {}, 2: null })).toEqual({ 1: { durationSec: 100 } });
    expect(sanitize("nonsense")).toEqual({});
  });
});
