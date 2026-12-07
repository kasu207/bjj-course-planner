// Runs before every build and in CI. It reads the files from disk (not through Vite),
// so it also reports which file is broken and checks that file names match ids.
import { readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import {
  crossCheck,
  gameSchema,
  principlesFileSchema,
  sessionSchema,
  type ContentBundle,
} from "../src/content/schema.ts";

const root = join(import.meta.dirname, "..", "content");
const errors: string[] = [];

function readDir<T>(dir: string, parse: (v: unknown) => T, idOf: (v: T) => string): T[] {
  const out: T[] = [];
  for (const file of readdirSync(join(root, dir)).filter((f) => f.endsWith(".json")).sort()) {
    const path = `${dir}/${file}`;
    try {
      const value = parse(JSON.parse(readFileSync(join(root, dir, file), "utf8")));
      if (idOf(value) !== basename(file, ".json")) errors.push(`${path}: file name must equal id "${idOf(value)}"`);
      out.push(value);
    } catch (e) {
      errors.push(`${path}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  return out;
}

let principles: ContentBundle["principles"] = [];
try {
  principles = principlesFileSchema.parse(JSON.parse(readFileSync(join(root, "principles.json"), "utf8")));
} catch (e) {
  errors.push(`principles.json: ${e instanceof Error ? e.message : String(e)}`);
}

const games = readDir("games", (v) => gameSchema.parse(v), (g) => g.id);
const sessions = readDir("sessions", (v) => sessionSchema.parse(v), (s) => s.id);

for (const s of sessions) {
  if (!s.id.startsWith(s.date)) errors.push(`sessions/${s.id}.json: id must start with its date so files sort chronologically`);
}
errors.push(...crossCheck({ principles, games, sessions }));

if (errors.length) {
  console.error(`Content invalid (${errors.length}):\n- ${errors.join("\n- ")}`);
  process.exit(1);
}
console.log(`Content ok: ${principles.length} principles, ${games.length} games, ${sessions.length} sessions`);
