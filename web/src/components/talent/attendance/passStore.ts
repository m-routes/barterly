import type { Pass } from "./api";

/**
 * The check-in pass kept in this browser, as the app keeps it on the phone: if the
 * signal drops at the gate, the QR and the six-digit code still show. The pass holds
 * no personal data (a signed booking token and the code secret, both useless after
 * `valid_until`); entries are per account and dropped once they expire.
 */

const PREFIX = "barterly.pass.";
const LOCATION_PREFIX = "barterly.pass-location.";
const TWO_HOURS_MS = 2 * 60 * 60 * 1000;

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null; // storage blocked (private mode, settings)
  }
}

function key(userId: string, bookingId: string) {
  return `${PREFIX}${userId}.${bookingId}`;
}

function isPass(value: unknown): value is Pass {
  if (!value || typeof value !== "object") return false;
  const p = value as Record<string, unknown>;
  return (
    typeof p.booking_id === "string" &&
    typeof p.token === "string" &&
    typeof p.code_secret === "string" &&
    typeof p.valid_from === "string" &&
    typeof p.valid_until === "string"
  );
}

export function validAt(pass: Pass, at: Date): boolean {
  const t = at.getTime();
  return t >= Date.parse(pass.valid_from) && t < Date.parse(pass.valid_until);
}

/** Worth asking for a fresh one: expired, or under two hours left. */
export function staleAt(pass: Pass, at: Date): boolean {
  return Date.parse(pass.valid_until) - at.getTime() < TWO_HOURS_MS;
}

export function cachedPass(userId: string, bookingId: string): Pass | null {
  const store = storage();
  if (!store) return null;
  try {
    const value: unknown = JSON.parse(store.getItem(key(userId, bookingId)) ?? "null");
    if (isPass(value)) return value;
  } catch {
    // fall through: drop what we can't read
  }
  store.removeItem(key(userId, bookingId));
  return null;
}

export function keepPass(userId: string, pass: Pass, now: Date = new Date()): void {
  const store = storage();
  if (!store) return;
  forgetExpired(now);
  try {
    store.setItem(key(userId, pass.booking_id), JSON.stringify(pass));
  } catch {
    // full or blocked: the pass still shows, just not offline
  }
}

/** Drop every kept pass that has expired, for any account. */
export function forgetExpired(now: Date = new Date()): void {
  const store = storage();
  if (!store) return;
  const keys = Array.from({ length: store.length }, (_, i) => store.key(i)).filter(
    (k): k is string => !!k?.startsWith(PREFIX),
  );
  for (const k of keys) {
    try {
      const value: unknown = JSON.parse(store.getItem(k) ?? "null");
      if (!isPass(value) || Date.parse(value.valid_until) <= now.getTime()) store.removeItem(k);
    } catch {
      store.removeItem(k);
    }
  }
}

export type LocationChoice = "shared" | "declined";

/** Whether the talent chose to share their location for this booking's check-in. */
export function locationChoice(bookingId: string): LocationChoice | null {
  const value = storage()?.getItem(`${LOCATION_PREFIX}${bookingId}`);
  return value === "shared" || value === "declined" ? value : null;
}

export function setLocationChoice(bookingId: string, choice: LocationChoice): void {
  try {
    storage()?.setItem(`${LOCATION_PREFIX}${bookingId}`, choice);
  } catch {
    // not remembered: they're asked again next time
  }
}
