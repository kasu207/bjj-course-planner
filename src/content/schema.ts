import { z } from "zod";

// Content is authored by hand (and by Claude via /new-game). Strict schemas turn a typo
// in a JSON file into a failed build instead of a blank game card on the mat.

const id = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "ids are kebab-case so they can double as file names and URL hashes");

const text = z.string().trim().min(1);

// Read from the floor at about 1.5 m while pairs are working: one glance, one line.
// The limit keeps every bullet on a single line of the large glance view.
export const GLANCE_MAX = 44;
const glanceLine = text.max(GLANCE_MAX, `keep glance lines at most ${GLANCE_MAX} characters so they fit one line on the floor view`);

export const constraintLever = z.enum(["task", "environment", "individual"]);

export const principleSchema = z
  .object({
    id,
    title: text,
    summary: text,
  })
  .strict();

export const roundSchema = z
  .object({
    durationSec: z.number().int().positive(),
    short: glanceLine,
    rule: text,
    switchAtSec: z.number().int().positive().optional(),
    // Count-in before the round; without it the app default applies (see src/timer/durations.ts).
    prepSec: z.number().int().nonnegative().max(60).optional(),
    restSec: z.number().int().nonnegative().optional(),
  })
  .strict()
  .refine((r) => r.switchAtSec === undefined || r.switchAtSec < r.durationSec, {
    message: "switchAtSec must fall inside the round, otherwise the switch signal never fires",
    path: ["switchAtSec"],
  });

export const roleSchema = z.object({ label: text, text }).strict();

export const gameSchema = z
  .object({
    id,
    title: text,
    shortTitle: text,
    durationLabel: text,
    // Planned minutes including explanation and rotation, not just the sum of the rounds:
    // the session schedule is built from these, so it matches the clock on the wall.
    plannedMin: z.number().int().positive(),
    lead: text,
    briefing: z.array(glanceLine).min(3).max(5),
    setup: text,
    roles: z.tuple([roleSchema, roleSchema]),
    rounds: z.array(roundSchema).min(1),
    rotation: text.optional(),
    principles: z.array(id).min(1),
    constraintLevers: z.array(constraintLever).min(1),
    questions: z.array(text).min(1),
    tips: z.array(text).min(1),
    adjustments: z.array(text),
    safety: text,
    successCriteria: text,
  })
  .strict();

// Dates stay plain local strings: a training at 19:00 in Halle is 19:00 on the mat,
// and converting through UTC would shift sessions near midnight to the wrong day.
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "date as YYYY-MM-DD");
const clockTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "time as HH:MM");

export const sessionSchema = z
  .object({
    id,
    date: isoDate,
    startTime: clockTime,
    durationMin: z.number().int().positive(),
    rollingMin: z.number().int().nonnegative().optional(),
    title: text,
    theme: text.optional(),
    format: z.enum(["gi", "no-gi"]),
    participants: z.number().int().positive().optional(),
    games: z.array(id).min(1),
    notes: z.array(text).optional(),
  })
  .strict();

export const principlesFileSchema = z.array(principleSchema).min(1);

export type Principle = z.infer<typeof principleSchema>;
export type Round = z.infer<typeof roundSchema>;
export type Game = z.infer<typeof gameSchema>;
export type Session = z.infer<typeof sessionSchema>;

export interface ContentBundle {
  principles: Principle[];
  games: Game[];
  sessions: Session[];
}

/**
 * Checks what a single schema cannot: references between files.
 * Shared by the build-time validator and the runtime loader so both reject the same content.
 */
export function crossCheck(bundle: ContentBundle): string[] {
  const errors: string[] = [];
  const principleIds = new Set(bundle.principles.map((p) => p.id));
  const gameIds = new Set<string>();

  for (const game of bundle.games) {
    if (gameIds.has(game.id)) errors.push(`duplicate game id "${game.id}"`);
    gameIds.add(game.id);
    for (const p of game.principles) {
      if (!principleIds.has(p)) errors.push(`game "${game.id}" references unknown principle "${p}"`);
    }
  }

  const gamesById = new Map(bundle.games.map((g) => [g.id, g]));
  const sessionIds = new Set<string>();
  for (const session of bundle.sessions) {
    if (sessionIds.has(session.id)) errors.push(`duplicate session id "${session.id}"`);
    sessionIds.add(session.id);
    let planned = 0;
    for (const g of session.games) {
      const game = gamesById.get(g);
      if (!game) errors.push(`session "${session.id}" references unknown game "${g}"`);
      else planned += game.plannedMin;
    }
    // A plan that does not add up drifts on the mat; catch it before the session, not during it.
    const booked = session.durationMin + (session.rollingMin ?? 0);
    if (planned !== booked) {
      errors.push(`session "${session.id}": games plan ${planned} min, but durationMin + rollingMin is ${booked} min`);
    }
  }
  return errors;
}
