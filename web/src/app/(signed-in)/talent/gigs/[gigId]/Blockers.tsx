import Link from "next/link";

import type { Blocker } from "@/components/talent/discover/gig";

/** Why the talent can't apply yet, each with where to fix it. */
export function Blockers({ title, blockers }: { title: string; blockers: Blocker[] }) {
  return (
    <section className="panel stack-sm" role="alert" aria-labelledby="blockers-title">
      <h2 id="blockers-title" className="panel__title">
        {title}
      </h2>
      <ul className="blockers">
        {blockers.map((b, i) => (
          <li key={`${b.code}-${i}`}>
            <span>{b.message}</span>
            {b.action ? (
              <Link className="button button--secondary" href={b.action.href}>
                {b.action.label}
              </Link>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
