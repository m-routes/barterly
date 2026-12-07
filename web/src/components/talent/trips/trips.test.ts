import { describe, expect, it } from "vitest";

import {
  agreementListItem,
  agreementVersion,
  offer,
  offerThread,
  terms,
} from "../../../../test/fixtures";

import {
  counterChanges,
  counterDraft,
  currentOffer,
  nextStep,
  offerHeading,
  splitTrips,
  splitVersions,
  todayInIndia,
  tripLinks,
} from "./trips";

describe("splitTrips", () => {
  it("puts ended or finished trips in the past, and sorts both lists", () => {
    const later = agreementListItem({
      id: "later",
      start_date: "2027-02-01",
      end_date: "2027-02-20",
    });
    const sooner = agreementListItem({
      id: "sooner",
      start_date: "2026-12-20",
      end_date: "2027-01-05",
    });
    const cancelled = agreementListItem({
      id: "cancelled",
      booking_status: "cancelled",
      start_date: "2027-03-01",
      end_date: "2027-03-10",
    });
    const over = agreementListItem({
      id: "over",
      start_date: "2026-10-01",
      end_date: "2026-10-20",
    });
    const { upcoming, past } = splitTrips([later, over, sooner, cancelled], "2026-12-08");
    expect(upcoming.map((t) => t.id)).toEqual(["sooner", "later"]);
    expect(past.map((t) => t.id)).toEqual(["cancelled", "over"]);
  });

  it("keeps a trip that ends today upcoming", () => {
    const today = agreementListItem({ booking_status: "checked_in", end_date: "2026-12-08" });
    expect(splitTrips([today], "2026-12-08").upcoming).toHaveLength(1);
  });
});

describe("todayInIndia", () => {
  it("uses India's date, not UTC's", () => {
    expect(todayInIndia(new Date("2026-12-08T20:00:00Z"))).toBe("2026-12-09");
  });
});

describe("tripLinks", () => {
  const hrefs = (status: Parameters<typeof tripLinks>[1]) =>
    tripLinks("ag-1", status).map((l) => l.href.replace("/talent/trips/ag-1", ""));

  it("offers nothing until both have signed", () => {
    expect(hrefs("signing")).toEqual([]);
    expect(hrefs("cancelled")).toEqual([]);
  });

  it("follows the stay: pass, then hours and deliverables, then the review", () => {
    expect(hrefs("confirmed")).toEqual(["/pass", "/deliverables"]);
    expect(hrefs("checked_in")).toEqual(["/pass", "/hours", "/deliverables"]);
    expect(hrefs("delivering")).toEqual(["/hours", "/deliverables"]);
    expect(hrefs("completed")).toEqual(["/hours", "/deliverables", "/review"]);
    expect(hrefs("reviewed")).toEqual(["/deliverables", "/review"]);
  });
});

describe("nextStep", () => {
  it("asks for a signature first", () => {
    expect(nextStep("signing", true)).toMatch(/Sign the agreement/);
    expect(nextStep("signing", false)).toMatch(/host to sign/);
    expect(nextStep("cancelled", false)).toBe("");
  });
});

describe("splitVersions", () => {
  it("shows the active and awaiting versions, and folds the rest", () => {
    const v3 = agreementVersion({ id: "v3", number: 3, status: "awaiting" });
    const v2 = agreementVersion({ id: "v2", number: 2, status: "active" });
    const v1 = agreementVersion({ id: "v1", number: 1, status: "superseded" });
    const { current, earlier } = splitVersions([v3, v2, v1]);
    expect(current.map((v) => v.id)).toEqual(["v3", "v2"]);
    expect(earlier.map((v) => v.id)).toEqual(["v1"]);
  });

  it("shows the latest when none is current", () => {
    const v2 = agreementVersion({ id: "v2", number: 2, status: "voided" });
    const v1 = agreementVersion({ id: "v1", number: 1, status: "declined" });
    expect(splitVersions([v2, v1]).current.map((v) => v.id)).toEqual(["v2"]);
  });
});

describe("offers", () => {
  it("picks the open offer, else the latest", () => {
    const first = offer({ id: "a", status: "countered" });
    const second = offer({ id: "b", status: "open" });
    expect(currentOffer(offerThread({ offers: [first, second], open_offer: "a" }))?.id).toBe("a");
    expect(currentOffer(offerThread({ offers: [first, second] }))?.id).toBe("b");
    expect(currentOffer(offerThread())).toBeUndefined();
  });

  it("heads the offer by who made it and where it stands", () => {
    expect(offerHeading(offer({ mine: false }))).toBe("The host made you an offer");
    expect(offerHeading(offer({ mine: false, revision: 3 }))).toBe("The host's final offer");
    expect(offerHeading(offer({ mine: true }))).toBe("Your requested change");
    expect(offerHeading(offer({ mine: false, status: "held" }))).toBe("Offer on hold");
    expect(offerHeading(offer({ mine: false, status: "lapsed" }))).toBe("Offer closed");
  });
});

describe("counterChanges", () => {
  it("sends nothing when nothing changed", () => {
    expect(counterChanges(terms, counterDraft(terms))).toEqual({});
  });

  it("sends only the fields that changed", () => {
    const draft = counterDraft(terms);
    draft.end_date = "2027-01-15";
    draft.hours_per_day = 3;
    draft.stipend_amount = "6000";
    draft.deliverables = [{ ...draft.deliverables[0]!, quantity: 1 }];
    expect(counterChanges(terms, draft)).toEqual({
      end_date: "2027-01-15",
      hours_per_day: 3,
      stipend_amount: "6000",
      deliverables: [{ type: "instagram_reel", quantity: 1, notes: "" }],
    });
  });

  it("treats the same stipend written differently as unchanged", () => {
    const draft = { ...counterDraft(terms), stipend_amount: "5000" };
    expect(counterChanges(terms, draft)).toEqual({});
  });

  it("never sends a stipend for an offer without one", () => {
    const base = { ...terms, stipend_amount: null };
    const draft = { ...counterDraft(base), stipend_amount: "100" };
    expect(counterChanges(base, draft)).toEqual({});
  });
});
