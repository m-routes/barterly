import { expect, test, type Page } from "@playwright/test";

/** Talent offers, trips and agreements against a faked API (no backend). */

const talent = {
  id: "8b0c1d2e-0000-4000-8000-000000000002",
  phone: "+919812345678",
  email: null,
  role: "talent",
  is_active: true,
  profile_complete: true,
  needs_consent: false,
  is_demo: false,
  created_at: "2026-11-01T10:00:00Z",
};

const terms = {
  compensation_model: "hybrid",
  start_date: "2027-01-05",
  end_date: "2027-01-30",
  hours_per_day: 4,
  days_per_week: 5,
  stay_type: "dorm_bed",
  meals: "two_meals",
  stipend_amount: "5000.00",
  stipend_period: "per_month",
  deliverables: [{ type: "instagram_reel", quantity: 2, notes: "" }],
  usage_rights: { scope: "organic", duration_months: 12, credit_required: true },
  cancellation_policy: "moderate",
};

const hostOffer = {
  id: "of-1",
  revision: 1,
  proposed_by: "vendor",
  mine: false,
  terms,
  terms_sha256: "a".repeat(64),
  counter_of: null,
  changed_fields: [],
  final: false,
  message: "We'd love a mural for the café wall.",
  status: "open",
  status_reason: "",
  created_at: "2026-12-01T10:00:00Z",
  answered_at: null,
};

function version(overrides: Record<string, unknown> = {}) {
  return {
    id: "v-1",
    number: 1,
    status: "awaiting",
    status_reason: "",
    terms,
    terms_sha256: "b".repeat(64),
    changed_fields: [],
    change_reason: "",
    proposed_by: "",
    template: "agreement_v1",
    template_reviewed: false,
    pdf_ready: true,
    pdf_sha256: "c".repeat(64),
    pdf_size: 17000,
    signatures: [{ party: "vendor", signed_at: "2026-12-02T10:00:00Z" }],
    signed_by_me: false,
    can_sign: true,
    created_at: "2026-12-02T10:00:00Z",
    in_force_at: null,
    ...overrides,
  };
}

function agreement(overrides: Record<string, unknown> = {}) {
  return {
    id: "ag-1",
    booking: "bk-1",
    booking_status: "signing",
    gig_title: "Café mural in Manali",
    in_force: false,
    current_version: null,
    my_side: "talent",
    versions: [version()],
    created_at: "2026-12-02T10:00:00Z",
    ...overrides,
  };
}

const signed = () =>
  agreement({
    booking_status: "confirmed",
    in_force: true,
    current_version: 1,
    versions: [
      version({
        status: "active",
        signed_by_me: true,
        can_sign: false,
        signatures: [
          { party: "vendor", signed_at: "2026-12-02T10:00:00Z" },
          { party: "talent", signed_at: "2026-12-08T10:00:00Z" },
        ],
      }),
    ],
  });

async function signIn(page: Page) {
  await page
    .context()
    .addCookies([{ name: "barterly_refresh", value: "e2e", domain: "localhost", path: "/" }]);
  await page.route("**/api/v1/me/", (route) => route.fulfill({ json: talent }));
  await page.route("**/api/v1/notifications/unread-count/", (route) =>
    route.fulfill({ json: { count: 0 } }),
  );
  await page.route("**/api/v1/profiles/talent/me/", (route) =>
    route.fulfill({ json: { display_name: "Meera", profile_complete: true, missing_fields: [] } }),
  );
}

/** The agreement and booking endpoints, with signing by consent only (method "none"). */
async function fakeTrip(page: Page, start = agreement()) {
  let current = start;
  await page.route("**/api/v1/agreements/ag-1/", (route) => route.fulfill({ json: current }));
  await page.route("**/api/v1/bookings/bk-1/agreement/", (route) =>
    route.fulfill({ json: current }),
  );
  await page.route("**/api/v1/agreement-versions/v-1/sign/", (route) => {
    if (route.request().method() === "GET") {
      return route.fulfill({
        json: {
          method: "none",
          consent_text: "I have read version 1 of this agreement and I agree to its terms.",
          phone_hint: "+91 ••••• 5678",
          max_age_seconds: 300,
          document_sha256: "c".repeat(64),
        },
      });
    }
    current = signed();
    return route.fulfill({ json: current });
  });
  await page.route("**/api/v1/bookings/bk-1/details/", (route) =>
    route.fulfill({
      json: {
        booking_id: "bk-1",
        status: "confirmed",
        host: { name: "Asha", phone: "+919876543210" },
        talent: { name: "Meera", phone: talent.phone },
        place: {
          name: "Café Lungta",
          address: "Old Manali Road",
          city: "Manali",
          state: "Himachal Pradesh",
          pincode: "175131",
          latitude: null,
          longitude: null,
          directions: "Past the bridge, on the left.",
          maps_url: "https://maps.google.com/?q=32.2,77.1",
        },
      },
    }),
  );
  await page.route("**/api/v1/bookings/bk-1/cancel/", (route) => {
    if (route.request().method() === "GET") {
      return route.fulfill({
        json: {
          reasons: [
            { code: "illness", label: "I'm unwell" },
            { code: "other", label: "Something else" },
          ],
          effect: "late",
          effect_label: "Late",
          policy: "moderate",
          notice_days: 7,
          days_before_start: 4,
        },
      });
    }
    current = { ...signed(), booking_status: "cancelled" };
    return route.fulfill({ json: {} });
  });
}

test("talent accept an offer, sign the agreement and see where to go", async ({ page }) => {
  await signIn(page);
  await fakeTrip(page);
  await page.route("**/api/v1/applications/app-1/offers/", (route) =>
    route.fulfill({
      json: {
        offers: [hostOffer],
        open_offer: "of-1",
        your_turn: true,
        can_counter: true,
        counterable: ["start_date", "end_date", "hours_per_day", "days_per_week"],
        offer_expires_at: "2026-12-11T10:00:00Z",
        host_reliability: { score: 82, level: "good", version: "v1" },
      },
    }),
  );
  await page.route("**/api/v1/offers/of-1/accept/", (route) =>
    route.fulfill({ status: 201, json: { booking: "bk-1", agreement_version: "v-1" } }),
  );

  await page.goto("/talent/applications/app-1/offer");
  await expect(
    page.getByRole("heading", { level: 1, name: "The host made you an offer" }),
  ).toBeVisible();
  const offerTerms = page.getByRole("region", { name: "The terms" });
  await expect(offerTerms.getByText("Dorm bed")).toBeVisible();
  await expect(offerTerms.getByText(/Moderate: free to cancel/)).toBeVisible();

  await page.getByRole("button", { name: "Accept and book" }).click();
  await expect(page).toHaveURL(/\/talent\/trips\/ag-1$/);
  await expect(page.getByRole("heading", { level: 1, name: "Café mural in Manali" })).toBeVisible();

  await page.getByRole("button", { name: "Sign version 1" }).click();
  await page.getByRole("checkbox", { name: /I agree to its terms/ }).check();
  await page.getByRole("button", { name: "Sign", exact: true }).click();

  await expect(page.getByText("In force: version 1")).toBeVisible();
  await expect(page.getByText("Café Lungta")).toBeVisible();
  await expect(page.getByRole("link", { name: "+919876543210" })).toHaveAttribute(
    "href",
    "tel:+919876543210",
  );
  await expect(page.getByRole("link", { name: /Arrival pass/ })).toHaveAttribute(
    "href",
    "/talent/trips/ag-1/pass",
  );
});

test("talent see their trips and cancel one after the preview", async ({ page }) => {
  await signIn(page);
  await fakeTrip(page, signed());
  await page.route("**/api/v1/agreements/?*", (route) =>
    route.fulfill({
      json: {
        count: 1,
        next: null,
        previous: null,
        results: [
          {
            id: "ag-1",
            booking: "bk-1",
            booking_status: "confirmed",
            gig_title: "Café mural in Manali",
            other_name: "Café Lungta",
            start_date: "2027-01-05",
            end_date: "2027-01-30",
            in_force: true,
            current_version: 1,
            awaiting_version: null,
            awaiting_my_signature: false,
            created_at: "2026-12-02T10:00:00Z",
          },
        ],
      },
    }),
  );

  await page.goto("/talent/trips");
  await page
    .getByRole("region", { name: "Upcoming" })
    .getByRole("link", { name: "Café mural in Manali" })
    .click();
  await expect(page).toHaveURL(/\/talent\/trips\/ag-1$/);

  await page.getByRole("button", { name: "Cancel this booking" }).click();
  await expect(page.getByText(/counts as a late cancellation/)).toBeVisible();
  await page.getByRole("radio", { name: "I'm unwell" }).check();
  await page.getByRole("button", { name: "Cancel the booking" }).click();
  await expect(page.getByText("Cancelled", { exact: true })).toBeVisible();
});

test.describe("on a 390px phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("the offer and trip pages don't scroll sideways", async ({ page }) => {
    await signIn(page);
    await fakeTrip(page, signed());
    await page.route("**/api/v1/applications/app-1/offers/", (route) =>
      route.fulfill({
        json: {
          offers: [hostOffer],
          open_offer: "of-1",
          your_turn: true,
          can_counter: true,
          counterable: [],
          offer_expires_at: null,
          host_reliability: { score: 50, level: "new", version: "v1" },
        },
      }),
    );
    const overflow = () =>
      page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );

    await page.goto("/talent/applications/app-1/offer");
    await page.getByRole("button", { name: "Ask for a change" }).click();
    await expect(page.getByLabel("Hours a day")).toBeVisible();
    expect(await overflow()).toBe(0);

    await page.goto("/talent/trips/ag-1");
    await expect(page.getByText("Café Lungta")).toBeVisible();
    await page.getByRole("button", { name: "Cancel this booking" }).click();
    await expect(page.getByRole("radio", { name: "I'm unwell" })).toBeVisible();
    expect(await overflow()).toBe(0);
  });
});
