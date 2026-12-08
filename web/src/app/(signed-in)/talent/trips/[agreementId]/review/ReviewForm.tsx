"use client";

import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { FormError, TextArea } from "@/components/ui/fields";
import { api, unwrap } from "@/lib/api/client";
import { describeError } from "@/lib/api/errors";
import type { components } from "@/lib/api/schema";
import { formatDate } from "@/lib/format";

import { StarRating } from "./StarRating";

type BookingReviews = components["schemas"]["BookingReviews"];

/** The scored categories, in the app's order (backend apps/reviews). */
export const REVIEW_CATEGORIES = ["communication", "accuracy", "safety", "reliability"] as const;
type Category = (typeof REVIEW_CATEGORIES)[number];

export const MIN_REVIEW_LENGTH = 20;

/** What is still missing before a review can be sent, or null when it is complete. */
export function reviewProblem(
  rating: number,
  scores: Record<Category, number>,
  text: string,
): string | null {
  if (!rating) return "Give an overall rating.";
  if (REVIEW_CATEGORIES.some((c) => !scores[c])) return "Rate every category.";
  if (text.trim().length < MIN_REVIEW_LENGTH) {
    return `Write at least ${MIN_REVIEW_LENGTH} characters about your stay.`;
  }
  return null;
}

/** Leave a double-blind review: overall, four categories and a written review. */
export function ReviewForm({
  bookingId,
  data,
  otherLabel,
  onDone,
}: {
  bookingId: string;
  data: BookingReviews;
  /** "your host", so the copy reads right. */
  otherLabel: string;
  onDone: () => void;
}) {
  const [rating, setRating] = useState(0);
  const [scores, setScores] = useState<Record<Category, number>>({
    communication: 0,
    accuracy: 0,
    safety: 0,
    reliability: 0,
  });
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    const problem = reviewProblem(rating, scores, text);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError("");
    try {
      await unwrap(
        api.POST("/api/v1/bookings/{booking_id}/reviews/", {
          params: { path: { booking_id: bookingId } },
          body: { rating, ...scores, text: text.trim() },
        }),
      );
      onDone();
    } catch (e) {
      setError(describeError(e));
      setBusy(false);
    }
  };

  return (
    <form
      className="panel stack review-form"
      aria-labelledby="review-form-title"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <h2 className="panel__title" id="review-form-title">
        Review {otherLabel}
      </h2>
      <p className="field__hint">
        {data.window_closes_at ? `By ${formatDate(data.window_closes_at)}. ` : ""}
        Neither of you sees the other&apos;s review until both are in. It can&apos;t be changed once
        published.
      </p>
      <StarRating label="Overall" value={rating} onChange={setRating} />
      {REVIEW_CATEGORIES.map((c) => (
        <StarRating
          key={c}
          label={data.category_labels[c] ?? c}
          value={scores[c]}
          onChange={(v) => setScores((s) => ({ ...s, [c]: v }))}
        />
      ))}
      <TextArea
        label="Your review"
        hint={`At least ${MIN_REVIEW_LENGTH} characters. No phone numbers or links.`}
        rows={5}
        maxLength={2000}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <FormError message={error} />
      <div>
        <Button type="submit" busy={busy} busyLabel="Sending…">
          Submit review
        </Button>
      </div>
    </form>
  );
}
