import type { Metadata } from "next";
import { DM_Sans } from "next/font/google";
import Link from "next/link";
import type { ReactNode } from "react";

import { DESTINATIONS, DestinationArt, placeAt } from "@/components/landing/destinations";
import { CornerMaps, HeroMap, MiniMap } from "@/components/landing/maps";
import { LegalFooter } from "@/components/legal/LegalFooter";
import { Logo } from "@/components/Logo";
import { PAY_MODELS, type PayModel } from "@/lib/payModels";

import "./travel.css";

/** A light geometric sans for headings; body text keeps the site fonts. */
const display = DM_Sans({ subsets: ["latin"], variable: "--font-display" });

export const metadata: Metadata = {
  title: "Barterly: work, stay and explore India",
  description:
    "Trade your skills for a stay, meals or pay at hostels, homestays, cafés and camps across India.",
};

/** Signed-out travellers are sent to sign in first, then land on these results. */
const GIG_SEARCH = "/talent/gigs";

/**
 * Everything drawn inside `Mock` is a picture of the app with sample data: hidden from
 * screen readers, which get each section's heading and text instead.
 */
function Mock({ className, children }: { className: string; children: ReactNode }) {
  return (
    <div className={`mock ${className}`} aria-hidden="true">
      {children}
    </div>
  );
}

function Pin({ n }: { n: number }) {
  return <span className="pin">{n}</span>;
}

function Tabs({ active, labels }: { active: number; labels: string[] }) {
  return (
    <span className="mock-tabs">
      {labels.map((label, index) => (
        <span key={label} className={index === active ? "is-active" : undefined}>
          {label}
        </span>
      ))}
    </span>
  );
}

const DAY = [
  { time: "08:00", title: "Check in with your pass", note: "Front desk, Saltwater Cafe" },
  { time: "10:00", title: "Shoot the menu reel", note: "Two hours, kitchen and terrace" },
  { time: "13:00", title: "Lunch on the house", note: "Part of your stay" },
];

const SAVED = [
  { host: "Riverbend Hostel", meta: "Mural · Manali", status: "Applied", tone: "sand" },
  { host: "Saltwater Cafe", meta: "Reels · Goa", status: "Offer", tone: "coral" },
  { host: "Old Town Homestay", meta: "Front desk · Leh", status: "Confirmed", tone: "sea" },
  { host: "Ganga View Camp", meta: "Photos · Rishikesh", status: "Applied", tone: "sand" },
  { host: "Cliffside Hostel", meta: "Barista · Varkala", status: "Confirmed", tone: "sea" },
  { host: "Blue Door Café", meta: "Menu art · Pondicherry", status: "Not applied", tone: "plain" },
  { host: "Boulder Camp", meta: "Guide · Hampi", status: "Not applied", tone: "plain" },
];

const SEASON = [
  {
    month: "January",
    title: "A mural in Manali",
    text: "Paint the lobby wall at a hostel by the river, four hours a day. Bed and two meals.",
    city: "Manali",
    seed: 3,
  },
  {
    month: "March",
    title: "Photos in Rishikesh",
    text: "Shoot a riverside camp for its new season. A tent of your own and a small stipend.",
    city: "Rishikesh",
    seed: 8,
  },
  {
    month: "June",
    title: "Front desk in Leh",
    text: "Mornings at a homestay's desk, afternoons for the mountains. A paid role.",
    city: "Leh",
    seed: 13,
  },
];

const HOURS = [
  "09:00",
  "10:00",
  "11:00",
  "12:00",
  "13:00",
  "14:00",
  "15:00",
  "16:00",
  "17:00",
  "18:00",
  "19:00",
  "20:00",
];

export default function TravellerLanding() {
  return (
    <div className={`travel ${display.variable}`}>
      <a href="#main" className="skip-link">
        Skip to content
      </a>

      <header className="travel__header">
        <Logo />
        <nav className="travel__nav" aria-label="Main">
          <ul className="travel__nav-list">
            <li>
              <a href="#how-it-works">How it works</a>
            </li>
            <li>
              <a href="#places">Places</a>
            </li>
            <li>
              <Link href="/hosts">For hosts</Link>
            </li>
            <li>
              <Link href="/demo">Demo</Link>
            </li>
            <li>
              <Link href="/login">Sign in</Link>
            </li>
          </ul>
        </nav>
        <div className="travel__cta">
          <Link href="/console/gigs/new" className="travel__button travel__button--outline">
            Post a gig
          </Link>
          <Link href={GIG_SEARCH} className="travel__button travel__button--white">
            Find gigs <span aria-hidden="true">→</span>
          </Link>
        </div>
      </header>

      <main id="main">
        <section className="hero" aria-labelledby="hero-title">
          <HeroMap className="hero__map" />
          <div className="hero__copy">
            <h1 id="hero-title" className="hero__title">
              Work a little.
              <br /> Stay a while.
            </h1>
            <p className="hero__lead">
              Hostels, cafés and camps across India swap a bed, meals or pay for what you do. The
              rest of the day is yours.
            </p>
            <div className="hero__actions">
              <Link href={GIG_SEARCH} className="travel__button travel__button--green">
                Find a gig <span aria-hidden="true">→</span>
              </Link>
              <a href="#sample" className="travel__button travel__button--ghost">
                See a sample stay
              </a>
              <Link href="/demo" className="travel__button travel__button--ghost">
                Try the demo
              </Link>
            </div>
          </div>

          <div className="hero__cards">
            <Mock className="card card--photo">
              <DestinationArt place={placeAt(1)} id="hero-photo" className="card__photo" />
              <span className="card__caption">Saltwater Cafe, Goa</span>
              <span className="card__saved">
                <span className="card__bookmark" /> Saved to your gigs
              </span>
            </Mock>

            <Mock className="card card--plan">
              <span className="card__brand">
                <span className="card__flag" /> barterly <span className="card__dots">•••</span>
              </span>
              <span className="card__title">Goa, at your pace</span>
              <span className="card__dates">6 to 26 January 2027</span>
              <Tabs active={0} labels={["Week 1", "Week 2", "Week 3"]} />
              <span className="card__day">
                <strong>Saltwater Cafe</strong> <span>Mon, 6 Jan</span>
              </span>
              <span className="timeline">
                {DAY.map((item, index) => (
                  <span key={item.time} className="timeline__row">
                    <span className="timeline__time">{item.time}</span>
                    <Pin n={index + 1} />
                    <span className="timeline__body">
                      <strong>{item.title}</strong>
                      <span>{item.note}</span>
                    </span>
                    <span className="timeline__grip">⋮⋮</span>
                  </span>
                ))}
              </span>
              <span className="card__add">+ Add a gig</span>
            </Mock>

            <Mock className="card card--map">
              <span className="card__head">
                Your stay, in view <span>Week 1</span>
              </span>
              <MiniMap
                seed={4}
                className="card__map"
                stops={[
                  { x: 70, y: 70, label: "Cafe" },
                  { x: 150, y: 120 },
                  { x: 205, y: 180, label: "Beach" },
                ]}
              />
            </Mock>
          </div>
        </section>

        <section id="how-it-works" className="section" aria-labelledby="plan-title">
          <div className="section__intro section__intro--center">
            <h2 id="plan-title" className="section__title">
              All those saved gigs.
              <br /> Finally, one plan.
            </h2>
            <p>Apply, sign, check in and get paid, each step with its own place.</p>
          </div>
          <Mock className="panel panel--plan">
            <span className="panel__side">
              <span className="card__brand">
                <span className="card__flag" /> barterly
              </span>
              <span className="panel__nav is-active">▦ Trips</span>
              <span className="panel__nav">
                ⌑ Saved gigs <em>9</em>
              </span>
              <span className="panel__nav">
                ✉ Messages <em>2</em>
              </span>
              <span className="panel__trip">
                <strong>Goa</strong>
                <span>6 to 26 January 2027</span>
                <span>3 weeks, 2 hosts</span>
              </span>
            </span>
            <span className="panel__main">
              <span className="card__title">Goa, at your pace</span>
              <span className="card__dates">6 to 26 January 2027</span>
              <Tabs active={0} labels={["Week 1", "Week 2", "Week 3"]} />
              <span className="card__day">
                <strong>Saltwater Cafe</strong> <span>Mon, 6 Jan</span>
              </span>
              <span className="timeline">
                {DAY.map((item, index) => (
                  <span key={item.time} className="timeline__group">
                    <span className="timeline__row">
                      <span className="timeline__time">{item.time}</span>
                      <Pin n={index + 1} />
                      <span className="timeline__body">
                        <strong>{item.title}</strong>
                        <span>{item.note}</span>
                      </span>
                      <span className="timeline__grip">⋮⋮</span>
                    </span>
                    {index < DAY.length - 1 ? (
                      <span className="timeline__gap">
                        {index === 0 ? "Same building" : "5 min on foot"}
                      </span>
                    ) : null}
                  </span>
                ))}
              </span>
              <span className="card__add">+ Add a gig</span>
            </span>
            <span className="panel__map">
              <MiniMap
                seed={9}
                className="panel__map-art"
                stops={[
                  { x: 60, y: 60, label: "Cafe" },
                  { x: 130, y: 110, label: "Market" },
                  { x: 190, y: 170, label: "Beach" },
                ]}
              />
              <span className="panel__route">
                <strong>Week 1 route</strong>
                <span>3 stops, all on foot</span>
              </span>
            </span>
          </Mock>
        </section>

        <section className="section" aria-labelledby="saved-title">
          <div className="section__intro">
            <h2 id="saved-title" className="section__title">
              A gig for every skill.
              <br /> Room in every trip.
            </h2>
            <p>
              Save what catches your eye. Apply when you&apos;re ready, and keep a note of why you
              saved it.
            </p>
          </div>
          <Mock className="panel panel--saved">
            <span className="saved">
              <span className="saved__head">
                <strong>Saved gigs</strong>
                <span className="saved__search">⌕ Find a saved gig</span>
              </span>
              {SAVED.map((gig, index) => (
                <span key={gig.host} className={`saved__row${index === 2 ? " is-active" : ""}`}>
                  <span className={`saved__mark${gig.tone === "plain" ? " is-empty" : ""}`} />
                  <strong>{gig.host}</strong>
                  <span className="saved__meta">{gig.meta}</span>
                  <span className={`chip chip--${gig.tone}`}>{gig.status}</span>
                </span>
              ))}
            </span>
            <span className="detail">
              <DestinationArt place={placeAt(5)} id="detail" className="detail__art" />
              <strong className="detail__title">Old Town Homestay</strong>
              <span className="detail__meta">Front desk in Leh, mornings only</span>
              <span className="detail__chips">
                <span className="chip chip--sea">Paid</span>
                <span className="chip chip--plain">Saved 12 Dec</span>
              </span>
              <span className="detail__note">
                <span>Your note</span>
                Ask about the June dates. Take two easy days first for the altitude.
              </span>
            </span>
          </Mock>
          <ul className="ways" aria-label="Pay models">
            {(Object.keys(PAY_MODELS) as PayModel[]).map((model) => (
              <li key={model} className="ways__item">
                <strong>{PAY_MODELS[model].label}</strong>
                <span>{PAY_MODELS[model].summary}</span>
              </li>
            ))}
          </ul>
        </section>

        <section id="sample" className="section section--green" aria-labelledby="terms-title">
          <div className="section__inner">
            <div className="section__intro section__intro--split">
              <h2 id="terms-title" className="section__title">
                Good hosts.
                <br /> Your kind of stay.
              </h2>
              <p>
                Before you travel, you and the host both sign what you&apos;ll do, the hours, and
                what you get back.
              </p>
            </div>
            <Mock className="panel panel--terms">
              <span className="panel__side panel__side--plain">
                <strong>Not applied yet</strong>
                <span className="panel__hint">2 gigs in Manali</span>
                <span className="slot" />
                <span className="mini-gig">
                  <strong>Pine Hostel</strong>
                  <span>Reels · Old Manali</span>
                </span>
                <span className="mini-gig">
                  <strong>Apple Orchard Stay</strong>
                  <span>Harvest help · Naggar</span>
                </span>
              </span>
              <span className="panel__main">
                <span className="card__day">
                  <strong className="card__title">Agreement, Riverbend Hostel</strong>
                  <span>12 to 26 Jan</span>
                </span>
                <span className="terms">
                  {[
                    ["The work", "One mural, lobby wall, your design"],
                    ["Hours", "4 a day, 5 days a week"],
                    ["You get", "Dorm bed, breakfast and dinner"],
                    ["Review", "Both sides, after check-out"],
                  ].map(([label, value], index) => (
                    <span key={label} className="terms__row">
                      <Pin n={index + 1} />
                      <span className="timeline__body">
                        <strong>{label}</strong>
                        <span>{value}</span>
                      </span>
                    </span>
                  ))}
                </span>
                <span className="signed">
                  <span>✓ Signed by you</span>
                  <span>✓ Signed by the host</span>
                </span>
              </span>
              <span className="panel__map">
                <MiniMap
                  seed={21}
                  className="panel__map-art"
                  stops={[
                    { x: 80, y: 70, label: "Hostel" },
                    { x: 170, y: 150, label: "River" },
                  ]}
                />
              </span>
            </Mock>
          </div>
        </section>

        <section className="section" aria-labelledby="hours-title">
          <div className="section__intro section__intro--split">
            <h2 id="hours-title" className="section__title">
              Some hours are better
              <br /> left unplanned.
            </h2>
            <p>
              Your agreement sets the work hours. Everything else stays open for whatever you find.
            </p>
          </div>
          <Mock className="panel panel--day">
            <span className="card__day">
              <strong>Day 3, Riverbend Hostel</strong>
              <span>Wed, 14 Jan</span>
            </span>
            <span className="hours">
              {HOURS.map((hour) => (
                <span key={hour}>{hour}</span>
              ))}
            </span>
            <span className="blocks">
              <span className="block block--work">
                <strong>Mural</strong>
                <span>Lobby wall, 10:00 to 14:00</span>
              </span>
              <span className="block block--free">
                <strong>Free afternoon</strong>
                <span>Nothing planned from 14:00. Walk down to the river, or don&apos;t.</span>
              </span>
            </span>
          </Mock>
        </section>

        <section id="places" className="section" aria-labelledby="season-title">
          <div className="section__intro section__intro--center">
            <h2 id="season-title" className="section__title">
              One season.
              <br /> Three stays.
            </h2>
            <p>An example year on the road, with room for the unexpected.</p>
          </div>
          <div className="season">
            <span className="season__line" aria-hidden="true">
              <Pin n={1} />
              <Pin n={2} />
              <Pin n={3} />
            </span>
            {SEASON.map((stay) => (
              <article key={stay.city} className="season__card">
                <MiniMap
                  seed={stay.seed}
                  className="season__map"
                  stops={[
                    { x: 90, y: 80, label: stay.city },
                    { x: 150, y: 140 },
                  ]}
                />
                <p className="season__month">{stay.month}</p>
                <h3>{stay.title}</h3>
                <p>{stay.text}</p>
                <Link
                  href={`${GIG_SEARCH}?city=${encodeURIComponent(stay.city)}`}
                  className="season__link"
                >
                  Gigs in {stay.city} <span aria-hidden="true">→</span>
                </Link>
              </article>
            ))}
          </div>
          <ul className="places" aria-label="Places with gigs">
            {DESTINATIONS.map((place, index) => (
              <li key={place.city}>
                <Link
                  href={`${GIG_SEARCH}?city=${encodeURIComponent(place.city)}`}
                  className="places__link"
                  aria-label={`Gigs in ${place.city}, ${place.region}`}
                >
                  <DestinationArt place={place} id={`place-${index}`} className="places__art" />
                  {place.city}
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="finale" aria-labelledby="final-title">
          <CornerMaps className="finale__art" />
          <div className="finale__copy">
            <h2 id="final-title" className="section__title">
              Your next trip
              <br /> starts here.
            </h2>
            <p>A few skills you love. A stay you can trade them for.</p>
            <Link href={GIG_SEARCH} className="travel__button travel__button--green">
              Find a gig <span aria-hidden="true">→</span>
            </Link>
            <Link href="/hosts" className="finale__host">
              Run a stay or café? Post a gig
            </Link>
          </div>
        </section>
      </main>

      <footer className="travel__footer">
        <p>© Barterly. Made for travel and hospitality in India.</p>
      </footer>
      <LegalFooter />
    </div>
  );
}
