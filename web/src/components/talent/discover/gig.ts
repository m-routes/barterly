import type { components } from "@/lib/api/schema";
import type { MyVerification, TalentProfile } from "@/lib/api/types";
import { formatDate } from "@/lib/format";
import {
  DELIVERABLE_LABELS,
  LANGUAGE_LABELS,
  MEALS_LABELS,
  STAY_TYPE_LABELS,
} from "@/lib/vendor/labels";

/**
 * Gig wording for talent, as the app writes it (mobile/lib/src/discover/gig.dart),
 * and the checks that tell talent up front why they can't apply.
 */

type Schemas = components["schemas"];
export type GigCard = Schemas["GigCard"];
export type GigListing = Schemas["GigListing"];
export type PublicProperty = Schemas["PublicProperty"];
export type Fit = Schemas["Fit"];

/** The fields both the discover card and the gig listing have. */
type GigTerms = Pick<
  GigCard,
  | "start_date"
  | "end_date"
  | "duration_days"
  | "slots"
  | "hours_per_day"
  | "days_per_week"
  | "stay_type"
  | "meals"
  | "stipend_amount"
  | "stipend_period"
  | "min_stay_days"
>;

export const FIT_LABELS: Record<string, string> = {
  skills: "Skills",
  reliability: "Reliability",
  ratings: "Ratings",
  audience_quality: "Audience",
  distance_availability: "Distance and dates",
};

const rupees = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

/** "12 Dec" */
export function shortDate(iso: string): string {
  const date = new Date(`${iso.slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? iso
    : date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

export function stipendLabel(gig: Pick<GigTerms, "stipend_amount" | "stipend_period">): string {
  const amount = rupees.format(Number(gig.stipend_amount ?? 0));
  if (gig.stipend_period === "per_week") return `${amount}/week`;
  if (gig.stipend_period === "per_month") return `${amount}/month`;
  return `${amount} stipend`;
}

/** "Dorm bed + two meals a day + ₹6,000/month" */
export function youGet(gig: GigTerms): string {
  const parts = [
    gig.stay_type !== "none" ? STAY_TYPE_LABELS[gig.stay_type] : null,
    gig.meals !== "none" ? MEALS_LABELS[gig.meals].toLowerCase() : null,
    gig.stipend_amount !== null && Number(gig.stipend_amount) > 0 ? stipendLabel(gig) : null,
  ].filter(Boolean);
  return parts.length ? parts.join(" + ") : "See details";
}

/** "4 hrs/day · 5 days/week" */
export function workSummary(gig: GigTerms): string | null {
  const parts = [
    gig.hours_per_day ? `${gig.hours_per_day} hrs/day` : null,
    gig.days_per_week ? `${gig.days_per_week} days/week` : null,
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : null;
}

export function slotsLabel(slots: number): string {
  return `${slots} ${slots === 1 ? "slot" : "slots"}`;
}

/** "From 12 Dec · 2 slots · 14 km away" */
export function whenSummary(gig: GigTerms & { distance_km?: number | null }): string {
  return [
    gig.start_date ? `From ${shortDate(gig.start_date)}` : null,
    slotsLabel(gig.slots),
    gig.distance_km != null ? `${Math.round(gig.distance_km)} km away` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function stayLength(gig: GigTerms): string {
  const from = gig.start_date ? ` from ${shortDate(gig.start_date)}` : "";
  if (!gig.start_date && !gig.min_stay_days) return "Flexible";
  if (!gig.min_stay_days) return `Starts${from || " anytime"}`;
  return `At least ${gig.min_stay_days} days${from}`;
}

/** The gig's last day: its end date, or its start plus its duration. */
export function lastDay(gig: Pick<GigTerms, "start_date" | "end_date" | "duration_days">) {
  if (gig.end_date) return gig.end_date;
  if (gig.start_date && gig.duration_days) return addDays(gig.start_date, gig.duration_days);
  return null;
}

export function addDays(iso: string, days: number): string {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function daysBetween(start: string, end: string): number {
  return Math.round(
    (Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86_400_000,
  );
}

/** Today in India, as an ISO date. */
export function todayInIndia(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(now);
}

/** The dates the apply form starts with: from the gig's start (or tomorrow), for its minimum stay. */
export function defaultDates(gig: GigTerms, today: string): { start: string; end: string } {
  const tomorrow = addDays(today, 1);
  const start = gig.start_date && gig.start_date >= tomorrow ? gig.start_date : tomorrow;
  let end = addDays(start, Math.max(gig.min_stay_days ?? 14, 1));
  const last = lastDay(gig);
  if (last && end > last && last > start) end = last;
  return { start, end };
}

/** The earliest and latest dates the talent can pick. */
export function dateBounds(gig: GigTerms, today: string): { min: string; max: string | null } {
  return {
    min: gig.start_date && gig.start_date > today ? gig.start_date : today,
    max: lastDay(gig),
  };
}

export function deliverableLines(deliverables: unknown): string[] {
  if (!Array.isArray(deliverables)) return [];
  return deliverables.flatMap((d: unknown) => {
    if (typeof d !== "object" || d === null) return [];
    const { type, quantity, notes } = d as { type?: string; quantity?: number; notes?: string };
    const name =
      (type && DELIVERABLE_LABELS[type as keyof typeof DELIVERABLE_LABELS]) ??
      (type ?? "other").replaceAll("_", " ");
    const line = `${quantity ?? 1} × ${name}`;
    return [notes ? `${line}: ${notes}` : line];
  });
}

export function languageNames(codes: unknown): string[] {
  if (!Array.isArray(codes)) return [];
  return codes
    .filter((c): c is string => typeof c === "string")
    .map((c) => LANGUAGE_LABELS[c as keyof typeof LANGUAGE_LABELS] ?? c);
}

/** The gig's conditions, as "Before you apply" lists them. */
export function requirements(gig: GigListing): string[] {
  const languages = languageNames(gig.languages);
  return [
    gig.required_verification === "id_verified" ? "Needs a verified ID" : null,
    gig.required_verification === "trusted_member" ? "Trusted members only" : null,
    languages.length ? `Speaks ${languages.join(" or ")}` : null,
    gig.min_followers ? `At least ${gig.min_followers.toLocaleString("en-IN")} followers` : null,
    gig.min_stay_days ? `Stays at least ${gig.min_stay_days} days` : null,
    gig.apply_by ? `Apply by ${shortDate(gig.apply_by)}` : null,
  ].filter((r): r is string => r !== null);
}

/** Why talent can't apply, and what to do about it. */
export type Blocker = {
  code: string;
  message: string;
  action?: { label: string; href: string };
};

const GET_VERIFIED = { label: "Get verified", href: "/talent/verification" };
const EDIT_PROFILE = { label: "Edit your profile", href: "/talent/profile" };

/** Where to fix each reason the API gives for refusing an application. */
export const REASON_ACTIONS: Record<string, Blocker["action"]> = {
  verification_required: GET_VERIFIED,
  profile_incomplete: EDIT_PROFILE,
  language_mismatch: EDIT_PROFILE,
  not_enough_followers: { label: "Update your Instagram", href: "/talent/profile" },
  already_applied: { label: "See your applications", href: "/talent/applications" },
};

/**
 * What we can tell before applying, from the talent's profile and badges. The API
 * checks again (and checks dates and answers); this only saves a wasted form.
 */
export function eligibility(
  gig: GigListing,
  {
    profile,
    verification,
    today,
  }: { profile?: TalentProfile | null; verification?: MyVerification | null; today: string },
): Blocker[] {
  const blockers: Blocker[] = [];
  const block = (code: string, message: string) =>
    blockers.push({ code, message, action: REASON_ACTIONS[code] });

  if (gig.apply_by && gig.apply_by < today) {
    block("gig_not_open", `Applications closed on ${formatDate(gig.apply_by)}.`);
  }
  if (profile && !profile.profile_complete) {
    const missing = profile.missing_fields.map((f) => f.replaceAll("_", " ")).join(", ");
    block("profile_incomplete", `Finish your profile first${missing ? `: ${missing}` : ""}.`);
  }
  if (verification) {
    const badges = new Set(verification.badges.map((b) => b.kind));
    if (gig.required_verification === "id_verified" && !badges.has("id_verified")) {
      block(
        "verification_required",
        "This gig needs a verified ID badge. Verify your ID, then apply.",
      );
    }
    if (gig.required_verification === "trusted_member" && !verification.trusted_member) {
      block(
        "verification_required",
        "This gig is for trusted members only: a verified ID, references and completed gigs.",
      );
    }
  }
  if (profile) {
    const wanted = Array.isArray(gig.languages) ? gig.languages : [];
    const spoken = new Set(profile.languages ?? []);
    if (wanted.length && !wanted.some((l) => spoken.has(l))) {
      block(
        "language_mismatch",
        `This gig needs someone who speaks ${languageNames(wanted).join(" or ")}.`,
      );
    }
    const followers = profile.instagram_followers ?? 0;
    if (gig.min_followers && followers < gig.min_followers) {
      block(
        "not_enough_followers",
        `This gig needs at least ${gig.min_followers.toLocaleString("en-IN")} Instagram ` +
          `followers. Your profile has ${followers.toLocaleString("en-IN")}.`,
      );
    }
  }
  return blockers;
}

/**
 * The reasons in a 422 `application_blocked` ({details: {reasons: [{code, message}]}}),
 * each with where to fix it.
 */
export function blockedReasons(error: {
  code: string;
  details: Record<string, unknown>;
}): Blocker[] {
  if (error.code !== "application_blocked") return [];
  const reasons = error.details.reasons;
  if (!Array.isArray(reasons)) return [];
  return reasons.flatMap((r: unknown) => {
    if (typeof r !== "object" || r === null) return [];
    const { code, message } = r as { code?: unknown; message?: unknown };
    if (typeof message !== "string") return [];
    const key = typeof code === "string" ? code : "";
    return [{ code: key, message, action: REASON_ACTIONS[key] }];
  });
}

/**
 * The discover card of each gig the talent opened from the list, so the gig page can
 * show its fit score (the gig's own endpoint doesn't have one). Kept for this tab only.
 */
const cards = new Map<string, GigCard>();

export function rememberCard(card: GigCard): void {
  cards.set(card.id, card);
}

export function recallCard(id: string): GigCard | undefined {
  return cards.get(id);
}
