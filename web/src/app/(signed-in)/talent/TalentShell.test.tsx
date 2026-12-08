import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { jsonResponse, talentUser, vendorUser } from "../../../../test/http";
import { nav } from "../../../../test/navigation";
import type { SessionState } from "@/lib/session/session";

import { TALENT_SECTIONS, activeTalentSection } from "./nav";
import { PendingSection } from "./PendingSection";
import { TalentShell } from "./TalentShell";

vi.mock(
  "next/navigation",
  async () => (await import("../../../../test/navigation")).navigationMock,
);

const session = {
  state: { status: "signed-in", user: talentUser } as SessionState,
  reload: vi.fn(),
  signOut: vi.fn(),
};
vi.mock("@/lib/session/session", () => ({ useSession: () => session }));

beforeEach(() => {
  nav.reset();
  session.state = { status: "signed-in", user: talentUser };
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(200, { count: 2 })));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("TalentShell", () => {
  it("lists the talent sections in order and marks the current one", () => {
    nav.pathname = "/talent/applications/a1";
    render(<TalentShell>content</TalentShell>);
    const sidebar = within(screen.getByRole("navigation", { name: "Talent" }));
    expect(sidebar.getAllByRole("link").map((l) => l.textContent)).toEqual([
      "Home",
      "Find gigs",
      "Applications",
      "Trips",
      "Messages",
      "Wallet",
      "Verification",
      "Profile",
      "Privacy",
    ]);
    expect(sidebar.getByRole("link", { name: "Applications" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(sidebar.getByRole("link", { name: "Home" })).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("main")).toHaveTextContent("content");
  });

  it("keeps notifications inside the talent pages", () => {
    render(<TalentShell>content</TalentShell>);
    expect(screen.getByRole("link", { name: /^Notifications/ })).toHaveAttribute(
      "href",
      "/talent/notifications",
    );
  });

  it("sends talent who haven't finished their profile to set it up", () => {
    session.state = {
      status: "signed-in",
      user: { ...talentUser, profile_complete: false },
    };
    render(<TalentShell>content</TalentShell>);
    expect(nav.router.replace).toHaveBeenCalledWith("/onboarding/talent");
    expect(screen.queryByText("content")).not.toBeInTheDocument();
  });

  it("explains to a vendor that these pages are for talent", () => {
    session.state = { status: "signed-in", user: vendorUser };
    render(<TalentShell>content</TalentShell>);
    expect(screen.getByRole("heading", { name: "This page is for talent" })).toBeVisible();
    expect(screen.queryByText("content")).not.toBeInTheDocument();
  });
});

describe("talent nav", () => {
  it("matches home exactly and sections by prefix", () => {
    expect(activeTalentSection("/talent")?.label).toBe("Home");
    expect(activeTalentSection("/talent/gigs/g1")?.label).toBe("Find gigs");
    expect(activeTalentSection("/talent/notifications")).toBeUndefined();
  });

  it("gives every pending section copy that points to the app", () => {
    for (const section of TALENT_SECTIONS.filter((s) => s.pending.title)) {
      const { unmount } = render(<PendingSection href={section.href} />);
      expect(screen.getByRole("heading", { level: 1, name: section.label })).toBeVisible();
      expect(screen.getByText(/use the Barterly app/)).toBeVisible();
      unmount();
    }
  });
});
