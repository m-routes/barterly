"use client";

import { useState } from "react";

import "./demo.css";

import { Button } from "@/components/ui/Button";
import { FormError } from "@/components/ui/fields";
import { api, unwrap } from "@/lib/api/client";
import { describeError } from "@/lib/api/errors";
import { homeFor } from "@/lib/session/routing";

type Side = "host" | "traveller";

const SIDES: { side: Side; label: string }[] = [
  { side: "host", label: "Explore as a host" },
  { side: "traveller", label: "Explore as a traveller" },
];

/** Starts a private demo (sample host and traveller) and opens the chosen side. */
export function DemoStart() {
  const [starting, setStarting] = useState<Side | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function start(side: Side) {
    setStarting(side);
    setError(null);
    try {
      const result = await unwrap(api.POST("/api/v1/demo/start/", { body: { side } }));
      // A full load, so the session starts fresh with the demo account.
      window.location.assign(homeFor(result.user));
    } catch (err) {
      setError(describeError(err));
      setStarting(null);
    }
  }

  return (
    <div className="demo-start">
      {SIDES.map(({ side, label }, i) => (
        <Button
          key={side}
          variant={i === 0 ? "primary" : "secondary"}
          block
          busy={starting === side}
          busyLabel="Setting up…"
          disabled={starting !== null}
          onClick={() => void start(side)}
        >
          {label}
        </Button>
      ))}
      <FormError message={error ?? undefined} />
    </div>
  );
}
