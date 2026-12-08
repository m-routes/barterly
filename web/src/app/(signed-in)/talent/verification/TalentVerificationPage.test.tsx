import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { CheckSummary, MyVerification } from "@/lib/api/types";

import { errorBody, jsonResponse } from "../../../../../test/http";

import { TalentVerificationPage } from "./TalentVerificationPage";

type Case = CheckSummary["cases"][number];

const aCase = (overrides: Partial<Case>): Case => ({
  id: "c1",
  check_type: "id_selfie",
  subject_type: "user",
  property_id: null,
  status: "submitted",
  reason: "",
  details: {},
  submitted_at: "2026-12-01T10:00:00Z",
  reviewed_at: null,
  approved_at: null,
  expires_at: null,
  documents: [],
  ...overrides,
});

const me = (idCases: Case[] = [], socialCases: Case[] = []): MyVerification => ({
  checks: [
    {
      check_type: "id_selfie",
      label: "ID and selfie",
      required: true,
      badge: "id_verified",
      cases: idCases,
    },
    {
      check_type: "social_account",
      label: "Instagram",
      required: false,
      badge: "social_verified",
      cases: socialCases,
    },
  ],
  badges: [],
  trusted_member: false,
});

let current: MyVerification;
let redirectUrl: string;
let network: ReturnType<typeof vi.fn>;
let sent: { method: string; path: string; body: unknown }[];

beforeEach(() => {
  current = me();
  redirectUrl = "https://kyc.example/session/abc";
  sent = [];
  network = vi.fn(async (request: Request) => {
    const path = new URL(request.url).pathname;
    if (request.method !== "GET") {
      const text = await request.text();
      sent.push({ method: request.method, path, body: text ? JSON.parse(text) : null });
    }
    if (path === "/api/v1/verification/me/") return jsonResponse(200, current);
    if (path === "/api/v1/verification/checks/id/") {
      current = me([aCase({ status: "submitted" })]);
      return jsonResponse(201, {
        case: aCase({ status: "submitted" }),
        session: {
          reference: "ref",
          client_token: "tok",
          redirect_url: redirectUrl,
          expires_in_seconds: 900,
        },
      });
    }
    if (path === "/api/v1/profiles/talent/me/") {
      return jsonResponse(200, { instagram_handle: "" });
    }
    if (path === "/api/v1/verification/checks/social/") {
      const pending = aCase({ check_type: "social_account", details: { bio_code: "BRT-7Q2K" } });
      current = me([], [pending]);
      return jsonResponse(201, pending);
    }
    return jsonResponse(404, errorBody("not_found"));
  });
  vi.stubGlobal("fetch", network);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function row(name: string) {
  return screen.getByRole("heading", { name }).closest("li")!;
}

describe("TalentVerificationPage", () => {
  it("shows the trusted-member note, badges and checks", async () => {
    render(<TalentVerificationPage />);
    expect(await screen.findByText(/Finish the required checks/)).toBeInTheDocument();
    expect(screen.getByText("No badges yet. Each check you pass adds one.")).toBeInTheDocument();
    expect(within(row("ID and selfie")).getByText("Not started")).toBeInTheDocument();
    expect(
      within(row("ID and selfie")).getByText(/Needed for the trusted member badge/),
    ).toBeInTheDocument();
  });

  it("starts the ID check and links to the partner's page in a new tab", async () => {
    const user = userEvent.setup();
    render(<TalentVerificationPage />);
    await user.click(await screen.findByRole("button", { name: "Verify my ID" }));
    expect(screen.getByText("Choose the ID you'll use.")).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Which ID will you use?"), "passport");
    await user.click(screen.getByRole("button", { name: "Verify my ID" }));

    const link = await screen.findByRole("link", { name: /Continue to the ID check/ });
    expect(link).toHaveAttribute("href", "https://kyc.example/session/abc");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(sent).toContainEqual({
      method: "POST",
      path: "/api/v1/verification/checks/id/",
      body: { document_type: "passport" },
    });
    expect(await within(row("ID and selfie")).findByText("Submitted")).toBeInTheDocument();
  });

  it("never links to a page that isn't https", async () => {
    redirectUrl = "http://kyc.example/session/abc";
    const user = userEvent.setup();
    render(<TalentVerificationPage />);
    await user.selectOptions(await screen.findByLabelText("Which ID will you use?"), "aadhaar");
    await user.click(screen.getByRole("button", { name: "Verify my ID" }));
    expect(await screen.findByText(/ID verification isn't available/)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Continue to the ID check/ })).toBeNull();
  });

  it("shows why an ID check was turned down and offers to try again", async () => {
    current = me([aCase({ status: "rejected", reason: "The photo was blurry." })]);
    render(<TalentVerificationPage />);
    expect(await screen.findByText("The photo was blurry.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("links Instagram: saves the handle, submits it and shows the bio code", async () => {
    const user = userEvent.setup();
    render(<TalentVerificationPage />);
    await user.click(await screen.findByRole("button", { name: "Link Instagram" }));
    await user.type(screen.getByLabelText("Instagram username"), "meera paints");
    await user.click(screen.getByRole("button", { name: "Submit for checking" }));
    expect(screen.getByText(/letters, numbers, dots and underscores/)).toBeInTheDocument();

    await user.clear(screen.getByLabelText("Instagram username"));
    await user.type(screen.getByLabelText("Instagram username"), "@meera.paints");
    await user.click(screen.getByRole("button", { name: "Submit for checking" }));

    expect(await screen.findByText(/Our trust team checks your account/)).toBeInTheDocument();
    expect(screen.getByText("BRT-7Q2K")).toBeInTheDocument();
    expect(sent).toEqual([
      {
        method: "PATCH",
        path: "/api/v1/profiles/talent/me/",
        body: { instagram_handle: "meera.paints" },
      },
      { method: "POST", path: "/api/v1/verification/checks/social/", body: null },
    ]);
  });

  it("keeps showing the bio code while the Instagram check is pending", async () => {
    current = me([], [aCase({ check_type: "social_account", details: { bio_code: "BRT-7Q2K" } })]);
    render(<TalentVerificationPage />);
    expect(await screen.findByText("BRT-7Q2K")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Link Instagram" })).toBeNull();
  });
});
