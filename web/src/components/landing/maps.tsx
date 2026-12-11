/**
 * Map illustrations for the traveller landing: a hill town by the sea for the hero, and
 * small street maps with numbered stops for the cards. All original, drawn in SVG, and
 * decoration only (hidden from screen readers).
 */

const LAND = "#2d4a33";
const ROAD = "#f3efe5";
const ROOF = "#c4623f";
const WALL = "#f6ecdd";
const TREE = "#1f3826";

/** A tiny seeded random generator, so the drawings are the same on every render. */
function seeded(seed: number) {
  let value = seed;
  return () => {
    value = (value * 9301 + 49297) % 233280;
    return value / 233280;
  };
}

function House({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  const w = 26 * scale;
  const h = 18 * scale;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill={WALL} />
      <path
        d={`M${x - 3 * scale} ${y} L${x + w / 2} ${y - 9 * scale} L${x + w + 3 * scale} ${y} Z`}
        fill={ROOF}
      />
      <rect x={x + w * 0.2} y={y + h * 0.35} width={w * 0.16} height={h * 0.3} fill="#8a6a55" />
      <rect x={x + w * 0.6} y={y + h * 0.35} width={w * 0.16} height={h * 0.3} fill="#8a6a55" />
    </g>
  );
}

/** The town on the left hill: rows of houses climbing to a white temple. */
function HillTown({ flip = false }: { flip?: boolean }) {
  const random = seeded(flip ? 7 : 3);
  const houses: { x: number; y: number; s: number }[] = [];
  for (let row = 0; row < 11; row++) {
    const count = 9 - Math.floor(row * 0.6);
    for (let i = 0; i < count; i++) {
      if (random() < 0.22) continue;
      houses.push({
        x: 10 + i * 34 + row * 6 + random() * 8,
        y: 140 + row * 46 + random() * 10,
        s: 0.85 + random() * 0.4,
      });
    }
  }
  const trees = Array.from({ length: 34 }, () => ({
    x: random() * 380,
    y: 150 + random() * 520,
    r: 6 + random() * 9,
  }));
  return (
    <g>
      <path
        d="M0 60 C120 90 210 160 300 260 C380 350 420 470 470 560 C500 620 520 700 560 900 H0 Z"
        fill={LAND}
      />
      {[
        "M0 220 C90 230 180 270 260 330",
        "M0 380 C120 380 220 430 330 520",
        "M40 900 C70 760 130 640 240 560",
        "M150 900 C170 800 250 700 380 640",
        "M0 560 C80 540 140 600 170 700",
      ].map((d) => (
        <path key={d} d={d} stroke={ROAD} strokeWidth="5" fill="none" opacity="0.9" />
      ))}
      {trees.map((t, i) => (
        <circle key={i} cx={t.x} cy={t.y} r={t.r} fill={TREE} />
      ))}
      {houses.map((h, i) => (
        <House key={i} x={h.x} y={h.y} scale={h.s} />
      ))}
      {/* Temple on the hilltop */}
      <g transform="translate(250 70)">
        <rect x="-26" y="40" width="52" height="40" fill={WALL} />
        <path d="M-30 42 Q0 -14 30 42 Z" fill="#ffffff" />
        <path d="M0 2 V-18" stroke="#d4a017" strokeWidth="4" />
        <circle cx="0" cy="-20" r="4" fill="#d4a017" />
        <rect x="-8" y="58" width="16" height="22" fill="#8a6a55" />
      </g>
    </g>
  );
}

/** The coast on the right: a street grid running down to the water, and a lighthouse. */
function Coast({ id }: { id: string }) {
  const shore =
    "M1250 0 C1225 90 1185 190 1195 290 C1205 370 1270 410 1340 440 C1380 456 1410 470 1440 480 V0 Z";
  const lines: string[] = [];
  for (let i = 0; i < 8; i++) {
    lines.push(
      `M${1230 + i * 30} 0 C${1215 + i * 30} 160 ${1200 + i * 32} 300 ${1190 + i * 36} 480`,
    );
  }
  for (let j = 0; j < 10; j++) {
    lines.push(`M1180 ${30 + j * 44} C1280 ${20 + j * 46} 1360 ${40 + j * 44} 1440 ${30 + j * 46}`);
  }
  const random = seeded(11);
  const roofs = Array.from({ length: 14 }, () => ({
    x: 1215 + random() * 200,
    y: 40 + random() * 330,
  }));
  return (
    <g>
      <clipPath id={id}>
        <path d={shore} />
      </clipPath>
      <path d={shore} fill={LAND} />
      <g clipPath={`url(#${id})`}>
        <g stroke={ROAD} strokeWidth="2.5" fill="none" opacity="0.85">
          {lines.map((d) => (
            <path key={d} d={d} />
          ))}
        </g>
        {roofs.map((r, i) => (
          <rect key={i} x={r.x} y={r.y} width="14" height="10" fill={ROOF} opacity="0.9" />
        ))}
      </g>
      {/* Pier and lighthouse */}
      <path d="M1205 330 L1130 362" stroke={ROAD} strokeWidth="7" strokeLinecap="round" />
      <g transform="translate(1345 360)">
        <path d="M-10 70 L-7 0 H7 L10 70 Z" fill="#ffffff" />
        <rect x="-9" y="-12" width="18" height="14" fill={ROOF} />
        <path d="M-7 24 H7 M-8 46 H8" stroke={ROOF} strokeWidth="5" />
      </g>
    </g>
  );
}

/** The hero's full-bleed illustration. */
export function HeroMap({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 1440 900"
      preserveAspectRatio="xMinYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id="hero-sea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#bfe2ec" />
          <stop offset="0.6" stopColor="#9fd0e0" />
          <stop offset="1" stopColor="#f3efe5" />
        </linearGradient>
      </defs>
      <rect width="1440" height="900" fill="url(#hero-sea)" />
      <HillTown />
      <Coast id="coast-hero" />
      {/* A boat on the water */}
      <g className="hero-boat" transform="translate(1150 560)">
        <path d="M-22 0 H22 L14 10 H-14 Z" fill="#ffffff" />
        <path d="M0 -2 V-40 L20 -6 Z" fill="#ffffff" />
      </g>
    </svg>
  );
}

/** Corner pieces of the hero art, for the closing call to action. */
export function CornerMaps({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 1440 640"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      focusable="false"
    >
      <g transform="translate(-60 80) scale(0.8)">
        <HillTown flip />
      </g>
      <g transform="translate(200 120) scale(0.85)">
        <Coast id="coast-corner" />
      </g>
    </svg>
  );
}

type Stop = { x: number; y: number; label?: string };

/**
 * A small street map: city blocks, a park or two, water in one corner, and numbered stops
 * joined by a dotted route.
 */
export function MiniMap({
  seed = 1,
  stops,
  className,
}: {
  seed?: number;
  stops: Stop[];
  className?: string;
}) {
  const random = seeded(seed);
  const blocks: { x: number; y: number; w: number; h: number; fill: string }[] = [];
  for (let row = 0; row < 12; row++) {
    for (let col = 0; col < 14; col++) {
      const x = col * 22 + random() * 3;
      const y = row * 20 + random() * 3;
      // Leave the bottom-right corner to the water.
      if (x + y * 1.4 > 380) continue;
      const roll = random();
      const fill =
        roll < 0.12 ? "#b9d3a5" : roll < 0.5 ? "#ead9c6" : roll < 0.8 ? "#e2c9b4" : "#f1e4d4";
      blocks.push({ x, y, w: 18 + random() * 3, h: 16 + random() * 3, fill });
    }
  }
  const route = stops.map((s, i) => `${i === 0 ? "M" : "L"}${s.x} ${s.y}`).join(" ");
  return (
    <svg
      className={className}
      viewBox="0 0 300 240"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      <rect width="300" height="240" fill="#f6efe4" />
      <path d="M300 120 C250 170 210 200 150 240 H300 Z" fill="#8fc6da" />
      {blocks.map((b, i) => (
        <rect key={i} x={b.x} y={b.y} width={b.w} height={b.h} rx="2" fill={b.fill} />
      ))}
      <path d={route} stroke="#8a2f1f" strokeWidth="2" strokeDasharray="2 4" fill="none" />
      {stops.map((stop, i) => (
        <g key={i} transform={`translate(${stop.x} ${stop.y})`}>
          <circle r="9" fill="#c0402a" stroke="#ffffff" strokeWidth="2" />
          <text y="3.5" textAnchor="middle" fontSize="10" fontWeight="700" fill="#ffffff">
            {i + 1}
          </text>
          {stop.label ? (
            <g transform="translate(12 -22)">
              <rect width={stop.label.length * 6 + 12} height="16" rx="4" fill="#ffffff" />
              <text x="6" y="11.5" fontSize="9" fontWeight="600" fill="#20211e">
                {stop.label}
              </text>
            </g>
          ) : null}
        </g>
      ))}
    </svg>
  );
}
