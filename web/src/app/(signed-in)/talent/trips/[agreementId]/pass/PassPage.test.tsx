import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { codeAt } from "@/lib/attendance/crypto";

import { agreement } from "../../../../../../../test/fixtures";
import { errorBody, jsonResponse, talentUser } from "../../../../../../../test/http";

import { PassPage } from "./PassPage";

vi.mock("next/navigation", () => ({ useParams: () => ({ agreementId: "ag1" }) }));
vi.mock("@/lib/session/session", () => ({
  useSession: () => ({ state: { status: "signed-in", user: talentUser } }),
}));

const NOW = new Date("2026-12-10T06:00:00Z");
const pass = {
  booking_id: "b1",
  token: "BRT1.test-fake-pass.not-signed",
  code_secret: "FAKEFAKEFAKEFAKE",
  code_period_seconds: 300,
  code_digits: 6,
  valid_from: "2026-12-09T00:00:00Z",
  valid_until: "2026-12-20T00:00:00Z",
};

let passAnswer: () => Response;
let passBodies: unknown[];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  passBodies = [];
  passAnswer = () => jsonResponse(200, pass);
  vi.stubGlobal(
    "fetch",
    vi.fn(async (request: Request) => {
      const path = new URL(request.url).pathname;
      if (path === "/api/v1/agreements/ag1/") {
        return jsonResponse(
          200,
          agreement({ id: "ag1", booking: "b1", gig_title: "Mural at Zostel" }),
        );
      }
      if (path === "/api/v1/bookings/b1/attendance/pass/") {
        passBodies.push(await request.json());
        return passAnswer();
      }
      throw new Error(`Unexpected ${path}`);
    }),
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

describe("PassPage", () => {
  it("shows the QR and the six-digit code, and keeps the pass for offline use", async () => {
    render(<PassPage />);
    expect(await screen.findByRole("img", { name: "Check-in QR code" })).toBeVisible();
    expect(screen.getByText("Mural at Zostel")).toBeVisible();
    const code = codeAt(pass.code_secret, NOW, 300);
    expect(screen.getByLabelText(`Check-in code ${code.split("").join(" ")}`)).toHaveTextContent(
      `${code.slice(0, 3)} ${code.slice(3)}`,
    );
    expect(passBodies).toEqual([{ location: null }]);
    expect(window.localStorage.getItem(`barterly.pass.${talentUser.id}.b1`)).toContain(pass.token);
    expect(screen.getByRole("link", { name: /Back to the trip/ })).toHaveAttribute(
      "href",
      "/talent/trips/ag1",
    );
  });

  it("uses the kept pass without asking again while it's fresh", async () => {
    window.localStorage.setItem(`barterly.pass.${talentUser.id}.b1`, JSON.stringify(pass));
    render(<PassPage />);
    expect(await screen.findByRole("img", { name: "Check-in QR code" })).toBeVisible();
    expect(passBodies).toEqual([]);
  });

  it("keeps showing the kept pass when offline", async () => {
    // Under two hours left: worth refreshing, but the network is down.
    const stale = { ...pass, valid_until: "2026-12-10T07:00:00Z" };
    window.localStorage.setItem(`barterly.pass.${talentUser.id}.b1`, JSON.stringify(stale));
    vi.mocked(fetch).mockImplementation(async (input) => {
      const request = input as Request;
      if (new URL(request.url).pathname === "/api/v1/agreements/ag1/") {
        return jsonResponse(200, agreement({ id: "ag1", booking: "b1" }));
      }
      throw new TypeError("Failed to fetch");
    });
    render(<PassPage />);
    expect(await screen.findByText(/Offline: showing the pass saved/)).toBeVisible();
    expect(screen.getByRole("img", { name: "Check-in QR code" })).toBeVisible();
  });

  it("explains why when there's no pass", async () => {
    passAnswer = () =>
      jsonResponse(409, errorBody("not_confirmed", "The pass opens once the agreement is signed."));
    render(<PassPage />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The pass opens once the agreement is signed.",
    );
  });

  it("remembers 'Not now' for sharing location", async () => {
    const user = userEvent.setup();
    vi.stubGlobal("navigator", { ...navigator, geolocation: { getCurrentPosition: vi.fn() } });
    render(<PassPage />);
    await user.click(await screen.findByRole("button", { name: "Not now" }));
    expect(window.localStorage.getItem("barterly.pass-location.b1")).toBe("declined");
    expect(screen.getByText(/isn't shared with this pass/)).toBeVisible();
  });

  it("shows the QR full screen and closes it", async () => {
    const user = userEvent.setup();
    render(<PassPage />);
    await user.click(await screen.findByRole("button", { name: "Full screen" }));
    expect(screen.getByRole("dialog", { name: /full screen/ })).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
