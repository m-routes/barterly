import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { errorBody, jsonResponse, vendorUser } from "../../../test/http";

import { DemoStart } from "./DemoStart";

const assign = vi.fn();

beforeEach(() => {
  assign.mockReset();
  vi.stubGlobal("location", { ...window.location, assign });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("DemoStart", () => {
  it("starts a host demo and opens the console", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(jsonResponse(201, { user: { ...vendorUser, is_demo: true } }));
    vi.stubGlobal("fetch", fetch);
    render(<DemoStart />);
    await userEvent.click(screen.getByRole("button", { name: "Explore as a host" }));
    const sent = fetch.mock.calls[0]![0] as Request;
    expect(new URL(sent.url).pathname).toBe("/api/v1/demo/start/");
    expect(await sent.json()).toEqual({ side: "host" });
    expect(assign).toHaveBeenCalledWith("/console");
  });

  it("shows the error and lets the visitor try again", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(jsonResponse(429, errorBody("throttled", "Too many demos. Try later."))),
    );
    render(<DemoStart />);
    await userEvent.click(screen.getByRole("button", { name: "Explore as a traveller" }));
    expect(await screen.findByRole("alert")).toBeVisible();
    expect(screen.getByRole("button", { name: "Explore as a traveller" })).toBeEnabled();
    expect(assign).not.toHaveBeenCalled();
  });
});
