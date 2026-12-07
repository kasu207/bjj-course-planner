import { describe, expect, it } from "vitest";
import type { PlanSlot } from "../content/plan.ts";
import type { Game } from "../content/schema.ts";
import { advance, initTimer, start } from "../timer/engine.ts";
import { clockView, questionFor, shortName } from "./render.ts";

const game = {
  title: "Spiel 2 – Drei Ziele",
  lead: "Lead",
  rounds: [{ durationSec: 10, rule: "R1", switchAtSec: 5 }, { durationSec: 10, rule: "R2" }],
  questions: ["Q1", "Q2"],
} as Game;
const next = { start: "19:26", end: "19:38", game: { ...game, title: "Spiel 3 – Hüfte auf die Matte" } } as PlanSlot;

describe("clock view", () => {
  it("strips the game number for the plan strip", () => {
    expect(shortName(game)).toBe("Drei Ziele");
  });

  it("asks the question about the round that just ended", () => {
    expect(questionFor(game, 1)).toBe("Q1");
    expect(questionFor(game, 2)).toBe("Q2");
    expect(questionFor(game, 3)).toBe("Q1");
  });

  it("separates pausing the clock from the recovery phase in its wording", () => {
    const running = start(initTimer(game.rounds)).state;
    expect(clockView(running, game, true, false, next).primary).toBe("Anhalten");
    expect(clockView(running, game, false, false, next)).toMatchObject({ phase: "Angehalten", primary: "Weiter" });
  });

  it("turns the end of a game into the way to the next one", () => {
    const done = advance(advance(start(initTimer(game.rounds)).state, 10_000).state, 0);
    const second = start(done.state).state;
    const end = advance(second, 10_000).state;
    expect(clockView(end, game, false, false, next)).toMatchObject({
      phase: "Spiel beendet",
      cueText: "Hüfte auf die Matte",
      primary: "Weiter: Hüfte auf die Matte",
    });
    expect(clockView(end, game, false, false, undefined).primary).toBe("Nochmal von vorn");
  });
});
