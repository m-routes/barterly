import type { DeliverableStatus } from "./api";

/** Small, pure helpers for the pass, hours and deliverables pages. */

/** "2 h", "2 h 30 min": as the app shows hours. */
export function hoursLabel(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/** A local calendar day as the API wants it: "2026-12-08". */
export function isoDay(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** "2026-12-08" as a local date (never shifted by the time zone). */
export function fromIsoDay(day: string): Date {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}

export function addDays(day: string, days: number): string {
  const date = fromIsoDay(day);
  date.setDate(date.getDate() + days);
  return isoDay(date);
}

/** The seven days from `weekStart` (a Monday), as "YYYY-MM-DD". */
export function weekDays(weekStart: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
}

/** "Mon 8 Dec" */
export function dayLabel(day: string): string {
  return fromIsoDay(day).toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

/** "8 Dec" */
export function shortDay(day: string): string {
  return fromIsoDay(day).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

/** "8 Dec, 6:00 pm" */
export function dateTimeLabel(iso: string): string {
  return new Date(iso).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

/** "4:05": minutes and seconds. */
export function countdown(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Seconds until the six-digit code changes. */
export function codeSecondsLeft(at: Date, periodSeconds: number): number {
  const seconds = Math.floor(at.getTime() / 1000);
  return periodSeconds - (seconds % periodSeconds);
}

/** "123 456": easier to read out. */
export function spacedCode(code: string): string {
  return `${code.slice(0, 3)} ${code.slice(3)}`;
}

/** 12,34,567 (Indian grouping), or "–" when not known. */
export function count(n: number | null | undefined): string {
  return n === null || n === undefined ? "–" : n.toLocaleString("en-IN");
}

/** A number typed by hand ("12,400", "12 400") or null when there is none. */
export function parseCount(text: string): number | null {
  const digits = text.replace(/[^0-9]/g, "");
  if (!digits) return null;
  const n = Number(digits);
  return Number.isSafeInteger(n) ? n : null;
}

export const DELIVERABLE_STATUS: Record<
  DeliverableStatus,
  { label: string; tone: "neutral" | "pending" | "warning" | "success" }
> = {
  pending: { label: "To do", tone: "neutral" },
  submitted: { label: "Waiting for your host", tone: "pending" },
  changes_requested: { label: "Changes asked for", tone: "warning" },
  approved: { label: "Approved", tone: "success" },
};

export const PLATFORMS: Record<string, string> = {
  instagram: "Instagram",
  youtube: "YouTube",
  google: "Google Maps",
};

/** What the collaboration label is on this platform (ASCI rules for paid-in-kind posts). */
export function disclosureHint(platform: string): string {
  return platform === "google"
    ? "Say in the review that you stayed for free."
    : "Add #collab or #ad, or the paid partnership tag.";
}

export function disclosureConfirmLabel(platform: string): string {
  return platform === "google"
    ? "My review says I received a free stay for it"
    : "The post has the collaboration label (#collab or #ad, or Instagram's paid partnership tag)";
}
