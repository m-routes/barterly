import jsQR from "jsqr";
import { afterEach, describe, expect, it } from "vitest";

import type { Pass } from "./api";
import {
  addDays,
  codeSecondsLeft,
  count,
  countdown,
  hoursLabel,
  isoDay,
  parseCount,
  spacedCode,
  weekDays,
} from "./format";
import {
  cachedPass,
  forgetExpired,
  keepPass,
  locationChoice,
  setLocationChoice,
  staleAt,
  validAt,
} from "./passStore";
import { QUIET_ZONE, qrMatrix, qrPath } from "./QrCode";
import { deliverableFileProblem, fileKind } from "./upload";

const TOKEN =
  "BRT1.eyJ2IjoxLCJraWQiOiJrMSIsImIiOiI3ZjNjMmUxYS0wMDAwLTQwMDAtODAwMC0wMDAwMDAwMDAwMDEiLCJ0IjoiOGIwYzFkMmUtMDAwMC00MDAwLTgwMDAtMDAwMDAwMDAwMDAyIiwicCI6InAxIiwibmJmIjoxNzY1MTUyMDAwLCJleHAiOjE3NjYzNjE2MDB9.c2lnbmF0dXJlLXNpZ25hdHVyZS1zaWduYXR1cmUtc2lnbmF0dXJlLXNpZ25hdHVyZS1zaWduYXR1cmU";

const pass = (overrides: Partial<Pass> = {}): Pass => ({
  booking_id: "b1",
  token: TOKEN,
  code_secret: "JBSWY3DPEHPK3PXP",
  code_period_seconds: 300,
  code_digits: 6,
  valid_from: "2026-12-08T00:00:00Z",
  valid_until: "2026-12-20T00:00:00Z",
  ...overrides,
});

afterEach(() => window.localStorage.clear());

describe("QR code", () => {
  it("encodes the pass token so a scanner (the console's jsQR) reads it back", () => {
    const matrix = qrMatrix(TOKEN);
    const scale = 4;
    const size = matrix.length * scale;
    const pixels = new Uint8ClampedArray(size * size * 4);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dark = matrix[Math.floor(y / scale)]![Math.floor(x / scale)];
        const i = (y * size + x) * 4;
        pixels[i] = pixels[i + 1] = pixels[i + 2] = dark ? 0 : 255;
        pixels[i + 3] = 255;
      }
    }
    expect(jsQR(pixels, size, size)?.data).toBe(TOKEN);
  });

  it("keeps a light quiet zone around the code", () => {
    const matrix = qrMatrix(TOKEN);
    for (let i = 0; i < QUIET_ZONE; i++) {
      expect(matrix[i]!.every((dark) => !dark)).toBe(true);
      expect(matrix.every((row) => !row[i])).toBe(true);
    }
  });

  it("draws runs of dark modules as one path", () => {
    expect(
      qrPath([
        [true, true, false],
        [false, false, true],
      ]),
    ).toBe("M0 0h2v1h-2zM2 1h1v1h-1z");
  });
});

describe("format", () => {
  it("labels hours as the app does", () => {
    expect(hoursLabel(120)).toBe("2 h");
    expect(hoursLabel(150)).toBe("2 h 30 min");
    expect(hoursLabel(0)).toBe("0 h");
  });

  it("works in local calendar days", () => {
    expect(isoDay(new Date(2026, 11, 8, 23, 30))).toBe("2026-12-08");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(weekDays("2026-12-07")).toEqual([
      "2026-12-07",
      "2026-12-08",
      "2026-12-09",
      "2026-12-10",
      "2026-12-11",
      "2026-12-12",
      "2026-12-13",
    ]);
  });

  it("counts down to the next code", () => {
    expect(codeSecondsLeft(new Date(1_000 * 300 * 5000 + 60_000), 300)).toBe(240);
    expect(countdown(245)).toBe("4:05");
    expect(spacedCode("123456")).toBe("123 456");
  });

  it("reads numbers typed by hand", () => {
    expect(parseCount("12,400")).toBe(12400);
    expect(parseCount(" ")).toBeNull();
    expect(count(1234567)).toBe("12,34,567");
    expect(count(null)).toBe("–");
  });
});

describe("pass store", () => {
  it("keeps a pass per account and booking", () => {
    keepPass("u1", pass(), new Date("2026-12-09T00:00:00Z"));
    expect(cachedPass("u1", "b1")?.token).toBe(TOKEN);
    expect(cachedPass("u2", "b1")).toBeNull();
  });

  it("drops expired and unreadable passes", () => {
    window.localStorage.setItem(
      "barterly.pass.u1.old",
      JSON.stringify(pass({ booking_id: "old", valid_until: "2026-12-01T00:00:00Z" })),
    );
    window.localStorage.setItem("barterly.pass.u1.junk", "{");
    forgetExpired(new Date("2026-12-09T00:00:00Z"));
    expect(window.localStorage.getItem("barterly.pass.u1.old")).toBeNull();
    expect(window.localStorage.getItem("barterly.pass.u1.junk")).toBeNull();
    expect(cachedPass("u1", "junk")).toBeNull();
  });

  it("knows when a pass is valid and when to refresh it", () => {
    const p = pass();
    expect(validAt(p, new Date("2026-12-09T00:00:00Z"))).toBe(true);
    expect(validAt(p, new Date("2026-12-21T00:00:00Z"))).toBe(false);
    expect(staleAt(p, new Date("2026-12-19T23:00:00Z"))).toBe(true);
    expect(staleAt(p, new Date("2026-12-09T00:00:00Z"))).toBe(false);
  });

  it("remembers the location choice per booking", () => {
    expect(locationChoice("b1")).toBeNull();
    setLocationChoice("b1", "declined");
    expect(locationChoice("b1")).toBe("declined");
  });
});

describe("deliverable files", () => {
  const file = (name: string, type: string, size = 10) =>
    new File([new Uint8Array(size)], name, { type });

  it("takes photos and MP4 videos only", () => {
    expect(fileKind(file("a.jpg", "image/jpeg"))).toBe("photo");
    expect(fileKind(file("a.mp4", "video/mp4"))).toBe("video");
    expect(deliverableFileProblem(file("a.mov", "video/quicktime"))).toMatch(/MP4 video/);
    expect(deliverableFileProblem(file("e.jpg", "image/jpeg", 0))).toMatch(/empty/);
    expect(deliverableFileProblem(file("a.jpg", "image/jpeg"))).toBeNull();
  });
});
