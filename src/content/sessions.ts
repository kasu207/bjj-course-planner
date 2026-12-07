import type { Session } from "./schema.ts";

/** Local wall-clock time as "YYYY-MM-DDTHH:MM". Built from local getters because toISOString is UTC. */
export function localStamp(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function startStamp(s: Session): string {
  return `${s.date}T${s.startTime}`;
}

/** End including rolling, so a session stays "current" until the last round on the mat is over. */
export function endStamp(s: Session): string {
  const [h, m] = s.startTime.split(":").map(Number) as [number, number];
  const total = h * 60 + m + s.durationMin + (s.rollingMin ?? 0);
  const [y, mo, d] = s.date.split("-").map(Number) as [number, number, number];
  // Date arithmetic via the constructor handles sessions that run past midnight.
  return localStamp(new Date(y, mo - 1, d, 0, total));
}

export function sortSessions(sessions: Session[]): Session[] {
  return [...sessions].sort((a, b) => startStamp(a).localeCompare(startStamp(b)));
}

export type SessionStatus = "past" | "current" | "upcoming";

export function sessionStatus(s: Session, now: string): SessionStatus {
  if (endStamp(s) < now) return "past";
  if (startStamp(s) <= now) return "current";
  return "upcoming";
}

/**
 * The coach opens the app shortly before class, so the default is the session that is
 * running now or comes next. Only when everything lies in the past does the latest one win.
 */
export function defaultSession(sessions: Session[], now: string): Session | undefined {
  const sorted = sortSessions(sessions);
  return sorted.find((s) => sessionStatus(s, now) !== "past") ?? sorted.at(-1);
}
