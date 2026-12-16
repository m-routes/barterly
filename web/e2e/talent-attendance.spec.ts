import { expect, test, type Page } from "@playwright/test";

/**
 * A talent's stay on the web against a faked API (page.route answers /api/v1/*):
 * the check-in pass, the hour log and handing in deliverables.
 */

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

const AGREEMENT = "7a1e0000-0000-4000-8000-000000000001";
const BOOKING = "b00c0000-0000-4000-8000-000000000001";
const DELIVERABLE = "de1e0000-0000-4000-8000-000000000001";

const agreement = {
  id: AGREEMENT,
  booking: BOOKING,
  booking_status: "checked_in",
  gig_title: "Mural at the rooftop hostel",
  in_force: true,
  current_version: 1,
  my_side: "talent",
  versions: [],
  created_at: "2026-11-13T10:00:00Z",
};

function isoDay(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function monday(date: Date) {
  const d = new Date(date);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

async function signIn(page: Page) {
  await page
    .context()
    .addCookies([{ name: "barterly_refresh", value: "e2e", domain: "localhost", path: "/" }]);
  await page.route("**/api/v1/me/", (route) => route.fulfill({ json: talent }));
  await page.route("**/api/v1/notifications/unread-count/", (route) =>
    route.fulfill({ json: { count: 0 } }),
  );
  await page.route(`**/api/v1/agreements/${AGREEMENT}/`, (route) =>
    route.fulfill({ json: agreement }),
  );
}

async function noSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
}

async function mockPass(page: Page) {
  const now = Date.now();
  await page.route(`**/api/v1/bookings/${BOOKING}/attendance/pass/`, (route) =>
    route.fulfill({
      json: {
        booking_id: BOOKING,
        token: "BRT1.e2e-fake-pass.not-signed",
        code_secret: "FAKEFAKEFAKEFAKE",
        code_period_seconds: 300,
        code_digits: 6,
        valid_from: new Date(now - 3600_000).toISOString(),
        valid_until: new Date(now + 3 * 86400_000).toISOString(),
      },
    }),
  );
}

async function mockHours(page: Page) {
  const start = monday(new Date());
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  const logged: Array<Record<string, unknown>> = [];
  const limits = { weekly_cap_minutes: 1800, days_per_week: 5 };
  await page.route(`**/api/v1/bookings/${BOOKING}/hours/check/`, (route) =>
    route.fulfill({
      json: {
        allowed: true,
        problems: [],
        warnings: [],
        week_start: isoDay(start),
        week_minutes: 0,
        week_days: 0,
        ...limits,
      },
    }),
  );
  await page.route(`**/api/v1/bookings/${BOOKING}/hours/?**`, async (route) => {
    const minutes = logged.reduce((sum, l) => sum + Number(l.minutes), 0);
    await route.fulfill({
      json: {
        week_start: isoDay(start),
        week_end: isoDay(end),
        logs: logged,
        minutes,
        days_worked: logged.length,
        hours_per_day: 6,
        ...limits,
      },
    });
  });
  await page.route(`**/api/v1/bookings/${BOOKING}/hours/`, async (route) => {
    const body = route.request().postDataJSON() as { day: string; minutes: number; note: string };
    const log = {
      id: "h1",
      ...body,
      status: "pending",
      vendor_note: "",
      reviewed_at: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    logged.push(log);
    await route.fulfill({
      status: 201,
      json: {
        log,
        check: {
          allowed: true,
          problems: [],
          warnings: [],
          week_start: isoDay(start),
          week_minutes: body.minutes,
          week_days: 1,
          ...limits,
        },
      },
    });
  });
}

const deliverable = {
  id: DELIVERABLE,
  booking_id: BOOKING,
  gig_title: agreement.gig_title,
  kind: "reel",
  platform: "instagram",
  spec_type: "reel",
  title: "1 Instagram reel",
  notes: "The rooftop at sunset",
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
};

async function mockDeliverables(page: Page) {
  let current: Record<string, unknown> = deliverable;
  let submitted: unknown = null;
  await page.route(`**/api/v1/bookings/${BOOKING}/deliverables/items/`, (route) =>
    route.fulfill({ json: [current] }),
  );
  await page.route(`**/api/v1/deliverables/items/${DELIVERABLE}/submit/`, async (route) => {
    submitted = route.request().postDataJSON();
    current = {
      ...deliverable,
      status: "submitted",
      latest_submission: {
        version: 1,
        post_url: "https://www.instagram.com/reel/abc/",
        files: [],
        note: "",
        disclosure_confirmed: true,
        disclosure_detected: true,
        submitted_at: new Date().toISOString(),
        review: "",
        review_note: "",
        reviewed_at: null,
      },
    };
    await route.fulfill({ status: 201, json: current });
  });
  return { submitted: () => submitted };
}

test("talent show their check-in pass: a QR code and a fallback code", async ({ page }) => {
  await signIn(page);
  await mockPass(page);
  await page.goto(`/talent/trips/${AGREEMENT}/pass`);

  await expect(page.getByRole("heading", { level: 1, name: "Check-in pass" })).toBeVisible();
  await expect(page.getByText("Mural at the rooftop hostel")).toBeVisible();
  await expect(page.getByRole("img", { name: "Check-in QR code" })).toBeVisible();
  await expect(page.getByLabel(/^Check-in code \d \d \d \d \d \d$/)).toHaveText(/^\d{3} \d{3}$/);
  await expect(page.getByText(/New code in \d+:\d\d/)).toBeVisible();

  await page.getByRole("button", { name: "Full screen", exact: true }).click();
  await expect(page.getByRole("dialog", { name: /full screen/ })).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("talent log a day's hours", async ({ page }) => {
  await signIn(page);
  await mockHours(page);
  await page.goto(`/talent/trips/${AGREEMENT}/hours`);

  await expect(page.getByRole("heading", { name: "0 h of 30 h this week" })).toBeVisible();
  await page
    .getByRole("button", { name: /^Log hours for / })
    .last()
    .click();
  await page.getByRole("button", { name: "More (30 minutes)" }).click();
  await page.getByLabel(/What you did/).fill("Primed the wall");
  await page.getByRole("button", { name: "Save hours" }).click();

  await expect(page.getByRole("heading", { name: "2 h 30 min of 30 h this week" })).toBeVisible();
  await expect(page.getByText("Waiting for your host")).toBeVisible();
});

test("talent hand in a post with the collaboration label confirmed", async ({ page }) => {
  await signIn(page);
  const api = await mockDeliverables(page);
  await page.goto(`/talent/trips/${AGREEMENT}/deliverables`);

  const card = page.getByRole("article", { name: "1 Instagram reel" });
  await expect(card.getByText("Add #collab or #ad, or the paid partnership tag.")).toBeVisible();
  await card.getByRole("button", { name: /^Hand in/ }).click();

  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("The post's link").fill("https://www.instagram.com/reel/abc/");
  await dialog.getByLabel(/It matches the brief/).check();
  await dialog.getByLabel("The post is public and the link opens").check();
  await expect(dialog.getByRole("button", { name: "Hand in" })).toBeDisabled();
  await dialog.getByLabel(/collaboration label/).check();
  await dialog.getByRole("button", { name: "Hand in" }).click();

  await expect(card.getByText("Waiting for your host")).toBeVisible();
  await expect(card.getByText(/We found the collaboration label/)).toBeVisible();
  expect(api.submitted()).toEqual({
    post_url: "https://www.instagram.com/reel/abc/",
    file_ids: [],
    note: "",
    disclosure_confirmed: true,
  });
});

test.describe("on a 390px phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("the pass, hours and deliverables fit without sideways scroll", async ({ page }) => {
    await signIn(page);
    await mockPass(page);
    await mockHours(page);
    await mockDeliverables(page);

    await page.goto(`/talent/trips/${AGREEMENT}/pass`);
    const qr = page.getByRole("img", { name: "Check-in QR code" });
    await expect(qr).toBeVisible();
    // Big enough to scan from a phone held at arm's length.
    expect((await qr.boundingBox())?.width).toBeGreaterThanOrEqual(240);
    await noSidewaysScroll(page);

    await page.goto(`/talent/trips/${AGREEMENT}/hours`);
    await expect(page.getByRole("heading", { name: /this week$/ })).toBeVisible();
    await noSidewaysScroll(page);

    await page.goto(`/talent/trips/${AGREEMENT}/deliverables`);
    await expect(page.getByRole("article", { name: "1 Instagram reel" })).toBeVisible();
    await page.getByRole("button", { name: /^Hand in/ }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await noSidewaysScroll(page);
  });
});
