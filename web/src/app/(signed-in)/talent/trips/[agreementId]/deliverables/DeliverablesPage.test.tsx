import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Deliverable } from "@/components/talent/attendance/api";

import { jsonResponse } from "../../../../../../../test/http";

import { DeliverablesView, DisclosureCheck } from "./DeliverablesPage";

const trip = {
  agreementId: "ag1",
  bookingId: "b1",
  bookingStatus: "delivering" as const,
  gigTitle: "Mural",
};

const item = (overrides: Partial<Deliverable> = {}): Deliverable => ({
  id: "d1",
  booking_id: "b1",
  gig_title: "Mural",
  kind: "reel",
  platform: "instagram",
  spec_type: "reel",
  title: "1 Instagram reel",
  notes: "Show the rooftop at sunset",
  due_date: "2026-12-20",
  status: "pending",
  change_rounds: 0,
  change_rounds_left: 2,
  disclosure_required: true,
  submitted_at: null,
  approved_at: null,
  latest_submission: null,
  stats: [],
  usage_rights: null,
  usable_until: null,
  ...overrides,
});

const submission = {
  version: 1,
  post_url: "https://instagram.com/reel/abc",
  files: [],
  note: "",
  disclosure_confirmed: true,
  disclosure_detected: false,
  submitted_at: "2026-12-12T10:00:00Z",
  review: "changes" as const,
  review_note: "Please tag us.",
  reviewed_at: "2026-12-13T10:00:00Z",
};

let items: Deliverable[];
let posts: Array<{ path: string; body: unknown }>;

beforeEach(() => {
  items = [item()];
  posts = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: Request | string, init?: RequestInit) => {
      if (typeof input === "string") return new Response(null, { status: 200 }); // storage PUT
      const path = new URL(input.url).pathname;
      if (input.method === "POST") {
        const body: unknown = await input.json();
        posts.push({ path, body });
        if (path === "/api/v1/media/upload-url/") {
          return jsonResponse(201, {
            media_id: "m1",
            upload_url: "https://storage.googleapis.com/x",
            method: "PUT",
            headers: {},
            expires_at: "",
          });
        }
        if (path === "/api/v1/media/confirm/") return jsonResponse(200, { id: "m1" });
        if (path === "/api/v1/deliverables/items/d1/submit/") {
          return jsonResponse(
            201,
            item({
              status: "submitted",
              latest_submission: {
                ...submission,
                review: "",
                review_note: "",
                disclosure_detected: true,
              },
            }),
          );
        }
        if (path === "/api/v1/deliverables/items/d1/stats/") return jsonResponse(201, {});
      }
      void init;
      return jsonResponse(200, items);
    }),
  );
});

afterEach(() => vi.unstubAllGlobals());

describe("DeliverablesView", () => {
  it("shows the brief, with the disclosure rule", async () => {
    render(<DeliverablesView trip={trip} />);
    const card = await screen.findByRole("article", { name: "1 Instagram reel" });
    expect(card).toHaveTextContent(/Post on Instagram, due Sun,? 20 Dec/);
    expect(card).toHaveTextContent("“Show the rooftop at sunset”");
    expect(card).toHaveTextContent("Add #collab or #ad, or the paid partnership tag.");
    expect(within(card).getByText("To do")).toBeVisible();
  });

  it("says when there's nothing to hand in", async () => {
    items = [];
    render(<DeliverablesView trip={trip} />);
    expect(await screen.findByText("Nothing to hand in yet")).toBeVisible();
  });

  it("hands in a link only once every check is ticked", async () => {
    const user = userEvent.setup();
    render(<DeliverablesView trip={trip} />);
    await user.click(await screen.findByRole("button", { name: "Hand in: 1 Instagram reel" }));
    const dialog = screen.getByRole("dialog");
    const send = within(dialog).getByRole("button", { name: "Hand in" });
    await user.type(
      within(dialog).getByLabelText("The post's link"),
      "https://instagram.com/reel/abc",
    );
    await user.click(within(dialog).getByLabelText(/It matches the brief/));
    await user.click(within(dialog).getByLabelText("The post is public and the link opens"));
    expect(send).toBeDisabled();
    await user.click(within(dialog).getByLabelText(/collaboration label/));
    expect(send).toBeEnabled();
    await user.click(send);
    await waitFor(() =>
      expect(posts.find((p) => p.path.endsWith("/submit/"))?.body).toEqual({
        post_url: "https://instagram.com/reel/abc",
        file_ids: [],
        note: "",
        disclosure_confirmed: true,
      }),
    );
    expect(await screen.findByText("Waiting for your host")).toBeVisible();
    expect(screen.getByText(/We found the collaboration label/)).toBeVisible();
  });

  it("uploads a photo and hands it in", async () => {
    const user = userEvent.setup();
    items = [item({ disclosure_required: false, notes: "" })];
    render(<DeliverablesView trip={trip} />);
    await user.click(await screen.findByRole("button", { name: "Hand in: 1 Instagram reel" }));
    const dialog = screen.getByRole("dialog");
    await user.upload(
      within(dialog).getByLabelText("Add photos"),
      new File(["x"], "roof.jpg", { type: "image/jpeg" }),
    );
    expect(await within(dialog).findByText("roof.jpg")).toBeVisible();
    await user.click(within(dialog).getByLabelText(/It matches the brief/));
    await user.click(within(dialog).getByRole("button", { name: "Hand in" }));
    await waitFor(() =>
      expect(posts.find((p) => p.path.endsWith("/submit/"))?.body).toMatchObject({
        file_ids: ["m1"],
      }),
    );
    expect(posts.find((p) => p.path === "/api/v1/media/upload-url/")?.body).toEqual({
      kind: "photo",
      content_type: "image/jpeg",
      size_bytes: 1,
    });
  });

  it("refuses a link that isn't a link", async () => {
    const user = userEvent.setup();
    render(<DeliverablesView trip={trip} />);
    await user.click(await screen.findByRole("button", { name: "Hand in: 1 Instagram reel" }));
    await user.type(screen.getByLabelText("The post's link"), "my reel");
    expect(screen.getByText("Paste the full link, starting https://")).toBeVisible();
  });

  it("shows the changes asked for and the missing label", async () => {
    items = [
      item({ status: "changes_requested", change_rounds_left: 1, latest_submission: submission }),
    ];
    render(<DeliverablesView trip={trip} />);
    const card = await screen.findByRole("article", { name: "1 Instagram reel" });
    expect(card).toHaveTextContent("Your host: Please tag us.");
    expect(card).toHaveTextContent("Your host can ask for changes 1 more time.");
    expect(card).toHaveTextContent("We couldn't see the collaboration label on your post.");
    expect(
      within(card).getByRole("button", { name: "Hand in again: 1 Instagram reel" }),
    ).toBeVisible();
  });

  it("reports the post's numbers with a screenshot", async () => {
    const user = userEvent.setup();
    items = [
      item({
        status: "submitted",
        latest_submission: { ...submission, review: "", review_note: "" },
      }),
    ];
    render(<DeliverablesView trip={trip} />);
    await user.click(
      await screen.findByRole("button", { name: "Add your numbers: 1 Instagram reel" }),
    );
    const dialog = screen.getByRole("dialog");
    await user.type(within(dialog).getByLabelText("Views"), "12,400");
    await user.type(within(dialog).getByLabelText("Likes"), "830");
    expect(within(dialog).getByRole("button", { name: "Save numbers" })).toBeDisabled();
    await user.upload(
      within(dialog).getByLabelText("Add a screenshot"),
      new File(["x"], "stats.png", { type: "image/png" }),
    );
    expect(await within(dialog).findByText("Screenshot added: stats.png")).toBeVisible();
    await user.click(within(dialog).getByRole("button", { name: "Save numbers" }));
    await waitFor(() =>
      expect(posts.find((p) => p.path.endsWith("/stats/"))?.body).toEqual({
        screenshot_id: "m1",
        views: 12400,
        likes: 830,
        comments: null,
      }),
    );
  });
});

describe("DisclosureCheck", () => {
  it("says nothing when the caption couldn't be checked", () => {
    const { container } = render(<DisclosureCheck detected={null} platform="instagram" />);
    expect(container).toBeEmptyDOMElement();
  });
});
