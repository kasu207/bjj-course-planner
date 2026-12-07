import type { Session } from "../content/schema.ts";
import type { SessionStatus } from "../content/sessions.ts";

export function clock(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

const dateFmt = new Intl.DateTimeFormat("de-DE", { weekday: "short", day: "2-digit", month: "2-digit", year: "numeric" });

/** "Mo., 07.12.2026". Parsed via the Date constructor, because "YYYY-MM-DD" strings parse as UTC. */
export function sessionDate(s: Session): string {
  const [y, m, d] = s.date.split("-").map(Number) as [number, number, number];
  return dateFmt.format(new Date(y, m - 1, d));
}

export const STATUS_LABEL: Record<SessionStatus, string> = {
  past: "Vergangen",
  current: "Läuft gerade",
  upcoming: "Kommend",
};

export function esc(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
