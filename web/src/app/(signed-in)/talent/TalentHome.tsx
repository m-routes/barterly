"use client";

import Link from "next/link";

import { DASH_ICONS as ICONS, DashHead, DashStat, optional } from "@/components/shell/DashCard";
import { ApplicationStatusChip, Chip } from "@/components/ui/StatusChip";
import { ErrorState, LoadingState } from "@/components/ui/states";
import { api, unwrap } from "@/lib/api/client";
import { describeError } from "@/lib/api/errors";
import { formatDate } from "@/lib/format";
import { useLoad } from "@/lib/hooks/useLoad";
import { TALENT_TYPE_LABELS } from "@/lib/validation/talentProfile";

import { rupees } from "./wallet/wallet";

async function loadHome() {
  const [profile, applications, trips, wallet, unread] = await Promise.all([
    unwrap(api.GET("/api/v1/profiles/talent/me/")),
    optional(
      unwrap(api.GET("/api/v1/applications/mine/", { params: { query: { page_size: 5 } } })),
    ),
    optional(unwrap(api.GET("/api/v1/agreements/", { params: { query: { page_size: 5 } } }))),
    optional(unwrap(api.GET("/api/v1/wallet/"))),
    optional(unwrap(api.GET("/api/v1/conversations/unread/"))),
  ]);
  return { profile, applications, trips, wallet, unread };
}

/** The talent home: their numbers, who they are to hosts, and their latest applications and trips. */
export function TalentHome() {
  const { state, reload } = useLoad(loadHome, "talent-home");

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

  const { profile, applications, trips, wallet, unread } = state.data;
  const type = profile.talent_type ? TALENT_TYPE_LABELS[profile.talent_type] : null;
  return (
    <div className="page page--dashboard">
      <header className="page__header page__header--row">
        <h1 className="page__title">Hi, {profile.display_name}</h1>
        <Link href="/talent/gigs" className="button button--primary">
          Find gigs
        </Link>
      </header>

      <div className="dash-grid">
        <section className="dash-stats" aria-label="At a glance">
          <DashStat
            label="Applications"
            value={applications ? applications.count : null}
            icon={ICONS.applications}
            href="/talent/applications"
          />
          <DashStat
            label="Trips"
            value={trips ? trips.count : null}
            icon={ICONS.trips}
            href="/talent/trips"
          />
          <DashStat
            label="Wallet"
            value={wallet ? rupees(wallet.available_paise) : null}
            icon={ICONS.wallet}
            href="/talent/wallet"
          />
          <DashStat
            label="Unread messages"
            value={unread ? unread.unread : null}
            icon={ICONS.messages}
            href="/talent/messages"
          />
        </section>

        <section className="dash-card dash-profile" aria-labelledby="profile-title">
          <DashHead id="profile-title" icon={ICONS.profile} title="Your profile" />
          <div className="dash-profile__who">
            <span className="dash-avatar dash-avatar--lg" aria-hidden="true">
              {(profile.display_name ?? "").slice(0, 1)}
            </span>
            <span className="dash-list__main">
              <span className="dash-list__title">{profile.display_name}</span>
              <span className="dash-list__meta">
                {[type, profile.home_city].filter(Boolean).join(" · ")}
              </span>
            </span>
          </div>
          <div className="dash-profile__actions">
            <Link href="/talent/profile" className="button button--ghost">
              Edit profile
            </Link>
            <Link href="/talent/verification" className="button button--ghost">
              Get verified
            </Link>
          </div>
        </section>

        <section className="dash-card dash-wide" aria-labelledby="apps-title">
          <DashHead
            id="apps-title"
            icon={ICONS.applications}
            title="Your applications"
            more={{ href: "/talent/applications", label: "applications" }}
          />
          {applications && applications.results.length ? (
            <ul className="dash-list">
              {applications.results.map((a) => (
                <li key={a.id} className="dash-list__item">
                  <span className="dash-list__main">
                    <Link href={`/talent/applications/${a.id}`} className="dash-list__title">
                      {a.gig_title}
                    </Link>
                    <span className="dash-list__meta">Applied {formatDate(a.applied_at)}</span>
                  </span>
                  <ApplicationStatusChip status={a.status} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="dash-empty">
              {applications ? "No applications yet." : "Couldn't load applications."}{" "}
              {applications ? <Link href="/talent/gigs">Find a gig</Link> : null}
            </p>
          )}
        </section>

        <section className="dash-card dash-full" aria-labelledby="trips-title">
          <DashHead
            id="trips-title"
            icon={ICONS.trips}
            title="Your trips"
            more={{ href: "/talent/trips", label: "trips" }}
          />
          {trips && trips.results.length ? (
            <ul className="dash-list">
              {trips.results.map((t) => (
                <li key={t.id} className="dash-list__item">
                  <span className="dash-list__main">
                    <Link href={`/talent/trips/${t.id}`} className="dash-list__title">
                      {t.gig_title}
                    </Link>
                    <span className="dash-list__meta">
                      {t.other_name} · {formatDate(t.start_date)} to {formatDate(t.end_date)}
                    </span>
                  </span>
                  {t.awaiting_my_signature ? <Chip tone="warning">Sign the agreement</Chip> : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="dash-empty">{trips ? "No trips yet." : "Couldn't load trips."}</p>
          )}
        </section>
      </div>
    </div>
  );
}
