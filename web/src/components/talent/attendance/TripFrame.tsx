"use client";

import "./attendance.css";

import Link from "next/link";

import { ErrorState, LoadingState } from "@/components/ui/states";
import { ApiError, describeError } from "@/lib/api/errors";
import { useLoad } from "@/lib/hooks/useLoad";

import { loadTrip, type Trip } from "./api";

/**
 * The frame of a trip's sub-page (pass, hours, deliverables): a way back to the trip,
 * the page's heading, and the booking id these pages need, read from the agreement as
 * the app does.
 */
export function TripFrame({
  agreementId,
  title,
  children,
}: {
  agreementId: string;
  title: string;
  children: (trip: Trip) => React.ReactNode;
}) {
  const { state, reload } = useLoad(() => loadTrip(agreementId), agreementId);
  const back = `/talent/trips/${agreementId}`;

  return (
    <div className="page trip-sub">
      <p className="trip-sub__back">
        <Link href={back}>
          <span aria-hidden="true">← </span>Back to the trip
        </Link>
      </p>
      <header className="page__header">
        <h1 className="page__title">{title}</h1>
        {state.status === "ready" && state.data.gigTitle ? (
          <p className="page__lead">{state.data.gigTitle}</p>
        ) : null}
      </header>
      {state.status === "loading" ? <LoadingState label="Loading your trip…" /> : null}
      {state.status === "error" ? (
        state.error instanceof ApiError && state.error.status === 404 ? (
          <ErrorState
            title="We couldn't find this trip"
            description="It may have been cancelled, or the link is wrong."
            action={{ label: "See your trips", href: "/talent/trips" }}
          />
        ) : (
          <ErrorState
            title="We couldn't load your trip"
            description={describeError(state.error)}
            retry={() => void reload()}
          />
        )
      ) : null}
      {state.status === "ready" ? children(state.data) : null}
    </div>
  );
}
