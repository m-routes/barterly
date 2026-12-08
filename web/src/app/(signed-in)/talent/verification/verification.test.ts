import { describe, expect, it } from "vitest";

import type { CheckSummary } from "@/lib/api/types";

import {
  bioCode,
  canStart,
  checkHelp,
  cleanHandle,
  isPending,
  safeKycUrl,
  validateHandle,
} from "./verification";

const social = (cases: CheckSummary["cases"]): CheckSummary => ({
  check_type: "social_account",
  label: "Instagram",
  required: false,
  badge: "social_verified",
  cases,
});

const socialCase = (details: unknown): CheckSummary["cases"][number] => ({
  id: "c1",
  check_type: "social_account",
  subject_type: "user",
  property_id: null,
  status: "submitted",
  reason: "",
  details,
  submitted_at: "2026-12-01T10:00:00Z",
  reviewed_at: null,
  approved_at: null,
  expires_at: null,
  documents: [],
});

describe("check states", () => {
  it("lets the talent start a check that isn't pending or approved", () => {
    expect(canStart("not_started")).toBe(true);
    expect(canStart("rejected")).toBe(true);
    expect(canStart("changes_requested")).toBe(true);
    expect(canStart("expired")).toBe(true);
    expect(canStart("submitted")).toBe(false);
    expect(canStart("approved")).toBe(false);
    expect(isPending("in_review")).toBe(true);
    expect(isPending("approved")).toBe(false);
  });

  it("explains each check and whether it's needed for the trusted badge", () => {
    expect(checkHelp({ ...social([]), required: true })).toBe(
      "Link your Instagram so hosts can trust your audience numbers. Needed for the trusted member badge.",
    );
  });
});

describe("Instagram handle", () => {
  it("drops a leading @ and spaces", () => {
    expect(cleanHandle("  @meera.paints ")).toBe("meera.paints");
  });

  it("accepts Instagram's characters only", () => {
    expect(validateHandle("@meera_paints.42")).toBeNull();
    expect(validateHandle(" ")).toBe("Enter your Instagram username.");
    expect(validateHandle("meera paints")).toMatch(/letters, numbers/);
    expect(validateHandle("a".repeat(31))).toMatch(/letters, numbers/);
  });

  it("reads the bio code from the newest case", () => {
    expect(bioCode(social([socialCase({ bio_code: "BRT-7Q2K" })]))).toBe("BRT-7Q2K");
    expect(bioCode(social([socialCase({})]))).toBeNull();
    expect(bioCode(social([]))).toBeNull();
  });
});

describe("safeKycUrl", () => {
  it("only lets an https page through", () => {
    expect(safeKycUrl("https://kyc.example/s/abc")).toBe("https://kyc.example/s/abc");
    expect(safeKycUrl("http://kyc.example/s/abc")).toBeNull();
    expect(safeKycUrl("javascript:alert(1)")).toBeNull();
    expect(safeKycUrl("not a url")).toBeNull();
  });
});
