import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ConversationList, type ConversationSummary } from "./ConversationList";

const row = (overrides: Partial<ConversationSummary> = {}): ConversationSummary => ({
  id: "c1",
  application: "a1",
  gig_title: "Mural for the café wall",
  application_status: "shortlisted",
  other: { id: "u1", name: "Sea Salt Homestay", role: "vendor" },
  unread: 2,
  last_message: {
    body: "Can you start on the 20th?",
    mine: false,
    created_at: "2026-12-05T10:00:00Z",
  },
  last_message_at: "2026-12-05T10:00:00Z",
  opened_at: "2026-12-01T10:00:00Z",
  ...overrides,
});

describe("ConversationList", () => {
  it("links each chat where the caller says, with its last message and unread count", () => {
    render(
      <ConversationList
        conversations={[
          row(),
          row({ id: "c2", unread: 0, last_message: null, other: { ...row().other, name: "Bean" } }),
        ]}
        hrefFor={(id) => `/talent/messages/${id}`}
      />,
    );
    const first = screen.getByRole("link", { name: /Sea Salt Homestay/ });
    expect(first).toHaveAttribute("href", "/talent/messages/c1");
    expect(first).toHaveTextContent("Can you start on the 20th?");
    expect(first).toHaveTextContent("2 unread");
    const second = screen.getByRole("link", { name: /Bean/ });
    expect(second).toHaveAttribute("href", "/talent/messages/c2");
    expect(second).toHaveTextContent("No messages yet");
    expect(second).not.toHaveTextContent("unread");
  });
});
