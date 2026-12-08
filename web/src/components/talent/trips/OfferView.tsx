"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";

import { TermsSummary } from "@/components/agreements/TermsSummary";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Chip } from "@/components/ui/StatusChip";
import { FormError, TextArea, TextField } from "@/components/ui/fields";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";
import { OFFER_STATUS_LABELS, TERM_LABELS } from "@/lib/agreements/terms";
import { api, unwrap } from "@/lib/api/client";
import { describeError } from "@/lib/api/errors";
import { notify } from "@/lib/api/events";
import type { Offer, OfferThread } from "@/lib/api/types";
import { formatDate } from "@/lib/format";
import { useLoad } from "@/lib/hooks/useLoad";
import { DELIVERABLE_LABELS } from "@/lib/vendor/labels";

import {
  counterChanges,
  counterDraft,
  currentOffer,
  DEFAULT_COUNTERABLE,
  offerHeading,
  RELIABILITY_LEVELS,
  type CounterDraft,
} from "./trips";

/**
 * The host's offer on one application: its terms, and accepting (which books the place
 * and draws up the agreement), asking once for a change, or declining.
 */
export function OfferView() {
  const { applicationId } = useParams<{ applicationId: string }>();
  const router = useRouter();
  const { state, reload, setData } = useLoad(
    () =>
      unwrap(
        api.GET("/api/v1/applications/{application_id}/offers/", {
          params: { path: { application_id: applicationId } },
        }),
      ),
    applicationId,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [countering, setCountering] = useState(false);
  const [declining, setDeclining] = useState(false);
  const back = `/talent/applications/${applicationId}`;

  if (state.status === "loading") return <LoadingState label="Loading the offer…" />;
  if (state.status === "error") {
    return (
      <div className="page">
        <ErrorState
          title="We couldn't load the offer"
          description={describeError(state.error)}
          retry={() => void reload()}
          action={{ label: "Your application", href: back }}
        />
      </div>
    );
  }

  const thread = state.data;
  const offer = currentOffer(thread);
  if (!offer) {
    return (
      <div className="page">
        <EmptyState
          title="No offer yet"
          description="When the host makes you an offer, you'll see it here."
          action={{ label: "Your application", href: back }}
        />
      </div>
    );
  }

  async function accept(target: Offer) {
    setBusy(true);
    setError("");
    try {
      const accepted = await unwrap(
        api.POST("/api/v1/offers/{offer_id}/accept/", {
          params: { path: { offer_id: target.id } },
        }),
      );
      notify("Accepted. The place is yours once you both sign.");
      const agreement = await unwrap(
        api.GET("/api/v1/bookings/{booking_id}/agreement/", {
          params: { path: { booking_id: accepted.booking } },
        }),
      ).catch(() => null);
      router.push(agreement ? `/talent/trips/${agreement.id}` : "/talent/trips");
    } catch (err) {
      setError(describeError(err));
      void reload();
    } finally {
      setBusy(false);
    }
  }

  const updated = (next: OfferThread) => setData(() => next);
  const expires = thread.offer_expires_at;

  return (
    <div className="page page--narrow">
      <header className="page__header">
        <Link href={back} className="back-link">
          Your application
        </Link>
        <div className="page__title-row">
          <h1 className="page__title">{offerHeading(offer)}</h1>
          <Chip tone={offer.status === "open" ? "pending" : "neutral"}>
            {OFFER_STATUS_LABELS[offer.status]}
          </Chip>
        </div>
        <p className="page__lead">
          Host reliability {thread.host_reliability.score}/100 ·{" "}
          {RELIABILITY_LEVELS[thread.host_reliability.level] ?? "New"}
        </p>
      </header>

      <div className="stack">
        {offer.status === "held" ? (
          <p className="note">
            Every place on this gig is taken for now. If one opens up before the stay, this offer
            opens again and we&apos;ll tell you.
            {expires ? ` It lapses on ${formatDate(expires)}.` : ""}
          </p>
        ) : null}
        {offer.status === "open" && expires ? (
          <p className="field__hint">Answer by {formatDate(expires)}.</p>
        ) : null}

        <section className="panel stack-sm" aria-labelledby="offer-terms">
          <h2 id="offer-terms" className="panel__title">
            The terms
          </h2>
          {offer.message ? (
            <blockquote className="trip-quote">
              <p>{offer.message}</p>
              <footer>{offer.mine ? "Your message" : "From the host"}</footer>
            </blockquote>
          ) : null}
          <TermsSummary terms={offer.terms} changed={offer.changed_fields} />
        </section>

        <FormError message={error} />

        {thread.your_turn ? (
          countering ? (
            <CounterForm
              offer={offer}
              counterable={thread.counterable}
              onCancel={() => setCountering(false)}
              onSent={(next) => {
                setCountering(false);
                notify("Change sent. The host will answer.");
                updated(next);
              }}
            />
          ) : (
            <div className="stack-sm">
              <div className="actions-row actions-row--start">
                <Button busy={busy} onClick={() => void accept(offer)}>
                  Accept and book
                </Button>
                {thread.can_counter ? (
                  <Button variant="secondary" disabled={busy} onClick={() => setCountering(true)}>
                    Ask for a change
                  </Button>
                ) : null}
                <Button variant="ghost" disabled={busy} onClick={() => setDeclining(true)}>
                  Decline
                </Button>
              </div>
              {!thread.can_counter && offer.final ? (
                <p className="field__hint">
                  This is the final offer: you can accept or decline it.
                </p>
              ) : null}
            </div>
          )
        ) : offer.status === "open" && offer.mine ? (
          <p className="note">
            You asked for a change. The host will accept it or send back their original offer.
          </p>
        ) : offer.status === "accepted" ? (
          <div className="actions-row actions-row--start">
            <Link className="button button--primary" href="/talent/trips">
              Go to your trips
            </Link>
          </div>
        ) : null}

        <p className="field__hint">
          Accepting draws up an agreement you both sign; the place is yours once you both have. Its
          legal text is a placeholder still to be reviewed by a lawyer.
        </p>

        {thread.offers.length > 1 ? <OfferHistory offers={thread.offers} /> : null}
      </div>

      {declining ? (
        <DeclineDialog
          offer={offer}
          onClose={() => setDeclining(false)}
          onDeclined={(next) => {
            setDeclining(false);
            notify("Offer declined.");
            updated(next);
          }}
        />
      ) : null}
    </div>
  );
}

function OfferHistory({ offers }: { offers: readonly Offer[] }) {
  return (
    <details className="panel trip-details">
      <summary>Earlier in this thread</summary>
      <ol className="trip-history">
        {offers.map((o) => (
          <li key={o.id}>
            <strong>
              {o.mine ? "You" : "Host"}, {formatDate(o.created_at)}
            </strong>{" "}
            · {o.revision === 1 ? "Offer" : o.mine ? "Change asked for" : "Revised offer"} ·{" "}
            {OFFER_STATUS_LABELS[o.status]}
            {o.changed_fields.length ? (
              <span className="field__hint">
                {" "}
                (changed: {o.changed_fields.map((f) => TERM_LABELS[f] ?? f).join(", ")})
              </span>
            ) : null}
          </li>
        ))}
      </ol>
    </details>
  );
}

function DeclineDialog({
  offer,
  onClose,
  onDeclined,
}: {
  offer: Offer;
  onClose: () => void;
  onDeclined: (thread: OfferThread) => void;
}) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function decline() {
    setBusy(true);
    setError("");
    try {
      onDeclined(
        await unwrap(
          api.POST("/api/v1/offers/{offer_id}/decline/", {
            params: { path: { offer_id: offer.id } },
            body: { reason: reason.trim() },
          }),
        ),
      );
    } catch (err) {
      setError(describeError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      title="Decline this offer?"
      description="This ends your application for this gig."
      onClose={onClose}
      footer={
        <div className="actions-row">
          <Button variant="ghost" disabled={busy} onClick={onClose}>
            Keep it
          </Button>
          <Button busy={busy} onClick={() => void decline()}>
            Decline
          </Button>
        </div>
      }
    >
      <div className="stack-sm">
        <TextArea
          label="Tell the host why"
          optional
          maxLength={500}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
        <FormError message={error} />
      </div>
    </Dialog>
  );
}

/** The one change a talent may ask for: dates, hours, stipend and deliverables. */
function CounterForm({
  offer,
  counterable,
  onCancel,
  onSent,
}: {
  offer: Offer;
  counterable: readonly string[];
  onCancel: () => void;
  onSent: (thread: OfferThread) => void;
}) {
  const base = offer.terms;
  const [draft, setDraft] = useState<CounterDraft>(() => counterDraft(base));
  // Number fields as typed, so a half-typed value isn't corrected under the cursor.
  const [counts, setCounts] = useState(() => ({
    hours: String(base.hours_per_day),
    days: String(base.days_per_week),
    quantities: draft.deliverables.map((d) => String(d.quantity)),
  }));
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const allowed: readonly string[] = counterable.length ? counterable : DEFAULT_COUNTERABLE;
  const can = (field: string) => allowed.includes(field);
  const set = <K extends keyof CounterDraft>(key: K, value: CounterDraft[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));
  const hoursError = wholeNumberError(counts.hours, 1, 6);
  const daysError = wholeNumberError(counts.days, 1, 6);
  const quantityErrors = counts.quantities.map((q) => wholeNumberError(q, 1, 50));
  const stipendError =
    draft.stipend_amount != null && !(Number(draft.stipend_amount) > 0)
      ? "Enter an amount in rupees."
      : undefined;
  const badDates = draft.end_date <= draft.start_date;
  const invalid =
    badDates || !!hoursError || !!daysError || !!stipendError || quantityErrors.some(Boolean);
  const changes = counterChanges(base, {
    ...draft,
    hours_per_day: Number(counts.hours),
    days_per_week: Number(counts.days),
    deliverables: draft.deliverables.map((d, i) => ({
      ...d,
      quantity: Number(counts.quantities[i]),
    })),
  });
  const nothing = Object.keys(changes).length === 0;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (nothing || invalid) return;
    setBusy(true);
    setError("");
    try {
      onSent(
        await unwrap(
          api.POST("/api/v1/offers/{offer_id}/counter/", {
            params: { path: { offer_id: offer.id } },
            body: { changes, message: message.trim() },
          }),
        ),
      );
    } catch (err) {
      setError(describeError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="panel stack-sm"
      aria-labelledby="counter-title"
      onSubmit={(e) => void submit(e)}
      noValidate
    >
      <h2 id="counter-title" className="panel__title">
        Ask for a change
      </h2>
      <p className="field__hint">
        You can ask once. The host accepts your change (which books you) or sends back their
        original offer.
      </p>
      <div className="form-grid form-grid--two">
        {can("start_date") ? (
          <TextField
            label="Arrive"
            type="date"
            value={draft.start_date}
            onChange={(e) => set("start_date", e.target.value)}
          />
        ) : null}
        {can("end_date") ? (
          <TextField
            label="Leave"
            type="date"
            value={draft.end_date}
            min={draft.start_date}
            error={badDates ? "Leave after you arrive." : undefined}
            onChange={(e) => set("end_date", e.target.value)}
          />
        ) : null}
        {can("hours_per_day") ? (
          <TextField
            label="Hours a day"
            type="number"
            inputMode="numeric"
            min={1}
            max={6}
            value={counts.hours}
            error={hoursError}
            onChange={(e) => setCounts((c) => ({ ...c, hours: e.target.value }))}
          />
        ) : null}
        {can("days_per_week") ? (
          <TextField
            label="Days a week"
            type="number"
            inputMode="numeric"
            min={1}
            max={6}
            value={counts.days}
            error={daysError}
            onChange={(e) => setCounts((c) => ({ ...c, days: e.target.value }))}
          />
        ) : null}
        {can("stipend_amount") && base.stipend_amount != null ? (
          <TextField
            label="Stipend (₹)"
            type="number"
            inputMode="decimal"
            min={1}
            value={draft.stipend_amount ?? ""}
            error={stipendError}
            onChange={(e) => set("stipend_amount", e.target.value)}
          />
        ) : null}
        {can("deliverables")
          ? draft.deliverables.map((d, index) => (
              <TextField
                key={`${d.type}-${index}`}
                label={`${DELIVERABLE_LABELS[d.type] ?? d.type}: how many`}
                type="number"
                inputMode="numeric"
                min={1}
                max={50}
                value={counts.quantities[index] ?? ""}
                error={quantityErrors[index]}
                onChange={(e) =>
                  setCounts((c) => ({
                    ...c,
                    quantities: c.quantities.map((q, i) => (i === index ? e.target.value : q)),
                  }))
                }
              />
            ))
          : null}
      </div>
      <TextArea
        label="Message to the host"
        optional
        maxLength={1000}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
      />
      <FormError message={error} />
      <div className="actions-row actions-row--start">
        <Button type="submit" busy={busy} disabled={nothing || invalid}>
          Send my change
        </Button>
        <Button variant="ghost" disabled={busy} onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

/** Why a typed count isn't a whole number from min to max, or undefined when it is. */
function wholeNumberError(value: string, min: number, max: number): string | undefined {
  const n = Number(value);
  return value.trim() !== "" && Number.isInteger(n) && n >= min && n <= max
    ? undefined
    : `Enter a whole number from ${min} to ${max}.`;
}
