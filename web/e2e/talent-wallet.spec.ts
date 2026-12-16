import { expect, test, type Page } from "@playwright/test";

/** Talent wallet and verification against a faked API: page.route answers /api/v1/*. */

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

const wallet = {
  pending_paise: 600000,
  pending_net_estimate_paise: 520000,
  available_paise: 447800,
  in_transit_paise: 0,
  paid_out_paise: 1000000,
  tds_this_year_paise: 15000,
  financial_year: "2026-27",
  payout_account: null,
  on_hold_reason: "",
  on_hold_message: "",
  can_request_payout: true,
};

async function signIn(page: Page) {
  await page
    .context()
    .addCookies([{ name: "barterly_refresh", value: "e2e", domain: "localhost", path: "/" }]);
  await page.route("**/api/v1/me/", (route) => route.fulfill({ json: talent }));
  await page.route("**/api/v1/notifications/unread-count/", (route) =>
    route.fulfill({ json: { count: 0 } }),
  );
  await page.route("**/api/v1/wallet/", (route) => route.fulfill({ json: wallet }));
  await page.route("**/api/v1/wallet/history/**", (route) =>
    route.fulfill({ json: { count: 0, next: null, previous: null, results: [] } }),
  );
  await page.route("**/api/v1/verification/me/", (route) =>
    route.fulfill({
      json: {
        checks: [
          {
            check_type: "id_selfie",
            label: "ID and selfie",
            required: true,
            badge: "id_verified",
            cases: [],
          },
        ],
        badges: [],
        trusted_member: false,
      },
    }),
  );
}

test("talent link a UPI id; the details never reach a URL", async ({ page }) => {
  await signIn(page);
  const urls: string[] = [];
  page.on("request", (request) => urls.push(request.url()));
  await page.route("**/api/v1/payout-account/", (route) =>
    route.fulfill({
      json: {
        method: "upi",
        display: "me***@okaxis",
        validation_status: "pending",
        validation_reason: "",
        verified_at: null,
        changed_at: null,
        hold_until: null,
        pan_on_file: true,
      },
    }),
  );

  await page.goto("/talent/wallet");
  await expect(page.getByText("₹4,478.00").first()).toBeVisible();
  await page.getByRole("button", { name: "Add payout account" }).click();
  await page.getByLabel("UPI id").fill("meera@okaxis");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText(/Payout account saved/)).toBeVisible();
  expect(urls.some((u) => u.includes("meera@okaxis") || u.includes("meera%40okaxis"))).toBe(false);
});

test.describe("on a 390px phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  for (const path of ["/talent/wallet", "/talent/verification"]) {
    test(`${path} does not scroll sideways`, async ({ page }) => {
      await signIn(page);
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.locator(".panel").first()).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBe(0);
    });
  }
});
