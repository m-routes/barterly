import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/font/google", () => ({
  DM_Sans: () => ({ variable: "font-display" }),
}));

import TravellerLanding from "../page";

describe("Traveller landing page", () => {
  it("has one h1 and keeps every section inside main", () => {
    render(<TravellerLanding />);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1 })).toHaveAccessibleName(
      "Work a little. Stay a while.",
    );
    const main = screen.getByRole("main");
    for (const name of [
      /finally, one plan/i,
      /a gig for every skill/i,
      /your kind of stay/i,
      /left unplanned/i,
      /three stays/i,
      /next trip/i,
    ]) {
      expect(within(main).getByRole("heading", { level: 2, name })).toBeInTheDocument();
    }
  });

  it("links to sign-in, gigs and the host landing", () => {
    render(<TravellerLanding />);
    const nav = screen.getByRole("navigation", { name: "Main" });
    expect(within(nav).getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
    expect(within(nav).getByRole("link", { name: "For hosts" })).toHaveAttribute("href", "/hosts");
    expect(screen.getByRole("link", { name: "Find gigs" })).toHaveAttribute("href", "/talent/gigs");
    expect(screen.getByRole("link", { name: "Post a gig" })).toHaveAttribute(
      "href",
      "/console/gigs/new",
    );
    const findAGig = screen.getAllByRole("link", { name: "Find a gig" });
    expect(findAGig).toHaveLength(2);
    findAGig.forEach((link) => expect(link).toHaveAttribute("href", "/talent/gigs"));
    expect(screen.getByRole("link", { name: "See a sample stay" })).toHaveAttribute(
      "href",
      "#sample",
    );
    expect(screen.getByRole("link", { name: /run a stay or café/i })).toHaveAttribute(
      "href",
      "/hosts",
    );
  });

  it("links every place, and each season stay, to that city's gigs", () => {
    render(<TravellerLanding />);
    const places = screen.getByRole("list", { name: "Places with gigs" });
    expect(within(places).getAllByRole("link")).toHaveLength(8);
    expect(within(places).getByRole("link", { name: "Gigs in Goa, Konkan coast" })).toHaveAttribute(
      "href",
      "/talent/gigs?city=Goa",
    );
    expect(screen.getByRole("link", { name: "Gigs in Leh" })).toHaveAttribute(
      "href",
      "/talent/gigs?city=Leh",
    );
  });

  it("lists every pay model, hides the app pictures and shows no photos", () => {
    const { container } = render(<TravellerLanding />);
    const list = screen.getByRole("list", { name: /pay models/i });
    expect(within(list).getAllByRole("listitem")).toHaveLength(4);
    const mocks = container.querySelectorAll(".mock");
    expect(mocks.length).toBeGreaterThan(0);
    mocks.forEach((mock) => expect(mock).toHaveAttribute("aria-hidden", "true"));
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });
});
