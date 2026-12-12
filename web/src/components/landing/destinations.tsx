import type { ReactNode } from "react";

/**
 * Places where hosts post gigs, each with an original illustration (no photos) for the
 * traveller landing.
 */

export type Destination = {
  city: string;
  region: string;
  sky: [string, string];
  art: ReactNode;
};

export const DESTINATIONS: Destination[] = [
  {
    city: "Manali",
    region: "Himachal",
    sky: ["#f07a62", "#fde2d0"],
    art: (
      <>
        <path d="M0 120 L34 62 L52 88 L78 40 L120 120 Z" fill="#ffffff" opacity="0.9" />
        <path d="M78 40 L88 58 L80 54 L72 62 L66 58 Z" fill="#d8efe9" />
        <path d="M0 150 V112 L30 100 L60 110 L90 98 L120 108 V150 Z" fill="#2f6f6b" />
        {[14, 30, 96, 108].map((x) => (
          <path key={x} d={`M${x} 140 l8 -26 l8 26 Z`} fill="#1f4d4a" />
        ))}
      </>
    ),
  },
  {
    city: "Goa",
    region: "Konkan coast",
    sky: ["#ff9a8b", "#ffe1a8"],
    art: (
      <>
        <circle cx="70" cy="66" r="22" fill="#fff4d6" />
        <path d="M0 104 H120 V150 H0 Z" fill="#3f8f8a" />
        <path d="M0 112 Q30 106 60 112 T120 112" stroke="#d8efe9" strokeWidth="3" fill="none" />
        <path d="M0 130 Q40 120 120 136 V150 H0 Z" fill="#ffd39c" />
        <path d="M28 132 C30 104 34 86 42 70" stroke="#6b3b2a" strokeWidth="4" fill="none" />
        <path
          d="M42 70 C30 62 18 66 12 74 M42 70 C40 56 30 50 22 50 M42 70 C50 58 62 56 70 62 M42 70 C56 66 64 74 66 82"
          stroke="#1f7a4d"
          strokeWidth="6"
          strokeLinecap="round"
          fill="none"
        />
      </>
    ),
  },
  {
    city: "Jaipur",
    region: "Rajasthan",
    sky: ["#f8c4a8", "#ffe6cc"],
    art: (
      <>
        <path d="M14 150 V70 L60 40 L106 70 V150 Z" fill="#e0705a" />
        {[0, 1, 2].map((row) =>
          [0, 1, 2, 3].map((col) => (
            <rect
              key={`w${row}-${col}`}
              x={22 + col * 20}
              y={78 + row * 22}
              width="12"
              height="16"
              rx="6"
              fill="#fff1e8"
            />
          )),
        )}
        <path d="M44 150 V132 a16 16 0 0 1 32 0 V150 Z" fill="#8a2f1f" />
        <circle cx="60" cy="40" r="5" fill="#ffd166" />
      </>
    ),
  },
  {
    city: "Rishikesh",
    region: "Uttarakhand",
    sky: ["#f5a58c", "#fde8dc"],
    art: (
      <>
        <path d="M0 96 L30 60 L56 84 L84 54 L120 90 V150 H0 Z" fill="#3f9b6e" />
        <path d="M0 120 Q60 108 120 124 V150 H0 Z" fill="#3f8f8a" />
        <path d="M10 104 Q60 126 110 104" stroke="#ffffff" strokeWidth="3" fill="none" />
        <path d="M16 70 V112 M104 70 V112" stroke="#b5402a" strokeWidth="5" />
        {[28, 40, 52, 64, 76, 88].map((x) => (
          <path
            key={x}
            d={`M${x} ${110 + (8 - Math.abs(60 - x) / 4)} V96`}
            stroke="#ffffff"
            strokeWidth="1.5"
          />
        ))}
      </>
    ),
  },
  {
    city: "Varkala",
    region: "Kerala",
    sky: ["#ffb07a", "#f6d3c7"],
    art: (
      <>
        <circle cx="34" cy="58" r="16" fill="#fff2cf" />
        <path d="M0 96 H120 V150 H0 Z" fill="#2f6f6b" />
        <path d="M64 150 V86 C80 80 100 84 120 78 V150 Z" fill="#b5402a" />
        <path d="M64 86 C80 80 100 84 120 78 V72 C100 78 80 74 64 80 Z" fill="#2f8f5b" />
        <path
          d="M8 118 Q20 112 32 118 M40 130 Q52 124 64 130"
          stroke="#d8efe9"
          strokeWidth="2.5"
          fill="none"
        />
      </>
    ),
  },
  {
    city: "Leh",
    region: "Ladakh",
    sky: ["#b9a3f0", "#fde2d0"],
    art: (
      <>
        <path d="M0 110 L40 50 L66 80 L92 44 L120 96 V150 H0 Z" fill="#a98be6" />
        <path d="M40 50 L50 66 L40 62 L30 70 Z M92 44 L100 58 L92 55 L84 62 Z" fill="#ffffff" />
        <path d="M0 150 V118 H120 V150 Z" fill="#e9c79a" />
        <path d="M44 118 V104 H76 V118 Z" fill="#ffffff" />
        <path d="M50 104 Q60 82 70 104 Z" fill="#ffffff" />
        <path d="M60 84 V74" stroke="#d4a017" strokeWidth="3" />
        <path d="M20 96 L100 90" stroke="#e0705a" strokeWidth="1.5" strokeDasharray="4 3" />
      </>
    ),
  },
  {
    city: "Pondicherry",
    region: "Tamil Nadu coast",
    sky: ["#ffc9a8", "#fff0c2"],
    art: (
      <>
        <path d="M10 150 V64 H74 V150 Z" fill="#f2c14e" />
        <path d="M10 64 H74 L66 54 H18 Z" fill="#b5402a" />
        {[0, 1].map((row) =>
          [0, 1, 2].map((col) => (
            <rect
              key={`${row}-${col}`}
              x={18 + col * 18}
              y={74 + row * 30}
              width="12"
              height="20"
              fill="#2f6f6b"
            />
          )),
        )}
        <path d="M84 150 V60 L92 44 L100 60 V150 Z" fill="#ffffff" />
        <path d="M84 84 H100 M84 108 H100" stroke="#e0705a" strokeWidth="6" />
        <path
          d="M74 78 C90 70 104 76 116 70"
          stroke="#e0705a"
          strokeWidth="5"
          strokeLinecap="round"
          fill="none"
        />
      </>
    ),
  },
  {
    city: "Hampi",
    region: "Karnataka",
    sky: ["#ff9f80", "#fde2d0"],
    art: (
      <>
        <circle cx="26" cy="106" r="22" fill="#d9825b" />
        <circle cx="54" cy="116" r="18" fill="#c46b45" />
        <circle cx="100" cy="112" r="24" fill="#d9825b" />
        <path d="M58 98 V60 L66 40 L74 60 V98 Z" fill="#a9533a" />
        <path d="M58 60 H74 M60 72 H72 M60 84 H72" stroke="#fde2c8" strokeWidth="2" />
        <path d="M0 132 H120 V150 H0 Z" fill="#3f9b6e" />
      </>
    ),
  },
];

/** The place at `index`, wrapping around the list, so callers can cycle through it. */
export function placeAt(index: number): Destination {
  const place = DESTINATIONS[index % DESTINATIONS.length];
  if (!place) throw new Error("No destinations");
  return place;
}

/** Nearby places that share one of the drawn destinations' look. */
const NEARBY: Record<string, string> = {
  anjuna: "Goa",
  arambol: "Goa",
  palolem: "Goa",
  panaji: "Goa",
  vagator: "Goa",
  "old manali": "Manali",
  naggar: "Manali",
  kasol: "Manali",
  dharamshala: "Manali",
  mcleodganj: "Manali",
  tapovan: "Rishikesh",
  haridwar: "Rishikesh",
  udaipur: "Jaipur",
  jodhpur: "Jaipur",
  pushkar: "Jaipur",
  kochi: "Varkala",
  alleppey: "Varkala",
  gokarna: "Hampi",
  puducherry: "Pondicherry",
  auroville: "Pondicherry",
};

/**
 * The illustration for any city: its own if we drew it, a nearby one's, or else one
 * picked from the city's name so the same city always looks the same.
 */
export function placeForCity(city: string | null | undefined): Destination {
  const name = (city ?? "").trim().toLowerCase();
  const target = NEARBY[name] ?? name;
  const drawn = DESTINATIONS.find((d) => d.city.toLowerCase() === target.toLowerCase());
  if (drawn) return drawn;
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return placeAt(hash);
}

/** A place's illustration. `id` keeps gradient ids unique when a place is drawn twice. */
export function DestinationArt({
  place,
  id,
  className,
}: {
  place: Destination;
  id: string;
  className?: string;
}) {
  const gradient = `sky-${place.city.toLowerCase()}-${id}`;
  return (
    <svg
      className={className}
      viewBox="0 0 120 150"
      aria-hidden="true"
      focusable="false"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={place.sky[0]} />
          <stop offset="1" stopColor={place.sky[1]} />
        </linearGradient>
      </defs>
      <rect width="120" height="150" fill={`url(#${gradient})`} />
      {place.art}
    </svg>
  );
}
