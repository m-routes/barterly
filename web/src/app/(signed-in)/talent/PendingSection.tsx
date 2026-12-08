import { EmptyState } from "@/components/ui/states";

import { talentSection } from "./nav";

/**
 * A talent section still being built for the web: its heading, what it will do, and
 * that the Barterly app has it today.
 */
export function PendingSection({ href }: { href: string }) {
  const section = talentSection(href);
  return (
    <div className="page">
      <header className="page__header">
        <h1 className="page__title">{section.label}</h1>
      </header>
      <EmptyState
        title={section.pending.title}
        description={`${section.pending.description} Until then, use the Barterly app, signed in with this same number.`}
      />
    </div>
  );
}
