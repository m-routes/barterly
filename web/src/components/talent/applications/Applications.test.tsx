import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { errorBody, jsonResponse } from "../../../../test/http";
import { navigationMock } from "../../../../test/navigation";
import {
  applicationDetail,
  myApplication,
  proposedInterview,
} from "../../../../test/talentDiscover";

import { ApplicationDetail } from "./ApplicationDetail";
import { MyApplications } from "./MyApplications";

const applicationId = myApplication().id;
vi.mock("next/navigation", () => ({ ...navigationMock, useParams: () => ({ applicationId }) }));

let network: ReturnType<typeof vi.fn>;

beforeEach(() => {
  network = vi.fn();
  vi.stubGlobal("fetch", network);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const posts = () =>
  network.mock.calls.map((c) => c[0] as Request).filter((r) => r.method === "POST");

describe("MyApplications", () => {
  it("lists applications with their status, and links to offers, trips and chats", async () => {
    network.mockResolvedValueOnce(
      jsonResponse(200, {
        count: 3,
        next: null,
        previous: null,
        results: [
          myApplication({ status: "offered", conversation: "c1", unread_messages: 2 }),
          myApplication({
            id: "a2",
            gig_title: "Lead a trek",
            status: "confirmed",
            agreement: "ag1",
          }),
          myApplication({ id: "a3", gig_title: "Yoga", status: "rejected" }),
        ],
      }),
    );
    render(<MyApplications />);
    const items = await screen.findAllByRole("listitem");
    const offered = within(items[0]!);
    expect(offered.getByText("Offered")).toBeVisible();
    expect(offered.getByRole("link", { name: /See the offer/ })).toHaveAttribute(
      "href",
      `/talent/applications/${applicationId}/offer`,
    );
    expect(offered.getByRole("link", { name: /Message \(2 new\)/ })).toHaveAttribute(
      "href",
      "/talent/messages/c1",
    );
    expect(within(items[1]!).getByRole("link", { name: /Trip/ })).toHaveAttribute(
      "href",
      "/talent/trips/ag1",
    );
    expect(within(items[2]!).getByText("Not selected")).toBeVisible();
  });

  it("invites a first application", async () => {
    network.mockResolvedValueOnce(
      jsonResponse(200, { count: 0, next: null, previous: null, results: [] }),
    );
    render(<MyApplications />);
    expect(await screen.findByRole("link", { name: "Find a gig" })).toHaveAttribute(
      "href",
      "/talent/gigs",
    );
  });
});

describe("ApplicationDetail", () => {
  it("shows the offer link when there is an offer", async () => {
    network.mockResolvedValueOnce(
      jsonResponse(
        200,
        applicationDetail({ status: "offered", offer_expires_at: "2026-12-10T12:30:00Z" }),
      ),
    );
    render(<ApplicationDetail />);
    expect(
      await screen.findByRole("heading", { name: "The host made you an offer" }),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "See the offer" })).toHaveAttribute(
      "href",
      `/talent/applications/${applicationId}/offer`,
    );
    expect(screen.getByText("Yes, see my link.")).toBeVisible();
    expect(screen.getByRole("link", { name: "Portfolio" })).toHaveAttribute(
      "href",
      "https://example.org/meera",
    );
  });

  it("books an interview time", async () => {
    network
      .mockResolvedValueOnce(
        jsonResponse(200, applicationDetail({ status: "interview", interview: proposedInterview })),
      )
      .mockResolvedValueOnce(
        jsonResponse(200, {
          ...proposedInterview,
          status: "scheduled",
          starts_at: proposedInterview.slots[1]!.starts_at,
          starts_at_ist: "Fri 11 Dec, 11:00 am",
          video_link: "https://meet.example/abc",
        }),
      );
    const user = userEvent.setup();
    render(<ApplicationDetail />);
    expect(await screen.findByText("Pick a time for your interview.")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Book this time" }));
    expect(screen.getByText("Pick one of the times first.")).toBeVisible();
    await user.click(screen.getByRole("radio", { name: /Fri 11 Dec, 11:00 am/ }));
    await user.click(screen.getByRole("button", { name: "Book this time" }));

    expect(await screen.findByRole("link", { name: "Join the call" })).toHaveAttribute(
      "href",
      "https://meet.example/abc",
    );
    expect(await posts()[0]!.json()).toEqual({ slot_id: 2 });
  });

  it("asks for new times", async () => {
    network
      .mockResolvedValueOnce(
        jsonResponse(200, applicationDetail({ status: "interview", interview: proposedInterview })),
      )
      .mockResolvedValueOnce(
        jsonResponse(200, { ...proposedInterview, status: "new_times_requested" }),
      );
    const user = userEvent.setup();
    render(<ApplicationDetail />);
    await user.click(await screen.findByRole("button", { name: "None of these work" }));
    const dialog = screen.getByRole("dialog", { name: "Ask for other times?" });
    await user.type(within(dialog).getByLabelText(/When suits you/), "Evenings next week");
    await user.click(within(dialog).getByRole("button", { name: "Ask the host" }));
    expect(
      await screen.findByText("You asked for other times. The host will send new ones."),
    ).toBeVisible();
    expect(posts()[0]!.url).toMatch(/\/interview\/new-times\/$/);
    expect(await posts()[0]!.json()).toEqual({ note: "Evenings next week" });
  });

  it("withdraws, and then offers no withdraw", async () => {
    network
      .mockResolvedValueOnce(jsonResponse(200, applicationDetail()))
      .mockResolvedValueOnce(jsonResponse(200, { ...applicationDetail(), status: "withdrawn" }));
    const user = userEvent.setup();
    render(<ApplicationDetail />);
    await user.click(await screen.findByRole("button", { name: "Withdraw application" }));
    const dialog = screen.getByRole("dialog", { name: "Withdraw your application?" });
    await user.click(within(dialog).getByRole("button", { name: "Withdraw" }));
    expect(await screen.findByText("You withdrew this application.")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Withdraw application" })).toBeNull();
    expect(posts()[0]!.url).toMatch(/\/withdraw\/$/);
  });

  it("shows a load error with a way back", async () => {
    network.mockResolvedValueOnce(jsonResponse(404, errorBody("not_found", "Not found.")));
    render(<ApplicationDetail />);
    expect(
      await screen.findByRole("heading", { name: "We couldn't open this application" }),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "All applications" })).toBeVisible();
  });
});
