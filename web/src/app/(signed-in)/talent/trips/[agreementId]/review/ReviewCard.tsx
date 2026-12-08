"use client";

import { useId, useState } from "react";

import { Button } from "@/components/ui/Button";
import { FormError, TextArea } from "@/components/ui/fields";
import { api, unwrap } from "@/lib/api/client";
import { describeError } from "@/lib/api/errors";
import type { components } from "@/lib/api/schema";
import { formatDate } from "@/lib/format";

import { Stars } from "./StarRating";

type Review = components["schemas"]["StayReview"];

function ReplyForm({ reviewId, onDone }: { reviewId: string; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!open) {
    return (
      <div>
        <Button variant="secondary" onClick={() => setOpen(true)}>
          Reply
        </Button>
      </div>
    );
  }

  const post = async () => {
    if (!text.trim()) {
      setError("Write your reply first.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await unwrap(
        api.POST("/api/v1/reviews/{review_id}/reply/", {
          params: { path: { review_id: reviewId } },
          body: { text: text.trim() },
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
      className="stack"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void post();
      }}
    >
      <TextArea
        label="Your reply"
        hint="You can reply once, and it can't be changed after."
        rows={3}
        maxLength={1000}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <FormError message={error} />
      <div className="review-card__actions">
        <Button type="submit" busy={busy} busyLabel="Posting…">
          Post reply
        </Button>
        <Button variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

/** One review: stars, category scores, the text, and its reply (or a way to reply). */
export function ReviewCard({
  review,
  heading,
  canReply = false,
  onReplied,
  children,
}: {
  review: Review;
  heading: string;
  canReply?: boolean;
  onReplied?: () => void;
  /** A note under the review, such as why it isn't published yet. */
  children?: React.ReactNode;
}) {
  const id = useId();
  return (
    <article className="panel stack review-card" aria-labelledby={id}>
      <h2 className="panel__title" id={id}>
        {heading}
      </h2>
      <p className="review-card__rating">
        <Stars rating={review.rating} />
        {review.published_at ? (
          <span className="field__hint"> · {formatDate(review.published_at)}</span>
        ) : null}
      </p>
      {review.categories.length ? (
        <dl className="review-card__scores">
          {review.categories.map((c) => (
            <div key={c.key}>
              <dt>{c.label}</dt>
              <dd>{c.score}/5</dd>
            </div>
          ))}
        </dl>
      ) : null}
      <p className="prewrap">{review.text}</p>
      {children}
      {review.reply ? (
        <div className="review-card__reply">
          <p className="review-card__reply-label">Reply</p>
          <p className="prewrap">{review.reply.text}</p>
        </div>
      ) : canReply && review.status === "published" ? (
        <ReplyForm reviewId={review.id} onDone={() => onReplied?.()} />
      ) : null}
    </article>
  );
}
