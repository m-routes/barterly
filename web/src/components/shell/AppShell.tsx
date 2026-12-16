"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { Logo } from "@/components/Logo";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { NotificationsLink } from "@/components/notifications/NotificationsLink";
import { useUnreadCount } from "@/components/notifications/useUnreadCount";
import { Button } from "@/components/ui/Button";
import { useSession } from "@/lib/session/session";

import { AreaProvider, type Area } from "./area";
import { activeIn, groupSections, type ShellSection } from "./sections";
import "./shell.css";

import { DemoBanner } from "./DemoBanner";

function SectionIcon({ path }: { path: string }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
      <path
        d={path}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

function Sidebar({
  area,
  navLabel,
  sections,
  account,
  unread,
  onNavigate,
}: {
  area: Area;
  navLabel: string;
  sections: readonly ShellSection[];
  account: string;
  unread: number;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const active = activeIn(sections, area, pathname);
  const { signOut } = useSession();
  return (
    <>
      <nav aria-label={navLabel} className="sidebar__nav">
        {groupSections(sections).map((group) => (
          <div key={group.label} className="sidebar__group">
            {group.label ? (
              <p className="sidebar__group-label" aria-hidden="true">
                {group.label}
              </p>
            ) : null}
            <ul className="sidebar__list">
              {group.sections.map((section) => (
                <li key={section.href}>
                  <Link
                    href={section.href}
                    className="sidebar__link"
                    aria-current={active?.href === section.href ? "page" : undefined}
                    onClick={onNavigate}
                  >
                    <SectionIcon path={section.icon} />
                    {section.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className="sidebar__footer">
        <NotificationsLink unread={unread} onNavigate={onNavigate} />
        <p className="sidebar__account">
          Signed in as <span className="sidebar__phone">{account}</span>
        </p>
        <Button variant="ghost" block onClick={() => void signOut()}>
          Sign out
        </Button>
      </div>
    </>
  );
}

/**
 * The signed-in frame shared by the vendor console and the talent pages: a sidebar
 * (a menu on phones), the notification bell, and the page. Escape closes the menu.
 */
export function AppShell({
  area,
  navLabel,
  sections,
  account,
  children,
}: {
  area: Area;
  navLabel: string;
  sections: readonly ShellSection[];
  account: string;
  children: React.ReactNode;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const { unread, refresh } = useUnreadCount();

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        menuButton.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  return (
    <AreaProvider area={area}>
      <div className="console">
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <header className="console__topbar">
          <Logo href={area} />
          <button
            ref={menuButton}
            type="button"
            className="menu-button"
            aria-expanded={menuOpen}
            aria-controls="console-sidebar"
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span className="visually-hidden">{menuOpen ? "Close menu" : "Open menu"}</span>
            <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
              <path
                d={menuOpen ? "M6 6l12 12M18 6 6 18" : "M4 7h16M4 12h16M4 17h16"}
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </header>
        <aside
          id="console-sidebar"
          className={`console__sidebar${menuOpen ? " console__sidebar--open" : ""}`}
        >
          <div className="console__brand">
            <Logo href={area} />
          </div>
          <Sidebar
            area={area}
            navLabel={navLabel}
            sections={sections}
            account={account}
            unread={unread}
            onNavigate={() => setMenuOpen(false)}
          />
        </aside>
        <main id="main" className="console__main" tabIndex={-1}>
          <DemoBanner />
          <div className="console__utility">
            <NotificationBell unread={unread} onRead={() => void refresh()} />
          </div>
          {children}
        </main>
      </div>
    </AreaProvider>
  );
}
