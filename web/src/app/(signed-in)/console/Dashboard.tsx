"use client";

import Link from "next/link";

import {
  DASH_ICONS as ICONS,
  DashHead,
  DashIcon,
  DashStat,
  optional,
} from "@/components/shell/DashCard";
import { Chip, GigStatusChip, VerificationChip } from "@/components/ui/StatusChip";
import { ErrorState, LoadingState } from "@/components/ui/states";
import { api, unwrap } from "@/lib/api/client";
import { ApiError, describeError } from "@/lib/api/errors";
import type { components } from "@/lib/api/schema";
import { formatDate } from "@/lib/format";
import { useLoad } from "@/lib/hooks/useLoad";
import { buildChecklist, type ChecklistInput } from "@/lib/vendor/checklist";
import { BADGE_LABELS } from "@/lib/vendor/labels";

type Gig = components["schemas"]["Gig"];
type Arrivals = components["schemas"]["Arrivals"];
type Unread = components["schemas"]["Unread"];

type DashboardData = ChecklistInput & {
  gigs: Gig[] | null;
  arrivals: Arrivals | null;
  unread: Unread | null;
};

async function loadDashboard(): Promise<DashboardData> {
  const [profile, properties, verification, gigs, arrivals, unread] = await Promise.all([
    unwrap(api.GET("/api/v1/profiles/vendor/me/")).catch((error: unknown) => {
      if (error instanceof ApiError && error.code === "profile_not_found") return null;
      throw error;
    }),
    unwrap(api.GET("/api/v1/properties/", { params: { query: { page_size: 50 } } })),
    unwrap(api.GET("/api/v1/verification/me/")),
    optional(unwrap(api.GET("/api/v1/gigs/mine/", { params: { query: { page_size: 100 } } }))),
    optional(unwrap(api.GET("/api/v1/attendance/arrivals/"))),
    optional(unwrap(api.GET("/api/v1/conversations/unread/"))),
  ]);
  return {
    profile,
    properties: properties.results,
    verification,
    gigs: gigs?.results ?? null,
    arrivals,
    unread,
  };
}

function CheckIcon({ done }: { done: boolean }) {
  return (
    <span className={`checklist__mark${done ? " checklist__mark--done" : ""}`} aria-hidden="true">
      {done ? (
        <svg viewBox="0 0 24 24" width="14" height="14">
          <path d="m5 12 4 4 10-10" fill="none" stroke="currentColor" strokeWidth="2.5" />
        </svg>
      ) : null}
    </span>
  );
}

/** The host's home: today's numbers, the setup checklist until it's done, and their gigs. */
export function Dashboard() {
  const { state, reload } = useLoad(loadDashboard, "dashboard");

  if (state.status === "loading") return <LoadingState label="Loading your dashboard…" />;
  if (state.status === "error") {
    return (
      <div className="page">
        <ErrorState
          title="We couldn't load your dashboard"
          description={describeError(state.error)}
          retry={() => void reload()}
        />
      </div>
    );
  }

  const { verification, properties, gigs, arrivals, unread } = state.data;
  const steps = buildChecklist(state.data);
  const done = steps.filter((s) => s.done).length;
  const next = steps.find((s) => !s.done);
  const live = gigs ? gigs.filter((g) => g.status === "live").length : null;
  const recent = (gigs ?? []).filter((g) => g.status !== "archived").slice(0, 5);

  return (
    <div className="page page--dashboard">
      <header className="page__header page__header--row">
        <h1 className="page__title">{next ? "Get ready to host" : "Dashboard"}</h1>
        <Link href="/console/gigs/new" className="button button--primary">
          Post a gig
        </Link>
      </header>

      <div className="dash-grid">
        <section className="dash-stats" aria-label="Today">
          <DashStat label="Live gigs" value={live} icon={ICONS.gigs} href="/console/gigs" />
          <DashStat
            label="Arriving today"
            value={arrivals ? arrivals.arrivals.length : null}
            icon={ICONS.arrivals}
            href="/console/arrivals"
          />
          <DashStat
            label="Staying now"
            value={arrivals ? arrivals.in_house.length : null}
            icon={ICONS.staying}
            href="/console/arrivals"
          />
          <DashStat
            label="Unread messages"
            value={unread ? unread.unread : null}
            icon={ICONS.messages}
            href="/console/messages"
          />
        </section>

        {next ? (
          <section className="dash-card dash-checklist" aria-labelledby="checklist-title">
            <div className="dash-card__head">
              <DashIcon path={ICONS.checklist} />
              <h2 id="checklist-title" className="dash-card__title">
                Setup checklist
              </h2>
              <p className="checklist__count">
                {done} of {steps.length} done
              </p>
            </div>
            <progress
              className="progress"
              max={steps.length}
              value={done}
              aria-label="Setup progress"
            >
              {done} of {steps.length}
            </progress>
            <ol className="checklist">
              {steps.map((step) => (
                <li
                  key={step.id}
                  className={`checklist__item${step === next ? " checklist__item--next" : ""}`}
                >
                  <CheckIcon done={step.done} />
                  <div className="checklist__body">
                    <h3 className="checklist__title">
                      {step.title}{" "}
                      <span className="visually-hidden">{step.done ? "(done)" : "(to do)"}</span>
                    </h3>
                    {step.id === "verified" && (verification.badges.length || properties.length) ? (
                      <div className="chip-row">
                        {verification.badges.map((b) => (
                          <Chip key={b.kind} tone="success">
                            {BADGE_LABELS[b.kind]}
                          </Chip>
                        ))}
                        {properties.map((p) => (
                          <span key={p.id} className="chip-row__pair">
                            {p.name}: <VerificationChip status={p.verification_status} />
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>
                  <Link
                    href={step.href}
                    className={`button ${step === next ? "button--primary" : "button--ghost"}`}
                  >
                    {step.action}
                    <span className="visually-hidden">: {step.title}</span>
                  </Link>
                </li>
              ))}
            </ol>
          </section>
        ) : null}

        <section className="dash-card dash-arrivals" aria-labelledby="arrivals-title">
          <DashHead
            id="arrivals-title"
            icon={ICONS.arrivals}
            title="Arriving today"
            more={{ href: "/console/arrivals", label: "arrivals" }}
          />
          {arrivals && arrivals.arrivals.length ? (
            <ul className="dash-list">
              {arrivals.arrivals.slice(0, 5).map((a) => (
                <li key={a.booking_id} className="dash-list__item">
                  <span className="dash-avatar" aria-hidden="true">
                    {a.talent_name.slice(0, 1)}
                  </span>
                  <span className="dash-list__main">
                    <span className="dash-list__title">{a.talent_name}</span>
                    <span className="dash-list__meta">{a.gig_title}</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="dash-empty">{arrivals ? "No one today." : "Couldn't load arrivals."}</p>
          )}
        </section>

        <section className="dash-card dash-staying" aria-labelledby="staying-title">
          <DashHead id="staying-title" icon={ICONS.staying} title="Staying now" />
          {arrivals && arrivals.in_house.length ? (
            <ul className="dash-list">
              {arrivals.in_house.slice(0, 5).map((s) => (
                <li key={s.booking_id} className="dash-list__item">
                  <span className="dash-avatar" aria-hidden="true">
                    {s.talent_name.slice(0, 1)}
                  </span>
                  <span className="dash-list__main">
                    <span className="dash-list__title">{s.talent_name}</span>
                    <span className="dash-list__meta">Until {formatDate(s.end_date)}</span>
                  </span>
                  {s.hours_to_review ? (
                    <Chip tone="warning">{s.hours_to_review} hrs to review</Chip>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="dash-empty">{arrivals ? "No one staying." : "Couldn't load stays."}</p>
          )}
        </section>

        <section className="dash-card dash-gigs" aria-labelledby="gigs-title">
          <DashHead
            id="gigs-title"
            icon={ICONS.gigs}
            title="Your gigs"
            more={{ href: "/console/gigs", label: "gigs" }}
          />
          {recent.length ? (
            <ul className="dash-list">
              {recent.map((g) => (
                <li key={g.id} className="dash-list__item">
                  <span className="dash-list__main">
                    <Link href={`/console/gigs/${g.id}/applicants`} className="dash-list__title">
                      {g.title}
                    </Link>
                    <span className="dash-list__meta">Starts {formatDate(g.start_date)}</span>
                  </span>
                  <GigStatusChip status={g.status} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="dash-empty">
              {gigs ? "No gigs yet." : "Couldn't load your gigs."}{" "}
              {gigs ? <Link href="/console/gigs/new">Post one</Link> : null}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
