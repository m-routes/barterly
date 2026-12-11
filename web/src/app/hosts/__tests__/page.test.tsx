import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import Home from "../page";

describe("Host landing page", () => {
  it("has one h1 whose accessible name skips the struck-through word", () => {
    render(<Home />);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1 })).toHaveAccessibleName(
      "Find the right talent for your stay.",
    );
  });

  it("wires the nav buttons to the existing routes", () => {
    render(<Home />);
    const nav = screen.getByRole("navigation", { name: "Main" });
    expect(within(nav).getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
    expect(screen.getByRole("link", { name: "Post a gig" })).toHaveAttribute(
      "href",
      "/console/gigs/new",
    );
    expect(screen.getByRole("link", { name: "I'm a traveller" })).toHaveAttribute("href", "/");
    expect(within(nav).getByRole("link", { name: "For travellers" })).toHaveAttribute("href", "/");
  });

  it("searches talent by skill or city, with labelled chips", () => {
    render(<Home />);
    const search = screen.getByRole("search");
    expect(search).toHaveAttribute("action", "/console/talent");
    expect(search).toHaveAttribute("method", "get");
    expect(
      within(search).getByRole("searchbox", { name: "Search skills or cities" }),
    ).toHaveAttribute("name", "q");
    const chips = screen.getByRole("list", { name: "Popular talent" });
    expect(within(chips).getByRole("link", { name: "Photographers" })).toHaveAttribute(
      "href",
      "/console/talent?q=photographer",
    );
  });

  it("labels the hero profile as a sample, not a real person", () => {
    render(<Home />);
    expect(screen.getByText("Sample profile")).toBeInTheDocument();
    expect(screen.getByRole("figure")).toHaveAccessibleName(/not a real person/i);
  });

  it("lists host types instead of customer logos, and all pay models", () => {
    render(<Home />);
    const hosts = screen.getByRole("list", { name: /places that host on barterly/i });
    expect(within(hosts).getAllByRole("listitem")).toHaveLength(6);
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    const list = screen.getByRole("list", { name: /pay models/i });
    expect(within(list).getAllByRole("listitem")).toHaveLength(4);
  });
});
