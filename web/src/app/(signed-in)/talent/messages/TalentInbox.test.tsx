import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { errorBody, jsonResponse } from "../../../../../test/http";

import { TalentInbox } from "./TalentInbox";

const conversation = {
  id: "c9",
  application: "a9",
  gig_title: "Mural for the café wall",
  application_status: "shortlisted",
  other: { id: "v1", name: "Bean There Café", role: "vendor" },
  unread: 1,
  last_message: { body: "Loved your portfolio!", mine: false, created_at: "2026-12-05T10:00:00Z" },
  last_message_at: "2026-12-05T10:00:00Z",
  opened_at: "2026-12-04T10:00:00Z",
};

function serve(response: Response) {
  const network = vi.fn<(request: Request) => Promise<Response>>(() => Promise.resolve(response));
  vi.stubGlobal("fetch", network);
  return network;
}

afterEach(() => vi.unstubAllGlobals());

describe("TalentInbox", () => {
  it("lists chats with hosts, each opening under /talent/messages", async () => {
    const network = serve(
      jsonResponse(200, { count: 1, next: null, previous: null, results: [conversation] }),
    );
    render(<TalentInbox />);
    const link = await screen.findByRole("link", { name: /Bean There Café/ });
    expect(link).toHaveAttribute("href", "/talent/messages/c9");
    expect(link).toHaveTextContent("Loved your portfolio!");
    expect(link).toHaveTextContent("1 unread");
    const request = network.mock.calls[0]![0];
    expect(new URL(request.url).pathname).toBe("/api/v1/conversations/");
  });

  it("explains how a chat starts when there are none", async () => {
    serve(jsonResponse(200, { count: 0, next: null, previous: null, results: [] }));
    render(<TalentInbox />);
    expect(await screen.findByText("No messages yet")).toBeVisible();
    expect(screen.getByRole("link", { name: "Find gigs" })).toHaveAttribute("href", "/talent/gigs");
  });

  it("offers a retry when the list fails", async () => {
    serve(jsonResponse(500, errorBody("server_error", "Something broke.")));
    render(<TalentInbox />);
    expect(await screen.findByText("We couldn't load your messages")).toBeVisible();
    expect(screen.getByRole("button", { name: /Try again/ })).toBeVisible();
  });
});
