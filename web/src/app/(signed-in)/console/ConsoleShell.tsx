"use client";

import { RequireRole } from "@/components/auth/RequireRole";
import { AppShell } from "@/components/shell/AppShell";

import { CONSOLE_SECTIONS } from "./nav";

/** The vendor console frame: only vendors with a complete profile get in. */
export function ConsoleShell({ children }: { children: React.ReactNode }) {
  return (
    <RequireRole role="vendor" requireComplete>
      {(user) => (
        <AppShell
          area="/console"
          navLabel="Console"
          sections={CONSOLE_SECTIONS}
          account={user.phone}
        >
          {children}
        </AppShell>
      )}
    </RequireRole>
  );
}
