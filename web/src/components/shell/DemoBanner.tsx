"use client";

import { useState } from "react";

import "../demo/demo.css";

import { api, unwrap } from "@/lib/api/client";
import { describeError } from "@/lib/api/errors";
import { homeFor } from "@/lib/session/routing";
import { useSession } from "@/lib/session/session";

/** Shown in a demo account: says so, and offers the other side and a way out. */
export function DemoBanner() {
  const { state, signOut } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (state.status !== "signed-in" || !state.user.is_demo) return null;

  const other = state.user.role === "vendor" ? "traveller" : "host";

  async function switchSide() {
    setBusy(true);
    setError(null);
    try {
      const result = await unwrap(api.POST("/api/v1/demo/switch/"));
      window.location.assign(homeFor(result.user));
    } catch (err) {
      setError(describeError(err));
      setBusy(false);
    }
  }

  return (
    <div className="demo-banner" role="note" aria-label="Demo account">
      <p className="demo-banner__text">
        <strong>Demo</strong> · sample data, resets after 24 hours
      </p>
      <div className="demo-banner__actions">
        <button
          type="button"
          className="link-button"
          disabled={busy}
          onClick={() => void switchSide()}
        >
          {busy ? "Switching…" : `See the ${other} side`}
        </button>
        <button type="button" className="link-button" onClick={() => void signOut()}>
          Leave demo
        </button>
      </div>
      {error ? (
        <p className="demo-banner__error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
