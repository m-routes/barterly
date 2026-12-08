"use client";

import Link from "next/link";
import { useState } from "react";

import { Pager } from "@/components/ui/Pager";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";
import { shortDate } from "@/components/talent/discover/gig";
import { api, unwrap } from "@/lib/api/client";
import { describeError } from "@/lib/api/errors";
import { formatDate } from "@/lib/format";
import { useLoad } from "@/lib/hooks/useLoad";

import { TalentStatusChip, nextStep } from "./status";

const PAGE_SIZE = 20;

/** The talent's applications, newest first, with where each one stands. */
export function MyApplications() {
  const [page, setPage] = useState(1);
  const { state, reload } = useLoad(
    () =>
      unwrap(
        api.GET("/api/v1/applications/mine/", {
          params: { query: { page, page_size: PAGE_SIZE } },
        }),
      ),
    `mine:${page}`,
  );

  return (
    <div className="page">
      <header className="page__header">
        <h1 className="page__title">Applications</h1>
        <p className="page__lead">Where each application stands, interviews and offers.</p>
      </header>
      {state.status === "loading" ? <LoadingState label="Loading your applications…" /> : null}
      {state.status === "error" ? (
        <ErrorState
          title="We couldn't load your applications"
          description={describeError(state.error)}
          retry={() => void reload()}
        />
      ) : null}
      {state.status === "ready" && state.data.results.length === 0 ? (
        <EmptyState
          title="No applications yet"
          description="Apply to a gig and it shows up here, with the host's answer."
          action={{ label: "Find a gig", href: "/talent/gigs" }}
        />
      ) : null}
      {state.status === "ready" && state.data.results.length > 0 ? (
        <>
          <ul className="card-list">
            {state.data.results.map((a) => (
              <li key={a.id} className="card-list__item">
                <div className="card-list__main">
                  <span className="chip-row">
                    <TalentStatusChip status={a.status} />
                    <span className="card-list__meta">Applied {formatDate(a.applied_at)}</span>
                  </span>
                  <Link
                    href={`/talent/applications/${a.id}`}
                    className="card-list__title application-row__title"
                  >
                    {a.gig_title}
                  </Link>
                  <span className="card-list__meta">
                    {[
                      `${shortDate(a.proposed_start)} to ${shortDate(a.proposed_end)}`,
                      a.attachment_count ? `${a.attachment_count} attached` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                  <span>{a.status_reason || nextStep(a.status)}</span>
                </div>
                <div className="application-actions">
                  {a.status === "offered" ? (
                    <Link
                      className="button button--primary"
                      href={`/talent/applications/${a.id}/offer`}
                    >
                      See the offer<span className="visually-hidden">: {a.gig_title}</span>
                    </Link>
                  ) : null}
                  {a.agreement ? (
                    <Link
                      className="button button--secondary"
                      href={`/talent/trips/${a.agreement}`}
                    >
                      Trip<span className="visually-hidden">: {a.gig_title}</span>
                    </Link>
                  ) : null}
                  {a.conversation ? (
                    <Link
                      className="button button--secondary"
                      href={`/talent/messages/${a.conversation}`}
                    >
                      {a.unread_messages ? `Message (${a.unread_messages} new)` : "Message"}
                      <span className="visually-hidden">: {a.gig_title}</span>
                    </Link>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
          <Pager
            page={page}
            count={state.data.count}
            pageSize={PAGE_SIZE}
            onPage={setPage}
            label="Applications pages"
          />
        </>
      ) : null}
    </div>
  );
}
