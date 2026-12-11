"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import {
  fetchPass,
  type Pass,
  type PassLocation,
  type Trip,
} from "@/components/talent/attendance/api";
import {
  codeSecondsLeft,
  countdown,
  dateTimeLabel,
  spacedCode,
} from "@/components/talent/attendance/format";
import {
  cachedPass,
  keepPass,
  locationChoice,
  setLocationChoice,
  staleAt,
  validAt,
  type LocationChoice,
} from "@/components/talent/attendance/passStore";
import { QrCode, qrPngDataUrl } from "@/components/talent/attendance/QrCode";
import { TripFrame } from "@/components/talent/attendance/TripFrame";
import { Button } from "@/components/ui/Button";
import { ErrorState, LoadingState } from "@/components/ui/states";
import { ApiError, describeError } from "@/lib/api/errors";
import { codeAt } from "@/lib/attendance/crypto";
import { useSession } from "@/lib/session/session";

/**
 * The check-in pass (mobile pass_screen.dart): a QR code for the host to scan, and a
 * six-digit code to read out if scanning fails. Both are made in the browser from the
 * pass, which is kept here so they still show if the signal drops at the gate.
 */
export function PassPage() {
  const { agreementId } = useParams<{ agreementId: string }>();
  return (
    <TripFrame agreementId={agreementId} title="Check-in pass">
      {(trip) => <PassView trip={trip} />}
    </TripFrame>
  );
}

/** The talent's position, if the browser gives it within 10 seconds. */
function currentLocation(): Promise<PassLocation | null> {
  if (typeof navigator === "undefined" || !navigator.geolocation) return Promise.resolve(null);
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (position) =>
        resolve({
          latitude: position.coords.latitude.toFixed(6),
          longitude: position.coords.longitude.toFixed(6),
          accuracy_m: Math.round(position.coords.accuracy),
        }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 },
    );
  });
}

/** Keep the screen on while the pass is showing, where the browser allows it. */
function useWakeLock() {
  useEffect(() => {
    const wakeLock = (navigator as Navigator & { wakeLock?: WakeLockLike }).wakeLock;
    if (!wakeLock) return;
    let sentinel: { release(): Promise<void> } | null = null;
    let alive = true;
    const take = () => {
      if (document.visibilityState !== "visible") return;
      wakeLock
        .request("screen")
        .then((s) => {
          if (alive) sentinel = s;
          else void s.release();
        })
        .catch(() => undefined);
    };
    take();
    document.addEventListener("visibilitychange", take);
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", take);
      void sentinel?.release().catch(() => undefined);
    };
  }, []);
}

type WakeLockLike = { request(type: "screen"): Promise<{ release(): Promise<void> }> };

type Status =
  { kind: "loading" } | { kind: "ready"; offline: boolean } | { kind: "error"; error: unknown };

function PassView({ trip }: { trip: Trip }) {
  const { state: session } = useSession();
  const userId = session.status === "signed-in" ? session.user.id : "";
  const { bookingId } = trip;
  const [pass, setPass] = useState<Pass | null>(null);
  const [status, setStatus] = useState<Status>({ kind: "loading" });
  const [refreshing, setRefreshing] = useState(false);
  const [choice, setChoice] = useState<LocationChoice | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [enlarged, setEnlarged] = useState(false);
  const passRef = useRef<Pass | null>(null);

  useWakeLock();

  useEffect(() => {
    // Redraw each second: the code changes every few minutes, with a countdown.
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const load = useCallback(
    async ({ refresh, share }: { refresh: boolean; share?: boolean }) => {
      const at = new Date();
      if (!refresh) {
        const kept = cachedPass(userId, bookingId);
        if (kept) {
          passRef.current = kept;
          setPass(kept);
          setStatus({ kind: "ready", offline: false });
          if (!staleAt(kept, at)) return;
        }
      }
      setRefreshing(true);
      try {
        const wantsLocation = share ?? locationChoice(bookingId) === "shared";
        const location = wantsLocation ? await currentLocation() : null;
        const fresh = await fetchPass(bookingId, location);
        keepPass(userId, fresh, at);
        passRef.current = fresh;
        setPass(fresh);
        setStatus({ kind: "ready", offline: false });
      } catch (error) {
        const offline = error instanceof ApiError && error.code === "network_error";
        // Keep showing the pass we have when the network is down.
        if (passRef.current && offline) setStatus({ kind: "ready", offline: true });
        else setStatus({ kind: "error", error });
      } finally {
        setRefreshing(false);
      }
    },
    [bookingId, userId],
  );

  useEffect(() => {
    // Reading the kept pass and asking for a fresh one is this effect's job.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setChoice(locationChoice(bookingId));
    void load({ refresh: false });
  }, [bookingId, load]);

  function decide(next: LocationChoice) {
    setLocationChoice(bookingId, next);
    setChoice(next);
    if (next === "shared") void load({ refresh: true, share: true });
  }

  if (status.kind === "loading") return <LoadingState label="Getting your pass…" />;
  if (status.kind === "error" || !pass) {
    const error = status.kind === "error" ? status.error : null;
    return (
      <ErrorState
        title="We couldn't get your pass"
        description={describeError(error)}
        retry={() => void load({ refresh: true })}
      />
    );
  }

  const valid = validAt(pass, now);
  const period = pass.code_period_seconds || 300;
  const code = codeAt(pass.code_secret, now, period);
  const left = codeSecondsLeft(now, period);
  const until = dateTimeLabel(pass.valid_until);

  function saveImage() {
    if (!pass) return;
    const url = qrPngDataUrl(pass.token);
    if (!url) return;
    const link = document.createElement("a");
    link.href = url;
    link.download = `barterly-check-in-pass.png`;
    document.body.append(link);
    link.click();
    link.remove();
  }

  return (
    <div className="stack">
      {status.kind === "ready" && status.offline ? (
        <p className="notice pass-offline" role="status">
          Offline: showing the pass saved in this browser.
        </p>
      ) : null}

      <section className="panel pass-card" aria-labelledby="pass-qr-title">
        <h2 id="pass-qr-title" className="panel__title">
          Show this to your host
        </h2>
        {valid ? (
          <button
            type="button"
            className="pass-qr"
            onClick={() => setEnlarged(true)}
            aria-label="Show the QR code full screen"
          >
            <QrCode value={pass.token} label="Check-in QR code" className="pass-qr__image" />
          </button>
        ) : (
          <p className="pass-invalid">
            This pass isn&apos;t valid right now. Get a fresh one when you have signal.
          </p>
        )}
        <p className="pass-meta">Valid until {until}</p>
        <div className="actions-row pass-actions">
          {valid ? (
            <>
              <Button variant="secondary" onClick={() => setEnlarged(true)}>
                Full screen
              </Button>
              <Button variant="secondary" onClick={saveImage}>
                Save QR image
              </Button>
            </>
          ) : null}
          <Button
            variant={valid ? "ghost" : "primary"}
            busy={refreshing}
            busyLabel="Getting a fresh pass…"
            onClick={() => void load({ refresh: true })}
          >
            Get a fresh pass
          </Button>
        </div>
        <p className="pass-tip">
          Turn your screen brightness up before you scan. The saved image works without signal until
          the pass expires.
        </p>
      </section>

      <section className="panel" aria-labelledby="pass-code-title">
        <h2 id="pass-code-title" className="panel__title">
          If the scan doesn&apos;t work
        </h2>
        <p>Read this code to your host:</p>
        <p className="pass-code" aria-label={`Check-in code ${code.split("").join(" ")}`}>
          {spacedCode(code)}
        </p>
        <p className="pass-meta">New code in {countdown(left)}</p>
      </section>

      <LocationPanel
        choice={choice}
        busy={refreshing}
        onShare={() => decide("shared")}
        onDecline={() => decide("declined")}
      />

      {enlarged && valid ? (
        <FullScreenQr token={pass.token} code={code} onClose={() => setEnlarged(false)} />
      ) : null}
    </div>
  );
}

/** Why the pass asks for location, before the browser does (asked once per booking). */
function LocationPanel({
  choice,
  busy,
  onShare,
  onDecline,
}: {
  choice: LocationChoice | null;
  busy: boolean;
  onShare: () => void;
  onDecline: () => void;
}) {
  const supported = typeof navigator !== "undefined" && "geolocation" in navigator;
  if (choice === null && supported) {
    return (
      <section className="panel" aria-labelledby="pass-location-title">
        <h2 id="pass-location-title" className="panel__title">
          Share where you are when you arrive?
        </h2>
        <p>
          Your host sees how far you were from the property when you opened this pass, to confirm
          you&apos;ve arrived. It never stops you checking in, and it&apos;s kept only if
          you&apos;ve allowed location in your <Link href="/talent/privacy">privacy settings</Link>.
        </p>
        <div className="actions-row pass-actions">
          <Button variant="secondary" onClick={onDecline}>
            Not now
          </Button>
          <Button onClick={onShare} busy={busy} busyLabel="Sharing…">
            Share my location
          </Button>
        </div>
      </section>
    );
  }
  return (
    <p className="pass-meta">
      {choice === "shared"
        ? "Your location when you opened this pass is shared with your host to confirm you've arrived. It never stops you checking in."
        : "Your location isn't shared with this pass. Checking in works the same."}
    </p>
  );
}

/** The QR as large as the screen allows, on white, for a quick scan. */
function FullScreenQr({
  token,
  code,
  onClose,
}: {
  token: string;
  code: string;
  onClose: () => void;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  useEffect(() => {
    const element = frame.current;
    element?.focus();
    element?.requestFullscreen?.().catch(() => undefined);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close.current();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      if (document.fullscreenElement) void document.exitFullscreen?.().catch(() => undefined);
    };
  }, []);

  return (
    <div
      ref={frame}
      className="pass-fullscreen"
      role="dialog"
      aria-modal="true"
      aria-label="Check-in QR code, full screen"
      tabIndex={-1}
    >
      <QrCode value={token} label="Check-in QR code" className="pass-fullscreen__qr" />
      <p className="pass-code pass-fullscreen__code" aria-hidden="true">
        {spacedCode(code)}
      </p>
      <Button onClick={onClose}>Close</Button>
    </div>
  );
}
