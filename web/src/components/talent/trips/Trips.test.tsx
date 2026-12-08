import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Agreement, AgreementListItem, OfferThread } from "@/lib/api/types";
import type { PhoneSignIn } from "@/lib/firebase/phoneAuth";

import {
  agreement,
  agreementListItem,
  agreementVersion,
  offer,
  offerThread,
  page,
} from "../../../../test/fixtures";
import { errorBody, jsonResponse, talentUser } from "../../../../test/http";
import { nav } from "../../../../test/navigation";

import { OfferView } from "./OfferView";
import { TripDetail } from "./TripDetail";
import { TripsList } from "./TripsList";

vi.mock("next/navigation", async () => {
  const { nav } = await import("../../../../test/navigation");
  return {
    useRouter: () => nav.router,
    useParams: () => ({ applicationId: "app-1", agreementId: "ag-1" }),
  };
});
vi.mock("@/lib/session/session", () => ({
  useSession: () => ({ state: { status: "signed-in", user: talentUser } }),
}));

let thread: OfferThread;
let current: Agreement;
let list: AgreementListItem[];
let network: ReturnType<typeof vi.fn>;

function posted(suffix: string) {
  return network.mock.calls
    .map((c) => c[0] as Request)
    .filter((r) => r.method === "POST" && new URL(r.url).pathname.endsWith(suffix));
}

const hostOffer = offer({ id: "of-1", mine: false });

beforeEach(() => {
  nav.reset();
  thread = offerThread({
    offers: [hostOffer],
    open_offer: "of-1",
    your_turn: true,
    can_counter: true,
    counterable: ["start_date", "end_date", "hours_per_day", "days_per_week", "stipend_amount"],
    offer_expires_at: "2026-12-11T10:00:00Z",
    host_reliability: { score: 82, level: "good", version: "v1" },
  });
  current = agreement({ my_side: "talent" });
  list = [agreementListItem({ other_name: "Zostel Manali" })];
  network = vi.fn(async (request: Request) => {
    const path = new URL(request.url).pathname;
    const method = request.method;
    if (path === "/api/v1/applications/app-1/offers/") return jsonResponse(200, thread);
    if (path === "/api/v1/offers/of-1/accept/") {
      return jsonResponse(201, { booking: "bk-1", agreement_version: "v-1" });
    }
    if (path === "/api/v1/bookings/bk-1/agreement/") return jsonResponse(200, current);
    if (path === "/api/v1/offers/of-1/counter/") {
      thread = offerThread({
        offers: [{ ...hostOffer, status: "countered" }, offer({ id: "of-2", mine: true })],
        open_offer: "of-2",
      });
      return jsonResponse(201, thread);
    }
    if (path === "/api/v1/offers/of-1/decline/") {
      thread = offerThread({ offers: [{ ...hostOffer, status: "declined" }] });
      return jsonResponse(200, thread);
    }
    if (path === "/api/v1/agreements/") return jsonResponse(200, page(list));
    if (path === "/api/v1/agreements/ag-1/") return jsonResponse(200, current);
    if (path.endsWith("/sign/") && method === "GET") {
      return jsonResponse(200, {
        method: "otp",
        consent_text: "I have read version 1 of this agreement and I agree to its terms.",
        phone_hint: "+91 ••••• 5678",
        max_age_seconds: 300,
        document_sha256: "c".repeat(64),
      });
    }
    if (path.endsWith("/sign/")) {
      current = agreement({
        my_side: "talent",
        booking_status: "confirmed",
        in_force: true,
        current_version: 1,
        versions: [agreementVersion({ status: "active", signed_by_me: true, can_sign: false })],
      });
      return jsonResponse(200, current);
    }
    if (path.endsWith("/details/")) {
      return jsonResponse(200, {
        booking_id: "bk-1",
        status: current.booking_status,
        host: { name: "Asha", phone: "+919876543210" },
        talent: { name: "Meera", phone: talentUser.phone },
        place: {
          name: "Zostel Manali",
          address: "Old Manali Road",
          city: "Manali",
          state: "Himachal Pradesh",
          pincode: "175131",
          latitude: null,
          longitude: null,
          directions: "Past the bridge, on the left.",
          maps_url: "https://maps.google.com/?q=32.2,77.1",
        },
      });
    }
    if (path.endsWith("/cancel/") && method === "GET") {
      return jsonResponse(200, {
        reasons: [
          { code: "illness", label: "I'm unwell" },
          { code: "other", label: "Something else" },
        ],
        effect: "late",
        effect_label: "Late",
        policy: "moderate",
        notice_days: 7,
        days_before_start: 4,
      });
    }
    if (path.endsWith("/cancel/")) {
      current = agreement({ my_side: "talent", booking_status: "cancelled" });
      return jsonResponse(200, {});
    }
    return jsonResponse(404, errorBody("not_found"));
  });
  vi.stubGlobal("fetch", network);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("OfferView", () => {
  it("shows the terms and accepting books the place and opens the trip", async () => {
    const user = userEvent.setup();
    render(<OfferView />);

    expect(
      await screen.findByRole("heading", { level: 1, name: "The host made you an offer" }),
    ).toBeVisible();
    expect(screen.getByText(/Host reliability 82\/100 · Good/)).toBeVisible();
    expect(screen.getByText(/Answer by/)).toBeVisible();
    const terms = screen.getByRole("region", { name: "The terms" });
    expect(within(terms).getByText("Dorm bed")).toBeVisible();
    expect(within(terms).getByText("Two meals a day")).toBeVisible();
    expect(within(terms).getByText(/₹5,000/)).toBeVisible();
    expect(within(terms).getByText(/Moderate: free to cancel/)).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Accept and book" }));
    await vi.waitFor(() => expect(nav.router.push).toHaveBeenCalledWith("/talent/trips/ag-1"));
    expect(posted("/offers/of-1/accept/")).toHaveLength(1);
  });

  it("asks once for a change with only what changed", async () => {
    const user = userEvent.setup();
    render(<OfferView />);

    await user.click(await screen.findByRole("button", { name: "Ask for a change" }));
    const send = screen.getByRole("button", { name: "Send my change" });
    expect(send).toBeDisabled();
    const hours = screen.getByLabelText("Hours a day");
    await user.clear(hours);
    await user.type(hours, "3");
    await user.type(screen.getByLabelText(/Message to the host/), "Mornings are tough for me.");
    await user.click(send);

    await vi.waitFor(() => expect(posted("/counter/")).toHaveLength(1));
    expect(await posted("/counter/")[0]!.json()).toEqual({
      changes: { hours_per_day: 3 },
      message: "Mornings are tough for me.",
    });
    expect(
      await screen.findByRole("heading", { level: 1, name: "Your requested change" }),
    ).toBeVisible();
    expect(screen.getByText(/The host will accept it/)).toBeVisible();
  });

  it("declines with an optional reason, after a confirmation", async () => {
    const user = userEvent.setup();
    render(<OfferView />);

    await user.click(await screen.findByRole("button", { name: "Decline" }));
    const dialog = screen.getByRole("dialog", { name: "Decline this offer?" });
    await user.type(within(dialog).getByLabelText(/Tell the host why/), "Dates moved.");
    await user.click(within(dialog).getByRole("button", { name: "Decline" }));

    await vi.waitFor(() => expect(posted("/decline/")).toHaveLength(1));
    expect(await posted("/decline/")[0]!.json()).toEqual({ reason: "Dates moved." });
    expect(await screen.findByRole("heading", { level: 1, name: "Offer declined" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Accept and book" })).toBeNull();
  });

  it("says when there's no offer yet", async () => {
    thread = offerThread();
    render(<OfferView />);
    expect(await screen.findByText("No offer yet")).toBeVisible();
  });
});

describe("TripsList", () => {
  it("lists upcoming and past trips, and what needs signing", async () => {
    list = [
      agreementListItem({ id: "ag-1", gig_title: "Winter murals", other_name: "Zostel Manali" }),
      agreementListItem({
        id: "ag-2",
        gig_title: "Monsoon café",
        booking_status: "completed",
        awaiting_version: null,
        awaiting_my_signature: false,
        start_date: "2026-07-01",
        end_date: "2026-07-20",
      }),
    ];
    render(<TripsList />);

    const upcoming = await screen.findByRole("region", { name: "Upcoming" });
    const link = within(upcoming).getByRole("link", { name: "Winter murals" });
    expect(link).toHaveAttribute("href", "/talent/trips/ag-1");
    const item = link.closest("li")!;
    expect(within(item).getByText("Sign version 1")).toBeVisible();
    expect(within(item).getByText(/Zostel Manali/)).toBeVisible();

    const past = screen.getByRole("region", { name: "Past" });
    expect(within(past).getByRole("link", { name: "Monsoon café" })).toBeVisible();
    expect(within(past).getByText("Completed")).toBeVisible();
  });

  it("points to gigs when there are no trips", async () => {
    list = [];
    render(<TripsList />);
    expect(await screen.findByText("No trips yet")).toBeVisible();
    expect(screen.getByRole("link", { name: "Find gigs" })).toHaveAttribute("href", "/talent/gigs");
  });
});

function fakePhone() {
  const confirm = vi.fn(async (code: string) => `fresh-id-token-${code}`);
  const signIn: PhoneSignIn = {
    sendCode: vi.fn(async () => ({ confirm })),
    reset: vi.fn(async () => {}),
  };
  return { signIn, confirm };
}

describe("TripDetail", () => {
  it("signs the agreement with a fresh OTP, then shares the address and next steps", async () => {
    const user = userEvent.setup();
    const { signIn } = fakePhone();
    render(<TripDetail phoneSignIn={signIn} />);

    expect(await screen.findByText(/Sign the agreement\. The place is yours/)).toBeVisible();
    expect(screen.getByText(/exact address and host's phone are shared/)).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Sign version 1" }));
    await user.click(await screen.findByRole("checkbox", { name: /I agree to its terms/ }));
    await user.click(screen.getByRole("button", { name: "Send code" }));
    expect(signIn.sendCode).toHaveBeenCalledWith(talentUser.phone, expect.anything());
    await user.type(await screen.findByLabelText(/Code sent to \+91/), "123456");
    await user.click(screen.getByRole("button", { name: "Sign" }));

    await vi.waitFor(() => expect(posted("/sign/")).toHaveLength(1));
    expect(await posted("/sign/")[0]!.json()).toEqual({
      consent: true,
      document_sha256: "c".repeat(64),
      otp_token: "fresh-id-token-123456",
    });

    expect(await screen.findByText("In force: version 1")).toBeVisible();
    expect(await screen.findByText("Zostel Manali")).toBeVisible();
    expect(screen.getByText(/Past the bridge/)).toBeVisible();
    expect(screen.getByRole("link", { name: "+919876543210" })).toHaveAttribute(
      "href",
      "tel:+919876543210",
    );
    expect(screen.getByRole("link", { name: /Arrival pass/ })).toHaveAttribute(
      "href",
      "/talent/trips/ag-1/pass",
    );
    expect(screen.getByRole("link", { name: /Deliverables/ })).toHaveAttribute(
      "href",
      "/talent/trips/ag-1/deliverables",
    );
  });

  it("previews what cancelling costs before cancelling", async () => {
    const user = userEvent.setup();
    current = agreement({
      my_side: "talent",
      booking_status: "confirmed",
      in_force: true,
      current_version: 1,
      versions: [agreementVersion({ status: "active", signed_by_me: true, can_sign: false })],
    });
    render(<TripDetail phoneSignIn={fakePhone().signIn} />);

    await user.click(await screen.findByRole("button", { name: "Cancel this booking" }));
    expect(await screen.findByText(/counts as a late cancellation/)).toBeVisible();
    expect(screen.getByText(/asks for 7 days' notice; the stay starts in 4 days/)).toBeVisible();
    const cancel = screen.getByRole("button", { name: "Cancel the booking" });
    expect(cancel).toBeDisabled();
    await user.click(screen.getByRole("radio", { name: "Something else" }));
    expect(cancel).toBeDisabled();
    await user.type(screen.getByLabelText(/Say a little about why/), "Family emergency.");
    await user.click(cancel);

    await vi.waitFor(() => expect(posted("/cancel/")).toHaveLength(1));
    expect(await posted("/cancel/")[0]!.json()).toEqual({
      reason: "other",
      note: "Family emergency.",
    });
    expect(await screen.findByText("Cancelled")).toBeVisible();
  });

  it("declines a change the host asked for, and folds replaced versions", async () => {
    const user = userEvent.setup();
    current = agreement({
      my_side: "talent",
      booking_status: "confirmed",
      in_force: true,
      current_version: 2,
      versions: [
        agreementVersion({
          id: "v-3",
          number: 3,
          proposed_by: "vendor",
          change_reason: "One more reel, please.",
        }),
        agreementVersion({ id: "v-2", number: 2, status: "active", can_sign: false }),
        agreementVersion({ id: "v-1", number: 1, status: "superseded", can_sign: false }),
      ],
    });
    render(<TripDetail phoneSignIn={fakePhone().signIn} />);

    expect(await screen.findByText(/The host asked for this change/)).toBeVisible();
    expect(screen.getByText("Earlier versions (1)")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Decline this change" }));
    await vi.waitFor(() => expect(posted("/agreement-versions/v-3/decline/")).toHaveLength(1));
  });

  it("explains a trip that couldn't load", async () => {
    network.mockImplementation(async () => jsonResponse(404, errorBody("not_found", "Not found.")));
    render(<TripDetail phoneSignIn={fakePhone().signIn} />);
    expect(await screen.findByText("We couldn't load this trip")).toBeVisible();
    expect(screen.getByRole("link", { name: "All trips" })).toHaveAttribute(
      "href",
      "/talent/trips",
    );
  });
});
