"use client";

import Link from "next/link";
import { useParams } from "next/navigation";

import { Chip } from "@/components/ui/StatusChip";
import { ErrorState, LoadingState } from "@/components/ui/states";
import {
  FIT_LABELS,
  type Fit,
  deliverableLines,
  eligibility,
  recallCard,
  requirements,
  slotsLabel,
  stayLength,
  todayInIndia,
  workSummary,
  youGet,
} from "@/components/talent/discover/gig";
import { api, unwrap } from "@/lib/api/client";
import { ApiError, describeError } from "@/lib/api/errors";
import { useLoad } from "@/lib/hooks/useLoad";
import { COMPENSATION_MODELS, ROLE_TEMPLATE_LABELS } from "@/lib/vendor/labels";

import { ApplyForm } from "./ApplyForm";
import { Blockers } from "./Blockers";

const ACTIVE = new Set(["applied", "shortlisted", "interview", "offered"]);

function settled<T>(result: PromiseSettledResult<T>): T | null {
  return result.status === "fulfilled" ? result.value : null;
}

async function loadGig(gigId: string) {
  const listing = await unwrap(
    api.GET("/api/v1/gigs/{gig_id}/public/", { params: { path: { gig_id: gigId } } }),
  );
  // The rest only adds detail: the page works without any of it.
  const [property, profile, verification, mine] = await Promise.allSettled([
    unwrap(
      api.GET("/api/v1/properties/{property_id}/public/", {
        params: { path: { property_id: listing.property } },
      }),
    ),
    unwrap(api.GET("/api/v1/profiles/talent/me/")),
    unwrap(api.GET("/api/v1/verification/me/")),
    unwrap(api.GET("/api/v1/applications/mine/", { params: { query: { page_size: 100 } } })),
  ]);
  const applied =
    settled(mine)?.results.find((a) => a.gig === gigId && ACTIVE.has(a.status)) ?? null;
  return {
    listing,
    property: settled(property),
    profile: settled(profile),
    verification: settled(verification),
    applied,
  };
}

function FitBreakdown({ fit }: { fit: Fit }) {
  const parts = Object.entries(fit.breakdown);
  if (!parts.length) return null;
  return (
    <details className="panel fit-breakdown">
      <summary>Why {fit.score}% fit</summary>
      {parts.map(([key, c]) => {
        const label = FIT_LABELS[key] ?? key.replaceAll("_", " ");
        const max = c.weight <= 1 ? Math.round(c.weight * 100) : Math.round(c.weight);
        return (
          <div key={key} className="fit-breakdown__row">
            <div className="fit-breakdown__head">
              <span>{label}</span>
              <span>
                {Math.round(c.points)} of {max}
              </span>
            </div>
            <meter min={0} max={1} value={Math.min(Math.max(c.value, 0), 1)} aria-label={label} />
            <p className="gig-card__meta">
              {c.neutral ? `${c.reason || "No data"} (no data yet)` : c.reason}
            </p>
          </div>
        );
      })}
    </details>
  );
}

/** One gig as talent see it, and the form to apply. */
export function GigDetail() {
  const { gigId } = useParams<{ gigId: string }>();
  const { state, reload } = useLoad(() => loadGig(gigId), gigId);

  if (state.status === "loading") return <LoadingState label="Loading gig…" />;
  if (state.status === "error") {
    const gone = state.error instanceof ApiError && state.error.status === 404;
    return (
      <div className="page">
        <ErrorState
          title={gone ? "This gig isn't taking applications" : "We couldn't open this gig"}
          description={
            gone
              ? "It may have filled up, been paused or closed. Other gigs are waiting."
              : describeError(state.error)
          }
          retry={gone ? undefined : () => void reload()}
          action={{ label: "Back to gigs", href: "/talent/gigs" }}
        />
      </div>
    );
  }

  const { listing: gig, property, profile, verification, applied } = state.data;
  const card = recallCard(gig.id);
  const place = property ?? card?.property;
  const work = workSummary(gig);
  const todo = [
    ...gig.description
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean),
    ...deliverableLines(gig.deliverables),
  ];
  const asks = requirements(gig);
  const today = todayInIndia();
  const blockers = eligibility(gig, { profile, verification, today });

  return (
    <div className="page">
      <p>
        <Link href="/talent/gigs">← Back to gigs</Link>
      </p>
      <header className="page__header stack-sm">
        <span className="chip-row">
          <Chip tone="success">{COMPENSATION_MODELS[gig.compensation_model].badge}</Chip>
          {ROLE_TEMPLATE_LABELS[gig.role_template] !==
          COMPENSATION_MODELS[gig.compensation_model].badge ? (
            <Chip>{ROLE_TEMPLATE_LABELS[gig.role_template]}</Chip>
          ) : null}
          {card ? <span className="chip chip--outline">{card.fit.score}% fit</span> : null}
        </span>
        <h1 className="page__title">{gig.title}</h1>
        {place ? (
          <p className="page__lead">
            {[place.name, [place.city, place.state].filter(Boolean).join(", ")]
              .filter(Boolean)
              .join(" · ")}
          </p>
        ) : null}
        {card?.host_verified || place?.verified || place?.women_friendly ? (
          <span className="chip-row">
            {card?.host_verified ? <Chip tone="success">✓ ID verified host</Chip> : null}
            {place?.verified ? <Chip tone="success">✓ Property verified</Chip> : null}
            {place?.women_friendly ? <Chip tone="success">✓ Women-friendly host</Chip> : null}
          </span>
        ) : null}
      </header>

      <dl className="gig-facts">
        <div>
          <dt>Work</dt>
          <dd>{work ?? "See details"}</dd>
        </div>
        <div>
          <dt>You get</dt>
          <dd>{youGet(gig)}</dd>
        </div>
        <div>
          <dt>Stay length</dt>
          <dd>{stayLength(gig)}</dd>
        </div>
        <div>
          <dt>Slots</dt>
          <dd>
            {[slotsLabel(gig.slots), gig.wifi ? "Wi-Fi included" : null]
              .filter(Boolean)
              .join(" · ")}
          </dd>
        </div>
      </dl>

      {todo.length ? (
        <section className="stack-sm" aria-labelledby="todo-title">
          <h2 id="todo-title" className="panel__title">
            What you will do
          </h2>
          <ul className="gig-list">
            {todo.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
        </section>
      ) : null}

      {asks.length ? (
        <section className="stack-sm" aria-labelledby="asks-title">
          <h2 id="asks-title" className="panel__title">
            Before you apply
          </h2>
          <ul className="gig-list">
            {asks.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
      ) : null}

      {card ? <FitBreakdown fit={card.fit} /> : null}

      <p className="note">Max 6 hrs a day, 1 day off a week. Contacts unlock once you both sign.</p>

      {applied ? (
        <section className="panel offer-callout" aria-label="Your application">
          <span>You applied to this gig.</span>
          <Link className="button button--primary" href={`/talent/applications/${applied.id}`}>
            See your application
          </Link>
        </section>
      ) : blockers.length ? (
        <Blockers title="You can't apply yet" blockers={blockers} />
      ) : (
        <ApplyForm gig={gig} today={today} />
      )}
    </div>
  );
}
