import { expect, test, type Page } from "@playwright/test";

/** Talent find a gig, apply, and follow the application, against a faked API. */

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

const profile = {
  id: "t1",
  display_name: "Meera",
  bio: "Muralist from Pune.",
  talent_type: "artist",
  skills: ["mural-painting"],
  languages: ["en"],
  home_city: "Pune",
  emergency_contact_name: "Asha",
  emergency_contact_phone: "+919811112222",
  date_of_birth: "1998-04-02",
  instagram_handle: "meera.paints",
  instagram_followers: 1200,
  profile_complete: true,
  missing_fields: [],
  created_at: "2026-12-01T10:00:00Z",
  updated_at: "2026-12-01T10:00:00Z",
};

const GIG_ID = "77777777-0000-4000-8000-000000000001";
const PROPERTY_ID = "11111111-0000-4000-8000-000000000001";
const APP_ID = "aaaaaaaa-0000-4000-8000-000000000001";

const terms = {
  role_template: "content_creator",
  compensation_model: "barter",
  start_date: "2027-01-05",
  end_date: "2027-02-05",
  duration_days: null,
  apply_by: null,
  slots: 2,
  hours_per_day: 4,
  days_per_week: 5,
  stay_type: "dorm_bed",
  meals: "two_meals",
  wifi: true,
  stipend_amount: null,
  stipend_period: "total",
  deliverables: [{ type: "mural", quantity: 1, notes: "The back wall" }],
  skills: ["mural-painting"],
  languages: ["en"],
  min_followers: null,
  min_stay_days: 14,
  published_at: "2026-12-01T10:00:00Z",
};

const card = (id: string, title: string, verification = "none") => ({
  id,
  title,
  ...terms,
  required_verification: verification,
  property: {
    id: PROPERTY_ID,
    name: "Sea Salt Homestay",
    property_type: "homestay",
    city: "Palolem",
    state: "Goa",
    women_friendly: true,
    verified: true,
    approximate_location: null,
    cover_thumb_url: null,
  },
  host_verified: true,
  distance_km: null,
  fit: { score: 82, breakdown: {} },
});

const listing = (id: string, title: string, verification = "none") => ({
  id,
  title,
  ...terms,
  required_verification: verification,
  property: PROPERTY_ID,
  description: "Paint the back wall.",
  min_age: 18,
  screening_questions: ["Can you share a mural you've painted?"],
});

const application = {
  id: APP_ID,
  gig: GIG_ID,
  gig_title: "Paint a mural in our café",
  status: "interview",
  status_reason: "",
  proposed_start: "2027-01-05",
  proposed_end: "2027-01-19",
  applicant: {},
  fit: { score: 82, breakdown: {} },
  attachment_count: 0,
  conversation: null,
  unread_messages: 0,
  agreement: null,
  applied_at: "2026-12-06T10:00:00Z",
};

async function signIn(page: Page) {
  await page
    .context()
    .addCookies([{ name: "barterly_refresh", value: "e2e", domain: "localhost", path: "/" }]);
  await page.route("**/api/v1/me/", (route) => route.fulfill({ json: talent }));
  await page.route("**/api/v1/notifications/unread-count/", (route) =>
    route.fulfill({ json: { count: 0 } }),
  );
  await page.route("**/api/v1/profiles/talent/me/", (route) => route.fulfill({ json: profile }));
  await page.route("**/api/v1/verification/me/", (route) =>
    route.fulfill({ json: { checks: [], badges: [], trusted_member: false } }),
  );
  await page.route(`**/api/v1/properties/${PROPERTY_ID}/public/`, (route) =>
    route.fulfill({
      json: {
        id: PROPERTY_ID,
        name: "Sea Salt Homestay",
        property_type: "homestay",
        city: "Palolem",
        state: "Goa",
        amenities: [],
        house_rules: [],
        women_friendly: true,
        verified: true,
        approximate_location: null,
        exact_location: null,
        photos: [],
      },
    }),
  );
  await page.route("**/api/v1/gigs/saved-searches/", (route) => route.fulfill({ json: [] }));
}

test("talent search from the landing query, apply, and see their application", async ({ page }) => {
  await signIn(page);
  const searches: URL[] = [];
  await page.route(
    (url) => url.pathname === "/api/v1/gigs/",
    (route) => {
      searches.push(new URL(route.request().url()));
      return route.fulfill({
        json: {
          results: [card(GIG_ID, "Paint a mural in our café")],
          next_cursor: null,
          next: null,
        },
      });
    },
  );
  await page.route(`**/api/v1/gigs/${GIG_ID}/public/`, (route) =>
    route.fulfill({ json: listing(GIG_ID, "Paint a mural in our café") }),
  );
  let applied = false;
  await page.route(
    (url) => url.pathname === "/api/v1/applications/mine/",
    (route) =>
      route.fulfill({
        json: {
          count: applied ? 1 : 0,
          next: null,
          previous: null,
          results: applied ? [application] : [],
        },
      }),
  );
  let body: unknown;
  await page.route(`**/api/v1/gigs/${GIG_ID}/applications/`, (route) => {
    body = route.request().postDataJSON();
    applied = true;
    return route.fulfill({ status: 201, json: { ...application, status: "applied" } });
  });
  await page.route(`**/api/v1/applications/${APP_ID}/`, (route) =>
    route.fulfill({
      json: {
        ...application,
        pitch: "Six café murals in Pune.",
        answers: [{ question: "Can you share a mural you've painted?", answer: "Yes." }],
        attachments: [],
        decided_at: null,
        status_changed_at: null,
        offer_expires_at: null,
        timeline: [{ status: "applied", at: "2026-12-06T10:00:00Z", reason: "" }],
        interview: {
          id: "i1",
          status: "proposed",
          slots: [
            { id: 1, starts_at: "2026-12-10T10:30:00Z", starts_at_ist: "Thu 10 Dec, 4:00 pm" },
          ],
          starts_at: null,
          starts_at_ist: "",
          duration_minutes: 30,
          video_link: "",
          note: "",
          timezone: "Asia/Kolkata",
          created_at: "2026-12-07T10:00:00Z",
        },
        rejection_code: "",
        notes: [],
        tags: [],
      },
    }),
  );

  await page.goto("/talent/gigs?q=mural");
  await expect(page.getByRole("heading", { level: 1, name: "Find gigs" })).toBeVisible();
  await expect(page.getByRole("searchbox", { name: "Search gigs" })).toHaveValue("mural");
  expect(searches[0]!.searchParams.get("q")).toBe("mural");

  await page.getByRole("checkbox", { name: "Barter" }).check();
  await expect(page).toHaveURL(/compensation_model=barter/);

  await page.getByRole("link", { name: /Paint a mural in our café/ }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Paint a mural in our café" }),
  ).toBeVisible();
  await expect(page.locator(".page__header").getByText("82% fit")).toBeVisible();

  await page.getByLabel(/Your pitch/).fill("Six café murals in Pune.");
  await page.getByLabel("Can you share a mural you've painted?").fill("Yes.");
  await page.getByRole("checkbox", { name: /contact details unlock/ }).check();
  await page.getByRole("button", { name: "Send application" }).click();

  await expect(page).toHaveURL(new RegExp(`/talent/applications/${APP_ID}$`));
  expect(body).toMatchObject({ pitch: "Six café murals in Pune.", answers: ["Yes."] });
  await expect(page.getByRole("radio", { name: /Thu 10 Dec, 4:00 pm/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Withdraw application" })).toBeVisible();
});

test("a gig that needs a verified ID says so, with a link to get verified", async ({ page }) => {
  await signIn(page);
  await page.route(
    (url) => url.pathname === "/api/v1/applications/mine/",
    (route) => route.fulfill({ json: { count: 0, next: null, previous: null, results: [] } }),
  );
  await page.route(`**/api/v1/gigs/${GIG_ID}/public/`, (route) =>
    route.fulfill({ json: listing(GIG_ID, "Front desk", "id_verified") }),
  );
  await page.goto(`/talent/gigs/${GIG_ID}`);
  await expect(page.getByRole("heading", { name: "You can't apply yet" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Get verified" })).toHaveAttribute(
    "href",
    "/talent/verification",
  );
  await expect(page.getByRole("button", { name: "Send application" })).toHaveCount(0);
});

test.describe("on a 390px phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("gigs, a gig and applications fit without scrolling sideways", async ({ page }) => {
    await signIn(page);
    await page.route(
      (url) => url.pathname === "/api/v1/gigs/",
      (route) =>
        route.fulfill({
          json: {
            results: [card(GIG_ID, "Paint a very long mural title in our seaside café in Palolem")],
            next_cursor: "next",
            next: null,
          },
        }),
    );
    await page.route(`**/api/v1/gigs/${GIG_ID}/public/`, (route) =>
      route.fulfill({ json: listing(GIG_ID, "Paint a mural in our café") }),
    );
    let mine: unknown[] = [];
    await page.route(
      (url) => url.pathname === "/api/v1/applications/mine/",
      (route) =>
        route.fulfill({ json: { count: mine.length, next: null, previous: null, results: mine } }),
    );
    const overflow = () =>
      page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );

    await page.goto("/talent/gigs");
    await expect(page.getByRole("button", { name: "Show more gigs" })).toBeVisible();
    expect(await overflow()).toBe(0);
    await page.getByRole("button", { name: "More filters" }).click();
    await expect(page.getByRole("dialog", { name: "More filters" })).toBeVisible();
    expect(await overflow()).toBe(0);
    await page.keyboard.press("Escape");

    await page.goto(`/talent/gigs/${GIG_ID}`);
    await expect(page.getByRole("button", { name: "Send application" })).toBeVisible();
    expect(await overflow()).toBe(0);
    await page.screenshot({ path: "test-results/talent-gig-390.png", fullPage: true });

    mine = [{ ...application, status: "offered" }];

    await page.goto("/talent/applications");
    await expect(page.getByRole("link", { name: /See the offer/ })).toBeVisible();
    expect(await overflow()).toBe(0);
    await page.screenshot({ path: "test-results/talent-applications-390.png", fullPage: true });
  });
});
