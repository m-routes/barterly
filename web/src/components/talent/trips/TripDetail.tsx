"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo } from "react";

import { Chip } from "@/components/ui/StatusChip";
import { ErrorState, LoadingState } from "@/components/ui/states";
import { api, unwrap } from "@/lib/api/client";
import { describeError } from "@/lib/api/errors";
import { notify } from "@/lib/api/events";
import {
  firebasePhoneSignIn,
  type FirebaseWebConfig,
  type PhoneSignIn,
} from "@/lib/firebase/phoneAuth";
import { useLoad } from "@/lib/hooks/useLoad";
import { useSession } from "@/lib/session/session";

import { TripBooking } from "./TripBooking";
import { nextStep, splitVersions, tripLinks } from "./trips";
import { VersionCard } from "./VersionCard";

type Props = {
  config?: FirebaseWebConfig | null;
  /** Tests pass a fake; otherwise built from `config`. */
  phoneSignIn?: PhoneSignIn;
};

/**
 * One trip, from its agreement: what's next, the booking (address and host's phone once
 * both have signed, cancelling), and the agreement's versions to read and sign.
 */
export function TripDetail({ config, phoneSignIn }: Props) {
  const { agreementId } = useParams<{ agreementId: string }>();
  const session = useSession();
  const phone = session.state.status === "signed-in" ? session.state.user.phone : "";
  const signIn = useMemo(
    () => phoneSignIn ?? (config ? firebasePhoneSignIn(config) : null),
    [phoneSignIn, config],
  );
  const { state, reload } = useLoad(
    () =>
      unwrap(
        api.GET("/api/v1/agreements/{agreement_id}/", {
          params: { path: { agreement_id: agreementId } },
        }),
      ),
    agreementId,
  );

  if (state.status === "loading") return <LoadingState label="Loading your trip…" />;
  if (state.status === "error") {
    return (
      <div className="page">
        <ErrorState
          title="We couldn't load this trip"
          description={describeError(state.error)}
          retry={() => void reload()}
          action={{ label: "All trips", href: "/talent/trips" }}
        />
      </div>
    );
  }

  const agreement = state.data;
  const { current, earlier } = splitVersions(agreement.versions);
  const awaitingMine = agreement.versions.some((v) => v.can_sign);
  const step = nextStep(agreement.booking_status, awaitingMine);
  const links = tripLinks(agreement.id, agreement.booking_status);
  const terms = (agreement.versions.find((v) => v.status === "active") ?? current[0])?.terms;

  return (
    <div className="page page--narrow">
      <header className="page__header">
        <Link href="/talent/trips" className="back-link">
          Trips
        </Link>
        <div className="page__title-row">
          <h1 className="page__title">{agreement.gig_title}</h1>
          {agreement.in_force ? (
            <Chip tone="success">In force: version {agreement.current_version}</Chip>
          ) : (
            <Chip tone="pending">Not signed by both yet</Chip>
          )}
        </div>
        <p className="page__lead">
          Valid only once you and the host sign the same version. A change is a new version you both
          sign again.
        </p>
      </header>

      <div className="stack">
        {step || links.length ? (
          <section className="panel stack-sm" aria-labelledby="next-title">
            <h2 id="next-title" className="panel__title">
              What&apos;s next
            </h2>
            {step ? <p>{step}</p> : null}
            {links.length ? (
              <ul className="trip-links">
                {links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="trip-links__link">
                      <strong>{link.label}</strong>
                      <span>{link.description}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        ) : null}

        <TripBooking
          agreement={agreement}
          terms={terms}
          onCancelled={() => {
            notify("Booking cancelled.");
            void reload();
          }}
        />

        {current.map((version) => (
          <VersionCard
            key={version.id}
            agreement={agreement}
            version={version}
            phone={phone}
            phoneSignIn={signIn}
            onChange={() => void reload()}
          />
        ))}

        {earlier.length ? (
          <details className="trip-details">
            <summary>Earlier versions ({earlier.length})</summary>
            <div className="stack">
              {earlier.map((version) => (
                <VersionCard
                  key={version.id}
                  agreement={agreement}
                  version={version}
                  phone={phone}
                  phoneSignIn={signIn}
                  onChange={() => void reload()}
                />
              ))}
            </div>
          </details>
        ) : null}
      </div>
    </div>
  );
}
