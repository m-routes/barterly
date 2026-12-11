import { Chip, type ChipTone } from "@/components/ui/StatusChip";
import type { components } from "@/lib/api/schema";
import type { ApplicationStatus } from "@/lib/api/types";

type Interview = components["schemas"]["Interview"];

/** Application statuses as talent read them (mobile/lib/src/apply/application.dart). */
export const TALENT_STATUS_LABELS: Record<ApplicationStatus, string> = {
  applied: "Applied",
  shortlisted: "Shortlisted",
  interview: "Interview",
  offered: "Offered",
  confirmed: "Booked",
  withdrawn: "Withdrawn",
  declined: "Declined",
  rejected: "Not selected",
  expired: "Expired",
};

const TONES: Record<ApplicationStatus, ChipTone> = {
  applied: "pending",
  shortlisted: "success",
  interview: "success",
  offered: "warning",
  confirmed: "success",
  withdrawn: "neutral",
  declined: "neutral",
  rejected: "neutral",
  expired: "neutral",
};

/** Still in play: the talent can withdraw (up to accepting an offer). */
export const ACTIVE_STATUSES: ReadonlySet<ApplicationStatus> = new Set([
  "applied",
  "shortlisted",
  "interview",
  "offered",
]);

export function TalentStatusChip({ status }: { status: ApplicationStatus }) {
  return <Chip tone={TONES[status]}>{TALENT_STATUS_LABELS[status]}</Chip>;
}

/** What happens next, or why it ended (the app's trip progress line). */
export function nextStep(status: ApplicationStatus, interview?: Interview | null): string {
  switch (status) {
    case "applied":
      return "The host is reviewing applications.";
    case "shortlisted":
      return "You're shortlisted. The host may set up an interview.";
    case "interview":
      if (interview?.status === "proposed") return "Pick a time for your interview.";
      if (interview?.status === "scheduled") return `Interview on ${interview.starts_at_ist}.`;
      if (interview?.status === "new_times_requested") {
        return "Waiting for the host to offer new times.";
      }
      return "The host will set up an interview.";
    case "offered":
      return "You have an offer. Review it and answer.";
    case "confirmed":
      return "You accepted the offer. Sign the agreement in Trips.";
    case "withdrawn":
      return "You withdrew this application.";
    case "declined":
      return "You declined the offer.";
    case "rejected":
      return "The host chose someone else this time.";
    case "expired":
      return "The offer expired.";
  }
}
