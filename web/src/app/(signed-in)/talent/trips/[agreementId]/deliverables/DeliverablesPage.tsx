"use client";

import { useParams } from "next/navigation";
import { useId, useState } from "react";

import {
  loadDeliverables,
  reportStats,
  submitDeliverable,
  type Deliverable,
  type Trip,
} from "@/components/talent/attendance/api";
import {
  DELIVERABLE_STATUS,
  PLATFORMS,
  count,
  dayLabel,
  disclosureConfirmLabel,
  disclosureHint,
  parseCount,
} from "@/components/talent/attendance/format";
import { TripFrame } from "@/components/talent/attendance/TripFrame";
import {
  ACCEPT,
  deliverableFileProblem,
  uploadDeliverableFile,
} from "@/components/talent/attendance/upload";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { FormError, TextArea, TextField } from "@/components/ui/fields";
import { Chip } from "@/components/ui/StatusChip";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";
import { USAGE_SCOPE_LABELS } from "@/lib/agreements/terms";
import { describeError } from "@/lib/api/errors";
import { notify } from "@/lib/api/events";
import { formatDate } from "@/lib/format";
import { useLoad } from "@/lib/hooks/useLoad";

/**
 * What the talent owes for a barter or hybrid stay (mobile deliverables_screen.dart):
 * each deliverable, its brief and status, handing it in (a post link or files, with
 * the collaboration label confirmed), and adding the post's numbers by hand.
 */
export function DeliverablesPage() {
  const { agreementId } = useParams<{ agreementId: string }>();
  return (
    <TripFrame agreementId={agreementId} title="Deliverables">
      {(trip) => <DeliverablesView trip={trip} />}
    </TripFrame>
  );
}

type Open = { kind: "submit" | "stats"; item: Deliverable } | null;

export function DeliverablesView({ trip }: { trip: Trip }) {
  const { state, reload, setData } = useLoad(
    () => loadDeliverables(trip.bookingId),
    trip.bookingId,
  );
  const [open, setOpen] = useState<Open>(null);

  if (state.status === "loading") return <LoadingState label="Loading your deliverables…" />;
  if (state.status === "error") {
    return (
      <ErrorState
        title="We couldn't load your deliverables"
        description={describeError(state.error)}
        retry={() => void reload()}
      />
    );
  }
  if (state.data.length === 0) {
    return (
      <EmptyState
        title="Nothing to hand in yet"
        description="Deliverables appear once you've checked in."
      />
    );
  }
  return (
    <>
      <ul className="deliverable-list" aria-label="Deliverables">
        {state.data.map((item) => (
          <li key={item.id}>
            <DeliverableCard
              item={item}
              onSubmit={() => setOpen({ kind: "submit", item })}
              onStats={() => setOpen({ kind: "stats", item })}
            />
          </li>
        ))}
      </ul>
      {open?.kind === "submit" ? (
        <SubmitDialog
          item={open.item}
          onClose={() => setOpen(null)}
          onDone={(updated) => {
            setOpen(null);
            setData((items) => items.map((i) => (i.id === updated.id ? updated : i)));
            notify("Handed in. Your host has been told.");
          }}
        />
      ) : null}
      {open?.kind === "stats" ? (
        <StatsDialog
          item={open.item}
          onClose={() => setOpen(null)}
          onDone={() => {
            setOpen(null);
            notify("Numbers saved.");
            void reload();
          }}
        />
      ) : null}
    </>
  );
}

const canSubmit = (item: Deliverable) => item.status !== "approved";
const canReportStats = (item: Deliverable) =>
  item.status === "submitted" || item.status === "approved";

function DeliverableCard({
  item,
  onSubmit,
  onStats,
}: {
  item: Deliverable;
  onSubmit: () => void;
  onStats: () => void;
}) {
  const titleId = useId();
  const status = DELIVERABLE_STATUS[item.status];
  const latest = item.latest_submission;
  const where = PLATFORMS[item.platform];
  return (
    <article className="panel deliverable" aria-labelledby={titleId}>
      <header className="deliverable__header">
        <h2 id={titleId} className="panel__title">
          {item.title}
        </h2>
        <Chip tone={status.tone}>{status.label}</Chip>
      </header>

      <div className="stack-xs">
        <h3 className="deliverable__label">Brief</h3>
        <p>
          {[where ? `Post on ${where}` : null, `due ${dayLabel(item.due_date)}`]
            .filter(Boolean)
            .join(", ")}
        </p>
        {item.notes ? <p className="deliverable__quote">“{item.notes}”</p> : null}
        {item.disclosure_required ? (
          <p className="deliverable__hint">{disclosureHint(item.platform)}</p>
        ) : null}
      </div>

      {item.status === "changes_requested" && latest?.review_note ? (
        <div className="deliverable__changes" role="note">
          <h3 className="deliverable__label">Changes asked for</h3>
          <p>Your host: {latest.review_note}</p>
          <p className="deliverable__hint">
            {item.change_rounds_left > 0
              ? `Your host can ask for changes ${item.change_rounds_left} more time${item.change_rounds_left === 1 ? "" : "s"}.`
              : "This is the last round of changes."}
          </p>
        </div>
      ) : null}

      {latest ? <LatestSubmission item={item} /> : null}

      {item.stats.length ? (
        <ul className="deliverable__stats" aria-label="Post numbers">
          {item.stats.map((s) => (
            <li key={`${s.source}-${s.captured_at}`}>
              {s.self_reported ? "Self-reported" : `From ${s.source}`}: {count(s.views)} views ·{" "}
              {count(s.likes)} likes · {count(s.comments)} comments
            </li>
          ))}
        </ul>
      ) : null}

      {item.usage_rights ? (
        <p className="deliverable__hint">
          Your host may use it on {USAGE_SCOPE_LABELS[item.usage_rights.scope].toLowerCase()}
          {item.usable_until ? ` until ${formatDate(item.usable_until)}` : ""}
          {item.usage_rights.credit_required ? ", crediting you" : ""}.
        </p>
      ) : null}

      {canSubmit(item) || canReportStats(item) ? (
        <div className="deliverable__actions">
          {canSubmit(item) ? (
            <Button
              onClick={onSubmit}
              aria-label={`${item.status === "pending" ? "Hand in" : "Hand in again"}: ${item.title}`}
            >
              {item.status === "pending" ? "Hand in" : "Hand in again"}
            </Button>
          ) : null}
          {canReportStats(item) ? (
            <Button
              variant="secondary"
              onClick={onStats}
              aria-label={`Add your numbers: ${item.title}`}
            >
              Add your numbers
            </Button>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

/** What was handed in last, and whether the collaboration label was seen on the post. */
function LatestSubmission({ item }: { item: Deliverable }) {
  const latest = item.latest_submission!;
  const parts = [
    latest.post_url ? "a post link" : null,
    latest.files.length
      ? `${latest.files.length} file${latest.files.length === 1 ? "" : "s"}`
      : null,
  ].filter(Boolean);
  return (
    <div className="stack-xs">
      <h3 className="deliverable__label">You handed in</h3>
      <p>
        Version {latest.version}, {dayLabel(latest.submitted_at.slice(0, 10))}
        {parts.length ? `: ${parts.join(" and ")}` : ""}.
      </p>
      {latest.post_url ? (
        <p className="deliverable__link">
          <a href={latest.post_url} target="_blank" rel="noopener noreferrer">
            Open the post<span className="visually-hidden"> (opens in a new tab)</span>
          </a>
        </p>
      ) : null}
      {item.disclosure_required && latest.post_url ? (
        <DisclosureCheck detected={latest.disclosure_detected} platform={item.platform} />
      ) : null}
    </div>
  );
}

/** The automatic check of the post's caption for the collaboration label. */
export function DisclosureCheck({
  detected,
  platform,
}: {
  detected: boolean | null;
  platform: string;
}) {
  if (detected === true) {
    return (
      <p className="disclosure disclosure--ok">
        <span aria-hidden="true">✓ </span>We found the collaboration label on your post.
      </p>
    );
  }
  if (detected === false) {
    return (
      <p className="disclosure disclosure--missing" role="note">
        <span aria-hidden="true">! </span>We couldn&apos;t see the collaboration label on your post.{" "}
        {disclosureHint(platform)} Then hand it in again.
      </p>
    );
  }
  return null;
}

function isUrl(text: string): boolean {
  try {
    const url = new URL(text);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

type Added = { id: string; name: string };

export function SubmitDialog({
  item,
  onClose,
  onDone,
}: {
  item: Deliverable;
  onClose: () => void;
  onDone: (updated: Deliverable) => void;
}) {
  const [link, setLink] = useState(item.latest_submission?.post_url ?? "");
  const [note, setNote] = useState("");
  const [files, setFiles] = useState<Added[]>([]);
  const [matchesBrief, setMatchesBrief] = useState(false);
  const [isPublic, setIsPublic] = useState(false);
  const [labelled, setLabelled] = useState(false);
  const [uploading, setUploading] = useState(0);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | undefined>();

  const trimmed = link.trim();
  const hasLink = trimmed.length > 0;
  const linkError =
    hasLink && !isUrl(trimmed) ? "Paste the full link, starting https://" : undefined;
  const ready =
    (hasLink || files.length > 0) &&
    !linkError &&
    matchesBrief &&
    (!hasLink || isPublic) &&
    (!item.disclosure_required || labelled) &&
    uploading === 0;

  async function addFiles(list: FileList | null) {
    const picked = [...(list ?? [])];
    if (!picked.length) return;
    setError(undefined);
    const problem = picked.map(deliverableFileProblem).find(Boolean);
    if (problem) {
      setError(problem);
      return;
    }
    setUploading((n) => n + picked.length);
    for (const file of picked) {
      try {
        const id = await uploadDeliverableFile(file);
        setFiles((current) => [...current, { id, name: file.name }]);
      } catch (e) {
        setError(describeError(e));
      } finally {
        setUploading((n) => n - 1);
      }
    }
  }

  async function send() {
    setSending(true);
    setError(undefined);
    try {
      const updated = await submitDeliverable(item.id, {
        post_url: trimmed,
        file_ids: files.map((f) => f.id),
        note: note.trim(),
        disclosure_confirmed: labelled,
      });
      onDone(updated);
    } catch (e) {
      setError(describeError(e));
      setSending(false);
    }
  }

  return (
    <Dialog
      title={`Hand in: ${item.title}`}
      variant="drawer"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={() => void send()}
            disabled={!ready}
            busy={sending}
            busyLabel="Handing in…"
          >
            Hand in
          </Button>
        </>
      }
    >
      <div className="stack-sm">
        <TextField
          label="The post's link"
          type="url"
          inputMode="url"
          autoComplete="off"
          value={link}
          error={linkError}
          hint="Or add the photos or video below."
          onChange={(e) => setLink(e.target.value)}
        />
        <div className="deliverable-files">
          <label className="button button--secondary file-button">
            Add photos
            <input
              type="file"
              accept={ACCEPT.photo}
              multiple
              className="visually-hidden"
              onChange={(e) => {
                void addFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </label>
          <label className="button button--secondary file-button">
            Add a video
            <input
              type="file"
              accept={ACCEPT.video}
              className="visually-hidden"
              onChange={(e) => {
                void addFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </label>
        </div>
        {uploading > 0 ? (
          <p className="deliverable__hint" role="status">
            Uploading {uploading} file{uploading === 1 ? "" : "s"}…
          </p>
        ) : null}
        {files.length ? (
          <ul className="deliverable-files__list" aria-label="Files added">
            {files.map((f) => (
              <li key={f.id}>
                <span>{f.name}</span>
                <Button
                  variant="ghost"
                  aria-label={`Remove ${f.name}`}
                  onClick={() => setFiles((current) => current.filter((c) => c.id !== f.id))}
                >
                  Remove
                </Button>
              </li>
            ))}
          </ul>
        ) : null}
        <TextArea
          label="Note for your host"
          optional
          maxLength={500}
          rows={3}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
        <fieldset className="checkbox-group deliverable-checks">
          <legend className="deliverable__label">Before you hand it in</legend>
          <label className="checkbox checkbox--top">
            <input
              type="checkbox"
              checked={matchesBrief}
              onChange={(e) => setMatchesBrief(e.target.checked)}
            />
            <span>
              It matches the brief
              {item.notes ? <span className="deliverable__hint"> “{item.notes}”</span> : null}
            </span>
          </label>
          {hasLink ? (
            <label className="checkbox checkbox--top">
              <input
                type="checkbox"
                checked={isPublic}
                onChange={(e) => setIsPublic(e.target.checked)}
              />
              <span>The post is public and the link opens</span>
            </label>
          ) : null}
          {item.disclosure_required ? (
            <label className="checkbox checkbox--top">
              <input
                type="checkbox"
                checked={labelled}
                onChange={(e) => setLabelled(e.target.checked)}
              />
              <span>
                {disclosureConfirmLabel(item.platform)}
                <span className="deliverable__hint deliverable__hint--block">
                  Required by advertising rules (ASCI) for content made in return for a stay.
                </span>
              </span>
            </label>
          ) : null}
        </fieldset>
        <FormError message={error} />
      </div>
    </Dialog>
  );
}

export function StatsDialog({
  item,
  onClose,
  onDone,
}: {
  item: Deliverable;
  onClose: () => void;
  onDone: () => void;
}) {
  const [views, setViews] = useState("");
  const [likes, setLikes] = useState("");
  const [comments, setComments] = useState("");
  const [screenshot, setScreenshot] = useState<Added | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | undefined>();

  const numbers = {
    views: parseCount(views),
    likes: parseCount(likes),
    comments: parseCount(comments),
  };
  const anyNumber = Object.values(numbers).some((n) => n !== null);

  async function pick(list: FileList | null) {
    const file = list?.[0];
    if (!file) return;
    setError(undefined);
    if (!ACCEPT.photo.split(",").includes(file.type)) {
      setError(`${file.name}: use a JPEG, PNG or WebP screenshot.`);
      return;
    }
    setBusy(true);
    try {
      setScreenshot({ id: await uploadDeliverableFile(file), name: file.name });
    } catch (e) {
      setError(describeError(e));
    } finally {
      setBusy(false);
    }
  }

  async function send() {
    if (!screenshot) return;
    setBusy(true);
    setError(undefined);
    try {
      await reportStats(item.id, { screenshot_id: screenshot.id, ...numbers });
      onDone();
    } catch (e) {
      setError(describeError(e));
      setBusy(false);
    }
  }

  return (
    <Dialog
      title="Your post's numbers"
      description="Your host sees these as self-reported, with your screenshot."
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={() => void send()}
            disabled={!anyNumber || !screenshot || busy}
            busy={busy && !!screenshot}
            busyLabel="Saving…"
          >
            Save numbers
          </Button>
        </>
      }
    >
      <div className="stack-sm">
        <div className="form-grid stats-grid">
          <TextField
            label="Views"
            inputMode="numeric"
            value={views}
            onChange={(e) => setViews(e.target.value)}
          />
          <TextField
            label="Likes"
            inputMode="numeric"
            value={likes}
            onChange={(e) => setLikes(e.target.value)}
          />
          <TextField
            label="Comments"
            inputMode="numeric"
            value={comments}
            onChange={(e) => setComments(e.target.value)}
          />
        </div>
        <label className="button button--secondary file-button">
          {screenshot ? "Change the screenshot" : "Add a screenshot"}
          <input
            type="file"
            accept={ACCEPT.photo}
            className="visually-hidden"
            onChange={(e) => {
              void pick(e.target.files);
              e.target.value = "";
            }}
          />
        </label>
        {screenshot ? (
          <p className="deliverable__hint" role="status">
            Screenshot added: {screenshot.name}
          </p>
        ) : busy ? (
          <p className="deliverable__hint" role="status">
            Uploading…
          </p>
        ) : null}
        <FormError message={error} />
      </div>
    </Dialog>
  );
}
