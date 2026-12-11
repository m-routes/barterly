/**
 * Talent trips: the pure rules behind the offer, trips and agreement pages, so they can
 * be tested without rendering. They mirror the Barterly app (mobile/lib/src/agreements,
 * mobile/lib/src/trips).
 */
import type { ChipTone } from "@/components/ui/StatusChip";
import type {
  AgreementListItem,
  AgreementVersion,
  BookingStatus,
  CancelPreview,
  Offer,
  OfferThread,
  Terms,
} from "@/lib/api/types";

export const BOOKING_STATUS: Record<BookingStatus, { label: string; tone: ChipTone }> = {
  signing: { label: "Awaiting signatures", tone: "pending" },
  confirmed: { label: "Confirmed", tone: "success" },
  checked_in: { label: "Checked in", tone: "success" },
  delivering: { label: "Delivering", tone: "success" },
  completed: { label: "Completed", tone: "neutral" },
  cancelled: { label: "Cancelled", tone: "danger" },
  no_show: { label: "No-show", tone: "danger" },
  disputed: { label: "Disputed", tone: "warning" },
  refunded: { label: "Refunded", tone: "neutral" },
  reviewed: { label: "Reviewed", tone: "neutral" },
};

/** Statuses after which a trip is over, whatever its dates say. */
const ENDED: ReadonlyArray<BookingStatus> = [
  "completed",
  "cancelled",
  "no_show",
  "refunded",
  "reviewed",
];

/** The exact address and the host's phone are shared while the booking is live. */
export const UNLOCKED: ReadonlyArray<BookingStatus> = ["confirmed", "checked_in", "delivering"];

/** Cancelling is for before check-in. */
export const CANCELLABLE: ReadonlyArray<BookingStatus> = ["signing", "confirmed"];

/** "2026-12-08" for a date in India time, the dates the API uses. */
export function todayInIndia(now: Date = new Date()): string {
  return now.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

/**
 * Upcoming trips (soonest first) and past ones (latest first). A trip is past once its
 * booking ended (completed, cancelled…) or its last day has gone by.
 */
export function splitTrips(
  items: readonly AgreementListItem[],
  today: string = todayInIndia(),
): { upcoming: AgreementListItem[]; past: AgreementListItem[] } {
  const upcoming: AgreementListItem[] = [];
  const past: AgreementListItem[] = [];
  for (const item of items) {
    if (ENDED.includes(item.booking_status) || item.end_date < today) past.push(item);
    else upcoming.push(item);
  }
  upcoming.sort((a, b) => a.start_date.localeCompare(b.start_date));
  past.sort((a, b) => b.end_date.localeCompare(a.end_date));
  return { upcoming, past };
}

export type TripLink = { href: string; label: string; description: string };

/**
 * Where a trip goes next, by booking status: the arrival pass, logging hours,
 * deliverables and the review.
 */
export function tripLinks(agreementId: string, status: BookingStatus): TripLink[] {
  const base = `/talent/trips/${agreementId}`;
  const links: TripLink[] = [];
  if (status === "confirmed" || status === "checked_in") {
    links.push({
      href: `${base}/pass`,
      label: "Arrival pass",
      description: "Show it to your host when you check in.",
    });
  }
  if (["checked_in", "delivering", "completed"].includes(status)) {
    links.push({
      href: `${base}/hours`,
      label: "Log hours",
      description:
        status === "completed"
          ? "You can still log hours for a week after the stay ends."
          : "Log your hours each day. Your host confirms them.",
    });
  }
  if (["confirmed", "checked_in", "delivering", "completed", "reviewed"].includes(status)) {
    links.push({
      href: `${base}/deliverables`,
      label: "Deliverables",
      description: "What you agreed to make, and submitting it.",
    });
  }
  if (status === "completed" || status === "reviewed") {
    links.push({
      href: `${base}/review`,
      label: status === "reviewed" ? "Reviews" : "Review your host",
      description: status === "reviewed" ? "Your review and the host's." : "Say how the stay went.",
    });
  }
  return links;
}

/** What to do next on a trip, in a sentence; empty when there's nothing to do. */
export function nextStep(status: BookingStatus, awaitingMySignature: boolean): string {
  if (awaitingMySignature) return "Sign the agreement. The place is yours once you both sign.";
  switch (status) {
    case "signing":
      return "Waiting for the host to sign.";
    case "confirmed":
      return "Check in at the property on your first day.";
    case "checked_in":
    case "delivering":
      return "Enjoy your stay and keep up your side of the agreement.";
    case "completed":
      return "Review your host.";
    default:
      return "";
  }
}

/**
 * The versions to show in full (the one in force and any waiting for signatures), and
 * the rest (replaced or declined), newest first.
 */
export function splitVersions(versions: readonly AgreementVersion[]): {
  current: AgreementVersion[];
  earlier: AgreementVersion[];
} {
  const current = versions.filter((v) => v.status === "awaiting" || v.status === "active");
  const earlier = versions.filter((v) => !current.includes(v));
  if (!current.length && earlier.length) current.push(earlier.shift()!);
  return { current, earlier };
}

/** The offer to show first: the open one, else the latest. */
export function currentOffer(thread: OfferThread): Offer | undefined {
  return thread.offers.find((o) => o.id === thread.open_offer) ?? thread.offers.at(-1);
}

export function offerHeading(offer: Offer): string {
  if (offer.mine) return "Your requested change";
  if (offer.status === "accepted") return "Offer accepted";
  if (offer.status === "declined") return "Offer declined";
  if (offer.status === "held") return "Offer on hold";
  if (offer.status !== "open") return "Offer closed";
  return offer.revision === 1 ? "The host made you an offer" : "The host's final offer";
}

export const RELIABILITY_LEVELS: Record<string, string> = {
  excellent: "Excellent",
  good: "Good",
  fair: "Fair",
  poor: "Poor",
  new: "New",
};

/** The fields a talent can ask to change, when the API doesn't say. */
export const DEFAULT_COUNTERABLE = [
  "start_date",
  "end_date",
  "hours_per_day",
  "days_per_week",
  "stipend_amount",
  "deliverables",
] as const;

/** A counter draft: the offer's terms as the talent edits them. */
export type CounterDraft = Pick<
  Terms,
  "start_date" | "end_date" | "hours_per_day" | "days_per_week" | "stipend_amount"
> & { deliverables: NonNullable<Terms["deliverables"]> };

export function counterDraft(terms: Terms): CounterDraft {
  return {
    start_date: terms.start_date,
    end_date: terms.end_date,
    hours_per_day: terms.hours_per_day,
    days_per_week: terms.days_per_week,
    stipend_amount: terms.stipend_amount ?? null,
    deliverables: (terms.deliverables ?? []).map((d) => ({ ...d })),
  };
}

export type CounterChanges = {
  start_date?: string;
  end_date?: string;
  hours_per_day?: number;
  days_per_week?: number;
  stipend_amount?: string;
  deliverables?: NonNullable<Terms["deliverables"]>;
};

/** Only what differs from the offer, as POST /offers/{id}/counter/ wants it. */
export function counterChanges(base: Terms, draft: CounterDraft): CounterChanges {
  const out: CounterChanges = {};
  if (draft.start_date !== base.start_date) out.start_date = draft.start_date;
  if (draft.end_date !== base.end_date) out.end_date = draft.end_date;
  if (draft.hours_per_day !== base.hours_per_day) out.hours_per_day = draft.hours_per_day;
  if (draft.days_per_week !== base.days_per_week) out.days_per_week = draft.days_per_week;
  if (base.stipend_amount != null && draft.stipend_amount != null) {
    const before = Number(base.stipend_amount);
    const after = Number(draft.stipend_amount);
    if (draft.stipend_amount.trim() !== "" && after !== before) {
      out.stipend_amount = draft.stipend_amount.trim();
    }
  }
  const quantities = (list: readonly { quantity: number }[]) =>
    list.map((d) => d.quantity).join(",");
  if (quantities(draft.deliverables) !== quantities(base.deliverables ?? [])) {
    out.deliverables = draft.deliverables;
  }
  return out;
}

/** "1 day", "7 days". */
export const days = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;

export const CANCEL_EFFECT_TEXT: Record<CancelPreview["effect"], string> = {
  none: "This won't affect your reliability score.",
  free: "You're before the notice period: this won't affect your reliability score.",
  late: "You're inside the notice period: this counts as a late cancellation on your reliability score.",
  last_minute:
    "The stay is a day away or less: this counts as a last-minute cancellation on your reliability score.",
};

export function cancelCounts(effect: CancelPreview["effect"]): boolean {
  return effect === "late" || effect === "last_minute";
}
