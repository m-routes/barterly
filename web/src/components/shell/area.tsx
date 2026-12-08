"use client";

import { createContext, useContext } from "react";

/** Which signed-in area a page belongs to: the vendor console or the talent pages. */
export type Area = "/console" | "/talent";

const AreaContext = createContext<Area>("/console");

export function AreaProvider({ area, children }: { area: Area; children: React.ReactNode }) {
  return <AreaContext.Provider value={area}>{children}</AreaContext.Provider>;
}

/** The current area's base path; the console when outside any shell. */
export function useArea(): Area {
  return useContext(AreaContext);
}

/** A web link (absolute URL) as an in-app path, if it points inside `area`. */
export function areaPath(webUrl: string, area: Area): string | null {
  try {
    const url = new URL(webUrl);
    const inside = url.pathname === area || url.pathname.startsWith(`${area}/`);
    return inside ? `${url.pathname}${url.search}` : null;
  } catch {
    return null;
  }
}
