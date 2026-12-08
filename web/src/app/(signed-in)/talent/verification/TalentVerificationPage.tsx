"use client";

import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/Button";
import { FormError, SelectField, TextField } from "@/components/ui/fields";
import { Chip, VerificationChip } from "@/components/ui/StatusChip";
import { ErrorState, LoadingState } from "@/components/ui/states";
import { api, unwrap } from "@/lib/api/client";
import { ApiError, describeError, fieldErrors } from "@/lib/api/errors";
import type { CheckSummary, IdDocumentType, MyVerification } from "@/lib/api/types";
import { useLoad } from "@/lib/hooks/useLoad";
import { checkStatus, latestCase } from "@/lib/vendor/checklist";
import { BADGE_LABELS, ID_DOCUMENT_LABELS, options } from "@/lib/vendor/labels";

import {
  ID_CHECK,
  SOCIAL_CHECK,
  bioCode,
  bioCodeOf,
  canStart,
  checkHelp,
  cleanHandle,
  isPending,
  safeKycUrl,
  validateHandle,
} from "./verification";

const DOCUMENT_OPTIONS = options(ID_DOCUMENT_LABELS);
const KYC_UNAVAILABLE = "ID verification isn't available right now. Try again later.";

/**
 * Pick an ID, start the check, then continue on the verification partner's hosted
 * page (a new tab). Barterly never sees the ID images; the result arrives by webhook,
 * so the status refreshes when the talent comes back to this tab.
 */
function IdCheck({ check, onStarted }: { check: CheckSummary; onStarted: () => void }) {
  const status = checkStatus(check);
  const [documentType, setDocumentType] = useState<IdDocumentType | "">("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [continueUrl, setContinueUrl] = useState<string | null>(null);

  async function start() {
    if (!documentType) {
      setError("Choose the ID you'll use.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await unwrap(
        api.POST("/api/v1/verification/checks/id/", { body: { document_type: documentType } }),
      );
      const url = safeKycUrl(result.session.redirect_url);
      if (!url) {
        setError(KYC_UNAVAILABLE);
        return;
      }
      setContinueUrl(url);
      onStarted();
    } catch (err) {
      setError(describeError(err));
    } finally {
      setBusy(false);
    }
  }

  if (continueUrl) {
    return (
      <div className="stack-sm">
        <p role="status">
          Your ID check is ready. Have your document with you; it takes about five minutes on our
          verification partner&apos;s secure page.
        </p>
        <div>
          <a
            className="button button--primary"
            href={continueUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            Continue to the ID check
            <span className="visually-hidden"> (opens in a new tab)</span>
          </a>
        </div>
      </div>
    );
  }
  if (!canStart(status)) return null;
  return (
    <div className="stack-sm">
      <p className="field__hint">
        You&apos;ll photograph your ID and take a selfie on our verification partner&apos;s secure
        page. Barterly never stores your ID images, only the result and the last four characters.
      </p>
      <SelectField
        label="Which ID will you use?"
        options={DOCUMENT_OPTIONS}
        value={documentType}
        error={error && !documentType ? error : undefined}
        onChange={(e) => setDocumentType(e.target.value as IdDocumentType | "")}
      />
      {error && documentType ? <FormError message={error} /> : null}
      <div>
        <Button onClick={() => void start()} busy={busy} busyLabel="Starting…">
          {status === "not_started" ? "Verify my ID" : "Try again"}
        </Button>
      </div>
    </div>
  );
}

function BioCodeNote({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="bio-code">
      <p>Add this code to your Instagram bio until the check is done:</p>
      <div className="bio-code__row">
        <code className="bio-code__code">{code}</code>
        <Button
          variant="secondary"
          onClick={() => {
            void navigator.clipboard?.writeText(code).then(
              () => setCopied(true),
              () => setCopied(false),
            );
          }}
        >
          Copy code
        </Button>
      </div>
      <p role="status" className="field__hint">
        {copied ? "Code copied." : ""}
      </p>
    </div>
  );
}

/** Save the Instagram handle on the profile, then submit it for checking. */
function SocialForm({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const [handle, setHandle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [code, setCode] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const touched = useRef(false);

  useEffect(() => {
    let live = true;
    api.GET("/api/v1/profiles/talent/me/").then(
      ({ data }) => {
        if (live && data?.instagram_handle && !touched.current) setHandle(data.instagram_handle);
      },
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const invalid = validateHandle(handle);
    if (invalid) {
      setError(invalid);
      return;
    }
    setBusy(true);
    setError("");
    try {
      await unwrap(
        api.PATCH("/api/v1/profiles/talent/me/", {
          body: { instagram_handle: cleanHandle(handle) },
        }),
      );
      const result = await unwrap(api.POST("/api/v1/verification/checks/social/"));
      setCode(bioCodeOf(result.details));
      setSubmitted(true);
      onDone();
    } catch (err) {
      const byField = err instanceof ApiError ? fieldErrors(err) : {};
      setError(Object.values(byField)[0] ?? describeError(err));
    } finally {
      setBusy(false);
    }
  }

  if (submitted) {
    return (
      <div className="stack-sm">
        <p role="status">Submitted. Our trust team checks your account within a couple of days.</p>
        {code ? <BioCodeNote code={code} /> : null}
      </div>
    );
  }
  return (
    <form className="stack-sm" onSubmit={(e) => void submit(e)} noValidate>
      <p className="field__hint">
        We&apos;ll give you a short code to put in your bio, so we know the account is yours. Your
        follower count is shared with hosts you apply to.
      </p>
      <TextField
        label="Instagram username"
        placeholder="@yourname"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={31}
        value={handle}
        error={error || undefined}
        disabled={busy}
        onChange={(e) => {
          touched.current = true;
          setHandle(e.target.value);
        }}
      />
      <div className="actions-row actions-row--start">
        <Button type="submit" busy={busy} busyLabel="Submitting…">
          Submit for checking
        </Button>
        <Button variant="ghost" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function SocialCheck({ check, onSubmitted }: { check: CheckSummary; onSubmitted: () => void }) {
  const status = checkStatus(check);
  const [open, setOpen] = useState(false);
  if (open) {
    return <SocialForm onDone={onSubmitted} onCancel={() => setOpen(false)} />;
  }
  if (isPending(status)) {
    const code = bioCode(check);
    return code ? <BioCodeNote code={code} /> : null;
  }
  return (
    <div>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        {status === "approved" ? "Change account" : "Link Instagram"}
      </Button>
    </div>
  );
}

function CheckRow({ check, refresh }: { check: CheckSummary; refresh: () => void }) {
  const status = checkStatus(check);
  const reason = latestCase(check)?.reason;
  return (
    <li className="check-row">
      <div className="check-row__header">
        <h3 className="check-row__title">{check.label}</h3>
        <VerificationChip status={status} />
      </div>
      <p className="field__hint">{checkHelp(check)}</p>
      {reason && (status === "rejected" || status === "changes_requested") ? (
        <p className="check-row__reason">{reason}</p>
      ) : null}
      {check.check_type === ID_CHECK ? (
        <>
          {isPending(status) ? (
            <div className="stack-sm">
              <p>We&apos;ll update this when our partner finishes the check.</p>
              <div>
                <Button variant="secondary" onClick={refresh}>
                  Check again
                </Button>
              </div>
            </div>
          ) : null}
          <IdCheck check={check} onStarted={refresh} />
        </>
      ) : null}
      {check.check_type === SOCIAL_CHECK ? (
        <SocialCheck check={check} onSubmitted={refresh} />
      ) : null}
    </li>
  );
}

export function TalentVerificationPage() {
  const { state, reload, refresh } = useLoad<MyVerification>(
    () => unwrap(api.GET("/api/v1/verification/me/")),
    "verification",
  );

  // Back from the partner's ID page (another tab): show the new status.
  useEffect(() => {
    function onVisible() {
      if (document.visibilityState === "visible") void refresh();
    }
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [refresh]);

  return (
    <div className="page page--narrow talent-verification">
      <header className="page__header">
        <h1 className="page__title">Verification</h1>
        <p className="page__lead">
          Verified talent get badges on every application. We never show your documents to hosts.
        </p>
      </header>
      {state.status === "loading" ? <LoadingState label="Loading your verification…" /> : null}
      {state.status === "error" ? (
        <ErrorState
          title="We couldn't load your verification"
          description={describeError(state.error)}
          retry={() => void reload()}
        />
      ) : null}
      {state.status === "ready" ? (
        <div className="stack">
          <p className={`notice${state.data.trusted_member ? " notice--trusted" : ""}`}>
            {state.data.trusted_member
              ? "You're a trusted member. Hosts see your badge on every application."
              : "Finish the required checks to become a trusted member. Hosts pick verified talent first."}
          </p>
          <section className="panel" aria-labelledby="badges-title">
            <h2 id="badges-title" className="panel__title">
              Your badges
            </h2>
            {state.data.badges.length ? (
              <div className="chip-row">
                {state.data.badges.map((b) => (
                  <Chip key={b.kind} tone="success">
                    {BADGE_LABELS[b.kind]}
                  </Chip>
                ))}
              </div>
            ) : (
              <p className="field__hint">No badges yet. Each check you pass adds one.</p>
            )}
          </section>
          <section className="panel" aria-labelledby="checks-title">
            <h2 id="checks-title" className="panel__title">
              Checks
            </h2>
            <ul className="check-list">
              {state.data.checks.map((check) => (
                <CheckRow key={check.check_type} check={check} refresh={() => void refresh()} />
              ))}
            </ul>
          </section>
        </div>
      ) : null}
    </div>
  );
}
