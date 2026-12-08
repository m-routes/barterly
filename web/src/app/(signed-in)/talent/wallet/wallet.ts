/**
 * The talent's wallet (backend apps/money), mirroring mobile/lib/src/wallet: amounts are
 * whole paise, shown as rupees; payout details are checked here and again by the server.
 */
import type { components } from "@/lib/api/schema";
import { formatDate } from "@/lib/format";

type Schemas = components["schemas"];
export type Wallet = Schemas["Wallet"];
export type WalletEntry = Schemas["WalletEntry"];
export type WalletHistoryPage = Schemas["PaginatedWalletEntryList"];
export type PayoutAccount = Schemas["PayoutAccount"];
export type PayoutRun = Schemas["PayoutRun"];
export type LinkPayoutAccount = Schemas["LinkPayoutAccount"];
export type PayoutMethod = Schemas["PayoutMethodEnum"];
export type HistoryKind = "" | "release" | "payout";

export const HISTORY_PAGE_SIZE = 20;

const INR = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Whole paise as rupees, as the app shows them: 447800 → "₹4,478.00". */
export function rupees(paise: number): string {
  return INR.format(paise / 100);
}

export function accountStatusLabel(account: PayoutAccount | null): string {
  switch (account?.validation_status) {
    case "verified":
      return "Verified";
    case "pending":
      return "Being checked";
    case "failed":
      return "Couldn't be verified";
    default:
      return account ? "Not checked yet" : "Not linked";
  }
}

export function accountStatusTone(account: PayoutAccount): "success" | "pending" | "danger" {
  if (account.validation_status === "verified") return "success";
  if (account.validation_status === "failed") return "danger";
  return "pending";
}

/** The 24-hour wait after an account change, while it lasts. */
export function holdUntilLabel(account: PayoutAccount | null, now = new Date()): string | null {
  if (!account?.hold_until) return null;
  const until = new Date(account.hold_until);
  if (Number.isNaN(until.getTime()) || until <= now) return null;
  const time = until.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
  return `Changed recently: payouts wait until ${time}.`;
}

export function entryStatusLabel(status: string): string {
  switch (status) {
    case "processed":
    case "settled":
      return "Paid out";
    case "processing":
    case "sent":
    case "sending":
    case "creating":
      return "On its way";
    case "failed":
      return "Failed";
    case "reversed":
      return "Returned by the bank";
    case "on_hold":
      return "On hold";
    case "waiting_for_account":
      return "Waiting for your payout account";
    case "paused":
      return "Paused";
    default:
      return "Released to you";
  }
}

/** One history row: a release (gross less fees and TDS) or a payout (where it went). */
export function describeEntry(entry: WalletEntry): { title: string; detail: string } {
  const date = formatDate(entry.at);
  if (entry.kind === "payout") {
    const parts = [
      entryStatusLabel(entry.status),
      entry.account ? `to ${entry.account}` : "",
      entry.failure_reason,
    ].filter(Boolean);
    return { title: "Payout", detail: [date, ...parts].join(" · ") };
  }
  const fees = entry.commission_paise + entry.commission_gst_paise;
  const parts = [
    `${rupees(entry.gross_paise)} released`,
    `− ${rupees(fees)} commission and GST`,
    entry.tds_paise > 0 ? `− ${rupees(entry.tds_paise)} TDS` : "",
  ].filter(Boolean);
  return { title: entry.gig_title || "Release", detail: [date, ...parts].join(" · ") };
}

/** What a payout request did, in a sentence. */
export function payoutOutcome(run: Pick<PayoutRun, "sent" | "held_reasons">): string {
  if (run.sent > 0) return "Payout on its way.";
  const held = run.held_reasons;
  if (held && typeof held === "object" && Object.keys(held).length > 0) {
    return "Payouts are on hold. We'll pay as soon as we can.";
  }
  return "Nothing to pay out right now.";
}

/** Shape checks the server repeats (apps.money.payout_accounts). */
const VPA = /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z][a-zA-Z0-9.\-]{1,63}$/;
const IFSC = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const ACCOUNT_NUMBER = /^[0-9]{9,18}$/;

export type PayoutForm = {
  method: PayoutMethod;
  vpa: string;
  accountNumber: string;
  ifsc: string;
  holderName: string;
};

export type PayoutFormErrors = Partial<
  Record<"vpa" | "account_number" | "ifsc" | "holder_name", string>
>;

/** The request body for PUT /api/v1/payout-account/, or the field errors. */
export function payoutAccountBody(
  form: PayoutForm,
):
  | { body: Partial<LinkPayoutAccount>; errors?: never }
  | { body?: never; errors: PayoutFormErrors } {
  if (form.method === "upi") {
    const vpa = form.vpa.trim();
    if (!VPA.test(vpa)) return { errors: { vpa: "That doesn't look like a UPI id (name@bank)." } };
    return { body: { method: "upi", vpa } };
  }
  const accountNumber = form.accountNumber.replace(/\s/g, "");
  const ifsc = form.ifsc.trim().toUpperCase();
  const holderName = form.holderName.trim();
  const errors: PayoutFormErrors = {};
  if (holderName.length < 2) errors.holder_name = "Give the name on the account.";
  if (!ACCOUNT_NUMBER.test(accountNumber)) {
    errors.account_number = "An account number is 9 to 18 digits.";
  }
  if (!IFSC.test(ifsc)) errors.ifsc = "That isn't an IFSC code (like HDFC0001234).";
  if (Object.keys(errors).length) return { errors };
  return {
    body: { method: "bank", account_number: accountNumber, ifsc, holder_name: holderName },
  };
}
