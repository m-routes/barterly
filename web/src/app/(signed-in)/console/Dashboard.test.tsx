import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { gig, photo, page, property, vendorProfile, verification } from "../../../../test/fixtures";
import { errorBody, jsonResponse } from "../../../../test/http";

import { Dashboard } from "./Dashboard";

let answers: Record<string, () => Response>;

beforeEach(() => {
  answers = {
    "/api/v1/profiles/vendor/me/": () => jsonResponse(200, vendorProfile),
    "/api/v1/properties/": () =>
      jsonResponse(200, page([{ ...property, photos: [photo(), photo(), photo()] }])),
    "/api/v1/verification/me/": () => jsonResponse(200, verification),
  };
  vi.stubGlobal(
    "fetch",
    vi.fn((request: Request) => {
      const answer = answers[new URL(request.url).pathname];
      return Promise.resolve(
        answer ? answer() : jsonResponse(404, errorBody("not_found", "Not stubbed.")),
      );
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Dashboard", () => {
  it("shows the setup checklist with the next step highlighted", async () => {
    render(<Dashboard />);
    expect(await screen.findByRole("heading", { name: "Get ready to host" })).toBeVisible();
    expect(screen.getByText("3 of 5 done")).toBeVisible();
    expect(screen.getByRole("heading", { name: /Business details \(done\)/ })).toBeVisible();
    expect(screen.getByRole("heading", { name: /Start your ID check \(to do\)/ })).toBeVisible();
    const next = screen.getByRole("link", { name: "Start ID check: Start your ID check" });
    expect(next).toHaveClass("button--primary");
    expect(next).toHaveAttribute("href", "/console/verification");
  });

  it("treats a missing profile as a step to do, not an error", async () => {
    answers["/api/v1/profiles/vendor/me/"] = () =>
      jsonResponse(404, errorBody("profile_not_found", "No profile yet."));
    answers["/api/v1/properties/"] = () => jsonResponse(200, page([]));
    render(<Dashboard />);
    expect(await screen.findByText("0 of 5 done")).toBeVisible();
    expect(screen.getByRole("link", { name: "Add details: Business details" })).toBeVisible();
  });

  it("shows today's numbers, who is arriving and the latest gigs", async () => {
    answers["/api/v1/gigs/mine/"] = () =>
      jsonResponse(
        200,
        page([
          { ...gig, status: "live" },
          { ...gig, id: "g2", title: "Night shift", status: "draft" },
        ]),
      );
    answers["/api/v1/attendance/arrivals/"] = () =>
      jsonResponse(200, {
        date: "2026-12-16",
        generated_at: "2026-12-16T06:00:00Z",
        public_keys: [],
        code_period_seconds: 30,
        clock_skew_seconds: 60,
        arrivals: [
          {
            booking_id: "b1",
            talent_id: "t1",
            talent_name: "Asha Rao",
            gig_title: gig.title,
            property_name: property.name,
            start_date: "2026-12-16",
            end_date: "2027-01-05",
            status: "confirmed",
            problem: "",
            pass_id: "p1",
            code_secret: "",
            pass_valid_from: "2026-12-16T00:00:00Z",
            pass_valid_until: "2026-12-17T00:00:00Z",
            no_show_from: "2026-12-17T00:00:00Z",
          },
        ],
        in_house: [],
      });
    answers["/api/v1/conversations/unread/"] = () =>
      jsonResponse(200, { unread: 3, conversations: 2 });
    render(<Dashboard />);

    const live = await screen.findByRole("link", { name: /Live gigs/ });
    expect(live).toHaveTextContent("1");
    expect(live).toHaveAttribute("href", "/console/gigs");
    expect(screen.getByRole("link", { name: /Arriving today/ })).toHaveTextContent("1");
    expect(screen.getByRole("link", { name: /Unread messages/ })).toHaveTextContent("3");
    expect(screen.getByText("Asha Rao")).toBeVisible();
    expect(screen.getByRole("link", { name: "Night shift" })).toHaveAttribute(
      "href",
      "/console/gigs/g2/applicants",
    );
    expect(screen.getByText("No one staying.")).toBeVisible();
  });

  it("keeps the rest of the dashboard when one card's data can't load", async () => {
    answers["/api/v1/gigs/mine/"] = () => jsonResponse(500, errorBody("server_error", "Oops."));
    render(<Dashboard />);
    expect(await screen.findByText("Couldn't load your gigs.")).toBeVisible();
    expect(screen.getByRole("link", { name: /Live gigs/ })).toHaveTextContent("–");
    expect(screen.getByText("3 of 5 done")).toBeVisible();
  });

  it("offers a retry when loading fails", async () => {
    answers["/api/v1/verification/me/"] = () =>
      jsonResponse(500, errorBody("server_error", "Oops."));
    render(<Dashboard />);
    expect(
      await screen.findByRole("heading", { name: "We couldn't load your dashboard" }),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Try again" })).toBeVisible();
  });
});
