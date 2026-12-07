"use client";

import Link from "next/link";
import { useParams } from "next/navigation";

import { ErrorState, LoadingState } from "@/components/ui/states";
import { api, unwrap } from "@/lib/api/client";
import { describeError } from "@/lib/api/errors";
import type { components } from "@/lib/api/schema";
import type { BookingStatus } from "@/lib/api/types";
import { useLoad } from "@/lib/hooks/useLoad";

import { ReviewCard } from "./ReviewCard";
import { ReviewForm } from "./ReviewForm";

type Review = components["schemas"]["StayReview"];

/** Bookings whose stay has ended, so the review window has opened (and maybe closed). */
const FINISHED: readonly BookingStatus[] = ["completed", "reviewed"];

function pendingNote(review: Review, otherLabel: string): string | null {
  switch (review.status) {
    case "submitted":
      return `Hidden until ${otherLabel} reviews too, or the review window closes.`;
    case "held":
      return "Barterly is checking it before it's published.";
    case "removed":
      return "Barterly removed this review because it broke our review guidelines.";
    default:
      return null;
  }
}

/**
 * Reviewing a stay, from the trip (the agreement): leave a double-blind review of the
 * host, see both reviews once they're revealed, and reply to the host's review of you.
 */
export function StayReview() {
  const { agreementId } = useParams<{ agreementId: string }>();
  const { state, reload, refresh } = useLoad(async () => {
    const agreement = await unwrap(
      api.GET("/api/v1/agreements/{agreement_id}/", {
        params: { path: { agreement_id: agreementId } },
      }),
    );
    const reviews = await unwrap(
      api.GET("/api/v1/bookings/{booking_id}/reviews/", {
        params: { path: { booking_id: agreement.booking } },
      }),
    );
    return { agreement, reviews };
  }, agreementId);

  const tripHref = `/talent/trips/${agreementId}`;

  if (state.status === "loading") return <LoadingState label="Loading the reviews…" />;
  if (state.status === "error") {
    return (
      <div className="page">
        <ErrorState
          title="We couldn't load the reviews"
          description={describeError(state.error)}
          retry={() => void reload()}
          action={{ label: "Your trips", href: "/talent/trips" }}
        />
      </div>
    );
  }

  const { agreement, reviews } = state.data;
  const otherLabel = reviews.reviewing === "host" ? "your host" : "the talent";
  const Other = reviews.reviewing === "host" ? "Your host" : "The talent";
  const { mine, theirs } = reviews;
  const note = mine ? pendingNote(mine, otherLabel) : null;

  return (
    <div className="page page--narrow review-page">
      <header className="page__header">
        <Link href={tripHref} className="back-link">
          Back to the trip
        </Link>
        <h1 className="page__title">Review your stay</h1>
        <p className="page__lead">{agreement.gig_title}</p>
      </header>

      {reviews.can_review ? (
        <ReviewForm
          bookingId={agreement.booking}
          data={reviews}
          otherLabel={otherLabel}
          onDone={() => void refresh()}
        />
      ) : null}

      {!reviews.can_review && !mine ? (
        <p className="note" role="status">
          {FINISHED.includes(agreement.booking_status)
            ? "The review window for this stay has closed."
            : "You can review this stay once it's complete. You'll have 14 days."}
        </p>
      ) : null}

      {mine ? (
        <ReviewCard review={mine} heading="Your review">
          {note ? <p className="note">{note}</p> : null}
        </ReviewCard>
      ) : null}

      {theirs ? (
        <ReviewCard
          review={theirs}
          heading={`${Other}'s review of you`}
          canReply
          onReplied={() => void refresh()}
        />
      ) : reviews.they_have_reviewed ? (
        <p className="note">
          {Other} has reviewed you. You&apos;ll see it once you review them, or when the window
          closes.
        </p>
      ) : null}
    </div>
  );
}
