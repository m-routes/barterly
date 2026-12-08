"use client";

import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { FormError, SelectField, TextField } from "@/components/ui/fields";
import {
  RADIUS_OPTIONS,
  ROLES,
  SORTS,
  STAY_OPTIONS,
  STAY_TYPES,
  clearDialog,
  filtersFrom,
  toSavedParams,
  toggle,
  type GigFilters,
  type GigSort,
} from "@/components/talent/discover/filters";
import { api, unwrap } from "@/lib/api/client";
import { describeError, fieldErrors, type ApiError } from "@/lib/api/errors";
import { notify } from "@/lib/api/events";
import { useLoad } from "@/lib/hooks/useLoad";
import { ROLE_TEMPLATE_LABELS, STAY_TYPE_LABELS } from "@/lib/vendor/labels";

function stayLabel(days: number): string {
  if (days < 30) return `${days} days`;
  const months = Math.round(days / 30);
  return `${months} ${months === 1 ? "month" : "months"}`;
}

function CheckboxGroup<T extends string>({
  legend,
  values,
  selected,
  labels,
  onToggle,
}: {
  legend: string;
  values: readonly T[];
  selected: readonly T[];
  labels: Record<T, string>;
  onToggle: (value: T) => void;
}) {
  return (
    <fieldset>
      <legend>{legend}</legend>
      <div className="toggle-group__chips">
        {values.map((value) => {
          const on = selected.includes(value);
          return (
            <label key={value} className={`toggle-chip${on ? " toggle-chip--on" : ""}`}>
              <input
                type="checkbox"
                className="toggle-chip__input"
                checked={on}
                onChange={() => onToggle(value)}
              />
              {labels[value]}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Saved searches: apply one, or delete it. */
function SavedSearches({ onPick }: { onPick: (filters: GigFilters) => void }) {
  const { state, setData } = useLoad(
    () => unwrap(api.GET("/api/v1/gigs/saved-searches/")),
    "saved-searches",
  );
  const [deleting, setDeleting] = useState<string>();
  const [error, setError] = useState<string>();
  if (state.status !== "ready" || state.data.length === 0) return null;

  async function remove(id: string, name: string) {
    setDeleting(id);
    setError(undefined);
    try {
      await unwrap(
        api.DELETE("/api/v1/gigs/saved-searches/{search_id}/", {
          params: { path: { search_id: id } },
        }),
      );
      setData((list) => list.filter((s) => s.id !== id));
      notify(`Deleted the saved search “${name}”.`);
    } catch (e) {
      setError(describeError(e));
    } finally {
      setDeleting(undefined);
    }
  }

  return (
    <section aria-labelledby="saved-searches-title" className="stack-sm">
      <h3 id="saved-searches-title" className="panel__title">
        Saved searches
      </h3>
      <FormError message={error} />
      <ul className="saved-searches">
        {state.data.map((saved) => (
          <li key={saved.id} className="saved-searches__item">
            <Button
              variant="ghost"
              onClick={() => onPick(filtersFrom((saved.params ?? {}) as Record<string, unknown>))}
            >
              {saved.name || "Saved search"}
            </Button>
            <Button
              variant="ghost"
              busy={deleting === saved.id}
              onClick={() => void remove(saved.id, saved.name)}
            >
              Delete<span className="visually-hidden">{` “${saved.name}”`}</span>
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Save the filters being set, with a name, for alerts about new gigs. */
function SaveSearch({ filters, onSaved }: { filters: GigFilters; onSaved: () => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();

  if (!open) {
    return (
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Save this search and get alerts
      </Button>
    );
  }

  async function save() {
    if (!name.trim()) {
      setError("Give this search a name.");
      return;
    }
    setSaving(true);
    setError(undefined);
    try {
      await unwrap(
        api.POST("/api/v1/gigs/saved-searches/", {
          body: {
            name: name.trim(),
            params: toSavedParams(filters),
            alerts_enabled: true,
          } as never,
        }),
      );
      notify("Search saved. We'll tell you about new gigs that match.");
      onSaved();
    } catch (e) {
      const fields = fieldErrors(e as ApiError);
      setError(fields.name ?? fields.params ?? fields.root ?? describeError(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="filter-form__row">
      <TextField
        label="Name this search"
        value={name}
        maxLength={80}
        placeholder="Goa in January"
        error={error}
        onChange={(event) => setName(event.target.value)}
      />
      <Button busy={saving} busyLabel="Saving…" onClick={() => void save()}>
        Save
      </Button>
    </div>
  );
}

/** More filters: sort, role, stay, place, dates, stay length, verified hosts. */
export function FilterDialog({
  filters,
  onApply,
  onClose,
}: {
  filters: GigFilters;
  onApply: (filters: GigFilters) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(filters);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string>();
  const set = (patch: Partial<GigFilters>) => setDraft((d) => ({ ...d, ...patch }));

  function locate() {
    if (!("geolocation" in navigator)) {
      setLocationError("Your browser can't share your location. Search by city instead.");
      return;
    }
    setLocating(true);
    setLocationError(undefined);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        set({
          point: { latitude: position.coords.latitude, longitude: position.coords.longitude },
          radiusKm: draft.radiusKm ?? 50,
        });
      },
      () => {
        setLocating(false);
        setLocationError(
          "We couldn't get your location. Allow it in your browser, or search by city.",
        );
      },
      { timeout: 15_000, maximumAge: 600_000 },
    );
  }

  const sorts = SORTS.filter((s) => s.value !== "distance" || draft.point);

  return (
    <Dialog
      title="More filters"
      variant="drawer"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={() => setDraft(clearDialog(draft))}>
            Clear
          </Button>
          <Button onClick={() => onApply(draft)}>Show gigs</Button>
        </>
      }
    >
      <div className="filter-form">
        <SavedSearches onPick={onApply} />

        <SelectField
          label="Sort by"
          value={draft.sort}
          placeholder="Best fit"
          options={sorts.filter((s) => s.value !== "best_fit")}
          onChange={(event) => set({ sort: (event.target.value || "best_fit") as GigSort })}
        />

        <CheckboxGroup
          legend="Role"
          values={ROLES}
          selected={draft.roles}
          labels={ROLE_TEMPLATE_LABELS}
          onToggle={(role) => set({ roles: toggle(draft.roles, role) })}
        />
        <CheckboxGroup
          legend="Stay"
          values={STAY_TYPES}
          selected={draft.stayTypes}
          labels={STAY_TYPE_LABELS}
          onToggle={(stay) => set({ stayTypes: toggle(draft.stayTypes, stay) })}
        />

        <fieldset className="stack-sm">
          <legend>Where</legend>
          <TextField
            label="City"
            placeholder="Kasol, Goa, Rishikesh…"
            value={draft.city}
            maxLength={80}
            onChange={(event) => set({ city: event.target.value })}
          />
          {draft.point ? (
            <div className="filter-form__row">
              <SelectField
                label="Distance from you"
                value={String(draft.radiusKm ?? "")}
                placeholder="Any distance"
                options={RADIUS_OPTIONS.map((km) => ({ value: String(km), label: `${km} km` }))}
                onChange={(event) =>
                  set({ radiusKm: event.target.value ? Number(event.target.value) : null })
                }
              />
              <Button
                variant="ghost"
                onClick={() =>
                  set({
                    point: null,
                    radiusKm: null,
                    sort: draft.sort === "distance" ? "best_fit" : draft.sort,
                  })
                }
              >
                Stop using my location
              </Button>
            </div>
          ) : (
            <div>
              <Button variant="secondary" busy={locating} busyLabel="Finding you…" onClick={locate}>
                Near me
              </Button>
            </div>
          )}
          <FormError message={locationError} />
        </fieldset>

        <fieldset>
          <legend>Starting between</legend>
          <div className="filter-form__row">
            <TextField
              label="From"
              type="date"
              value={draft.startFrom}
              onChange={(event) => set({ startFrom: event.target.value })}
            />
            <TextField
              label="To"
              type="date"
              value={draft.startTo}
              min={draft.startFrom || undefined}
              onChange={(event) => set({ startTo: event.target.value })}
            />
          </div>
        </fieldset>

        <SelectField
          label="How long can you stay?"
          hint="Hides gigs that need a longer stay."
          value={draft.minStay ? String(draft.minStay) : ""}
          placeholder="Any length"
          options={STAY_OPTIONS.map((days) => ({ value: String(days), label: stayLabel(days) }))}
          onChange={(event) =>
            set({ minStay: event.target.value ? Number(event.target.value) : null })
          }
        />

        <label className="checkbox">
          <input
            type="checkbox"
            checked={draft.verifiedHosts}
            onChange={(event) => set({ verifiedHosts: event.target.checked })}
          />
          <span>
            Verified hosts only
            <span className="field__hint"> ID and property checked by Barterly</span>
          </span>
        </label>

        <SaveSearch filters={draft} onSaved={() => onApply(draft)} />
      </div>
    </Dialog>
  );
}
