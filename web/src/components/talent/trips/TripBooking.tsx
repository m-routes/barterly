"use client";

import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/StatusChip";
import { FormError, TextArea } from "@/components/ui/fields";
import { api, unwrap } from "@/lib/api/client";
import { describeError } from "@/lib/api/errors";
import type { Agreement, CancellationReason, Terms } from "@/lib/api/types";
import { formatDate } from "@/lib/format";
import { useLoad } from "@/lib/hooks/useLoad";

import {
  BOOKING_STATUS,
  CANCEL_EFFECT_TEXT,
  CANCELLABLE,
  cancelCounts,
  days,
  UNLOCKED,
} from "./trips";

/**
 * The booking behind a talent's agreement: its status and dates, what both signing
 * unlocks (the exact address, directions and the host's phone), and cancelling before
 * check-in.
 */
export function TripBooking({
  agreement,
  terms,
  onCancelled,
}: {
  agreement: Agreement;
  /** The terms in force (or waiting to be signed), for the dates. */
  terms: Terms | undefined;
  onCancelled: () => void;
}) {
  const status = agreement.booking_status;
  const { label, tone } = BOOKING_STATUS[status];
  return (
    <section className="panel stack-sm" aria-labelledby="booking-title">
      <div className="panel__header panel__header--row">
        <h2 id="booking-title" className="panel__title">
          Your booking
        </h2>
        <Chip tone={tone}>{label}</Chip>
      </div>
      {terms ? (
        <p>
          {formatDate(terms.start_date)} to {formatDate(terms.end_date)}
        </p>
      ) : null}
      {status === "signing" ? (
        <p className="field__hint">
          The place is yours, and the exact address and host&apos;s phone are shared, once you both
          sign.
        </p>
      ) : null}
      {UNLOCKED.includes(status) ? <HostDetails bookingId={agreement.booking} /> : null}
      {CANCELLABLE.includes(status) ? (
        <CancelBooking bookingId={agreement.booking} onCancelled={onCancelled} />
      ) : null}
    </section>
  );
}

function HostDetails({ bookingId }: { bookingId: string }) {
  const { state } = useLoad(
    () =>
      unwrap(
        api.GET("/api/v1/bookings/{booking_id}/details/", {
          params: { path: { booking_id: bookingId } },
        }),
      ),
    bookingId,
  );
  if (state.status === "loading") return <p className="field__hint">Loading the address…</p>;
  if (state.status === "error") return <FormError message={describeError(state.error)} />;
  const { host, place } = state.data;
  const address = place
    ? [place.address, place.city, place.state, place.pincode].filter(Boolean).join(", ")
    : "";
  return (
    <dl className="summary">
      {place ? (
        <div>
          <dt>Where</dt>
          <dd>
            <strong>{place.name}</strong>
            <br />
            {address}
            {place.directions ? (
              <>
                <br />
                <span className="field__hint">How to find it: {place.directions}</span>
              </>
            ) : null}
            {place.maps_url ? (
              <>
                <br />
                <a href={place.maps_url} target="_blank" rel="noopener noreferrer">
                  Directions in Google Maps
                </a>
              </>
            ) : null}
          </dd>
        </div>
      ) : null}
      <div>
        <dt>Host</dt>
        <dd>
          {host.name}, <a href={`tel:${host.phone}`}>{host.phone}</a>
        </dd>
      </div>
    </dl>
  );
}

function CancelBooking({ bookingId, onCancelled }: { bookingId: string; onCancelled: () => void }) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <div className="actions-row actions-row--start">
        <Button variant="ghost" onClick={() => setOpen(true)}>
          Cancel this booking
        </Button>
      </div>
    );
  }
  return (
    <CancelForm bookingId={bookingId} onClose={() => setOpen(false)} onCancelled={onCancelled} />
  );
}

/** A reason from the list, after seeing what the agreement's policy makes of cancelling now. */
function CancelForm({
  bookingId,
  onClose,
  onCancelled,
}: {
  bookingId: string;
  onClose: () => void;
  onCancelled: () => void;
}) {
  const path = { params: { path: { booking_id: bookingId } } };
  const { state } = useLoad(
    () => unwrap(api.GET("/api/v1/bookings/{booking_id}/cancel/", path)),
    bookingId,
  );
  const [reason, setReason] = useState<CancellationReason | "">("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (state.status === "loading") return <p className="field__hint">Checking the policy…</p>;
  if (state.status === "error") return <FormError message={describeError(state.error)} />;
  const preview = state.data;
  const needsNote = reason === "other" && !note.trim();

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!reason || needsNote) return;
    setBusy(true);
    setError("");
    try {
      await unwrap(
        api.POST("/api/v1/bookings/{booking_id}/cancel/", {
          ...path,
          body: { reason, note: note.trim() },
        }),
      );
      onCancelled();
    } catch (err) {
      setError(describeError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="stack-sm trip-cancel"
      aria-labelledby="cancel-title"
      onSubmit={(e) => void submit(e)}
      noValidate
    >
      <h3 id="cancel-title" className="panel__title">
        Cancel this booking
      </h3>
      <p className={cancelCounts(preview.effect) ? "note note--warning" : "field__hint"}>
        {CANCEL_EFFECT_TEXT[preview.effect]}
      </p>
      {preview.notice_days != null ? (
        <p className="field__hint">
          The agreement asks for {days(preview.notice_days)}&apos; notice; the stay starts in{" "}
          {days(preview.days_before_start)}.
        </p>
      ) : null}
      <fieldset className="checkbox-group">
        <legend className="field__label">Why are you cancelling?</legend>
        {preview.reasons.map((r) => (
          <label key={r.code} className="checkbox">
            <input
              type="radio"
              name="cancel-reason"
              value={r.code}
              checked={reason === r.code}
              onChange={() => setReason(r.code)}
            />
            <span>{r.label}</span>
          </label>
        ))}
      </fieldset>
      <TextArea
        label={reason === "other" ? "Say a little about why" : "More about why"}
        optional={reason !== "other"}
        maxLength={1000}
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
      <FormError message={error} />
      <div className="actions-row actions-row--start">
        <Button type="submit" busy={busy} disabled={!reason || needsNote}>
          Cancel the booking
        </Button>
        <Button variant="ghost" disabled={busy} onClick={onClose}>
          Keep it
        </Button>
      </div>
    </form>
  );
}
