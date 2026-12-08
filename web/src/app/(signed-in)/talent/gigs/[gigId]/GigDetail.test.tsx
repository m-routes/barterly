import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { errorBody, jsonResponse } from "../../../../../../test/http";
import { nav, navigationMock } from "../../../../../../test/navigation";
import {
  gigListing,
  idBadge,
  myApplication,
  noBadges,
  publicProperty,
  talentProfile,
} from "../../../../../../test/talentDiscover";

import { fileProblem, linkProblem } from "./ApplyForm";
import { GigDetail } from "./GigDetail";

const gigId = gigListing().id;

vi.mock("next/navigation", () => ({ ...navigationMock, useParams: () => ({ gigId }) }));

let network: ReturnType<typeof vi.fn<(request: Request) => Promise<Response>>>;

type Api = {
  listing?: ReturnType<typeof gigListing>;
  verification?: typeof noBadges;
  mine?: ReturnType<typeof myApplication>[];
  apply?: (request: Request) => Response | Promise<Response>;
};

function serve(api: Api = {}) {
  network.mockImplementation(async (request: Request) => {
    const url = new URL(request.url);
    switch (url.pathname) {
      case `/api/v1/gigs/${gigId}/public/`:
        return jsonResponse(200, api.listing ?? gigListing());
      case `/api/v1/properties/${publicProperty.id}/public/`:
        return jsonResponse(200, publicProperty);
      case "/api/v1/profiles/talent/me/":
        return jsonResponse(200, talentProfile);
      case "/api/v1/verification/me/":
        return jsonResponse(200, api.verification ?? noBadges);
      case "/api/v1/applications/mine/": {
        const results = api.mine ?? [];
        return jsonResponse(200, { count: results.length, next: null, previous: null, results });
      }
      case "/api/v1/media/upload-url/":
        return jsonResponse(201, {
          media_id: "m1",
          upload_url: "https://storage.example/upload",
          method: "PUT",
          headers: { "Content-Type": "image/jpeg" },
          expires_at: "2026-12-08T11:00:00Z",
        });
      case "/upload":
        return new Response(null, { status: 200 });
      case "/api/v1/media/confirm/":
        return jsonResponse(200, { id: "m1" });
      case `/api/v1/gigs/${gigId}/applications/`:
        return api.apply
          ? api.apply(request)
          : jsonResponse(201, { ...myApplication(), id: "new-app" });
    }
    return jsonResponse(404, errorBody("not_found"));
  });
}

beforeEach(() => {
  nav.reset();
  network = vi.fn<(request: Request) => Promise<Response>>();
  vi.stubGlobal("fetch", (input: Request | string, init?: RequestInit) =>
    network(input instanceof Request ? input : new Request(input, init)),
  );
  vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-08T06:00:00Z"));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const sent = () =>
  network.mock.calls
    .map((c) => c[0] as Request)
    .find((r) => r.method === "POST" && r.url.endsWith(`/gigs/${gigId}/applications/`));

describe("GigDetail", () => {
  it("shows the gig, its place and what it asks for", async () => {
    serve({ listing: gigListing({ min_followers: 500, apply_by: "2026-12-20" }) });
    render(<GigDetail />);
    expect(
      await screen.findByRole("heading", { level: 1, name: "Paint a mural in our café" }),
    ).toBeVisible();
    expect(screen.getByText("Sea Salt Homestay · Palolem, Goa")).toBeVisible();
    expect(screen.getByText("✓ Women-friendly host")).toBeVisible();
    expect(screen.getByText("Paint the back wall.")).toBeVisible();
    expect(screen.getByText("1 × Mural / artwork: The back wall")).toBeVisible();
    expect(screen.getByText("At least 500 followers")).toBeVisible();
    expect(screen.getByRole("heading", { name: "Apply for this gig" })).toBeVisible();
  });

  it("explains why the talent can't apply yet", async () => {
    serve({
      listing: gigListing({ required_verification: "id_verified", min_followers: 5000 }),
    });
    render(<GigDetail />);
    const blockers = await screen.findByRole("alert");
    expect(within(blockers).getByText(/needs a verified ID badge/)).toBeVisible();
    expect(within(blockers).getByText(/at least 5,000 Instagram followers/)).toBeVisible();
    expect(within(blockers).getByRole("link", { name: "Get verified" })).toHaveAttribute(
      "href",
      "/talent/verification",
    );
    expect(screen.queryByRole("heading", { name: "Apply for this gig" })).toBeNull();
  });

  it("lets a verified talent apply, and points to an existing application", async () => {
    serve({ listing: gigListing({ required_verification: "id_verified" }), verification: idBadge });
    const { unmount } = render(<GigDetail />);
    expect(await screen.findByRole("heading", { name: "Apply for this gig" })).toBeVisible();
    unmount();

    serve({ mine: [myApplication({ gig: gigId, status: "shortlisted" })] });
    render(<GigDetail />);
    expect(await screen.findByRole("link", { name: "See your application" })).toHaveAttribute(
      "href",
      `/talent/applications/${myApplication().id}`,
    );
  });

  it("says when the gig is gone", async () => {
    network.mockResolvedValue(jsonResponse(404, errorBody("not_found", "Not found.")));
    render(<GigDetail />);
    expect(
      await screen.findByRole("heading", { name: "This gig isn't taking applications" }),
    ).toBeVisible();
  });
});

describe("ApplyForm", () => {
  it("checks the form before sending", async () => {
    serve();
    const user = userEvent.setup();
    render(<GigDetail />);
    await user.click(await screen.findByRole("button", { name: "Send application" }));
    expect(screen.getByText("Tell the host why you're a good fit.")).toBeVisible();
    expect(screen.getByText("Answer this question.")).toBeVisible();
    expect(screen.getByText("Tick this to send your application.")).toBeVisible();
    expect(sent()).toBeUndefined();
  });

  it("uploads files, adds links and sends the application", async () => {
    serve();
    const user = userEvent.setup();
    render(<GigDetail />);
    expect(await screen.findByLabelText("First day")).toHaveValue("2027-01-05");
    expect(screen.getByLabelText("Last day")).toHaveValue("2027-01-19");

    await user.type(screen.getByLabelText(/Your pitch/), "Six café murals in Pune.");
    await user.type(
      screen.getByLabelText("Can you share a mural you've painted?"),
      "Yes, see my link.",
    );
    await user.upload(
      screen.getByLabelText("Add photos, video or PDF"),
      new File(["jpeg"], "wall.jpg", { type: "image/jpeg" }),
    );
    expect(screen.getByRole("button", { name: "Remove wall.jpg" })).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Add a link" }));
    await user.type(screen.getByLabelText("Link"), "https://example.org/meera");
    await user.type(screen.getByLabelText(/Title/), "Portfolio");
    await user.click(screen.getByRole("button", { name: "Add" }));
    await user.click(screen.getByRole("checkbox", { name: /contact details unlock/ }));
    await user.click(screen.getByRole("button", { name: "Send application" }));

    await vi.waitFor(() =>
      expect(nav.router.push).toHaveBeenCalledWith("/talent/applications/new-app"),
    );
    expect(await sent()!.json()).toEqual({
      pitch: "Six café murals in Pune.",
      answers: ["Yes, see my link."],
      proposed_start: "2027-01-05",
      proposed_end: "2027-01-19",
      attachments: [
        { kind: "photo", media_id: "m1" },
        { kind: "link", url: "https://example.org/meera", title: "Portfolio" },
      ],
    });
  });

  it("shows the API's reasons when it refuses", async () => {
    serve({
      apply: () =>
        jsonResponse(
          422,
          errorBody("application_blocked", "You can't apply.", {
            reasons: [{ code: "verification_required", message: "This gig needs a verified ID." }],
          }),
        ),
    });
    const user = userEvent.setup();
    render(<GigDetail />);
    await user.type(await screen.findByLabelText(/Your pitch/), "Hello");
    await user.type(screen.getByLabelText("Can you share a mural you've painted?"), "Yes");
    await user.click(screen.getByRole("checkbox", { name: /contact details unlock/ }));
    await user.click(screen.getByRole("button", { name: "Send application" }));

    const alert = await screen.findByRole("alert");
    expect(within(alert).getByText("This gig needs a verified ID.")).toBeVisible();
    expect(within(alert).getByRole("link", { name: "Get verified" })).toBeVisible();
    expect(nav.router.push).not.toHaveBeenCalled();
  });

  it("refuses files and links the API won't take", () => {
    expect(fileProblem(new File(["x"], "a.gif", { type: "image/gif" }))).toMatch(/use a JPEG/);
    expect(fileProblem(new File([], "a.pdf", { type: "application/pdf" }))).toBe("a.pdf is empty.");
    expect(linkProblem("http://example.org")).toBe("Use an https:// link.");
    expect(linkProblem("https://example.org/me")).toBeNull();
  });
});
