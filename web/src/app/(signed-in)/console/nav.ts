import { activeIn, type ShellSection } from "@/components/shell/sections";

/** The vendor console's sections, in sidebar order. */
export type ConsoleSection = ShellSection & {
  /** Empty-state copy until the section is built. */
  empty: { title: string; description: string };
};

export const CONSOLE_SECTIONS: readonly ConsoleSection[] = [
  {
    href: "/console",
    icon: "M4 13h6V4H4v9Zm0 7h6v-5H4v5Zm10 0h6v-9h-6v9Zm0-16v5h6V4h-6Z",
    label: "Dashboard",
    group: "Main menu",
    empty: {
      title: "Nothing to show yet",
      description:
        "Once you post gigs and talent apply, your bookings, applications and messages will show up here.",
    },
  },
  {
    href: "/console/arrivals",
    icon: "M3 12h13M11 6l6 6-6 6M20 4v16",
    label: "Arrivals",
    group: "Main menu",
    empty: {
      title: "No one arriving today",
      description: "Check talent in by scanning their pass, even without signal.",
    },
  },
  {
    href: "/console/gigs",
    icon: "M4 7h16v12H4zM9 7V5h6v2",
    label: "Gigs",
    group: "Main menu",
    empty: {
      title: "No gigs yet",
      description:
        "Gigs describe the help you need and what you offer in return. Post your first one.",
    },
  },
  {
    href: "/console/applicants",
    icon: "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm-6 9a6 6 0 0 1 12 0M17 11a3 3 0 0 0 0-6m4 15a6 6 0 0 0-4-5.6",
    label: "Applicants",
    group: "Main menu",
    empty: {
      title: "No applicants yet",
      description: "When talent apply to your gigs, you'll review and shortlist them here.",
    },
  },
  {
    href: "/console/messages",
    icon: "M4 5h16v11H9l-5 4z",
    label: "Messages",
    group: "Main menu",
    empty: {
      title: "No messages yet",
      description: "A chat opens when you shortlist or message an applicant.",
    },
  },
  {
    href: "/console/properties",
    icon: "M3 11 12 4l9 7M5 10v10h14V10M10 20v-5h4v5",
    label: "Properties",
    group: "Manage",
    empty: {
      title: "No properties yet",
      description: "Add the place talent will stay and work. Each gig belongs to a property.",
    },
  },
  {
    href: "/console/verification",
    icon: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4",
    label: "Verification",
    group: "Manage",
    empty: {
      title: "Not verified yet",
      description: "Verify your ID and your property to get badges on your gigs.",
    },
  },
  {
    href: "/console/talent",
    icon: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm5-2 4 4",
    label: "Talent search",
    group: "Manage",
    empty: {
      title: "Talent search is coming soon",
      description: "You'll be able to find artists, creators and more by skill, language and city.",
    },
  },
  {
    href: "/console/agreements",
    icon: "M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5",
    label: "Agreements",
    group: "Manage",
    empty: {
      title: "No agreements yet",
      description:
        "Agreements set out the work, the stay and the dates once you and the talent say yes.",
    },
  },
  {
    href: "/console/content",
    icon: "M4 5h16v14H4zM4 15l4-4 4 4 3-3 5 5",
    label: "Content",
    group: "Manage",
    empty: {
      title: "No content yet",
      description: "Reels, posts and photos talent hand in for barter and hybrid gigs.",
    },
  },
  {
    href: "/console/billing",
    icon: "M3 7h18v10H3zM3 11h18M7 15h3",
    label: "Billing",
    group: "Account",
    empty: {
      title: "No plan yet",
      description: "Choose a plan, and find your GST invoices here.",
    },
  },
  {
    href: "/console/privacy",
    icon: "M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z",
    label: "Privacy",
    group: "Account",
    empty: {
      title: "Your privacy settings",
      description: "Consents, a copy of your data, corrections and deleting your account.",
    },
  },
  {
    href: "/console/help",
    icon: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17v.5",
    label: "Help",
    group: "Account",
    empty: {
      title: "Help and feedback",
      description: "Write to the Barterly team and see their replies.",
    },
  },
  {
    href: "/console/analytics",
    icon: "M4 20V10m6 10V4m6 16v-7m4 7H2",
    label: "Analytics",
    group: "Account",
    empty: {
      title: "No data yet",
      description: "See how your gigs perform: views, applications and completed stays.",
    },
  },
];

export function sectionFor(href: string): ConsoleSection {
  const section = CONSOLE_SECTIONS.find((s) => s.href === href);
  if (!section) throw new Error(`Unknown console section: ${href}`);
  return section;
}

/** The section a pathname belongs to (the dashboard only matches exactly). */
export function activeSection(pathname: string): ConsoleSection | undefined {
  return activeIn(CONSOLE_SECTIONS, "/console", pathname);
}
