"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/Button";
import { FormError, TextArea, TextField } from "@/components/ui/fields";
import {
  type Blocker,
  type GigListing,
  blockedReasons,
  dateBounds,
  daysBetween,
  defaultDates,
} from "@/components/talent/discover/gig";
import { api, unwrap } from "@/lib/api/client";
import { ApiError, describeError, fieldErrors } from "@/lib/api/errors";
import { notify } from "@/lib/api/events";
import { formatDate } from "@/lib/format";
import { uploadFile } from "@/lib/media/upload";

import { Blockers } from "./Blockers";

/** Backend apps/applications/constants.py. */
export const MAX_ATTACHMENTS = 8;
export const MAX_PITCH = 2000;
export const MAX_ANSWER = 1000;
const MB = 1024 * 1024;

type FileKind = "photo" | "video" | "document";

/** What each file type uploads as, and its size cap (backend apps/media/policy.py). */
const FILE_KINDS: Record<string, { kind: FileKind; maxBytes: number }> = {
  "image/jpeg": { kind: "photo", maxBytes: 10 * MB },
  "image/png": { kind: "photo", maxBytes: 10 * MB },
  "image/webp": { kind: "photo", maxBytes: 10 * MB },
  "video/mp4": { kind: "video", maxBytes: 100 * MB },
  "application/pdf": { kind: "document", maxBytes: 10 * MB },
};
const ACCEPT = Object.keys(FILE_KINDS).join(",");
const KIND_LABELS = { photo: "Photo", video: "Video", document: "Document", link: "Link" };

type Attachment =
  | { key: number; kind: FileKind; file: File; title: string; mediaId?: string }
  | { key: number; kind: "link"; url: string; title: string };

/** Why this file can't be attached, or null. */
export function fileProblem(file: File): string | null {
  const rule = FILE_KINDS[file.type];
  if (!rule) return `${file.name}: use a JPEG, PNG or WebP photo, an MP4 video or a PDF.`;
  if (file.size === 0) return `${file.name} is empty.`;
  if (file.size > rule.maxBytes) {
    return `${file.name} is too big. Keep it under ${rule.maxBytes / MB} MB.`;
  }
  return null;
}

export function linkProblem(value: string): string | null {
  const text = value.trim();
  if (!text) return "Paste a link.";
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return "Use an https:// link.";
  }
  if (url.protocol !== "https:" || !url.hostname) return "Use an https:// link.";
  if (text.length > 500) return "That link is too long.";
  return null;
}

type Errors = Partial<Record<"pitch" | "dates" | "agree" | "files" | "link", string>> & {
  answers?: Record<number, string>;
};

/** Apply to a gig (the app's apply screen). */
export function ApplyForm({ gig, today }: { gig: GigListing; today: string }) {
  const router = useRouter();
  const questions = gig.screening_questions ?? [];
  const bounds = dateBounds(gig, today);
  const [dates, setDates] = useState(() => defaultDates(gig, today));
  const [pitch, setPitch] = useState("");
  const [answers, setAnswers] = useState<string[]>(() => questions.map(() => ""));
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [linkOpen, setLinkOpen] = useState(false);
  const [link, setLink] = useState({ url: "", title: "" });
  const [agreed, setAgreed] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [problems, setProblems] = useState<Blocker[]>([]);
  const [formError, setFormError] = useState<string>();
  const [progress, setProgress] = useState<string>();
  const nextKey = useRef(1);
  const fileInput = useRef<HTMLInputElement>(null);
  const sending = progress !== undefined;
  const full = attachments.length >= MAX_ATTACHMENTS;

  function addFiles(files: FileList | null) {
    if (!files) return;
    const room = MAX_ATTACHMENTS - attachments.length;
    const added: Attachment[] = [];
    const bad: string[] = [];
    for (const file of [...files]) {
      const problem = fileProblem(file);
      if (problem) bad.push(problem);
      else if (added.length < room)
        added.push({ key: nextKey.current++, kind: FILE_KINDS[file.type]!.kind, file, title: "" });
      else bad.push(`That's the most you can add (${MAX_ATTACHMENTS}).`);
    }
    setAttachments((list) => [...list, ...added]);
    setErrors((e) => ({ ...e, files: bad.length ? [...new Set(bad)].join(" ") : undefined }));
    if (fileInput.current) fileInput.current.value = "";
  }

  function addLink() {
    const problem = linkProblem(link.url);
    if (problem) {
      setErrors((e) => ({ ...e, link: problem }));
      return;
    }
    setAttachments((list) => [
      ...list,
      { key: nextKey.current++, kind: "link", url: link.url.trim(), title: link.title.trim() },
    ]);
    setLink({ url: "", title: "" });
    setLinkOpen(false);
    setErrors((e) => ({ ...e, link: undefined }));
  }

  function validate(): Errors {
    const found: Errors = {};
    if (!pitch.trim()) found.pitch = "Tell the host why you're a good fit.";
    const missing: Record<number, string> = {};
    answers.forEach((a, i) => {
      if (!a.trim()) missing[i] = "Answer this question.";
    });
    if (Object.keys(missing).length) found.answers = missing;
    if (!dates.start || !dates.end || dates.end <= dates.start) {
      found.dates = "Your last day must be after your first.";
    } else if (gig.min_stay_days && daysBetween(dates.start, dates.end) < gig.min_stay_days) {
      found.dates = `This gig needs a stay of at least ${gig.min_stay_days} days.`;
    } else if (dates.start < bounds.min || (bounds.max && dates.end > bounds.max)) {
      found.dates = `Pick dates from ${formatDate(bounds.min)}${bounds.max ? ` to ${formatDate(bounds.max)}` : ""}.`;
    }
    if (!agreed) found.agree = "Tick this to send your application.";
    return found;
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const found = validate();
    setErrors(found);
    setProblems([]);
    setFormError(undefined);
    if (Object.values(found).some(Boolean)) return;

    // Upload what isn't uploaded yet; uploads already done are kept for a retry.
    let current = attachments;
    const pending = current.filter((a) => a.kind !== "link" && !a.mediaId);
    try {
      for (const [i, item] of pending.entries()) {
        if (item.kind === "link") continue;
        setProgress(`Uploading ${i + 1} of ${pending.length}…`);
        const { mediaId } = await uploadFile(item.file, item.kind);
        current = current.map((a) => (a.key === item.key ? { ...item, mediaId } : a));
        setAttachments(current);
      }
      setProgress("Sending…");
      const application = await unwrap(
        api.POST("/api/v1/gigs/{gig_id}/applications/", {
          params: { path: { gig_id: gig.id } },
          body: {
            pitch: pitch.trim(),
            answers: answers.map((a) => a.trim()),
            proposed_start: dates.start,
            proposed_end: dates.end,
            attachments: current.map((a) =>
              a.kind === "link"
                ? { kind: "link" as const, url: a.url, ...(a.title ? { title: a.title } : {}) }
                : { kind: a.kind, media_id: a.mediaId!, ...(a.title ? { title: a.title } : {}) },
            ),
          },
        }),
      );
      notify("Application sent. The host usually replies within a few days.");
      router.push(`/talent/applications/${application.id}`);
    } catch (error) {
      setProgress(undefined);
      const reasons = error instanceof ApiError ? blockedReasons(error) : [];
      if (reasons.length) {
        setProblems(reasons);
        return;
      }
      const fields = error instanceof ApiError ? fieldErrors(error) : {};
      if (fields.pitch) setErrors((e) => ({ ...e, pitch: fields.pitch }));
      const dateError = fields.proposed_start ?? fields.proposed_end;
      if (dateError) setErrors((e) => ({ ...e, dates: dateError }));
      setFormError(
        fields.pitch || dateError
          ? "Check the highlighted fields."
          : (fields.attachments ?? fields.answers ?? fields.root ?? describeError(error)),
      );
    }
  }

  return (
    <form
      className="panel stack"
      onSubmit={(e) => void submit(e)}
      noValidate
      aria-labelledby="apply-title"
    >
      <h2 id="apply-title" className="panel__title">
        Apply for this gig
      </h2>

      {problems.length ? (
        <Blockers title="The host can't receive this yet" blockers={problems} />
      ) : null}

      <fieldset className="stack-sm">
        <legend className="field__label">Your dates</legend>
        <div className="filter-form__row">
          <TextField
            label="First day"
            type="date"
            required
            value={dates.start}
            min={bounds.min}
            max={bounds.max ?? undefined}
            disabled={sending}
            onChange={(e) => setDates((d) => ({ ...d, start: e.target.value }))}
          />
          <TextField
            label="Last day"
            type="date"
            required
            value={dates.end}
            min={dates.start || bounds.min}
            max={bounds.max ?? undefined}
            disabled={sending}
            onChange={(e) => setDates((d) => ({ ...d, end: e.target.value }))}
          />
        </div>
        {errors.dates ? (
          <p className="field__error" role="alert">
            {errors.dates}
          </p>
        ) : dates.start && dates.end > dates.start ? (
          <p className="field__hint">{daysBetween(dates.start, dates.end)} days</p>
        ) : null}
      </fieldset>

      <div>
        <TextArea
          label="Your pitch"
          hint="Why you, and what you can bring to the property."
          required
          rows={6}
          maxLength={MAX_PITCH}
          value={pitch}
          error={errors.pitch}
          disabled={sending}
          onChange={(e) => setPitch(e.target.value)}
        />
        <p className="char-count" aria-hidden="true">
          {pitch.length} / {MAX_PITCH}
        </p>
      </div>

      {questions.length ? (
        <fieldset className="stack-sm">
          <legend className="field__label">Questions from the host</legend>
          {questions.map((question, i) => (
            <TextArea
              key={i}
              label={question}
              required
              rows={3}
              maxLength={MAX_ANSWER}
              value={answers[i] ?? ""}
              error={errors.answers?.[i]}
              disabled={sending}
              onChange={(e) =>
                setAnswers((list) => list.map((a, j) => (j === i ? e.target.value : a)))
              }
            />
          ))}
        </fieldset>
      ) : null}

      <fieldset className="stack-sm">
        <legend className="field__label">Add proof of your work</legend>
        <p className="field__hint">
          {full
            ? `That's the most you can add (${MAX_ATTACHMENTS}).`
            : `Up to ${MAX_ATTACHMENTS} photos, videos, PDFs or links. Optional.`}
        </p>
        {attachments.length ? (
          <ul className="attachment-list">
            {attachments.map((a) => (
              <li key={a.key}>
                <span className="attachment-list__name">
                  {a.kind === "link" ? a.title || a.url : a.file.name}{" "}
                  <span className="attachment-list__kind">
                    · {KIND_LABELS[a.kind]}
                    {a.kind !== "link" && a.mediaId ? " · uploaded" : ""}
                  </span>
                </span>
                <Button
                  variant="ghost"
                  disabled={sending}
                  onClick={() => setAttachments((list) => list.filter((x) => x.key !== a.key))}
                >
                  Remove{" "}
                  <span className="visually-hidden">
                    {a.kind === "link" ? a.title || a.url : a.file.name}
                  </span>
                </Button>
              </li>
            ))}
          </ul>
        ) : null}
        <div className="apply-add">
          <label className="file-picker">
            <input
              ref={fileInput}
              type="file"
              multiple
              accept={ACCEPT}
              className="file-picker__input visually-hidden"
              disabled={sending || full}
              onChange={(e) => addFiles(e.target.files)}
            />
            <span className="button button--secondary">Add photos, video or PDF</span>
          </label>
          {!linkOpen ? (
            <Button
              variant="secondary"
              disabled={sending || full}
              onClick={() => setLinkOpen(true)}
            >
              Add a link
            </Button>
          ) : null}
        </div>
        {errors.files ? (
          <p className="field__error" role="alert">
            {errors.files}
          </p>
        ) : null}
        {linkOpen ? (
          <div className="filter-form__row">
            <TextField
              label="Link"
              type="url"
              placeholder="https://"
              hint="Portfolio, reel or CV."
              value={link.url}
              error={errors.link}
              maxLength={500}
              onChange={(e) => setLink((l) => ({ ...l, url: e.target.value }))}
            />
            <TextField
              label="Title"
              optional
              maxLength={120}
              value={link.title}
              onChange={(e) => setLink((l) => ({ ...l, title: e.target.value }))}
            />
            <Button onClick={addLink}>Add</Button>
            <Button variant="ghost" onClick={() => setLinkOpen(false)}>
              Cancel
            </Button>
          </div>
        ) : null}
      </fieldset>

      <div>
        <label className="checkbox">
          <input
            type="checkbox"
            checked={agreed}
            disabled={sending}
            aria-invalid={errors.agree ? true : undefined}
            aria-describedby={errors.agree ? "agree-error" : undefined}
            onChange={(e) => setAgreed(e.target.checked)}
          />
          <span>
            I understand contact details unlock after both sides confirm, and I will sign the
            agreement before check-in.
          </span>
        </label>
        {errors.agree ? (
          <p className="field__error" id="agree-error">
            {errors.agree}
          </p>
        ) : null}
      </div>

      <FormError message={formError} />
      <Button type="submit" busy={sending} busyLabel={progress} block>
        Send application
      </Button>
    </form>
  );
}
