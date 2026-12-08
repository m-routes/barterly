/**
 * Talent verification helpers, mirroring mobile/lib/src/verification: which checks the
 * talent can start, the Instagram handle rules and the bio code the trust team looks for.
 */
import type { CheckSummary, VerificationStatus } from "@/lib/api/types";
import { latestCase } from "@/lib/vendor/checklist";

export const ID_CHECK = "id_selfie";
export const SOCIAL_CHECK = "social_account";

export const CHECK_HELP: Partial<Record<CheckSummary["check_type"], string>> = {
  id_selfie:
    "A government ID and a selfie, checked by our verification partner. Many gigs need this.",
  social_account: "Link your Instagram so hosts can trust your audience numbers.",
  certificate: "Course or skill certificates (optional).",
  reference: "Someone who can vouch for you (optional).",
};

export function checkHelp(check: CheckSummary): string {
  return [
    CHECK_HELP[check.check_type] ?? "",
    check.required ? "Needed for the trusted member badge." : "",
  ]
    .filter(Boolean)
    .join(" ");
}

export function isPending(status: VerificationStatus): boolean {
  return status === "submitted" || status === "in_review";
}

/** The talent can start (or restart) the check. */
export function canStart(status: VerificationStatus): boolean {
  return (
    status === "not_started" ||
    status === "rejected" ||
    status === "changes_requested" ||
    status === "expired"
  );
}

/** The code to put in the Instagram bio, from the newest social case's details. */
export function bioCode(check: CheckSummary | undefined): string | null {
  return bioCodeOf(latestCase(check)?.details);
}

export function bioCodeOf(details: unknown): string | null {
  if (!details || typeof details !== "object") return null;
  const code = (details as Record<string, unknown>).bio_code;
  return typeof code === "string" && code ? code : null;
}

/** "@meera.paints " → "meera.paints". */
export function cleanHandle(value: string): string {
  return value.trim().replace(/^@/, "");
}

export function validateHandle(value: string): string | null {
  const handle = cleanHandle(value);
  if (!handle) return "Enter your Instagram username.";
  if (!/^[A-Za-z0-9._]{1,30}$/.test(handle)) {
    return "Use letters, numbers, dots and underscores only.";
  }
  return null;
}

/** The provider's hosted ID page, only if it is https (never open anything else). */
export function safeKycUrl(value: string): string | null {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}
