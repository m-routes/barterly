"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import {
  checkHours,
  loadWeek,
  logHours,
  type HourLog,
  type HoursCheck,
  type Trip,
} from "@/components/talent/attendance/api";
import {
  addDays,
  dayLabel,
  hoursLabel,
  isoDay,
  shortDay,
  weekDays,
} from "@/components/talent/attendance/format";
import { TripFrame } from "@/components/talent/attendance/TripFrame";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { FormError, TextArea } from "@/components/ui/fields";
import { Chip, type ChipTone } from "@/components/ui/StatusChip";
import { ErrorState, LoadingState } from "@/components/ui/states";
import { notify } from "@/lib/api/events";
import { describeError } from "@/lib/api/errors";
import { useLoad } from "@/lib/hooks/useLoad";

/**
 * The volunteer hour log (mobile hours_screen.dart): one week at a time, each day's
 * hours and whether the host confirmed them. Logging checks the agreement's weekly
 * cap and day off first, and says when you're getting close.
 */
export function HoursPage() {
  const { agreementId } = useParams<{ agreementId: string }>();
  return (
    <TripFrame agreementId={agreementId} title="Hours">
      {(trip) => <HoursView trip={trip} />}
    </TripFrame>
  );
}

const STATUS: Record<HourLog["status"], { label: string; tone: ChipTone }> = {
  pending: { label: "Waiting for your host", tone: "pending" },
  confirmed: { label: "Confirmed", tone: "success" },
  disputed: { label: "Disputed", tone: "danger" },
};

export function HoursView({ trip, today = new Date() }: { trip: Trip; today?: Date }) {
  const todayDay = isoDay(today);
  const [week, setWeek] = useState(todayDay);
  const [logging, setLogging] = useState<string | null>(null);
  const { state, reload } = useLoad(() => loadWeek(trip.bookingId, week), week);

  if (state.status === "loading") return <LoadingState label="Loading hours…" />;
  if (state.status === "error") {
    return (
      <ErrorState
        title="We couldn't load your hours"
        description={describeError(state.error)}
        retry={() => void reload()}
      />
    );
  }
  const data = state.data;
  const logOn = (day: string) => data.logs.find((l) => l.day === day);
  const percent =
    data.weekly_cap_minutes > 0 ? Math.min(100, (data.minutes / data.weekly_cap_minutes) * 100) : 0;

  return (
    <div className="stack">
      <nav className="hours-week" aria-label="Week">
        <Button
          variant="secondary"
          onClick={() => setWeek(addDays(data.week_start, -7))}
          aria-label="Previous week"
        >
          <span aria-hidden="true">‹</span>
        </Button>
        <h2 className="hours-week__range" aria-live="polite">
          {shortDay(data.week_start)} – {shortDay(data.week_end)}
        </h2>
        <Button
          variant="secondary"
          onClick={() => setWeek(addDays(data.week_start, 7))}
          aria-label="Next week"
        >
          <span aria-hidden="true">›</span>
        </Button>
      </nav>

      <section className="panel" aria-labelledby="hours-total">
        <h2 id="hours-total" className="panel__title">
          {hoursLabel(data.minutes)} of {hoursLabel(data.weekly_cap_minutes)} this week
        </h2>
        <progress
          className="hours-progress"
          max={100}
          value={percent}
          aria-label="Hours this week"
        />
        <p className="pass-meta">
          {data.days_worked} of {data.days_per_week} working days · up to {data.hours_per_day} h a
          day
        </p>
      </section>

      <ul className="hours-days" aria-label="Days this week">
        {weekDays(data.week_start).map((day) => {
          const entry = logOn(day);
          const canLog = day <= todayDay;
          const locked = entry?.status === "confirmed";
          return (
            <li key={day} className="hours-day">
              <div className="hours-day__text">
                <span className="hours-day__date">{dayLabel(day)}</span>
                {entry ? (
                  <span className="hours-day__status">
                    <Chip tone={STATUS[entry.status].tone}>{STATUS[entry.status].label}</Chip>
                    {entry.vendor_note ? (
                      <span className="hours-day__note">Your host: {entry.vendor_note}</span>
                    ) : null}
                  </span>
                ) : null}
              </div>
              <span className="hours-day__value">
                {entry ? <strong>{hoursLabel(entry.minutes)}</strong> : null}
                {canLog && !locked ? (
                  <Button
                    variant="secondary"
                    onClick={() => setLogging(day)}
                    aria-label={`${entry ? "Change" : "Log"} hours for ${dayLabel(day)}`}
                  >
                    {entry ? "Change" : "Log"}
                  </Button>
                ) : null}
              </span>
            </li>
          );
        })}
      </ul>

      {logging ? (
        <LogDialog
          bookingId={trip.bookingId}
          day={logging}
          existing={logOn(logging)}
          onClose={() => setLogging(null)}
          onSaved={(warnings) => {
            setLogging(null);
            if (warnings.length) notify(warnings.join(" "));
            void reload();
          }}
        />
      ) : null}
    </div>
  );
}

const STEP = 30;
const MAX_MINUTES = 12 * 60;

export function LogDialog({
  bookingId,
  day,
  existing,
  onClose,
  onSaved,
}: {
  bookingId: string;
  day: string;
  existing?: HourLog;
  onClose: () => void;
  onSaved: (warnings: string[]) => void;
}) {
  const [minutes, setMinutes] = useState(existing?.minutes ?? 120);
  const [note, setNote] = useState(existing?.note ?? "");
  const [check, setCheck] = useState<HoursCheck | null>(null);
  const [error, setError] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    // The weekly check, a moment after the hours stop changing.
    let alive = true;
    const timer = window.setTimeout(() => {
      checkHours(bookingId, day, minutes)
        .then((result) => {
          if (alive) {
            setCheck(result);
            setError(undefined);
          }
        })
        .catch((e: unknown) => {
          if (alive) setError(describeError(e));
        });
    }, 250);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [bookingId, day, minutes]);

  async function save() {
    setSaving(true);
    setError(undefined);
    try {
      const result = await logHours(bookingId, day, minutes, note.trim());
      onSaved(result.check.warnings);
    } catch (e) {
      setError(describeError(e));
      setSaving(false);
    }
  }

  const blocked = check !== null && !check.allowed;
  return (
    <Dialog
      title={`Hours on ${dayLabel(day)}`}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => void save()} disabled={blocked} busy={saving} busyLabel="Saving…">
            Save hours
          </Button>
        </>
      }
    >
      <div className="stack-sm">
        <div className="hours-stepper" role="group" aria-label="Hours worked">
          <Button
            variant="secondary"
            aria-label="Less (30 minutes)"
            disabled={minutes <= STEP}
            onClick={() => setMinutes((m) => Math.max(STEP, m - STEP))}
          >
            −
          </Button>
          <output className="hours-stepper__value" aria-live="polite">
            {hoursLabel(minutes)}
          </output>
          <Button
            variant="secondary"
            aria-label="More (30 minutes)"
            disabled={minutes >= MAX_MINUTES}
            onClick={() => setMinutes((m) => Math.min(MAX_MINUTES, m + STEP))}
          >
            +
          </Button>
        </div>
        <TextArea
          label="What you did"
          optional
          maxLength={300}
          rows={3}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
        {check ? (
          <div className="hours-check" aria-live="polite">
            {check.problems.map((p) => (
              <p key={p} className="hours-check__problem">
                {p}
              </p>
            ))}
            {check.warnings.map((w) => (
              <p key={w} className="hours-check__warning">
                {w}
              </p>
            ))}
          </div>
        ) : null}
        <FormError message={error} />
      </div>
    </Dialog>
  );
}
