import { describe, expect, it } from "vitest";

import {
  NO_FILTERS,
  clearDialog,
  dialogCount,
  filtersFrom,
  filtersFromSearch,
  isFiltered,
  toParams,
  toSavedParams,
  toSearch,
} from "./filters";

describe("gig filters", () => {
  it("reads the landing page's ?q= and ignores what it doesn't know", () => {
    const f = filtersFromSearch(
      new URLSearchParams("q=mural&compensation_model=barter,bogus&sort=nope&min_stay=-3"),
    );
    expect(f.q).toBe("mural");
    expect(f.payModels).toEqual(["barter"]);
    expect(f.sort).toBe("best_fit");
    expect(f.minStay).toBeNull();
  });

  it("round-trips through the URL", () => {
    const f = {
      ...NO_FILTERS,
      payModels: ["paid", "barter"] as const,
      roles: ["content_creator" as const],
      city: " Goa ",
      point: { latitude: 15.5527, longitude: 73.7517 },
      radiusKm: 25,
      startFrom: "2026-12-20",
      womenFriendly: true,
      minStay: 14,
      sort: "distance" as const,
    };
    const search = toSearch({ ...f, payModels: [...f.payModels] });
    expect(search).toBe(
      "compensation_model=barter%2Cpaid&role=content_creator&city=Goa&latitude=15.5527" +
        "&longitude=73.7517&radius_km=25&start_from=2026-12-20&women_friendly=true&min_stay=14" +
        "&sort=distance",
    );
    expect(toSearch(filtersFromSearch(new URLSearchParams(search)))).toBe(search);
  });

  it("leaves out what the API would refuse", () => {
    const params = toParams({
      ...NO_FILTERS,
      radiusKm: 50,
      sort: "distance",
      startFrom: "2027-01-10",
      startTo: "2026-12-20",
    });
    expect(params).toEqual({ start_from: "2027-01-10" });
  });

  it("saves lists as arrays and reads them back", () => {
    const f = { ...NO_FILTERS, stayTypes: ["tent" as const, "dorm_bed" as const], minStay: 30 };
    const saved = toSavedParams(f);
    expect(saved).toEqual({ stay_type: ["dorm_bed", "tent"], min_stay: 30 });
    expect(filtersFrom(saved)).toEqual({ ...f, stayTypes: ["dorm_bed", "tent"] });
    expect(filtersFrom({ verified_hosts: true, latitude: 12, longitude: 77 })).toMatchObject({
      verifiedHosts: true,
      point: { latitude: 12, longitude: 77 },
    });
  });

  it("counts and clears the dialog's filters", () => {
    const f = {
      ...NO_FILTERS,
      q: "yoga",
      payModels: ["volunteer" as const],
      city: "Kasol",
      verifiedHosts: true,
    };
    expect(dialogCount(f)).toBe(2);
    expect(clearDialog(f)).toEqual({ ...NO_FILTERS, q: "yoga", payModels: ["volunteer"] });
    expect(isFiltered(NO_FILTERS)).toBe(false);
    expect(isFiltered({ ...NO_FILTERS, sort: "newest" })).toBe(false);
    expect(isFiltered(f)).toBe(true);
  });
});
