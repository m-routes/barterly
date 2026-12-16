import { expect, test, type Page } from "@playwright/test";

/** Talent messages and stay reviews against a faked API (no backend): page.route answers /api/v1/*. */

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

const conversation = {
  id: "c1",
  application: "a1",
  gig_title: "Mural for the café wall",
  application_status: "shortlisted",
  other: { id: "v1", name: "Bean There Café", role: "vendor" },
  unread: 1,
  last_message: { body: "Loved your portfolio!", mine: false, created_at: "2026-12-05T10:00:00Z" },
  last_message_at: "2026-12-05T10:00:00Z",
  opened_at: "2026-12-04T10:00:00Z",
};

const detail = {
  ...conversation,
  can_send: true,
  cant_send_reason: "",
  contact_sharing_allowed: false,
  blocked_by_me: false,
};

const message = (cursor: string, body: string, mine = false) => ({
  id: `m${cursor}`,
  cursor,
  sender: mine ? talent.id : "v1",
  mine,
  body,
  masked: false,
  attachments: [],
  client_id: "",
  read_at: null,
  created_at: "2026-12-05T10:00:00Z",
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
    route.fulfill({ json: { id: "t1", display_name: "Meera", profile_complete: true } }),
  );
}

async function fakeChat(page: Page) {
  const reports: unknown[] = [];
  const sent: unknown[] = [];
  await page.route(
    (url) => url.pathname === "/api/v1/conversations/",
    (route) =>
      route.fulfill({ json: { count: 1, next: null, previous: null, results: [conversation] } }),
  );
  await page.route("**/api/v1/conversations/c1/", (route) => route.fulfill({ json: detail }));
  await page.route("**/api/v1/conversations/c1/read/", (route) =>
    route.fulfill({ status: 204, body: "" }),
  );
  await page.route(
    (url) => url.pathname === "/api/v1/conversations/c1/messages/",
    (route) => {
      if (route.request().method() === "POST") {
        const body = route.request().postDataJSON() as { body: string; client_id: string };
        sent.push(body);
        return route.fulfill({
          status: 201,
          json: {
            message: { ...message("2", body.body, true), client_id: body.client_id },
            notice: "",
          },
        });
      }
      const after = new URL(route.request().url()).searchParams.get("after");
      return route.fulfill({
        json: {
          results: after ? [] : [message("1", "Loved your portfolio! When can you start?")],
          cursor: after ?? "1",
          has_earlier: false,
          other_read_up_to: "0",
        },
      });
    },
  );
  await page.route("**/api/v1/messages/m1/report/", (route) => {
    reports.push(route.request().postDataJSON());
    return route.fulfill({ status: 201, json: { id: "r1", status: "open" } });
  });
  return { reports, sent };
}

test("talent open a chat with a host, reply and report a message", async ({ page }) => {
  await signIn(page);
  const chat = await fakeChat(page);

  await page.goto("/talent/messages");
  await expect(page.getByRole("heading", { level: 1, name: "Messages" })).toBeVisible();
  await page.getByRole("link", { name: /Bean There Café/ }).click();

  await expect(page).toHaveURL(/\/talent\/messages\/c1$/);
  await expect(page.getByRole("heading", { level: 1, name: "Bean There Café" })).toBeVisible();
  await expect(page.getByRole("link", { name: "View application" })).toHaveAttribute(
    "href",
    "/talent/applications/a1",
  );
  await expect(page.getByText("When can you start?")).toBeVisible();

  await page.getByLabel("Message", { exact: true }).fill("From the 20th, if that works!");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByText("From the 20th, if that works!")).toBeVisible();
  expect(chat.sent).toEqual([
    expect.objectContaining({ body: "From the 20th, if that works!", attachment_ids: [] }),
  ]);

  await page.getByRole("button", { name: "Report" }).click();
  await page.getByLabel("Why are you reporting this?").selectOption("contact_sharing");
  await page.getByRole("button", { name: "Send report" }).click();
  await expect(page.getByText(/Our team will review/)).toBeVisible();
  expect(chat.reports).toEqual([{ reason: "contact_sharing" }]);
});

const review = {
  id: "rv-host",
  booking_id: "bk-1",
  subject_side: "talent",
  rating: 5,
  categories: [{ key: "communication", label: "Communication", score: 5 }],
  text: "Meera painted a wonderful mural and was a joy to host.",
  status: "published",
  author_name: "Bean There Café",
  submitted_at: "2026-12-02T10:00:00Z",
  published_at: "2026-12-03T10:00:00Z",
  reply: null as null | { text: string; created_at: string },
};

async function fakeReviews(page: Page) {
  let state = {
    reviewing: "host",
    can_review: true,
    window_closes_at: "2026-12-15T18:30:00Z",
    category_labels: {
      communication: "Communication",
      accuracy: "Accuracy of the listing",
      safety: "Safety",
      reliability: "Paid as agreed",
    },
    mine: null as null | typeof review,
    theirs: null as null | typeof review,
    they_have_reviewed: true,
  };
  await page.route("**/api/v1/agreements/ag-1/", (route) =>
    route.fulfill({
      json: {
        id: "ag-1",
        booking: "bk-1",
        booking_status: "completed",
        gig_title: "Mural for the café wall",
        in_force: true,
        current_version: 1,
        my_side: "talent",
        versions: [],
        created_at: "2026-11-13T10:00:00Z",
      },
    }),
  );
  await page.route("**/api/v1/bookings/bk-1/reviews/", (route) => {
    if (route.request().method() === "POST") {
      const body = route.request().postDataJSON() as { rating: number; text: string };
      const mine = { ...review, id: "rv-mine", subject_side: "host", ...body, categories: [] };
      state = { ...state, can_review: false, mine, theirs: review };
      return route.fulfill({ status: 201, json: mine });
    }
    return route.fulfill({ json: state });
  });
  await page.route("**/api/v1/reviews/rv-host/reply/", (route) => {
    const { text } = route.request().postDataJSON() as { text: string };
    const reply = { text, created_at: "2026-12-04T10:00:00Z" };
    state = { ...state, theirs: { ...review, reply } };
    return route.fulfill({ status: 201, json: reply });
  });
}

test("talent review their host, then see and reply to the host's review", async ({ page }) => {
  await signIn(page);
  await fakeReviews(page);

  await page.goto("/talent/trips/ag-1/review");
  await expect(page.getByRole("heading", { level: 1, name: "Review your stay" })).toBeVisible();
  await expect(page.getByText(/Your host has reviewed you/)).toBeVisible();

  for (const [group, stars] of [
    ["Overall", 5],
    ["Communication", 5],
    ["Accuracy of the listing", 4],
    ["Safety", 5],
    ["Paid as agreed", 5],
  ] as const) {
    await page
      .getByRole("group", { name: group })
      .locator("label", { hasText: `${stars} out of 5` })
      .click();
  }
  await page.getByLabel("Your review").fill("Lovely hosts, great coffee, and paid on time.");
  await page.getByRole("button", { name: "Submit review" }).click();

  const theirs = page.getByRole("article", { name: "Your host's review of you" });
  await expect(page.getByRole("article", { name: "Your review" })).toBeVisible();
  await expect(theirs.getByText(/a joy to host/)).toBeVisible();

  await theirs.getByRole("button", { name: "Reply" }).click();
  await theirs.getByLabel("Your reply").fill("Thank you, I'd love to come back!");
  await theirs.getByRole("button", { name: "Post reply" }).click();
  await expect(theirs.getByText("Thank you, I'd love to come back!")).toBeVisible();
  await expect(theirs.getByRole("button", { name: "Reply" })).toHaveCount(0);
});

test.describe("on a 390px phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  for (const path of ["/talent/messages", "/talent/messages/c1", "/talent/trips/ag-1/review"]) {
    test(`${path} doesn't scroll sideways`, async ({ page }) => {
      await signIn(page);
      await fakeChat(page);
      await fakeReviews(page);
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.getByRole("status").filter({ hasText: /Loading/ })).toHaveCount(0);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBe(0);
    });
  }
});
