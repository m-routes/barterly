import { PAY_MODELS } from "@/lib/payModels";

/**
 * The hero's right-hand side: an illustrated traveller in a coral circle, with two
 * floating cards. Everything here is an illustration of what a profile looks like,
 * labelled as a sample: no real person, photo or rating is shown.
 */
export function HeroArt() {
  return (
    <figure className="hero-art" aria-labelledby="hero-art-caption">
      <svg className="hero-art__loop" viewBox="0 0 240 260" aria-hidden="true" focusable="false">
        <path d="M18 250 C 10 160, 40 110, 92 112 C 150 114, 150 175, 110 170 C 72 165, 70 90, 110 50 C 150 12, 210 20, 236 70" />
      </svg>

      <div className="hero-art__circle">
        <svg
          className="hero-art__person"
          viewBox="0 0 320 340"
          aria-hidden="true"
          focusable="false"
        >
          {/* Backpack strap and body */}
          <path
            className="hero-art__shirt"
            d="M60 340 C 64 250, 110 214, 160 214 C 210 214, 256 250, 260 340 Z"
          />
          <path className="hero-art__collar" d="M128 218 L160 262 L192 218 Z" />
          <path
            className="hero-art__strap"
            d="M104 236 C 116 270, 118 310, 116 340 L 100 340 C 102 306, 98 272, 88 246 Z"
          />
          {/* Neck and face */}
          <rect className="hero-art__skin" x="142" y="176" width="36" height="46" rx="14" />
          <ellipse className="hero-art__skin" cx="160" cy="134" rx="58" ry="66" />
          {/* Hair and cap */}
          <path
            className="hero-art__hair"
            d="M100 130 C 98 76, 132 58, 162 58 C 196 58, 224 80, 220 132 C 208 104, 186 92, 160 92 C 132 92, 112 104, 100 130 Z"
          />
          <path className="hero-art__cap" d="M104 96 C 110 56, 210 50, 218 96 Z" />
          <rect className="hero-art__cap" x="176" y="88" width="70" height="12" rx="6" />
          {/* Smile and eyes */}
          <circle className="hero-art__ink" cx="138" cy="134" r="5" />
          <circle className="hero-art__ink" cx="182" cy="134" r="5" />
          <path className="hero-art__smile" d="M140 164 C 152 176, 168 176, 180 164" />
          {/* Camera */}
          <rect className="hero-art__camera" x="176" y="262" width="72" height="50" rx="10" />
          <circle className="hero-art__lens" cx="212" cy="287" r="15" />
          <rect className="hero-art__camera" x="188" y="254" width="22" height="12" rx="4" />
        </svg>
      </div>

      <div className="float-card float-card--pill" aria-hidden="true">
        <span className="float-card__label">Open to</span>
        <span className="avatar-stack">
          <span className="avatar avatar--coral">V</span>
          <span className="avatar avatar--sun">B</span>
          <span className="avatar avatar--lavender">P</span>
        </span>
      </div>

      <div className="float-card float-card--profile">
        <span className="float-card__tag">Sample profile</span>
        <p className="float-card__name">Meera, muralist</p>
        <p className="float-card__role">Artist · Goa and Gokarna</p>
        <p className="float-card__rating">
          <span className="stars" aria-hidden="true">
            ★★★★★
          </span>{" "}
          <span>5.0</span>
        </p>
      </div>

      <figcaption id="hero-art-caption" className="visually-hidden">
        An illustrated example of a talent profile: a muralist rated 5.0, open to{" "}
        {PAY_MODELS.volunteer.label.toLowerCase()}, {PAY_MODELS.barter.label.toLowerCase()} and{" "}
        {PAY_MODELS.paid.label.toLowerCase()} stays. Not a real person.
      </figcaption>
    </figure>
  );
}
