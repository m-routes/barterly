import { encode } from "uqr";

/**
 * A QR code drawn in the browser as SVG: nothing is sent to an image service (the CSP
 * allows none), and it stays sharp at any size. Black on white with a four-module
 * quiet zone, which phone and webcam scanners read most reliably.
 */

export const QUIET_ZONE = 4;

/** The QR's modules, `true` for dark, with the quiet zone included. */
export function qrMatrix(text: string): boolean[][] {
  // Medium error correction: survives a scratched screen or glare. The pass token
  // (~250 characters) still fits a version a phone camera reads easily.
  return encode(text, { ecc: "M", border: QUIET_ZONE }).data;
}

/** One SVG path for all dark modules (a few hundred rects would be slower to draw). */
export function qrPath(matrix: boolean[][]): string {
  const parts: string[] = [];
  matrix.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      if (!row[x]) {
        x++;
        continue;
      }
      const start = x;
      while (x < row.length && row[x]) x++;
      parts.push(`M${start} ${y}h${x - start}v1h${start - x}z`);
    }
  });
  return parts.join("");
}

export function QrCode({
  value,
  label,
  className,
}: {
  value: string;
  label: string;
  className?: string;
}) {
  const matrix = qrMatrix(value);
  const size = matrix.length;
  return (
    <svg
      className={className}
      role="img"
      aria-label={label}
      viewBox={`0 0 ${size} ${size}`}
      shapeRendering="crispEdges"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect width={size} height={size} fill="#ffffff" />
      <path d={qrPath(matrix)} fill="#000000" />
    </svg>
  );
}

/**
 * The QR as a PNG data URL, to save on the phone: a fallback for no signal. Drawn on a
 * canvas from the same matrix (no third-party service).
 */
export function qrPngDataUrl(value: string, scale = 10): string | null {
  const matrix = qrMatrix(value);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = matrix.length * scale;
  const context = canvas.getContext("2d");
  if (!context) return null;
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#000000";
  matrix.forEach((row, y) =>
    row.forEach((dark, x) => {
      if (dark) context.fillRect(x * scale, y * scale, scale, scale);
    }),
  );
  return canvas.toDataURL("image/png");
}
