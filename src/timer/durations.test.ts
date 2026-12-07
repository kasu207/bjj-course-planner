import { describe, expect, it } from "vitest";
import { adjust, applyOverrides, DEFAULT_PREP_SEC, MIN_ROUND_SEC, parseDuration, sanitize, setValue } from "./durations.ts";

const planned = [
  { durationSec: 90, switchAtSec: 45, rule: "a" },
  { durationSec: 300, restSec: 60, rule: "b" },
];

describe("round duration overrides", () => {
  it("leaves planned rounds untouched without overrides, apart from the default count-in", () => {
    expect(applyOverrides(planned, {})).toEqual(planned.map((r) => ({ ...r, prepSec: DEFAULT_PREP_SEC })));
  });

  it("sets a round directly, e.g. round 1 to four minutes", () => {
    const o = setValue(planned, {}, 0, "durationSec", 240);
    expect(applyOverrides(planned, o)[0]).toMatchObject({ durationSec: 240, switchAtSec: 120 });
  });

  it("adjusts the count-in per round and forgets it at the default", () => {
    let o = adjust(planned, {}, 1, "prepSec", 5);
    expect(applyOverrides(planned, o)[1]!.prepSec).toBe(15);
    o = setValue(planned, o, 1, "prepSec", DEFAULT_PREP_SEC);
    expect(o).toEqual({});
    expect(applyOverrides(planned, setValue(planned, {}, 0, "prepSec", 0))[0]!.prepSec).toBe(0);
  });

  it("reads the ways a coach types a time", () => {
    expect(parseDuration("4")).toBe(240);
    expect(parseDuration("4 min")).toBe(240);
    expect(parseDuration("1,5")).toBe(90);
    expect(parseDuration("4:30")).toBe(270);
    expect(parseDuration("0:45")).toBe(45);
    expect(parseDuration("45s")).toBe(45);
    expect(parseDuration("45 sek")).toBe(45);
    expect(parseDuration("10", "s")).toBe(10);
    expect(parseDuration("abc")).toBeNull();
    expect(parseDuration("4:75")).toBeNull();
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
    expect(sanitize({ 0: { durationSec: "x" }, 1: { durationSec: 99.6, prepSec: 500 }, foo: {}, 2: null })).toEqual({
      1: { durationSec: 100, prepSec: 60 },
    });
    expect(sanitize("nonsense")).toEqual({});
  });
});
