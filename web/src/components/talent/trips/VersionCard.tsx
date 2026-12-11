"use client";

import { useState } from "react";

import { SignPanel } from "@/components/agreements/SignPanel";
import { TermsSummary } from "@/components/agreements/TermsSummary";
import { Button } from "@/components/ui/Button";
import { Chip, type ChipTone } from "@/components/ui/StatusChip";
import { FormError } from "@/components/ui/fields";
import { VERSION_STATUS_LABELS } from "@/lib/agreements/terms";
import { api, unwrap } from "@/lib/api/client";
import { describeError } from "@/lib/api/errors";
import type { Agreement, AgreementVersion } from "@/lib/api/types";
import type { PhoneSignIn } from "@/lib/firebase/phoneAuth";
import { formatDate } from "@/lib/format";

const VERSION_TONES: Record<AgreementVersion["status"], ChipTone> = {
  awaiting: "pending",
  active: "success",
  superseded: "neutral",
  declined: "neutral",
  voided: "neutral",
};

/**
 * One version of a talent's agreement: its terms, who has signed, the PDF, and signing
 * (or declining a change) when it's waiting for the talent.
 */
export function VersionCard({
  agreement,
  version,
  phone,
  phoneSignIn,
  onChange,
}: {
  agreement: Agreement;
  version: AgreementVersion;
  phone: string;
  phoneSignIn: PhoneSignIn | null;
  onChange: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [viewing, setViewing] = useState<string | null>(null);
  const isChange = version.number > 1 && version.status === "awaiting" && agreement.in_force;
  const mine = version.proposed_by === agreement.my_side;
  const signedByHost = version.signatures.some((s) => s.party === "vendor");
  const path = { params: { path: { version_id: version.id } } };

  async function pdfUrl(): Promise<string> {
    const link = await unwrap(api.GET("/api/v1/agreement-versions/{version_id}/pdf/", path));
    return link.url;
  }

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (err) {
      setError(describeError(err));
    } finally {
      setBusy(false);
    }
  }

  const view = () =>
    run(async () => {
      setViewing(viewing ? null : await pdfUrl());
    });
  const openPdf = () =>
    run(async () => {
      window.open(await pdfUrl(), "_blank", "noopener");
    });
  const decline = () =>
    run(async () => {
      await unwrap(
        api.POST("/api/v1/agreement-versions/{version_id}/decline/", { ...path, body: {} }),
      );
      onChange();
    });

  return (
    <section className="panel stack-sm" aria-labelledby={`v-${version.id}`}>
      <div className="panel__header panel__header--row">
        <h2 id={`v-${version.id}`} className="panel__title">
          Agreement, version {version.number}
        </h2>
        <Chip tone={VERSION_TONES[version.status]}>{VERSION_STATUS_LABELS[version.status]}</Chip>
      </div>
      {!version.template_reviewed ? (
        <p className="note note--warning">
          The legal text is a placeholder that a lawyer must review before launch.
        </p>
      ) : null}
      {version.change_reason ? (
        <p>
          <strong>{mine ? "You asked for this change" : "The host asked for this change"}:</strong>{" "}
          {version.change_reason}
        </p>
      ) : null}
      <TermsSummary terms={version.terms} changed={version.changed_fields} />
      <ul className="signatures">
        {(["vendor", "talent"] as const).map((side) => {
          const signature = version.signatures.find((s) => s.party === side);
          const who = side === agreement.my_side ? "You" : side === "vendor" ? "Host" : "Talent";
          return (
            <li key={side}>
              {who}: {signature ? `signed ${formatDate(signature.signed_at)}` : "not signed yet"}
            </li>
          );
        })}
      </ul>
      <FormError message={error} />
      {viewing ? (
        <iframe
          className="pdf-viewer"
          src={viewing}
          title={`Version ${version.number} of the agreement (PDF)`}
        />
      ) : null}
      <div className="actions-row actions-row--start">
        <Button
          variant="secondary"
          busy={busy}
          disabled={!version.pdf_ready}
          aria-expanded={viewing ? true : false}
          onClick={() => void view()}
        >
          {version.pdf_ready
            ? viewing
              ? "Hide the document"
              : "Read it here"
            : "PDF being prepared"}
        </Button>
        {version.pdf_ready ? (
          <Button variant="ghost" disabled={busy} onClick={() => void openPdf()}>
            Open the PDF
          </Button>
        ) : null}
        {isChange ? (
          <Button variant="ghost" disabled={busy} onClick={() => void decline()}>
            {mine ? "Withdraw this change" : "Decline this change"}
          </Button>
        ) : null}
      </div>
      {version.can_sign ? (
        <>
          {signedByHost ? <p>The host has signed. Your signature puts it in force.</p> : null}
          <SignPanel
            version={version}
            phone={phone}
            phoneSignIn={phoneSignIn}
            onSigned={onChange}
          />
        </>
      ) : null}
    </section>
  );
}
