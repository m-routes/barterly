"use client";

import { useId, useState } from "react";

import { Button } from "@/components/ui/Button";
import { FormError, TextField } from "@/components/ui/fields";
import { api, unwrap, writeBody } from "@/lib/api/client";
import { ApiError, describeError, fieldErrors } from "@/lib/api/errors";

import {
  payoutAccountBody,
  type LinkPayoutAccount,
  type PayoutAccount,
  type PayoutForm,
  type PayoutFormErrors,
  type PayoutMethod,
} from "./wallet";

const CHECK_NOTE =
  "We send ₹1 to check the account before paying into it. Only a masked version is kept.";
const HOLD_NOTE =
  "For your safety, payouts wait 24 hours after a change, and we'll let you know by SMS and email.";

const METHODS: ReadonlyArray<{ value: PayoutMethod; label: string }> = [
  { value: "upi", label: "UPI" },
  { value: "bank", label: "Bank account" },
];

const EMPTY: PayoutForm = { method: "upi", vpa: "", accountNumber: "", ifsc: "", holderName: "" };

/**
 * Adding or changing where payouts go: a UPI id or a bank account. The details go to
 * Barterly's server (and on to the payout provider) in the request body only: never a
 * URL, never logged, and they are dropped from memory when the form closes.
 */
export function PayoutAccountForm({
  replacing,
  onSaved,
  onCancel,
}: {
  replacing: boolean;
  onSaved: (account: PayoutAccount) => void;
  onCancel: () => void;
}) {
  const id = useId();
  const [form, setForm] = useState<PayoutForm>(EMPTY);
  const [errors, setErrors] = useState<PayoutFormErrors & { root?: string }>({});
  const [busy, setBusy] = useState(false);

  function set<K extends keyof PayoutForm>(key: K, value: PayoutForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const checked = payoutAccountBody(form);
    if (checked.errors) {
      setErrors(checked.errors);
      return;
    }
    setBusy(true);
    setErrors({});
    try {
      const account = await unwrap(
        api.PUT("/api/v1/payout-account/", { body: writeBody<LinkPayoutAccount>(checked.body) }),
      );
      setForm(EMPTY);
      onSaved(account);
    } catch (err) {
      const byField = err instanceof ApiError ? fieldErrors(err) : {};
      setErrors(Object.keys(byField).length ? byField : { root: describeError(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    // method="post": if the script never ran, a plain submit must not put the details in a URL.
    <form
      className="stack-sm"
      method="post"
      onSubmit={(e) => void submit(e)}
      noValidate
      aria-labelledby={`${id}-title`}
    >
      <h3 id={`${id}-title`} className="wallet-form__title">
        {replacing ? "Change payout account" : "Add payout account"}
      </h3>
      <fieldset className="toggle-group">
        <legend className="field__label">Pay me by</legend>
        <div className="toggle-group__chips">
          {METHODS.map((m) => (
            <label
              key={m.value}
              className={`toggle-chip${form.method === m.value ? " toggle-chip--on" : ""}`}
            >
              <input
                className="toggle-chip__input"
                type="radio"
                name={`${id}-method`}
                value={m.value}
                checked={form.method === m.value}
                onChange={() => {
                  set("method", m.value);
                  setErrors({});
                }}
              />
              {m.label}
            </label>
          ))}
        </div>
      </fieldset>
      {form.method === "upi" ? (
        <TextField
          label="UPI id"
          placeholder="name@bank"
          inputMode="email"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          value={form.vpa}
          error={errors.vpa}
          onChange={(e) => set("vpa", e.target.value)}
        />
      ) : (
        <div className="form-grid">
          <TextField
            label="Name on the account"
            autoComplete="off"
            value={form.holderName}
            error={errors.holder_name}
            onChange={(e) => set("holderName", e.target.value)}
          />
          <TextField
            label="Account number"
            inputMode="numeric"
            autoComplete="off"
            spellCheck={false}
            value={form.accountNumber}
            error={errors.account_number}
            onChange={(e) => set("accountNumber", e.target.value)}
          />
          <TextField
            label="IFSC code"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={11}
            value={form.ifsc}
            error={errors.ifsc}
            onChange={(e) => set("ifsc", e.target.value)}
          />
        </div>
      )}
      <p className="field__hint">{replacing ? `${CHECK_NOTE} ${HOLD_NOTE}` : CHECK_NOTE}</p>
      <FormError message={errors.root} />
      <div className="actions-row actions-row--start">
        <Button type="submit" busy={busy} busyLabel="Checking…">
          Save
        </Button>
        <Button variant="ghost" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
