import type { CompensationModel, RoleTemplate, StayType } from "@/lib/api/types";

/**
 * What talent can filter gigs by, mirroring the app's DiscoveryFilters
 * (mobile/lib/src/discover/discovery_filters.dart) and the API's query
 * (backend apps/discovery/filters.py). The page keeps them in its URL, so a
 * search can be shared, survives a reload, and the landing page can send `?q=`.
 */

export type GigSort = "best_fit" | "newest" | "start_date" | "distance";

export const SORTS: ReadonlyArray<{ value: GigSort; label: string }> = [
  { value: "best_fit", label: "Best fit" },
  { value: "newest", label: "Newest" },
  { value: "start_date", label: "Starting soonest" },
  { value: "distance", label: "Nearest" },
];

export const PAY_MODELS: readonly CompensationModel[] = ["volunteer", "barter", "hybrid", "paid"];
export const ROLES: readonly RoleTemplate[] = [
  "volunteer",
  "content_creator",
  "trip_leader",
  "specialist",
];
export const STAY_TYPES: readonly StayType[] = [
  "none",
  "dorm_bed",
  "shared_room",
  "private_room",
  "tent",
];
export const STAY_OPTIONS = [7, 14, 30, 60] as const;
export const RADIUS_OPTIONS = [10, 25, 50, 100, 250] as const;

export type GigFilters = {
  payModels: CompensationModel[];
  roles: RoleTemplate[];
  stayTypes: StayType[];
  city: string;
  q: string;
  /** A point to measure distance from (the talent's location). */
  point: { latitude: number; longitude: number } | null;
  radiusKm: number | null;
  /** ISO dates ("2026-12-20"), or "" for any. */
  startFrom: string;
  startTo: string;
  womenFriendly: boolean;
  verifiedHosts: boolean;
  minStay: number | null;
  sort: GigSort;
};

export const NO_FILTERS: GigFilters = {
  payModels: [],
  roles: [],
  stayTypes: [],
  city: "",
  q: "",
  point: null,
  radiusKm: null,
  startFrom: "",
  startTo: "",
  womenFriendly: false,
  verifiedHosts: false,
  minStay: null,
  sort: "best_fit",
};

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function list<T extends string>(value: unknown, allowed: readonly T[]): T[] {
  const parts = Array.isArray(value)
    ? value.filter((v): v is string => typeof v === "string")
    : typeof value === "string"
      ? value.split(",")
      : [];
  const picked = parts.filter((p): p is T => (allowed as readonly string[]).includes(p));
  return [...new Set(picked)].sort();
}

function number(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value !== "string" || value.trim() === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function flag(value: unknown): boolean {
  return value === true || value === "true";
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function date(value: unknown): string {
  return typeof value === "string" && ISO_DATE.test(value) ? value : "";
}

/**
 * Filters from the API's parameter names: a URL's query (strings, lists as
 * commas) or a saved search's `params` (lists as arrays, numbers, booleans).
 * Anything unknown or malformed is dropped.
 */
export function filtersFrom(params: Record<string, unknown>): GigFilters {
  const latitude = number(params.latitude);
  const longitude = number(params.longitude);
  const minStay = number(params.min_stay);
  const sort = SORTS.find((s) => s.value === params.sort)?.value ?? "best_fit";
  return {
    payModels: list(params.compensation_model, PAY_MODELS),
    roles: list(params.role, ROLES),
    stayTypes: list(params.stay_type, STAY_TYPES),
    city: text(params.city),
    q: text(params.q),
    point: latitude !== null && longitude !== null ? { latitude, longitude } : null,
    radiusKm: number(params.radius_km),
    startFrom: date(params.start_from),
    startTo: date(params.start_to),
    womenFriendly: flag(params.women_friendly),
    verifiedHosts: flag(params.verified_hosts),
    minStay: minStay !== null && minStay > 0 ? Math.round(minStay) : null,
    sort,
  };
}

export function filtersFromSearch(search: URLSearchParams): GigFilters {
  return filtersFrom(Object.fromEntries(search.entries()));
}

/**
 * The API's parameters for GET /api/v1/gigs/, also used for the page's URL.
 * Leaves out what the API would refuse (a radius or the distance sort without a
 * point, dates in the wrong order) and the default sort.
 */
export function toParams(f: GigFilters): Record<string, string> {
  const params: Record<string, string> = {};
  const join = (values: readonly string[]) => [...values].sort().join(",");
  if (f.payModels.length) params.compensation_model = join(f.payModels);
  if (f.roles.length) params.role = join(f.roles);
  if (f.stayTypes.length) params.stay_type = join(f.stayTypes);
  if (f.city.trim()) params.city = f.city.trim();
  if (f.q.trim()) params.q = f.q.trim();
  if (f.point) {
    params.latitude = f.point.latitude.toFixed(4);
    params.longitude = f.point.longitude.toFixed(4);
    if (f.radiusKm) params.radius_km = String(f.radiusKm);
  }
  if (f.startFrom) params.start_from = f.startFrom;
  if (f.startTo && !(f.startFrom && f.startTo < f.startFrom)) params.start_to = f.startTo;
  if (f.womenFriendly) params.women_friendly = "true";
  if (f.verifiedHosts) params.verified_hosts = "true";
  if (f.minStay) params.min_stay = String(f.minStay);
  const sort = f.sort === "distance" && !f.point ? "best_fit" : f.sort;
  if (sort !== "best_fit") params.sort = sort;
  return params;
}

export function toSearch(f: GigFilters): string {
  return new URLSearchParams(toParams(f)).toString();
}

/** A saved search's `params`: the same names, with lists as arrays and real numbers. */
export function toSavedParams(f: GigFilters): Record<string, unknown> {
  const saved: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(toParams(f))) {
    if (key === "compensation_model" || key === "role" || key === "stay_type") {
      saved[key] = value.split(",");
    } else if (["latitude", "longitude", "radius_km", "min_stay"].includes(key)) {
      saved[key] = Number(value);
    } else if (key === "women_friendly" || key === "verified_hosts") {
      saved[key] = true;
    } else {
      saved[key] = value;
    }
  }
  return saved;
}

/** How many filters the "More filters" dialog sets: shown on its button. */
export function dialogCount(f: GigFilters): number {
  return [
    f.roles.length > 0,
    f.stayTypes.length > 0,
    f.city.trim() !== "",
    f.point !== null,
    f.startFrom !== "" || f.startTo !== "",
    f.verifiedHosts,
    f.minStay !== null,
    f.sort !== "best_fit",
  ].filter(Boolean).length;
}

export function isFiltered(f: GigFilters): boolean {
  return toSearch({ ...f, sort: "best_fit" }) !== "";
}

/** Clears what the dialog sets; keeps the search, pay models and women-friendly. */
export function clearDialog(f: GigFilters): GigFilters {
  return { ...NO_FILTERS, q: f.q, payModels: f.payModels, womenFriendly: f.womenFriendly };
}

export function toggle<T>(values: readonly T[], value: T): T[] {
  return values.includes(value) ? values.filter((v) => v !== value) : [...values, value];
}
