import {
  crossCheck,
  gameSchema,
  principlesFileSchema,
  sessionSchema,
  type ContentBundle,
  type Game,
} from "./schema.ts";
import { sortSessions } from "./sessions.ts";
import principlesJson from "../../content/principles.json";

// Eager globs inline all content into the bundle: the app must work offline on the mat,
// and the whole library is a few kilobytes.
const gameFiles = import.meta.glob<unknown>("../../content/games/*.json", { eager: true, import: "default" });
const sessionFiles = import.meta.glob<unknown>("../../content/sessions/*.json", { eager: true, import: "default" });

export function loadContent(): ContentBundle & { gamesById: Map<string, Game> } {
  // Parsing again at runtime is cheap and keeps dev mode honest when the validator was skipped.
  const bundle: ContentBundle = {
    principles: principlesFileSchema.parse(principlesJson),
    games: Object.values(gameFiles).map((g) => gameSchema.parse(g)),
    sessions: sortSessions(Object.values(sessionFiles).map((s) => sessionSchema.parse(s))),
  };
  const errors = crossCheck(bundle);
  if (errors.length) throw new Error(`Content errors:\n${errors.join("\n")}`);
  return { ...bundle, gamesById: new Map(bundle.games.map((g) => [g.id, g])) };
}
