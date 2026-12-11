"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";

import { Button } from "@/components/ui/Button";
import { FormError } from "@/components/ui/fields";
import { Chip } from "@/components/ui/StatusChip";
import { ErrorState, LoadingState } from "@/components/ui/states";
import { api, unwrap } from "@/lib/api/client";
import { describeError } from "@/lib/api/errors";
import { useLoad } from "@/lib/hooks/useLoad";

import { PayoutAccountForm } from "./PayoutAccountForm";
import {
  HISTORY_PAGE_SIZE,
  accountStatusLabel,
  accountStatusTone,
  describeEntry,
  holdUntilLabel,
  payoutOutcome,
  rupees,
  type HistoryKind,
  type PayoutAccount,
  type Wallet,
  type WalletEntry,
} from "./wallet";

const KINDS: ReadonlyArray<{ value: HistoryKind; label: string }> = [
  { value: "", label: "All" },
  { value: "release", label: "Released" },
  { value: "payout", label: "Payouts" },
];

function Balances({ wallet }: { wallet: Wallet }) {
  return (
    <section className="panel wallet-balance" aria-labelledby="wallet-available">
      <p id="wallet-available" className="wallet-balance__label">
        Available
      </p>
      <p className="wallet-balance__amount">{rupees(wallet.available_paise)}</p>
      <dl className="wallet-lines">
        <div className="wallet-lines__row">
          <dt>
            Held in escrow
            <span className="field__hint">
              About {rupees(wallet.pending_net_estimate_paise)} to you after commission, GST and TDS
            </span>
          </dt>
          <dd>{rupees(wallet.pending_paise)}</dd>
        </div>
        <div className="wallet-lines__row">
          <dt>On its way</dt>
          <dd>{rupees(wallet.in_transit_paise)}</dd>
        </div>
        <div className="wallet-lines__row">
          <dt>Paid out</dt>
          <dd>{rupees(wallet.paid_out_paise)}</dd>
        </div>
        <div className="wallet-lines__row">
          <dt>
            TDS deducted, FY {wallet.financial_year}
            {wallet.payout_account && !wallet.payout_account.pan_on_file ? (
              <span className="field__hint">
                No PAN on file, so TDS is taken at the higher rate.
              </span>
            ) : null}
          </dt>
          <dd>{rupees(wallet.tds_this_year_paise)}</dd>
        </div>
      </dl>
    </section>
  );
}

function AccountPanel({
  account,
  onChanged,
}: {
  account: PayoutAccount | null;
  onChanged: (account: PayoutAccount) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const hold = holdUntilLabel(account);

  return (
    <section className="panel stack-sm" aria-labelledby="payout-account-title">
      <div className="panel__header">
        <h2 id="payout-account-title" className="panel__title">
          Payout account
        </h2>
        {account ? (
          <Chip tone={accountStatusTone(account)}>{accountStatusLabel(account)}</Chip>
        ) : null}
      </div>
      {account ? (
        <p className="wallet-account">
          <span className="wallet-account__method">
            {account.method === "upi" ? "UPI" : "Bank account"}
          </span>{" "}
          {account.display}
        </p>
      ) : (
        <p>Add a UPI id or bank account to get paid.</p>
      )}
      {account?.validation_status === "failed" && account.validation_reason ? (
        <p className="check-row__reason">{account.validation_reason}</p>
      ) : null}
      {hold ? <p className="field__hint">{hold}</p> : null}
      {saved ? (
        <p className="notice" role="status">
          Payout account saved. We&apos;ll check it before the next payout.
        </p>
      ) : null}
      {editing ? (
        <PayoutAccountForm
          replacing={account !== null}
          onSaved={(next) => {
            setEditing(false);
            setSaved(true);
            onChanged(next);
          }}
          onCancel={() => {
            setEditing(false);
            toggle.current?.focus();
          }}
        />
      ) : (
        <div>
          <Button
            ref={toggle}
            variant="secondary"
            onClick={() => {
              setSaved(false);
              setEditing(true);
            }}
          >
            {account ? "Change account" : "Add payout account"}
          </Button>
        </div>
      )}
    </section>
  );
}

function EntryRow({ entry }: { entry: WalletEntry }) {
  const { title, detail } = describeEntry(entry);
  return (
    <li className="wallet-entry">
      <div className="wallet-entry__text">
        <span className="wallet-entry__title">{title}</span>
        <span className="field__hint">{detail}</span>
      </div>
      <span className="wallet-entry__amount">{rupees(entry.amount_paise)}</span>
    </li>
  );
}

type History = { entries: WalletEntry[]; page: number; hasMore: boolean };

function HistoryPanel({ version }: { version: number }) {
  const id = useId();
  const [kind, setKind] = useState<HistoryKind>("");
  const [history, setHistory] = useState<History | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ message: string; page: number } | null>(null);
  const generation = useRef(0);

  const load = useCallback(async (nextKind: HistoryKind, page: number) => {
    const mine = ++generation.current;
    setLoading(true);
    setError(null);
    try {
      const result = await unwrap(
        api.GET("/api/v1/wallet/history/", {
          params: {
            query: { page, page_size: HISTORY_PAGE_SIZE, ...(nextKind ? { kind: nextKind } : {}) },
          },
        }),
      );
      if (mine !== generation.current) return;
      setHistory((current) => ({
        entries: page === 1 ? result.results : [...(current?.entries ?? []), ...result.results],
        page,
        hasMore: Boolean(result.next),
      }));
    } catch (err) {
      if (mine === generation.current) setError({ message: describeError(err), page });
    } finally {
      if (mine === generation.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Fetching is this effect's job; its result is state.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load(kind, 1);
  }, [load, kind, version]);

  return (
    <section className="panel stack-sm" aria-labelledby="wallet-history-title">
      <h2 id="wallet-history-title" className="panel__title">
        History
      </h2>
      <fieldset className="toggle-group">
        <legend className="visually-hidden">Show</legend>
        <div className="toggle-group__chips">
          {KINDS.map((k) => (
            <label
              key={k.value || "all"}
              className={`toggle-chip${kind === k.value ? " toggle-chip--on" : ""}`}
            >
              <input
                className="toggle-chip__input"
                type="radio"
                name={`${id}-kind`}
                value={k.value}
                checked={kind === k.value}
                onChange={() => {
                  setHistory(null);
                  setKind(k.value);
                }}
              />
              {k.label}
            </label>
          ))}
        </div>
      </fieldset>
      {history === null && loading ? <LoadingState label="Loading your history…" /> : null}
      {history && history.entries.length === 0 && !loading ? (
        <p className="field__hint">Nothing here yet.</p>
      ) : null}
      {history && history.entries.length ? (
        <ul className="wallet-history" aria-busy={loading || undefined}>
          {history.entries.map((entry, index) => (
            <EntryRow key={`${entry.kind}-${entry.at}-${entry.reference}-${index}`} entry={entry} />
          ))}
        </ul>
      ) : null}
      <FormError message={error?.message} />
      {error || history?.hasMore ? (
        <div>
          <Button
            variant="secondary"
            busy={loading}
            busyLabel="Loading…"
            onClick={() => void load(kind, error ? error.page : (history?.page ?? 0) + 1)}
          >
            {error ? "Try again" : "Show more"}
          </Button>
        </div>
      ) : null}
    </section>
  );
}

export function WalletPage() {
  const { state, reload, refresh, setData } = useLoad<Wallet>(
    () => unwrap(api.GET("/api/v1/wallet/")),
    "wallet",
  );
  const [paying, setPaying] = useState(false);
  const [outcome, setOutcome] = useState<{ message: string; error: boolean } | null>(null);
  const [historyVersion, setHistoryVersion] = useState(0);

  async function payOut() {
    setPaying(true);
    setOutcome(null);
    try {
      const run = await unwrap(api.POST("/api/v1/wallet/payout/"));
      setOutcome({ message: payoutOutcome(run), error: false });
      await refresh();
      setHistoryVersion((v) => v + 1);
    } catch (err) {
      setOutcome({ message: describeError(err), error: true });
    } finally {
      setPaying(false);
    }
  }

  return (
    <div className="page page--narrow wallet">
      <header className="page__header">
        <h1 className="page__title">Wallet</h1>
        <p className="page__lead">
          What&apos;s held for you, what&apos;s yours to pay out, and where payouts go.
        </p>
      </header>
      {state.status === "loading" ? <LoadingState label="Loading your wallet…" /> : null}
      {state.status === "error" ? (
        <ErrorState
          title="We couldn't load your wallet"
          description={describeError(state.error)}
          retry={() => void reload()}
        />
      ) : null}
      {state.status === "ready" ? (
        <div className="stack">
          <Balances wallet={state.data} />
          {state.data.on_hold_message ? (
            <p className="notice">{state.data.on_hold_message}</p>
          ) : null}
          <div className="stack-sm">
            <div>
              <Button
                onClick={() => void payOut()}
                disabled={!state.data.can_request_payout}
                busy={paying}
                busyLabel="Sending…"
              >
                Pay out {rupees(state.data.available_paise)} now
              </Button>
            </div>
            {outcome ? (
              outcome.error ? (
                <FormError message={outcome.message} />
              ) : (
                <p className="notice" role="status">
                  {outcome.message}
                </p>
              )
            ) : null}
          </div>
          <AccountPanel
            account={state.data.payout_account}
            onChanged={(account) => {
              setData((wallet) => ({ ...wallet, payout_account: account }));
              void refresh();
            }}
          />
          <HistoryPanel version={historyVersion} />
        </div>
      ) : null}
    </div>
  );
}
