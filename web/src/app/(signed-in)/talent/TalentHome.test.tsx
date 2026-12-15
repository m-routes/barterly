import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { agreementListItem, applicant, page } from "../../../../test/fixtures";
import { errorBody, jsonResponse } from "../../../../test/http";
import { talentProfile } from "../../../../test/talentDiscover";

import { TalentHome } from "./TalentHome";

let answers: Record<string, () => Response>;

beforeEach(() => {
  answers = {
    "/api/v1/profiles/talent/me/": () => jsonResponse(200, talentProfile),
    "/api/v1/applications/mine/": () => jsonResponse(200, page([applicant()], 4)),
    "/api/v1/agreements/": () => jsonResponse(200, page([agreementListItem()])),
    "/api/v1/conversations/unread/": () => jsonResponse(200, { unread: 2, conversations: 1 }),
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

describe("TalentHome", () => {
  it("greets the talent and shows their numbers, applications and trips", async () => {
    render(<TalentHome />);
    expect(await screen.findByRole("heading", { level: 1, name: "Hi, Meera" })).toBeVisible();
    expect(screen.getByRole("link", { name: /^Applications/ })).toHaveTextContent("4");
    expect(screen.getByRole("link", { name: /Unread messages/ })).toHaveTextContent("2");
    // The wallet wasn't stubbed, so its card shows a dash rather than failing the page.
    expect(screen.getByRole("link", { name: /Wallet/ })).toHaveTextContent("–");
    expect(screen.getByRole("link", { name: applicant().gig_title })).toHaveAttribute(
      "href",
      `/talent/applications/${applicant().id}`,
    );
    expect(screen.getByRole("link", { name: agreementListItem().gig_title })).toBeVisible();
    expect(screen.getByText("Sign the agreement")).toBeVisible();
  });

  it("offers a retry when the profile can't load", async () => {
    answers["/api/v1/profiles/talent/me/"] = () =>
      jsonResponse(500, errorBody("server_error", "Oops."));
    render(<TalentHome />);
    expect(
      await screen.findByRole("heading", { name: "We couldn't load your home" }),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Try again" })).toBeVisible();
  });
});
