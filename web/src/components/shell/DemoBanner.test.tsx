import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { errorBody, jsonResponse, talentUser, vendorUser } from "../../../test/http";
import type { SessionState } from "@/lib/session/session";

import { DemoBanner } from "./DemoBanner";

const session = {
  state: { status: "signed-in", user: { ...vendorUser, is_demo: true } } as SessionState,
  reload: vi.fn(),
  signOut: vi.fn(),
};
vi.mock("@/lib/session/session", () => ({ useSession: () => session }));

const assign = vi.fn();

beforeEach(() => {
  session.state = { status: "signed-in", user: { ...vendorUser, is_demo: true } };
  assign.mockReset();
  session.signOut.mockReset();
  vi.stubGlobal("location", { ...window.location, assign });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("DemoBanner", () => {
  it("stays hidden for a real account", () => {
    session.state = { status: "signed-in", user: vendorUser };
    const { container } = render(<DemoBanner />);
    expect(container).toBeEmptyDOMElement();
  });

  it("switches a demo host to the traveller side", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(jsonResponse(200, { user: { ...talentUser, is_demo: true } }));
    vi.stubGlobal("fetch", fetch);
    render(<DemoBanner />);
    expect(screen.getByRole("note", { name: "Demo account" })).toHaveTextContent(
      "resets after 24 hours",
    );
    await userEvent.click(screen.getByRole("button", { name: "See the traveller side" }));
    const sent = fetch.mock.calls[0]![0] as Request;
    expect(new URL(sent.url).pathname).toBe("/api/v1/demo/switch/");
    expect(sent.method).toBe("POST");
    expect(assign).toHaveBeenCalledWith("/talent");
  });

  it("says so when the demo has ended", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          jsonResponse(403, errorBody("demo_ended", "This demo has ended. Start a new one.")),
        ),
    );
    session.state = { status: "signed-in", user: { ...talentUser, is_demo: true } };
    render(<DemoBanner />);
    await userEvent.click(screen.getByRole("button", { name: "See the host side" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("This demo has ended.");
    expect(assign).not.toHaveBeenCalled();
  });

  it("leaves the demo by signing out", async () => {
    render(<DemoBanner />);
    await userEvent.click(screen.getByRole("button", { name: "Leave demo" }));
    expect(session.signOut).toHaveBeenCalled();
  });
});
