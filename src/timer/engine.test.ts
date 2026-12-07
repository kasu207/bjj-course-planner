import { describe, expect, it } from "vitest";
import { advance, goToRound, initTimer, start } from "./engine.ts";

const run = (rounds: Parameters<typeof initTimer>[0]) => start(initTimer(rounds)).state;

describe("timer engine", () => {
  it("starts in ready and only runs after start", () => {
    const s = initTimer([{ durationSec: 60 }]);
    expect(s.phase).toBe("ready");
    expect(advance(s, 5000).state.remainingMs).toBe(60_000);
    expect(start(s).events).toEqual(["start"]);
  });

  it("fires the top/bottom switch once at switchAtSec", () => {
    let s = run([{ durationSec: 90, switchAtSec: 45 }]);
    let r = advance(s, 44_000);
    expect(r.events).toEqual([]);
    r = advance(r.state, 1_000);
    expect(r.events).toEqual(["switch"]);
    expect(advance(r.state, 1_000).events).toEqual([]);
    s = r.state;
    expect(s.switched).toBe(true);
  });

  it("warns ten seconds before the end of a work phase", () => {
    const r = advance(run([{ durationSec: 120 }]), 110_000);
    expect(r.events).toEqual(["warning"]);
  });

  it("moves to the next round and resets switch state", () => {
    const r = advance(run([{ durationSec: 10, switchAtSec: 5 }, { durationSec: 10, switchAtSec: 5 }]), 10_000);
    expect(r.events).toEqual(["switch", "roundEnd"]);
    expect(r.state.index).toBe(1);
    expect(r.state.phase).toBe("work");
    expect(r.state.switched).toBe(false);
  });

  it("runs rests between rounds", () => {
    // One step straight past the end skips the warning: the round-end signal follows immediately anyway.
    let r = advance(run([{ durationSec: 300, restSec: 60 }, { durationSec: 300 }]), 300_000);
    expect(r.events).toEqual(["roundEnd"]);
    expect(r.state.phase).toBe("rest");
    r = advance(r.state, 60_000);
    expect(r.events).toEqual(["restEnd"]);
    expect(r.state).toMatchObject({ index: 1, phase: "work" });
  });

  it("catches up across several boundaries after a long pause in the background", () => {
    const r = advance(run([{ durationSec: 5 }, { durationSec: 5 }, { durationSec: 5 }]), 60_000);
    expect(r.events).toEqual(["roundEnd", "roundEnd", "done"]);
    expect(r.state.phase).toBe("done");
  });

  it("restarts from round 1 after done", () => {
    const done = advance(run([{ durationSec: 5 }, { durationSec: 5 }]), 10_000).state;
    const r = start(done);
    expect(r.state).toMatchObject({ index: 0, phase: "work", remainingMs: 5000 });
  });

  it("jumps to a round in ready state and clamps the index", () => {
    const s = goToRound(run([{ durationSec: 5 }, { durationSec: 7 }]), 9);
    expect(s).toMatchObject({ index: 1, phase: "ready", remainingMs: 7000 });
  });
});
