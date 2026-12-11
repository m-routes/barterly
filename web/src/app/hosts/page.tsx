import type { Metadata } from "next";
import Link from "next/link";

import { HeroArt } from "@/components/landing/HeroArt";
import { LegalFooter } from "@/components/legal/LegalFooter";
import { Logo } from "@/components/Logo";
import { PAY_MODELS, type PayModel } from "@/lib/payModels";

import "../landing.css";

/** Talent search lives in the console; signed-out visitors are sent to sign in first. */
const TALENT_SEARCH = "/console/talent";

/** Talent types from the profile's choice list (apps/profiles/constants.py). */
const CHIPS = [
  { label: "Artists", query: "artist", tone: "coral" },
  { label: "Photographers", query: "photographer", tone: "lavender" },
  { label: "Content creators", query: "content creator", tone: "sun" },
  { label: "Baristas", query: "barista", tone: "sky" },
] as const;

/** Business types from the same choice list, in place of a strip of customer logos. */
const HOST_TYPES = [
  { label: "Hostels", icon: "M4 20V9l8-5 8 5v11M9 20v-6h6v6" },
  { label: "Homestays", icon: "M3 11l9-7 9 7M6 9v11h12V9M10 20v-5h4v5" },
  {
    label: "Cafés",
    icon: "M4 8h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V8zM16 10h2a2 2 0 0 1 0 4h-2M7 3v2M11 3v2",
  },
  { label: "Camps", icon: "M3 20L12 4l9 16H3zM12 4v16M9 20l3-5 3 5" },
  {
    label: "Farm stays",
    icon: "M12 20V10M12 10c0-4 3-6 7-6 0 4-3 6-7 6zM12 13c0-3-2-5-6-5 0 3 2 5 6 5M5 20h14",
  },
  { label: "Tour operators", icon: "M3 18l5-11 4 7 3-4 6 8H3zM16 6a2 2 0 1 0 0-.01" },
] as const;

const STEPS = [
  {
    title: "Tell us about your place",
    text: "Hostel, homestay, café, camp or tour: set up your business profile in a few minutes.",
  },
  {
    title: "Post what you need",
    text: "A mural, a menu refresh, reels for your stay, help at the front desk.",
  },
  {
    title: "Pick your talent",
    text: "Review applicants, agree the terms, and host them for the stay.",
  },
];

export const metadata: Metadata = {
  title: "Barterly for hosts: find talent for your stay",
  description:
    "Hostels, homestays, cafés and camps: post a gig and host artists, photographers and creators for a stay, meals or pay.",
};

export default function HostsLanding() {
  return (
    <div className="landing">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <header className="landing__header">
        <Logo />
        <nav className="landing__nav" aria-label="Main">
          <ul className="landing__nav-list">
            <li>
              <a href="#how-it-works">How it works</a>
            </li>
            <li>
              <a href="#ways-to-work">Ways to work</a>
            </li>
            <li>
              <Link href="/">For travellers</Link>
            </li>
            <li>
              <Link href="/login">Sign in</Link>
            </li>
          </ul>
        </nav>
        <div className="landing__cta">
          <Link href="/console/gigs/new" className="button button--secondary">
            Post a gig
          </Link>
          <Link href="/" className="button button--primary">
            I&apos;m a traveller
          </Link>
        </div>
      </header>

      <main id="main">
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero__copy">
            <h1 id="hero-title" className="hero__title">
              <span className="hero__blob" aria-hidden="true" />
              Find the{" "}
              <del className="hero__struck" aria-hidden="true">
                cheapest
              </del>{" "}
              <span className="hero__accent">right</span> talent for your stay.
            </h1>
            <p className="hero__lead">
              Artists, photographers, creators and skilled travellers across India, ready to trade
              their work for a stay, meals or pay.
            </p>

            <form className="hero-search" action={TALENT_SEARCH} method="get" role="search">
              <label htmlFor="hero-search-q" className="visually-hidden">
                Search skills or cities
              </label>
              <input
                id="hero-search-q"
                className="hero-search__input"
                name="q"
                type="search"
                placeholder="Try: muralist, or Goa"
                autoComplete="off"
              />
              <button type="submit" className="button button--primary hero-search__button">
                Search
              </button>
            </form>

            <ul className="chips" aria-label="Popular talent">
              {CHIPS.map((chip) => (
                <li key={chip.query}>
                  <Link
                    href={`${TALENT_SEARCH}?q=${encodeURIComponent(chip.query)}`}
                    className={`chip chip--${chip.tone}`}
                  >
                    {chip.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <HeroArt />
        </section>

        <section className="landing__band" aria-label="Why hosts use Barterly">
          <aside className="promise-card" aria-labelledby="promise-title">
            <div className="promise-card__who">
              <span className="avatar avatar--lg avatar--coral" aria-hidden="true">
                b
              </span>
              <p>
                <strong id="promise-title">Our promise to hosts</strong>
                <br />
                The Barterly team
              </p>
            </div>
            <p className="promise-card__quote">
              Every stay starts with a written agreement: the work, the hours and what each side
              gets in return, agreed before anyone arrives.
            </p>
            <a href="#how-it-works" className="promise-card__link">
              <span className="promise-card__play" aria-hidden="true" />
              See how it works
            </a>
          </aside>

          <div className="host-types">
            <h2 className="host-types__title">Made for the places travellers love.</h2>
            <ul className="host-types__grid" aria-label="Places that host on Barterly">
              {HOST_TYPES.map((host) => (
                <li key={host.label} className="host-types__item">
                  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                    <path d={host.icon} />
                  </svg>
                  {host.label}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="how-it-works" className="landing__section" aria-labelledby="how-title">
          <h2 id="how-title" className="section-title">
            How it works
          </h2>
          <ol className="steps">
            {STEPS.map((step, index) => (
              <li key={step.title} className="steps__item">
                <span className="steps__number" aria-hidden="true">
                  {index + 1}
                </span>
                <h3 className="steps__title">{step.title}</h3>
                <p className="steps__text">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="ways-to-work" className="landing__section" aria-labelledby="pay-title">
          <h2 id="pay-title" className="section-title">
            Ways to work together
          </h2>
          <ul className="pay-models" aria-label="Pay models">
            {(Object.keys(PAY_MODELS) as PayModel[]).map((model) => (
              <li key={model} className="pay-models__item">
                <strong className="pay-models__label">{PAY_MODELS[model].label}</strong>
                <span>{PAY_MODELS[model].summary}</span>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <footer className="landing__footer">
        <p>© Barterly. Made for travel and hospitality in India.</p>
      </footer>
      <LegalFooter />
    </div>
  );
}
