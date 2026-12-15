import Link from "next/link";

import "./dashboard.css";

/** Line-icon paths for dashboard cards, 24×24, decorative. */
export const DASH_ICONS = {
  gigs: "M4 7h16v12H4zM9 7V5h6v2",
  arrivals: "M3 12h13M11 6l6 6-6 6M20 4v16",
  staying: "M3 11 12 4l9 7M5 10v10h14V10M10 20v-5h4v5",
  messages: "M4 5h16v11H9l-5 4z",
  checklist: "M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2",
  applications: "M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6",
  trips: "M4 8h16v11H4zM9 8V5h6v3",
  wallet: "M4 7h15v12H4zM4 7l11-3v3M15 13h2",
  profile: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 9a7 7 0 0 1 14 0",
} as const;

/** The small tinted square behind a card's icon. */
export function DashIcon({ path }: { path: string }) {
  return (
    <span className="dash-icon" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="18" height="18" focusable="false">
        <path
          d={path}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}

/** One number on a dashboard, linking to where it comes from. A dash when it couldn't load. */
export function DashStat({
  label,
  value,
  icon,
  href,
}: {
  label: string;
  value: number | string | null;
  icon: string;
  href: string;
}) {
  return (
    <Link href={href} className="dash-card dash-stat">
      <span className="dash-card__head">
        <DashIcon path={icon} />
        <span className="dash-stat__label">{label}</span>
      </span>
      <span className="dash-stat__value">{value ?? "–"}</span>
    </Link>
  );
}

/** A dashboard card's header row: icon, title, and an optional "All" link. */
export function DashHead({
  id,
  icon,
  title,
  more,
}: {
  id: string;
  icon: string;
  title: string;
  more?: { href: string; label: string };
}) {
  return (
    <div className="dash-card__head">
      <DashIcon path={icon} />
      <h2 id={id} className="dash-card__title">
        {title}
      </h2>
      {more ? (
        <Link href={more.href} className="dash-card__more">
          All<span className="visually-hidden"> {more.label}</span>
        </Link>
      ) : null}
    </div>
  );
}

/** A card that can't load shows a dash instead of failing the whole dashboard. */
export function optional<T>(promise: Promise<T>): Promise<T | null> {
  return promise.catch(() => null);
}
