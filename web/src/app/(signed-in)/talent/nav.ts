import { activeIn, type ShellSection } from "@/components/shell/sections";

/**
 * The talent pages' sections, in sidebar order. They mirror the Barterly app, so
 * talent can do everything on the web too.
 */
export type TalentSection = ShellSection & {
  /** Placeholder copy while the section is still being built for the web. */
  pending: { title: string; description: string };
};

export const TALENT_SECTIONS: readonly TalentSection[] = [
  {
    href: "/talent",
    label: "Home",
    group: "Main menu",
    icon: "M3 11 12 4l9 7M5 10v10h14V10M10 20v-5h4v5",
    pending: { title: "", description: "" },
  },
  {
    href: "/talent/gigs",
    label: "Find gigs",
    group: "Main menu",
    icon: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm5-2 4 4",
    pending: {
      title: "Finding gigs on the web is almost here",
      description: "Browse gigs by place, dates and pay model, and apply.",
    },
  },
  {
    href: "/talent/applications",
    label: "Applications",
    group: "Main menu",
    icon: "M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5",
    pending: {
      title: "Your applications on the web are almost here",
      description: "Follow each application, pick interview times and answer offers.",
    },
  },
  {
    href: "/talent/trips",
    label: "Trips",
    group: "Main menu",
    icon: "M4 7h16v12H4zM9 7V5h6v2M4 12h16",
    pending: {
      title: "Trips on the web are almost here",
      description: "Sign agreements, and see your booking, your pass, hours and deliverables.",
    },
  },
  {
    href: "/talent/messages",
    label: "Messages",
    group: "Main menu",
    icon: "M4 5h16v11H9l-5 4z",
    pending: {
      title: "Messages on the web are almost here",
      description: "Chat with hosts about your applications and trips.",
    },
  },
  {
    href: "/talent/wallet",
    label: "Wallet",
    group: "Account",
    icon: "M3 7h18v12H3zM3 7l3-3h12l3 3M16 13h2",
    pending: {
      title: "Your wallet on the web is almost here",
      description: "Stipends and payouts, your bank account or UPI, and your history.",
    },
  },
  {
    href: "/talent/verification",
    label: "Verification",
    group: "Account",
    icon: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4",
    pending: {
      title: "Verification on the web is almost here",
      description: "Verify your ID and your social accounts to get badges hosts trust.",
    },
  },
  {
    href: "/talent/profile",
    label: "Profile",
    group: "Account",
    icon: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 9a7 7 0 0 1 14 0",
    pending: { title: "", description: "" },
  },
  {
    href: "/talent/privacy",
    label: "Privacy",
    group: "Account",
    icon: "M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z",
    pending: { title: "", description: "" },
  },
];

export function talentSection(href: string): TalentSection {
  const section = TALENT_SECTIONS.find((s) => s.href === href);
  if (!section) throw new Error(`Unknown talent section: ${href}`);
  return section;
}

/** The section a pathname belongs to (home only matches exactly). */
export function activeTalentSection(pathname: string): TalentSection | undefined {
  return activeIn(TALENT_SECTIONS, "/talent", pathname);
}
