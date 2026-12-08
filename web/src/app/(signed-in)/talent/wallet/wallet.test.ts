import { describe, expect, it } from "vitest";

import {
  accountStatusLabel,
  describeEntry,
  entryStatusLabel,
  holdUntilLabel,
  payoutAccountBody,
  payoutOutcome,
  rupees,
  type PayoutAccount,
  type WalletEntry,
} from "./wallet";

const account = (overrides: Partial<PayoutAccount> = {}): PayoutAccount => ({
  method: "upi",
  display: "me***@okaxis",
  validation_status: "verified",
  validation_reason: "",
  verified_at: null,
  changed_at: null,
  hold_until: null,
  pan_on_file: true,
  ...overrides,
});

const entry = (overrides: Partial<WalletEntry> = {}): WalletEntry => ({
  kind: "release",
  at: "2026-12-05T10:00:00Z",
  amount_paise: 447800,
  status: "released",
  booking_id: "b1",
  gig_title: "Mural at Sea Salt",
  gross_paise: 500000,
  commission_paise: 40000,
  commission_gst_paise: 7200,
  tds_paise: 5000,
  account: "",
  reference: "r1",
  failure_reason: "",
  ...overrides,
});

describe("rupees", () => {
  it("shows paise as rupees with two decimals, Indian grouping", () => {
    expect(rupees(447800)).toBe("₹4,478.00");
    expect(rupees(12345678)).toBe("₹1,23,456.78");
    expect(rupees(0)).toBe("₹0.00");
  });
});

describe("payout account", () => {
  it("names the check's state", () => {
    expect(accountStatusLabel(null)).toBe("Not linked");
    expect(accountStatusLabel(account())).toBe("Verified");
    expect(accountStatusLabel(account({ validation_status: "pending" }))).toBe("Being checked");
    expect(accountStatusLabel(account({ validation_status: "failed" }))).toBe(
      "Couldn't be verified",
    );
  });

  it("says when payouts wait after a change, only while the hold lasts", () => {
    const now = new Date("2026-12-08T10:00:00Z");
    expect(holdUntilLabel(account({ hold_until: "2026-12-09T10:00:00Z" }), now)).toMatch(
      /^Changed recently: payouts wait until /,
    );
    expect(holdUntilLabel(account({ hold_until: "2026-12-07T10:00:00Z" }), now)).toBeNull();
    expect(holdUntilLabel(account(), now)).toBeNull();
  });
});

describe("history", () => {
  it("breaks a release into gross, fees and TDS", () => {
    const { title, detail } = describeEntry(entry());
    expect(title).toBe("Mural at Sea Salt");
    expect(detail).toContain("₹5,000.00 released");
    expect(detail).toContain("− ₹472.00 commission and GST");
    expect(detail).toContain("− ₹50.00 TDS");
  });

  it("leaves TDS out when none was taken", () => {
    expect(describeEntry(entry({ tds_paise: 0 })).detail).not.toContain("TDS");
  });

  it("says where a payout went and why it failed", () => {
    const { title, detail } = describeEntry(
      entry({
        kind: "payout",
        status: "failed",
        account: "me***@okaxis",
        failure_reason: "Account closed",
      }),
    );
    expect(title).toBe("Payout");
    expect(detail).toContain("Failed · to me***@okaxis · Account closed");
  });

  it("labels payout states as the app does", () => {
    expect(entryStatusLabel("processed")).toBe("Paid out");
    expect(entryStatusLabel("sending")).toBe("On its way");
    expect(entryStatusLabel("reversed")).toBe("Returned by the bank");
    expect(entryStatusLabel("waiting_for_account")).toBe("Waiting for your payout account");
    expect(entryStatusLabel("released")).toBe("Released to you");
  });
});

describe("payoutOutcome", () => {
  it("says whether money went out, was held or there was nothing", () => {
    expect(payoutOutcome({ sent: 1, held_reasons: {} })).toBe("Payout on its way.");
    expect(payoutOutcome({ sent: 0, held_reasons: { account_hold: 1 } })).toMatch(/on hold/);
    expect(payoutOutcome({ sent: 0, held_reasons: {} })).toBe("Nothing to pay out right now.");
  });
});

describe("payoutAccountBody", () => {
  const blank = { vpa: "", accountNumber: "", ifsc: "", holderName: "" };

  it("sends a trimmed UPI id and nothing else", () => {
    expect(payoutAccountBody({ ...blank, method: "upi", vpa: " meera@okaxis " })).toEqual({
      body: { method: "upi", vpa: "meera@okaxis" },
    });
  });

  it("rejects a UPI id without a handle", () => {
    expect(payoutAccountBody({ ...blank, method: "upi", vpa: "meera" }).errors?.vpa).toMatch(
      /UPI id/,
    );
  });

  it("cleans bank details: no spaces in the number, IFSC in capitals", () => {
    expect(
      payoutAccountBody({
        method: "bank",
        vpa: "",
        accountNumber: "1234 5678 9012",
        ifsc: "hdfc0001234",
        holderName: " Meera Rao ",
      }),
    ).toEqual({
      body: {
        method: "bank",
        account_number: "123456789012",
        ifsc: "HDFC0001234",
        holder_name: "Meera Rao",
      },
    });
  });

  it("reports every bad bank field at once", () => {
    const { errors } = payoutAccountBody({
      method: "bank",
      vpa: "",
      accountNumber: "12ab",
      ifsc: "HDFC1234",
      holderName: "M",
    });
    expect(Object.keys(errors ?? {}).sort()).toEqual(["account_number", "holder_name", "ifsc"]);
  });
});
