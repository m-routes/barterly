import { describe, expect, it } from "vitest";

import {
  idBadge,
  gigCard,
  gigListing,
  noBadges,
  talentProfile,
} from "../../../../test/talentDiscover";

import {
  blockedReasons,
  dateBounds,
  defaultDates,
  deliverableLines,
  eligibility,
  requirements,
  stayLength,
  todayInIndia,
  whenSummary,
  workSummary,
  youGet,
} from "./gig";

const today = "2026-12-08";

describe("gig wording", () => {
  it("says what the talent gets and does", () => {
    expect(youGet(gigCard())).toBe("Dorm bed + two meals a day");
    expect(
      youGet(
        gigCard({
          stay_type: "none",
          meals: "none",
          stipend_amount: "6000.00",
          stipend_period: "per_month",
        }),
      ),
    ).toBe("₹6,000/month");
    expect(youGet(gigCard({ stay_type: "none", meals: "none" }))).toBe("See details");
    expect(workSummary(gigCard())).toBe("4 hrs/day · 5 days/week");
    expect(whenSummary(gigCard({ distance_km: 13.6 }))).toBe("From 5 Jan · 2 slots · 14 km away");
    expect(stayLength(gigCard())).toBe("At least 14 days from 5 Jan");
    expect(stayLength(gigCard({ start_date: null, min_stay_days: null }))).toBe("Flexible");
    expect(deliverableLines(gigCard().deliverables)).toEqual([
      "1 × Mural / artwork: The back wall",
    ]);
  });

  it("lists what the gig asks for", () => {
    expect(
      requirements(
        gigListing({
          required_verification: "id_verified",
          min_followers: 5000,
          apply_by: "2026-12-20",
        }),
      ),
    ).toEqual([
      "Needs a verified ID",
      "Speaks English",
      "At least 5,000 followers",
      "Stays at least 14 days",
      "Apply by 20 Dec",
    ]);
  });

  it("starts the dates at the gig's start for its minimum stay, inside the gig", () => {
    expect(defaultDates(gigCard(), today)).toEqual({ start: "2027-01-05", end: "2027-01-19" });
    expect(defaultDates(gigCard({ start_date: "2026-12-01", min_stay_days: 60 }), today)).toEqual({
      start: "2026-12-09",
      end: "2027-02-05",
    });
    expect(dateBounds(gigCard({ end_date: null, duration_days: 10 }), today)).toEqual({
      min: "2027-01-05",
      max: "2027-01-15",
    });
  });

  it("knows today's date in India", () => {
    expect(todayInIndia(new Date("2026-12-08T20:00:00Z"))).toBe("2026-12-09");
  });
});

describe("eligibility", () => {
  it("passes a talent who meets everything", () => {
    expect(
      eligibility(gigListing(), { profile: talentProfile, verification: noBadges, today }),
    ).toEqual([]);
  });

  it("explains a missing badge, follower minimum and language, with where to fix them", () => {
    const blockers = eligibility(
      gigListing({ required_verification: "id_verified", min_followers: 5000, languages: ["hi"] }),
      { profile: talentProfile, verification: noBadges, today },
    );
    expect(blockers.map((b) => b.code)).toEqual([
      "verification_required",
      "language_mismatch",
      "not_enough_followers",
    ]);
    expect(blockers[0]!.action).toEqual({ label: "Get verified", href: "/talent/verification" });
    expect(blockers[2]!.message).toBe(
      "This gig needs at least 5,000 Instagram followers. Your profile has 1,200.",
    );
  });

  it("accepts an ID badge, and says trusted-member gigs need more", () => {
    expect(
      eligibility(gigListing({ required_verification: "id_verified" }), {
        profile: talentProfile,
        verification: idBadge,
        today,
      }),
    ).toEqual([]);
    expect(
      eligibility(gigListing({ required_verification: "trusted_member" }), {
        verification: idBadge,
        today,
      })[0]!.message,
    ).toMatch(/trusted members only/);
  });

  it("flags an unfinished profile and a closed gig", () => {
    const blockers = eligibility(gigListing({ apply_by: "2026-12-01" }), {
      profile: { ...talentProfile, profile_complete: false, missing_fields: ["date_of_birth"] },
      today,
    });
    expect(blockers.map((b) => b.message)).toEqual([
      "Applications closed on 1 Dec 2026.",
      "Finish your profile first: date of birth.",
    ]);
  });

  it("reads the API's reasons for refusing an application", () => {
    expect(
      blockedReasons({
        code: "application_blocked",
        details: {
          reasons: [
            { code: "verification_required", message: "This gig needs a verified ID." },
            { code: "dates_outside_gig", message: "Pick dates within the gig." },
            "junk",
          ],
        },
      }),
    ).toEqual([
      {
        code: "verification_required",
        message: "This gig needs a verified ID.",
        action: { label: "Get verified", href: "/talent/verification" },
      },
      { code: "dates_outside_gig", message: "Pick dates within the gig.", action: undefined },
    ]);
    expect(blockedReasons({ code: "validation_error", details: {} })).toEqual([]);
  });
});
