import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { jsonResponse } from "../../../../../../../test/http";

import { HoursView } from "./HoursPage";

const trip = {
  agreementId: "ag1",
  bookingId: "b1",
  bookingStatus: "checked_in" as const,
  gigTitle: "Mural",
};
const TODAY = new Date(2026, 11, 9, 12); // Wed 9 Dec 2026

const log = (
  day: string,
  minutes: number,
  status: "pending" | "confirmed" | "disputed",
  vendor_note = "",
) => ({
  id: `log-${day}`,
  day,
  minutes,
  note: "",
  status,
  vendor_note,
  reviewed_at: null,
  created_at: `${day}T10:00:00Z`,
  updated_at: `${day}T10:00:00Z`,
});

const week = {
  week_start: "2026-12-07",
  week_end: "2026-12-13",
  logs: [log("2026-12-07", 240, "confirmed"), log("2026-12-08", 150, "disputed", "You left at 1.")],
  minutes: 390,
  days_worked: 2,
  weekly_cap_minutes: 1800,
  hours_per_day: 5,
  days_per_week: 5,
};

let calls: Array<{ path: string; method: string; query: string; body?: unknown }>;
let check: { allowed: boolean; problems: string[]; warnings: string[] };

beforeEach(() => {
  calls = [];
  check = { allowed: true, problems: [], warnings: [] };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (request: Request) => {
      const url = new URL(request.url);
      const body = request.method === "POST" ? await request.json() : undefined;
      calls.push({ path: url.pathname, method: request.method, query: url.search, body });
      const result = {
        ...check,
        week_start: "2026-12-07",
        week_minutes: 390,
        week_days: 2,
        weekly_cap_minutes: 1800,
        days_per_week: 5,
      };
      if (url.pathname === "/api/v1/bookings/b1/hours/check/") return jsonResponse(200, result);
      if (url.pathname === "/api/v1/bookings/b1/hours/" && request.method === "POST") {
        return jsonResponse(201, {
          log: log("2026-12-09", 150, "pending"),
          check: { ...result, warnings: ["One more day and you hit your weekly cap."] },
        });
      }
      return jsonResponse(200, week);
    }),
  );
});

afterEach(() => vi.unstubAllGlobals());

describe("HoursView", () => {
  it("shows the week against the cap, each day's status and the host's note", async () => {
    render(<HoursView trip={trip} today={TODAY} />);
    expect(
      await screen.findByRole("heading", { name: "6 h 30 min of 30 h this week" }),
    ).toBeVisible();
    expect(calls[0]?.query).toBe("?week=2026-12-09");
    expect(screen.getByText("2 of 5 working days · up to 5 h a day")).toBeVisible();
    const days = within(screen.getByRole("list", { name: "Days this week" })).getAllByRole(
      "listitem",
    );
    expect(days).toHaveLength(7);
    expect(days[0]).toHaveTextContent("Confirmed");
    expect(within(days[0]!).queryByRole("button")).toBeNull(); // confirmed: locked
    expect(days[1]).toHaveTextContent("Your host: You left at 1.");
    expect(within(days[3]!).queryByRole("button")).toBeNull(); // the future
  });

  it("moves between weeks", async () => {
    const user = userEvent.setup();
    render(<HoursView trip={trip} today={TODAY} />);
    await user.click(await screen.findByRole("button", { name: "Previous week" }));
    await waitFor(() => expect(calls.at(-1)?.query).toBe("?week=2026-11-30"));
  });

  it("checks the hours before saving and blocks what the agreement doesn't allow", async () => {
    const user = userEvent.setup();
    check = { allowed: false, problems: ["That leaves you no day off this week."], warnings: [] };
    render(<HoursView trip={trip} today={TODAY} />);
    await user.click(await screen.findByRole("button", { name: /Log hours for Wed/ }));
    expect(await screen.findByText("That leaves you no day off this week.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Save hours" })).toBeDisabled();
  });

  it("logs a day's hours with a note", async () => {
    const user = userEvent.setup();
    render(<HoursView trip={trip} today={TODAY} />);
    await user.click(await screen.findByRole("button", { name: /Log hours for Wed/ }));
    await user.click(screen.getByRole("button", { name: "More (30 minutes)" }));
    expect(within(screen.getByRole("dialog")).getByRole("status")).toHaveTextContent("2 h 30 min");
    await user.type(screen.getByLabelText(/What you did/), "Primed the wall");
    await waitFor(() =>
      expect(
        calls.some(
          (c) => c.path.endsWith("/check/") && (c.body as { minutes: number }).minutes === 150,
        ),
      ).toBe(true),
    );
    await user.click(screen.getByRole("button", { name: "Save hours" }));
    await waitFor(() =>
      expect(
        calls.find((c) => c.method === "POST" && c.path === "/api/v1/bookings/b1/hours/")?.body,
      ).toEqual({
        day: "2026-12-09",
        minutes: 150,
        note: "Primed the wall",
      }),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
});
