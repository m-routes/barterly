"use client";

import { RequireRole } from "@/components/auth/RequireRole";
import { AppShell } from "@/components/shell/AppShell";

import { TALENT_SECTIONS } from "./nav";

/** The talent frame: only talent with a complete profile get in. */
export function TalentShell({ children }: { children: React.ReactNode }) {
  return (
    <RequireRole role="talent" requireComplete>
      {(user) => (
        <AppShell area="/talent" navLabel="Talent" sections={TALENT_SECTIONS} account={user.phone}>
          {children}
        </AppShell>
      )}
    </RequireRole>
  );
}
