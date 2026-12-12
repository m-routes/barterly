"use client";

import Link from "next/link";

import { DestinationArt, placeForCity } from "@/components/landing/destinations";
import { Chip } from "@/components/ui/StatusChip";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";
import { api, unwrap } from "@/lib/api/client";
import { describeError } from "@/lib/api/errors";
import type { AgreementListItem } from "@/lib/api/types";
import { formatDate } from "@/lib/format";
import { useLoad } from "@/lib/hooks/useLoad";

import { BOOKING_STATUS, splitTrips } from "./trips";

/** The most the API gives in one page; a talent rarely has more trips than this. */
const PAGE_SIZE = 100;

/** A talent's trips: one per booking (and its agreement), upcoming and past. */
export function TripsList() {
  const { state, reload } = useLoad(
    () => unwrap(api.GET("/api/v1/agreements/", { params: { query: { page_size: PAGE_SIZE } } })),
    "trips",
  );

  return (
    <div className="page">
      <header className="page__header">
        <h1 className="page__title">Trips</h1>
        <p className="page__lead">
          Every gig you&apos;ve accepted: sign the agreement, then find your booking, arrival pass,
          hours and deliverables here.
        </p>
      </header>
      {state.status === "loading" ? <LoadingState label="Loading your trips…" /> : null}
      {state.status === "error" ? (
        <ErrorState
          title="We couldn't load your trips"
          description={describeError(state.error)}
          retry={() => void reload()}
        />
      ) : null}
      {state.status === "ready" && state.data.results.length === 0 ? (
        <EmptyState
          title="No trips yet"
          description="When you accept a host's offer, your trip and its agreement show up here."
          action={{ label: "Find gigs", href: "/talent/gigs" }}
        />
      ) : null}
      {state.status === "ready" && state.data.results.length ? (
        <Trips items={state.data.results} more={state.data.count > state.data.results.length} />
      ) : null}
    </div>
  );
}

function Trips({ items, more }: { items: readonly AgreementListItem[]; more: boolean }) {
  const { upcoming, past } = splitTrips(items);
  return (
    <div className="stack">
      <section className="stack-sm" aria-labelledby="upcoming-title">
        <h2 id="upcoming-title" className="trip-section__title">
          Upcoming
        </h2>
        {upcoming.length ? (
          <TripItems items={upcoming} />
        ) : (
          <p className="field__hint">Nothing coming up. Your next trip shows here.</p>
        )}
      </section>
      {past.length ? (
        <section className="stack-sm" aria-labelledby="past-title">
          <h2 id="past-title" className="trip-section__title">
            Past
          </h2>
          <TripItems items={past} />
        </section>
      ) : null}
      {more ? <p className="field__hint">Showing your {items.length} most recent trips.</p> : null}
    </div>
  );
}

function TripItems({ items }: { items: readonly AgreementListItem[] }) {
  return (
    <ul className="agreement-list">
      {items.map((trip) => {
        const status = BOOKING_STATUS[trip.booking_status];
        return (
          <li key={trip.id} className="panel agreement-list__item trip-item">
            <DestinationArt
              place={placeForCity(trip.other_name)}
              id={`trip-${trip.id}`}
              className="trip-item__art"
            />
            <div className="stack-xs trip-item__body">
              <Link href={`/talent/trips/${trip.id}`} className="agreement-list__title">
                {trip.gig_title}
              </Link>
              <span className="field__hint">
                {trip.other_name} · {formatDate(trip.start_date)} to {formatDate(trip.end_date)}
              </span>
            </div>
            <div className="chip-row">
              {trip.awaiting_my_signature ? (
                <Chip tone="warning">Sign version {trip.awaiting_version}</Chip>
              ) : null}
              <Chip tone={status.tone}>{status.label}</Chip>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
