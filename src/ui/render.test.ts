import { describe, expect, it } from "vitest";
import type { PlanSlot } from "../content/plan.ts";
import type { Game } from "../content/schema.ts";
import { advance, initTimer, start } from "../timer/engine.ts";
import { clockView, questionFor, shortName } from "./render.ts";

const game = {
  title: "Spiel 2 – Drei Ziele",
  lead: "Lead",
  briefing: ["B1", "B2", "B3"],
  rounds: [
    { durationSec: 10, short: "S1", rule: "R1", switchAtSec: 5 },
    { durationSec: 10, short: "S2", rule: "R2" },
  ],
  questions: ["Q1", "Q2"],
} as Game;
const next = {
  start: "19:26",
  end: "19:38",
  game: { ...game, title: "Spiel 3 – Hüfte auf die Matte", briefing: ["N1", "N2", "N3"] },
} as PlanSlot;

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
      primary: "Weiter: Hüfte auf die Matte",
      now: { label: "Nächstes Spiel · 19:26 · Hüfte auf die Matte", lines: ["N1", "N2", "N3"] },
    });
    expect(clockView(end, game, false, false, undefined).primary).toBe("Nochmal von vorn");
  });

  it("shows the briefing before a game and short rules once it runs", () => {
    const ready = initTimer(game.rounds);
    expect(clockView(ready, game, false, false, next).now).toMatchObject({ label: "Ansage · Drei Ziele", lines: ["B1", "B2", "B3"] });
    const running = start(ready).state;
    const view = clockView(running, game, true, false, next);
    expect(view.now).toMatchObject({ label: "Runde 1", lines: ["S1"] });
    expect(view.next).toMatchObject({ label: "Danach Runde 2", lines: ["S2"] });
  });

  it("points 'next' at the next game during the last round", () => {
    const last = start(initTimer(game.rounds, 1)).state;
    expect(clockView(last, game, true, false, next).next.lines).toEqual(["N1", "N2", "N3"]);
  });
});
