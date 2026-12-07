import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { components } from "@/lib/api/schema";

import { agreement } from "../../../../../../../test/fixtures";
import { errorBody, jsonResponse } from "../../../../../../../test/http";

import { reviewProblem } from "./ReviewForm";
import { StayReview } from "./StayReview";

vi.mock("next/navigation", () => ({ useParams: () => ({ agreementId: "ag-1" }) }));

type BookingReviews = components["schemas"]["BookingReviews"];
type Review = components["schemas"]["StayReview"];

const labels = {
  communication: "Communication",
  accuracy: "Accuracy of the listing",
  safety: "Safety",
  reliability: "Paid as agreed",
};

const review = (overrides: Partial<Review> = {}): Review => ({
  id: "rv-host",
  booking_id: "bk-1",
  subject_side: "talent",
  rating: 4,
  categories: [{ key: "communication", label: "Communication", score: 5 }],
  text: "Meera was a delight to host and painted a wonderful mural.",
  status: "published",
  author_name: "Sea Salt Homestay",
  submitted_at: "2026-12-02T10:00:00Z",
  published_at: "2026-12-03T10:00:00Z",
  reply: null,
  ...overrides,
});

const open: BookingReviews = {
  reviewing: "host",
  can_review: true,
  window_closes_at: "2026-12-15T18:30:00Z",
  category_labels: labels,
  mine: null,
  theirs: null,
  they_have_reviewed: true,
};

let reviews: BookingReviews;
let network: ReturnType<typeof vi.fn>;
/** Bodies the page POSTed, by path. */
let sent: Record<string, unknown>;

beforeEach(() => {
  reviews = open;
  sent = {};
  network = vi.fn(async (request: Request) => {
    const url = new URL(request.url);
    if (url.pathname === "/api/v1/agreements/ag-1/") {
      return jsonResponse(200, agreement({ my_side: "talent", booking_status: "completed" }));
    }
    if (url.pathname === "/api/v1/bookings/bk-1/reviews/") {
      if (request.method === "POST") {
        const body = (await request.json()) as { rating: number; text: string };
        sent[url.pathname] = body;
        reviews = {
          ...reviews,
          can_review: false,
          mine: review({
            id: "rv-mine",
            subject_side: "host",
            rating: body.rating,
            text: body.text,
            status: "published",
          }),
          theirs: review(),
        };
        return jsonResponse(201, reviews.mine);
      }
      return jsonResponse(200, reviews);
    }
    if (url.pathname === "/api/v1/reviews/rv-host/reply/") {
      const { text } = (await request.json()) as { text: string };
      sent[url.pathname] = { text };
      reviews = {
        ...reviews,
        theirs: review({ reply: { text, created_at: "2026-12-04T10:00:00Z" } }),
      };
      return jsonResponse(201, reviews.theirs!.reply);
    }
    return jsonResponse(404, errorBody("not_found"));
  });
  vi.stubGlobal("fetch", network);
});

afterEach(() => vi.unstubAllGlobals());

describe("reviewProblem", () => {
  const all = { communication: 5, accuracy: 4, safety: 5, reliability: 3 };
  it("asks for every rating and enough words", () => {
    expect(reviewProblem(0, all, "x".repeat(30))).toMatch(/overall/);
    expect(reviewProblem(4, { ...all, safety: 0 }, "x".repeat(30))).toMatch(/every category/);
    expect(reviewProblem(4, all, "Too short")).toMatch(/at least 20/);
    expect(reviewProblem(4, all, "A lovely stay by the sea, would go again.")).toBeNull();
  });
});

describe("StayReview", () => {
  it("finds the booking from the agreement, and sends a complete review", async () => {
    const user = userEvent.setup();
    render(<StayReview />);
    expect(await screen.findByRole("heading", { name: "Review your host" })).toBeVisible();
    expect(screen.getByText(/Your host has reviewed you/)).toBeVisible();
    expect(screen.getByRole("link", { name: "Back to the trip" })).toHaveAttribute(
      "href",
      "/talent/trips/ag-1",
    );

    await user.click(screen.getByRole("button", { name: "Submit review" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Give an overall rating.");
    expect(sent).toEqual({});

    const rate = (group: string, n: number) =>
      user.click(
        within(screen.getByRole("group", { name: group })).getByRole("radio", {
          name: `${n} out of 5`,
        }),
      );
    await rate("Overall", 5);
    await rate("Communication", 5);
    await rate("Accuracy of the listing", 4);
    await rate("Safety", 5);
    await rate("Paid as agreed", 3);
    await user.type(
      screen.getByLabelText("Your review"),
      "Warm hosts, great food and the room was as shown.",
    );
    await user.click(screen.getByRole("button", { name: "Submit review" }));

    expect(await screen.findByRole("heading", { name: "Your review" })).toBeVisible();
    expect(sent["/api/v1/bookings/bk-1/reviews/"]).toEqual({
      rating: 5,
      communication: 5,
      accuracy: 4,
      safety: 5,
      reliability: 3,
      text: "Warm hosts, great food and the room was as shown.",
    });
    expect(screen.getByRole("heading", { name: "Your host's review of you" })).toBeVisible();
    expect(screen.getAllByRole("img", { name: "4 out of 5 stars" }).length).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: "Submit review" })).toBeNull();
  });

  it("keeps your review hidden until the host reviews too", async () => {
    reviews = {
      ...open,
      can_review: false,
      they_have_reviewed: false,
      mine: review({ id: "rv-mine", status: "submitted", published_at: null }),
    };
    render(<StayReview />);
    expect(await screen.findByRole("heading", { name: "Your review" })).toBeVisible();
    expect(screen.getByText(/Hidden until your host reviews too/)).toBeVisible();
    expect(screen.queryByRole("heading", { name: /review of you/ })).toBeNull();
  });

  it("replies once to the host's published review", async () => {
    const user = userEvent.setup();
    reviews = {
      ...open,
      can_review: false,
      mine: review({ id: "rv-mine", subject_side: "host" }),
      theirs: review(),
    };
    render(<StayReview />);
    const theirs = await screen.findByRole("article", { name: "Your host's review of you" });
    expect(within(theirs).getByText("Communication")).toBeVisible();
    // Only the review about you can be replied to.
    expect(
      within(screen.getByRole("article", { name: "Your review" })).queryByRole("button", {
        name: "Reply",
      }),
    ).toBeNull();

    await user.click(within(theirs).getByRole("button", { name: "Reply" }));
    await user.type(within(theirs).getByLabelText("Your reply"), "Thank you, it was a joy!");
    await user.click(within(theirs).getByRole("button", { name: "Post reply" }));

    expect(await within(theirs).findByText("Thank you, it was a joy!")).toBeVisible();
    expect(within(theirs).queryByRole("button", { name: "Reply" })).toBeNull();
    expect(sent["/api/v1/reviews/rv-host/reply/"]).toEqual({
      text: "Thank you, it was a joy!",
    });
  });

  it("says when the window has closed, or the stay isn't over yet", async () => {
    reviews = { ...open, can_review: false, they_have_reviewed: false };
    const { unmount } = render(<StayReview />);
    expect(await screen.findByText("The review window for this stay has closed.")).toBeVisible();
    unmount();

    network.mockImplementationOnce(() =>
      Promise.resolve(jsonResponse(200, agreement({ booking_status: "checked_in" }))),
    );
    render(<StayReview />);
    expect(await screen.findByText(/once it's complete/)).toBeVisible();
  });

  it("shows an error when the trip can't be found", async () => {
    network.mockImplementation(() =>
      Promise.resolve(jsonResponse(404, errorBody("not_found", "No such agreement."))),
    );
    render(<StayReview />);
    expect(await screen.findByText("We couldn't load the reviews")).toBeVisible();
    expect(screen.getByRole("link", { name: "Your trips" })).toHaveAttribute(
      "href",
      "/talent/trips",
    );
  });
});
