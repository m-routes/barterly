import type { Area } from "./area";

/** A sidebar entry. `icon` is a 24×24 line-icon path, decorative only. */
export type ShellSection = { href: string; label: string; icon: string; group?: string };

/** Sections in sidebar order, gathered under their group label (in first-seen order). */
export function groupSections<T extends ShellSection>(
  sections: readonly T[],
): { label: string; sections: T[] }[] {
  const groups: { label: string; sections: T[] }[] = [];
  for (const section of sections) {
    const label = section.group ?? "";
    let group = groups.find((g) => g.label === label);
    if (!group) {
      group = { label, sections: [] };
      groups.push(group);
    }
    group.sections.push(section);
  }
  return groups;
}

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
