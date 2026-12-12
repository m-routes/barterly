"use client";

import Link from "next/link";

import { HeroMap } from "@/components/landing/maps";
import { ErrorState, LoadingState } from "@/components/ui/states";
import { api, unwrap } from "@/lib/api/client";
import { describeError } from "@/lib/api/errors";
import { useLoad } from "@/lib/hooks/useLoad";
import { TALENT_TYPE_LABELS } from "@/lib/validation/talentProfile";

const NEXT_STEPS = [
  {
    href: "/talent/gigs",
    title: "Find a gig",
    text: "Stays, cafés and tours across India looking for your skills.",
  },
  {
    href: "/talent/applications",
    title: "Your applications",
    text: "Where each one stands, interviews to pick and offers to answer.",
  },
  {
    href: "/talent/trips",
    title: "Your trips",
    text: "Agreements to sign, bookings, your arrival pass and hours.",
  },
  {
    href: "/talent/verification",
    title: "Get verified",
    text: "An ID badge opens gigs that ask for one, and hosts trust it.",
  },
] as const;

/** The talent home: who they are to hosts, and where to go next. */
export function TalentHome() {
  const { state, reload } = useLoad(
    () => unwrap(api.GET("/api/v1/profiles/talent/me/")),
    "talent-home",
  );

  if (state.status === "loading") return <LoadingState label="Loading your home…" />;
  if (state.status === "error") {
    return (
      <div className="page">
        <ErrorState
          title="We couldn't load your home"
          description={describeError(state.error)}
          retry={() => void reload()}
        />
      </div>
    );
  }

  const profile = state.data;
  const type = profile.talent_type ? TALENT_TYPE_LABELS[profile.talent_type] : null;
  return (
    <div className="page">
      <header className="talent-hero">
        <HeroMap className="talent-hero__art" />
        <div className="talent-hero__card">
          <h1 className="page__title">Hi, {profile.display_name}</h1>
          <p className="page__lead">
            {type ? `${type} · ` : ""}
            {profile.home_city}. <Link href="/talent/profile">Edit your profile</Link>
          </p>
        </div>
      </header>
      <section aria-labelledby="next-title" className="stack">
        <h2 id="next-title" className="panel__title">
          What next
        </h2>
        <ul className="talent-steps">
          {NEXT_STEPS.map((step, index) => (
            <li key={step.href}>
              <Link href={step.href} className="panel talent-steps__link">
                <span className="talent-steps__pin" aria-hidden="true">
                  {index + 1}
                </span>
                <strong>{step.title}</strong>
                <span>{step.text}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
