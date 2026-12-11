import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { jsonResponse, errorBody } from "../../../../../test/http";

import type { PayoutAccount, Wallet, WalletEntry } from "./wallet";
import { WalletPage } from "./WalletPage";

const verifiedUpi: PayoutAccount = {
  method: "upi",
  display: "me***@okaxis",
  validation_status: "verified",
  validation_reason: "",
  verified_at: "2026-12-01T10:00:00Z",
  changed_at: null,
  hold_until: null,
  pan_on_file: true,
};

const wallet = (overrides: Partial<Wallet> = {}): Wallet => ({
  pending_paise: 600000,
  pending_net_estimate_paise: 520000,
  available_paise: 447800,
  in_transit_paise: 0,
  paid_out_paise: 1000000,
  tds_this_year_paise: 15000,
  financial_year: "2026-27",
  payout_account: verifiedUpi,
  on_hold_reason: "",
  on_hold_message: "",
  can_request_payout: true,
  ...overrides,
});

const release: WalletEntry = {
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
};

let current: Wallet;
let network: ReturnType<typeof vi.fn>;
let linked: Record<string, string>[];

function requests(method: string, path: string) {
  return network.mock.calls
    .map((c) => c[0] as Request)
    .filter((r) => r.method === method && new URL(r.url).pathname === path);
}

beforeEach(() => {
  current = wallet();
  linked = [];
  network = vi.fn(async (request: Request) => {
    const url = new URL(request.url);
    if (url.pathname === "/api/v1/wallet/") return jsonResponse(200, current);
    if (url.pathname === "/api/v1/wallet/history/") {
      const kind = url.searchParams.get("kind");
      const results = kind === "payout" ? [] : [release];
      return jsonResponse(200, { count: results.length, next: null, previous: null, results });
    }
    if (url.pathname === "/api/v1/wallet/payout/") {
      current = wallet({ available_paise: 0, in_transit_paise: 447800, can_request_payout: false });
      return jsonResponse(200, { sent: 1, held: 0, held_reasons: {} });
    }
    if (url.pathname === "/api/v1/payout-account/" && request.method === "PUT") {
      const body = (await request.json()) as Record<string, string>;
      linked.push(body);
      if (body.ifsc === "HDFC0000000") {
        return jsonResponse(
          400,
          errorBody("validation_error", "Invalid", { ifsc: ["Unknown bank branch."] }),
        );
      }
      const account: PayoutAccount = {
        ...verifiedUpi,
        method: body.method === "bank" ? "bank" : "upi",
        display: "XXXXXXXX9012",
        validation_status: "pending",
        hold_until: "2099-01-01T10:00:00Z",
      };
      current = { ...current, payout_account: account };
      return jsonResponse(200, account);
    }
    return jsonResponse(404, errorBody("not_found"));
  });
  vi.stubGlobal("fetch", network);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("WalletPage", () => {
  it("shows the balances in rupees, with TDS for the financial year", async () => {
    render(<WalletPage />);
    expect(await screen.findByText("₹4,478.00")).toBeInTheDocument();
    expect(screen.getByText("₹6,000.00")).toBeInTheDocument();
    expect(screen.getByText(/About ₹5,200.00 to you/)).toBeInTheDocument();
    expect(screen.getByText("TDS deducted, FY 2026-27")).toBeInTheDocument();
    expect(screen.getByText("₹150.00")).toBeInTheDocument();
    expect(screen.getByText("me***@okaxis")).toBeInTheDocument();
    expect(await screen.findByText("Mural at Sea Salt")).toBeInTheDocument();
  });

  it("pays out what's available and says so", async () => {
    const user = userEvent.setup();
    render(<WalletPage />);
    await user.click(await screen.findByRole("button", { name: "Pay out ₹4,478.00 now" }));
    expect(await screen.findByText("Payout on its way.")).toBeInTheDocument();
    expect(requests("POST", "/api/v1/wallet/payout/")).toHaveLength(1);
    expect(await screen.findByRole("button", { name: "Pay out ₹0.00 now" })).toBeDisabled();
  });

  it("explains a hold and keeps the payout button off", async () => {
    current = wallet({
      can_request_payout: false,
      on_hold_message: "Payouts start once your ID is verified.",
    });
    render(<WalletPage />);
    expect(await screen.findByText("Payouts start once your ID is verified.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Pay out/ })).toBeDisabled();
  });

  it("filters the history to payouts", async () => {
    const user = userEvent.setup();
    render(<WalletPage />);
    expect(await screen.findByText("Mural at Sea Salt")).toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: "Payouts" }));
    expect(await screen.findByText("Nothing here yet.")).toBeInTheDocument();
    const last = requests("GET", "/api/v1/wallet/history/").at(-1)!;
    expect(new URL(last.url).searchParams.get("kind")).toBe("payout");
  });

  it("links a bank account: checks the fields, sends them in the body only", async () => {
    current = wallet({ payout_account: null });
    const user = userEvent.setup();
    render(<WalletPage />);
    expect(
      await screen.findByText("Add a UPI id or bank account to get paid."),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Add payout account" }));
    await user.click(screen.getByRole("radio", { name: "Bank account" }));

    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByText("An account number is 9 to 18 digits.")).toBeInTheDocument();
    expect(requests("PUT", "/api/v1/payout-account/")).toHaveLength(0);

    await user.type(screen.getByLabelText("Name on the account"), "Meera Rao");
    await user.type(screen.getByLabelText("Account number"), "1234 5678 9012");
    await user.type(screen.getByLabelText("IFSC code"), "hdfc0001234");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText(/Payout account saved/)).toBeInTheDocument();
    const [put] = requests("PUT", "/api/v1/payout-account/");
    expect(put!.url).not.toContain("123456789012");
    expect(linked).toEqual([
      {
        method: "bank",
        account_number: "123456789012",
        ifsc: "HDFC0001234",
        holder_name: "Meera Rao",
      },
    ]);
    const panel = screen.getByRole("region", { name: "Payout account" });
    expect(within(panel).getByText("Being checked")).toBeInTheDocument();
    expect(within(panel).getByText(/Changed recently: payouts wait until/)).toBeInTheDocument();
  });

  it("shows the server's field error on the payout form", async () => {
    const user = userEvent.setup();
    render(<WalletPage />);
    await user.click(await screen.findByRole("button", { name: "Change account" }));
    expect(screen.getByText(/payouts wait 24 hours after a change/)).toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: "Bank account" }));
    await user.type(screen.getByLabelText("Name on the account"), "Meera Rao");
    await user.type(screen.getByLabelText("Account number"), "123456789012");
    await user.type(screen.getByLabelText("IFSC code"), "HDFC0000000");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Unknown bank branch.")).toBeInTheDocument();
  });
});
