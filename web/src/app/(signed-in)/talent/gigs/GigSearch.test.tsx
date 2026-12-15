import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { jsonResponse } from "../../../../../test/http";
import { nav, navigationMock } from "../../../../../test/navigation";
import { gigCard } from "../../../../../test/talentDiscover";

import { GigSearch } from "./GigSearch";

vi.mock("next/navigation", () => navigationMock);

let network: ReturnType<typeof vi.fn>;

beforeEach(() => {
  nav.reset();
  network = vi.fn();
  vi.stubGlobal("fetch", network);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const requests = () => network.mock.calls.map((c) => c[0] as Request);
const gigRequests = () =>
  requests()
    .map((r) => new URL(r.url))
    .filter((u) => u.pathname === "/api/v1/gigs/");

describe("GigSearch", () => {
  it("searches for the landing page's ?q= and lists gigs", async () => {
    nav.search = "q=mural";
    network.mockResolvedValueOnce(jsonResponse(200, { results: [gigCard()], next_cursor: null }));
    render(<GigSearch />);

    const link = await screen.findByRole("link", { name: /Paint a mural in our café/ });
    expect(link).toHaveAttribute("href", `/talent/gigs/${gigCard().id}`);
    expect(within(link).getByText("82% fit")).toBeVisible();
    expect(within(link).getByText("Dorm bed + two meals a day")).toBeVisible();
    expect(screen.getByRole("searchbox", { name: "Search gigs" })).toHaveValue("mural");
    expect(gigRequests()[0]!.searchParams.get("q")).toBe("mural");
  });

  it("filters by pay model, keeps it in the URL, and pages with the cursor", async () => {
    network
      .mockResolvedValueOnce(jsonResponse(200, { results: [gigCard()], next_cursor: null }))
      .mockResolvedValueOnce(jsonResponse(200, { results: [gigCard()], next_cursor: "c2" }))
      .mockResolvedValueOnce(
        jsonResponse(200, {
          results: [gigCard({ id: "g2", title: "Lead a trek" })],
          next_cursor: null,
        }),
      );
    const user = userEvent.setup();
    render(<GigSearch />);
    await screen.findByRole("link", { name: /Paint a mural/ });

    await user.click(screen.getByRole("checkbox", { name: "Barter" }));
    expect(nav.router.replace).toHaveBeenLastCalledWith("/talent/gigs?compensation_model=barter", {
      scroll: false,
    });
    await user.click(await screen.findByRole("button", { name: "Show more gigs" }));
    expect(await screen.findByRole("link", { name: /Lead a trek/ })).toBeVisible();
    const last = gigRequests().at(-1)!;
    expect(last.searchParams.get("cursor")).toBe("c2");
    expect(last.searchParams.get("compensation_model")).toBe("barter");
    expect(screen.queryByRole("button", { name: "Show more gigs" })).not.toBeInTheDocument();
  });

  it("offers to clear filters when nothing matches", async () => {
    nav.search = "women_friendly=true";
    network
      .mockResolvedValueOnce(jsonResponse(200, { results: [], next_cursor: null }))
      .mockResolvedValueOnce(jsonResponse(200, { results: [gigCard()], next_cursor: null }));
    const user = userEvent.setup();
    render(<GigSearch />);
    expect(await screen.findByRole("heading", { name: "No gigs match" })).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(await screen.findByRole("link", { name: /Paint a mural/ })).toBeVisible();
    expect(nav.router.replace).toHaveBeenLastCalledWith("/talent/gigs", { scroll: false });
  });

  it("sets more filters, saves the search, and applies or deletes saved ones", async () => {
    const saved = {
      id: "s1",
      name: "Goa tents",
      params: { city: "Goa", stay_type: ["tent"] },
      alerts_enabled: true,
      last_checked_at: "2026-12-01T10:00:00Z",
      created_at: "2026-12-01T10:00:00Z",
    };
    network.mockImplementation(async (request: Request) => {
      const url = new URL(request.url);
      if (url.pathname === "/api/v1/gigs/saved-searches/" && request.method === "GET") {
        return jsonResponse(200, [saved]);
      }
      if (url.pathname === "/api/v1/gigs/saved-searches/" && request.method === "POST") {
        return jsonResponse(201, { ...saved, id: "s2", name: "Kasol" });
      }
      if (url.pathname.startsWith("/api/v1/gigs/saved-searches/"))
        return jsonResponse(204, undefined);
      return jsonResponse(200, { results: [gigCard()], next_cursor: null });
    });
    const user = userEvent.setup();
    render(<GigSearch />);
    await screen.findByRole("link", { name: /Paint a mural/ });

    await user.click(screen.getByRole("button", { name: "More filters" }));
    const dialog = await screen.findByRole("dialog", { name: "More filters" });
    await user.type(within(dialog).getByLabelText("City"), "Kasol");
    await user.click(within(dialog).getByRole("checkbox", { name: "Content creator" }));
    await user.click(
      within(dialog).getByRole("button", { name: "Save this search and get alerts" }),
    );
    await user.type(within(dialog).getByLabelText("Name this search"), "Kasol");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    const post = requests().find((r) => r.method === "POST")!;
    expect(await post.json()).toEqual({
      name: "Kasol",
      params: { city: "Kasol", role: ["content_creator"] },
      alerts_enabled: true,
    });
    expect(screen.getByRole("button", { name: "More filters (2 on)" })).toBeVisible();
    expect(nav.router.replace).toHaveBeenLastCalledWith(
      "/talent/gigs?role=content_creator&city=Kasol",
      { scroll: false },
    );

    await user.click(screen.getByRole("button", { name: "More filters (2 on)" }));
    const again = await screen.findByRole("dialog", { name: "More filters" });
    await user.click(await within(again).findByRole("button", { name: /Delete.*Goa tents/ }));
    expect(
      requests().some((r) => r.method === "DELETE" && r.url.endsWith("/saved-searches/s1/")),
    ).toBe(true);
    expect(within(again).queryByRole("button", { name: "Goa tents" })).toBeNull();
  });

  it("applies a saved search", async () => {
    network.mockImplementation(async (request: Request) => {
      if (new URL(request.url).pathname === "/api/v1/gigs/saved-searches/") {
        return jsonResponse(200, [
          {
            id: "s1",
            name: "Goa tents",
            params: { city: "Goa", stay_type: ["tent"] },
            alerts_enabled: true,
            last_checked_at: "2026-12-01T10:00:00Z",
            created_at: "2026-12-01T10:00:00Z",
          },
        ]);
      }
      return jsonResponse(200, { results: [gigCard()], next_cursor: null });
    });
    const user = userEvent.setup();
    render(<GigSearch />);
    await screen.findByRole("link", { name: /Paint a mural/ });
    await user.click(screen.getByRole("button", { name: "More filters" }));
    await user.click(await screen.findByRole("button", { name: "Goa tents" }));
    expect(nav.router.replace).toHaveBeenLastCalledWith("/talent/gigs?stay_type=tent&city=Goa", {
      scroll: false,
    });
  });
});
