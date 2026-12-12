"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import { DestinationArt, placeForCity } from "@/components/landing/destinations";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/StatusChip";
import { TextField } from "@/components/ui/fields";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";
import {
  NO_FILTERS,
  PAY_MODELS,
  dialogCount,
  filtersFromSearch,
  isFiltered,
  toParams,
  toSearch,
  toggle,
  type GigFilters,
} from "@/components/talent/discover/filters";
import {
  type GigCard,
  rememberCard,
  whenSummary,
  workSummary,
  youGet,
} from "@/components/talent/discover/gig";
import { api, unwrap } from "@/lib/api/client";
import { describeError } from "@/lib/api/errors";
import { useLoad } from "@/lib/hooks/useLoad";
import { COMPENSATION_MODELS, ROLE_TEMPLATE_LABELS } from "@/lib/vendor/labels";

import { FilterDialog } from "./FilterDialog";

type GigPage = { results: GigCard[]; next_cursor: string | null };

function fetchGigs(filters: GigFilters, cursor: string | null): Promise<GigPage> {
  const query = { ...toParams(filters), ...(cursor ? { cursor } : {}) };
  // The API takes lists as commas too (apps/discovery/filters.py), and a cursor
  // the schema doesn't list.
  return unwrap(api.GET("/api/v1/gigs/", { params: { query: query as never } }));
}

function GigCardLink({ gig }: { gig: GigCard }) {
  const place = [gig.property.name, gig.property.city].filter(Boolean).join(" · ");
  const work = workSummary(gig);
  return (
    <Link href={`/talent/gigs/${gig.id}`} className="gig-card" onClick={() => rememberCard(gig)}>
      <DestinationArt
        place={placeForCity(gig.property.city)}
        id={`gig-${gig.id}`}
        className="gig-card__art"
      />
      <span className="gig-card__body">
        <span className="chip-row">
          <Chip tone="success">{COMPENSATION_MODELS[gig.compensation_model].badge}</Chip>
          <span className="chip chip--outline">{gig.fit.score}% fit</span>
          {gig.host_verified ? <Chip>Verified host</Chip> : null}
        </span>
        <h2 className="gig-card__title">{gig.title}</h2>
        <p className="gig-card__meta">
          {ROLE_TEMPLATE_LABELS[gig.role_template]} · {place}
        </p>
        <p className="gig-card__get">{youGet(gig)}</p>
        <p className="gig-card__meta">
          {whenSummary(gig)}
          {work ? ` · ${work}` : ""}
        </p>
      </span>
    </Link>
  );
}

/** Find gigs: search, pay-model chips, more filters, saved searches, and the results. */
export function GigSearch() {
  const router = useRouter();
  const search = useSearchParams();
  const [filters, setFilters] = useState<GigFilters>(() => filtersFromSearch(search));
  const [query, setQuery] = useState(filters.q);
  const [dialogOpen, setDialogOpen] = useState(false);
  const key = toSearch(filters);
  const [more, setMore] = useState<{ key: string; gigs: GigCard[]; cursor: string | null }>();
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState<string>();

  const { state, reload } = useLoad(() => fetchGigs(filters, null), key);

  function apply(next: GigFilters) {
    setFilters(next);
    setQuery(next.q);
    setMoreError(undefined);
    const qs = toSearch(next);
    router.replace(qs ? `/talent/gigs?${qs}` : "/talent/gigs", { scroll: false });
  }

  const extra = more?.key === key ? more : undefined;
  const gigs = state.status === "ready" ? [...state.data.results, ...(extra?.gigs ?? [])] : [];
  const cursor = extra ? extra.cursor : state.status === "ready" ? state.data.next_cursor : null;

  async function loadMore() {
    if (!cursor) return;
    setLoadingMore(true);
    setMoreError(undefined);
    try {
      const page = await fetchGigs(filters, cursor);
      setMore({ key, gigs: [...(extra?.gigs ?? []), ...page.results], cursor: page.next_cursor });
    } catch (error) {
      setMoreError(describeError(error));
    } finally {
      setLoadingMore(false);
    }
  }

  const count = dialogCount(filters);
  const filtered = isFiltered(filters);

  return (
    <div className="page">
      <header className="page__header">
        <h1 className="page__title">Find gigs</h1>
        <p className="page__lead">
          Work-exchange stays across India, ranked by how well they fit your profile.
        </p>
      </header>

      <form
        role="search"
        className="discover-search"
        onSubmit={(event) => {
          event.preventDefault();
          apply({ ...filters, q: query });
        }}
      >
        <TextField
          label="Search gigs"
          type="search"
          placeholder="Role, skill or place"
          value={query}
          maxLength={200}
          onChange={(event) => setQuery(event.target.value)}
        />
        <Button type="submit">Search</Button>
      </form>

      <div className="discover-bar">
        <fieldset className="discover-bar__chips">
          <legend className="visually-hidden">Pay model</legend>
          {PAY_MODELS.map((model) => {
            const on = filters.payModels.includes(model);
            return (
              <label key={model} className={`toggle-chip${on ? " toggle-chip--on" : ""}`}>
                <input
                  type="checkbox"
                  className="toggle-chip__input"
                  checked={on}
                  onChange={() =>
                    apply({ ...filters, payModels: toggle(filters.payModels, model) })
                  }
                />
                {COMPENSATION_MODELS[model].badge}
              </label>
            );
          })}
          <label className={`toggle-chip${filters.womenFriendly ? " toggle-chip--on" : ""}`}>
            <input
              type="checkbox"
              className="toggle-chip__input"
              checked={filters.womenFriendly}
              onChange={() => apply({ ...filters, womenFriendly: !filters.womenFriendly })}
            />
            Women-friendly
          </label>
        </fieldset>
        <Button variant="secondary" onClick={() => setDialogOpen(true)}>
          {count ? `More filters (${count} on)` : "More filters"}
        </Button>
      </div>

      {dialogOpen ? (
        <FilterDialog
          filters={filters}
          onApply={(next) => {
            setDialogOpen(false);
            apply(next);
          }}
          onClose={() => setDialogOpen(false)}
        />
      ) : null}

      {state.status === "loading" ? <LoadingState label="Loading gigs…" /> : null}
      {state.status === "error" ? (
        <ErrorState
          title="We couldn't load gigs"
          description={describeError(state.error)}
          retry={() => void reload()}
        />
      ) : null}
      {state.status === "ready" && gigs.length === 0 ? (
        <EmptyState
          title={filtered ? "No gigs match" : "No gigs right now"}
          description={
            filtered
              ? "Try fewer filters, other dates or another place."
              : "New gigs are added every week. Check back soon."
          }
          action={
            filtered ? { label: "Clear filters", onClick: () => apply(NO_FILTERS) } : undefined
          }
        />
      ) : null}
      {gigs.length > 0 ? (
        <section aria-label="Gigs" className="stack">
          <ul className="gig-cards">
            {gigs.map((gig) => (
              <li key={gig.id}>
                <GigCardLink gig={gig} />
              </li>
            ))}
          </ul>
          {moreError ? (
            <p className="form-error" role="alert">
              {moreError}
            </p>
          ) : null}
          {cursor ? (
            <Button
              variant="secondary"
              busy={loadingMore}
              busyLabel="Loading more…"
              onClick={() => void loadMore()}
            >
              Show more gigs
            </Button>
          ) : (
            <p className="discover-count">That&apos;s every gig that matches.</p>
          )}
        </section>
      ) : null}
    </div>
  );
}
