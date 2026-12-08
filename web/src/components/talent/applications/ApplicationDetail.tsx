"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { FormError, TextArea } from "@/components/ui/fields";
import { ErrorState, LoadingState } from "@/components/ui/states";
import { shortDate } from "@/components/talent/discover/gig";
import { api, unwrap } from "@/lib/api/client";
import { describeError } from "@/lib/api/errors";
import { notify } from "@/lib/api/events";
import type { components } from "@/lib/api/schema";
import type { ApplicationStatus } from "@/lib/api/types";
import { formatDate } from "@/lib/format";
import { useLoad } from "@/lib/hooks/useLoad";

import { ACTIVE_STATUSES, TALENT_STATUS_LABELS, TalentStatusChip, nextStep } from "./status";

type Interview = components["schemas"]["Interview"];

function formatWhen(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? iso
    : date.toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        hour: "numeric",
        minute: "2-digit",
        timeZone: "Asia/Kolkata",
      });
}

/** Answers come back as [{question, answer}], or plain strings from older applications. */
function readAnswers(answers: unknown): { question: string; answer: string }[] {
  if (!Array.isArray(answers)) return [];
  return answers.flatMap((a: unknown) => {
    if (typeof a === "string") return [{ question: "", answer: a }];
    if (typeof a === "object" && a !== null) {
      const { question, answer } = a as { question?: unknown; answer?: unknown };
      return [{ question: String(question ?? ""), answer: String(answer ?? "") }];
    }
    return [];
  });
}

function InterviewPanel({
  applicationId,
  interview,
  onChange,
}: {
  applicationId: string;
  interview: Interview;
  onChange: (interview: Interview) => void;
}) {
  const [slot, setSlot] = useState<number>();
  const [busy, setBusy] = useState<"pick" | "ask">();
  const [error, setError] = useState<string>();
  const [asking, setAsking] = useState(false);
  const [note, setNote] = useState("");
  const path = { params: { path: { application_id: applicationId } } };

  async function pick() {
    if (slot === undefined) {
      setError("Pick one of the times first.");
      return;
    }
    setBusy("pick");
    setError(undefined);
    try {
      const updated = await unwrap(
        api.POST("/api/v1/applications/{application_id}/interview/pick/", {
          ...path,
          body: { slot_id: slot },
        }),
      );
      onChange(updated);
      notify("Interview booked.");
    } catch (e) {
      setError(describeError(e));
    } finally {
      setBusy(undefined);
    }
  }

  async function askForTimes() {
    setBusy("ask");
    setError(undefined);
    try {
      const updated = await unwrap(
        api.POST("/api/v1/applications/{application_id}/interview/new-times/", {
          ...path,
          body: { note: note.trim() },
        }),
      );
      setAsking(false);
      onChange(updated);
      notify("Asked the host for other times.");
    } catch (e) {
      setError(describeError(e));
    } finally {
      setBusy(undefined);
    }
  }

  if (interview.status === "cancelled") return null;
  return (
    <section className="panel stack-sm" aria-labelledby="interview-title">
      <h2 id="interview-title" className="panel__title">
        Interview
      </h2>
      {interview.note ? <p className="prewrap">“{interview.note}”</p> : null}
      {interview.status === "proposed" ? (
        <>
          <fieldset className="slot-list">
            <legend>Pick a time that works (India time)</legend>
            {interview.slots.map((s) => (
              <label key={s.id} className="slot-option">
                <input
                  type="radio"
                  name="interview-slot"
                  value={s.id}
                  checked={slot === s.id}
                  onChange={() => setSlot(s.id)}
                />
                <span>
                  {s.starts_at_ist || formatWhen(s.starts_at)}
                  <span className="field__hint"> · {interview.duration_minutes} minutes</span>
                </span>
              </label>
            ))}
          </fieldset>
          <FormError message={error} />
          <div className="application-actions">
            <Button busy={busy === "pick"} busyLabel="Booking…" onClick={() => void pick()}>
              Book this time
            </Button>
            <Button variant="secondary" disabled={!!busy} onClick={() => setAsking(true)}>
              None of these work
            </Button>
          </div>
        </>
      ) : null}
      {interview.status === "scheduled" ? (
        <>
          <p>
            <strong>{interview.starts_at_ist || formatWhen(interview.starts_at ?? "")}</strong> ·{" "}
            {interview.duration_minutes} minutes
          </p>
          {interview.video_link ? (
            <a
              className="button button--primary"
              href={interview.video_link}
              target="_blank"
              rel="noopener noreferrer"
            >
              Join the call
            </a>
          ) : null}
        </>
      ) : null}
      {interview.status === "new_times_requested" ? (
        <p>You asked for other times. The host will send new ones.</p>
      ) : null}
      {asking ? (
        <Dialog
          title="Ask for other times?"
          description="The host will see your note and send new times."
          onClose={() => setAsking(false)}
          footer={
            <>
              <Button variant="ghost" onClick={() => setAsking(false)}>
                Cancel
              </Button>
              <Button busy={busy === "ask"} busyLabel="Asking…" onClick={() => void askForTimes()}>
                Ask the host
              </Button>
            </>
          }
        >
          <TextArea
            label="When suits you"
            optional
            rows={3}
            maxLength={500}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <FormError message={error} />
        </Dialog>
      ) : null}
    </section>
  );
}

function WithdrawButton({
  applicationId,
  onWithdrawn,
}: {
  applicationId: string;
  onWithdrawn: (status: ApplicationStatus) => void;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function withdraw() {
    setBusy(true);
    setError(undefined);
    try {
      const updated = await unwrap(
        api.POST("/api/v1/applications/{application_id}/withdraw/", {
          params: { path: { application_id: applicationId } },
          body: { reason: reason.trim() },
        }),
      );
      setOpen(false);
      onWithdrawn(updated.status);
      notify("Application withdrawn.");
    } catch (e) {
      setError(describeError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Withdraw application
      </Button>
      {open ? (
        <Dialog
          title="Withdraw your application?"
          description="The host will no longer see it. You can apply again later while the gig is open."
          onClose={() => setOpen(false)}
          footer={
            <>
              <Button variant="ghost" onClick={() => setOpen(false)}>
                Keep it
              </Button>
              <Button busy={busy} busyLabel="Withdrawing…" onClick={() => void withdraw()}>
                Withdraw
              </Button>
            </>
          }
        >
          <TextArea
            label="Why are you withdrawing?"
            optional
            rows={3}
            maxLength={500}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          <FormError message={error} />
        </Dialog>
      ) : null}
    </>
  );
}

/** One application: where it stands, the interview, the offer link, and withdrawing. */
export function ApplicationDetail() {
  const { applicationId } = useParams<{ applicationId: string }>();
  const { state, reload, setData } = useLoad(
    () =>
      unwrap(
        api.GET("/api/v1/applications/{application_id}/", {
          params: { path: { application_id: applicationId } },
        }),
      ),
    applicationId,
  );

  if (state.status === "loading") return <LoadingState label="Loading your application…" />;
  if (state.status === "error") {
    return (
      <div className="page">
        <ErrorState
          title="We couldn't open this application"
          description={describeError(state.error)}
          retry={() => void reload()}
          action={{ label: "All applications", href: "/talent/applications" }}
        />
      </div>
    );
  }

  const a = state.data;
  const answers = readAnswers(a.answers);
  return (
    <div className="page">
      <p>
        <Link href="/talent/applications">← All applications</Link>
      </p>
      <header className="page__header stack-sm">
        <span className="chip-row">
          <TalentStatusChip status={a.status} />
          <span className="card-list__meta">Applied {formatDate(a.applied_at)}</span>
        </span>
        <h1 className="page__title">{a.gig_title}</h1>
        <p className="page__lead">
          Your dates: {shortDate(a.proposed_start)} to {shortDate(a.proposed_end)} ·{" "}
          <Link href={`/talent/gigs/${a.gig}`}>See the gig</Link>
        </p>
      </header>

      <p className="note" role="status">
        {a.status_reason || nextStep(a.status, a.interview)}
      </p>

      {a.status === "offered" ? (
        <section className="panel offer-callout" aria-labelledby="offer-title">
          <div>
            <h2 id="offer-title" className="panel__title">
              The host made you an offer
            </h2>
            {a.offer_expires_at ? (
              <p className="gig-card__meta">Answer by {formatWhen(a.offer_expires_at)}.</p>
            ) : null}
          </div>
          <Link className="button button--primary" href={`/talent/applications/${a.id}/offer`}>
            See the offer
          </Link>
        </section>
      ) : null}

      {a.interview ? (
        <InterviewPanel
          applicationId={a.id}
          interview={a.interview}
          onChange={(interview) => setData((current) => ({ ...current, interview }))}
        />
      ) : null}

      <section className="panel stack-sm" aria-labelledby="sent-title">
        <h2 id="sent-title" className="panel__title">
          What you sent
        </h2>
        <p className="prewrap">{a.pitch}</p>
        {answers.length ? (
          <dl className="stack-sm">
            {answers.map((qa, i) => (
              <div key={i}>
                {qa.question ? <dt className="field__label">{qa.question}</dt> : null}
                <dd className="prewrap qa-answer">{qa.answer}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        {a.attachments.length ? (
          <ul className="attachment-list">
            {a.attachments.map((att) => (
              <li key={att.id}>
                {att.url ? (
                  <a
                    className="attachment-list__name"
                    href={att.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {att.title || att.kind}
                  </a>
                ) : (
                  <span className="attachment-list__name">{att.title || att.kind}</span>
                )}
                <span className="attachment-list__kind">{att.kind}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      {a.timeline.length ? (
        <section className="stack-sm" aria-labelledby="timeline-title">
          <h2 id="timeline-title" className="panel__title">
            History
          </h2>
          <ol className="timeline">
            {a.timeline.map((t, i) => (
              <li key={i}>
                <strong>{TALENT_STATUS_LABELS[t.status as ApplicationStatus] ?? t.status}</strong>
                <time dateTime={t.at}>{formatWhen(t.at)}</time>
                {t.reason ? <span>{t.reason}</span> : null}
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {ACTIVE_STATUSES.has(a.status) ? (
        <div>
          <WithdrawButton
            applicationId={a.id}
            onWithdrawn={(status) => setData((current) => ({ ...current, status }))}
          />
        </div>
      ) : null}
    </div>
  );
}
