import { describe, expect, it } from "vitest";
import type { Session } from "./schema.ts";
import { defaultSession, endStamp, localStamp, sessionStatus } from "./sessions.ts";

const make = (id: string, date: string, startTime = "19:00"): Session => ({
  id,
  date,
  startTime,
  durationMin: 60,
  rollingMin: 30,
  title: id,
  format: "no-gi",
  games: ["g"],
});

describe("sessions", () => {
  it("formats local time without UTC shift", () => {
    expect(localStamp(new Date(2026, 11, 6, 23, 30))).toBe("2026-12-06T23:30");
  });

  it("computes the end including rolling, across midnight", () => {
    expect(endStamp(make("a", "2026-12-07"))).toBe("2026-12-07T20:30");
    expect(endStamp(make("b", "2026-12-31", "23:00"))).toBe("2027-01-01T00:30");
  });

  it("classifies past, current and upcoming", () => {
    const s = make("a", "2026-12-07");
    expect(sessionStatus(s, "2026-12-06T20:00")).toBe("upcoming");
    expect(sessionStatus(s, "2026-12-07T20:10")).toBe("current");
    expect(sessionStatus(s, "2026-12-07T20:31")).toBe("past");
  });

  it("defaults to the next or running session, else the latest", () => {
    const list = [make("old", "2026-11-30"), make("next", "2026-12-07"), make("later", "2026-12-14")];
    expect(defaultSession(list, "2026-12-06T20:00")?.id).toBe("next");
    expect(defaultSession(list, "2026-12-07T19:45")?.id).toBe("next");
    expect(defaultSession(list, "2027-01-01T10:00")?.id).toBe("later");
  });
});
