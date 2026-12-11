import type { Area } from "./area";

/** A sidebar entry. `icon` is a 24×24 line-icon path, decorative only. */
export type ShellSection = { href: string; label: string; icon: string };

/** The section a pathname belongs to; the area's home only matches exactly. */
export function activeIn<T extends ShellSection>(
  sections: readonly T[],
  area: Area,
  pathname: string,
): T | undefined {
  return sections.find((s) =>
    s.href === area ? pathname === area : pathname === s.href || pathname.startsWith(`${s.href}/`),
  );
}
