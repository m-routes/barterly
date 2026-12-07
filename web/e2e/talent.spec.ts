import { expect, test, type Page } from "@playwright/test";

/** Talent flows against a faked API (no backend): page.route answers /api/v1/*. */

const talent = {
  id: "8b0c1d2e-0000-4000-8000-000000000002",
  phone: "+919812345678",
  email: null,
  role: "talent",
  is_active: true,
  profile_complete: false,
  needs_consent: false,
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
  instagram_handle: "",
  instagram_followers: null,
  profile_complete: true,
  missing_fields: [],
  created_at: "2026-12-01T10:00:00Z",
  updated_at: "2026-12-01T10:00:00Z",
};

async function signIn(page: Page, user: { profile_complete: boolean }) {
  let me = { ...talent, ...user };
  await page
    .context()
    .addCookies([{ name: "barterly_refresh", value: "e2e", domain: "localhost", path: "/" }]);
  await page.route("**/api/v1/me/", (route) => route.fulfill({ json: me }));
  await page.route("**/api/v1/notifications/unread-count/", (route) =>
    route.fulfill({ json: { count: 0 } }),
  );
  await page.route("**/api/v1/profiles/skills/", (route) =>
    route.fulfill({ json: [{ slug: "mural-painting", name: "Mural painting" }] }),
  );
  return {
    complete() {
      me = { ...me, profile_complete: true };
    },
  };
}

test("new talent set up a profile and land on their home", async ({ page }) => {
  const account = await signIn(page, { profile_complete: false });
  let created = false;
  await page.route("**/api/v1/profiles/talent/me/", (route) => {
    if (route.request().method() === "PATCH") {
      created = true;
      account.complete();
      return route.fulfill({ status: 201, json: profile });
    }
    if (created) return route.fulfill({ json: profile });
    return route.fulfill({
      status: 404,
      json: { code: "profile_not_found", message: "No profile yet.", details: {} },
    });
  });

  await page.goto("/start");
  await expect(page).toHaveURL(/\/onboarding\/talent$/);
  await expect(page.getByRole("heading", { name: "Set up your talent profile" })).toBeVisible();

  await page.getByLabel(/Your name/).fill("Meera");
  await page.getByLabel("What you do").selectOption("artist");
  await page.getByLabel(/About you/).fill("Muralist from Pune.");
  await page.getByLabel("Home city").fill("Pune");
  await page.getByRole("group", { name: "Skills" }).getByLabel("Mural painting").check();
  await page.getByRole("group", { name: "Languages you speak" }).getByLabel("English").check();
  await page.getByLabel(/Date of birth/).fill("1998-04-02");
  await page.getByLabel("Emergency contact's name").fill("Asha");
  await page.getByLabel(/Emergency contact's phone/).fill("9811112222");

  await page.getByRole("button", { name: "Save and continue" }).click();

  await expect(page).toHaveURL(/\/talent$/);
  await expect(page.getByRole("heading", { level: 1, name: "Hi, Meera" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Talent" })).toBeVisible();
});

test("talent see a pending section, and the console explains it is for hosts", async ({ page }) => {
  await signIn(page, { profile_complete: true });
  await page.route("**/api/v1/profiles/talent/me/", (route) => route.fulfill({ json: profile }));

  await page.goto("/talent");
  await page
    .getByRole("navigation", { name: "Talent" })
    .getByRole("link", { name: "Wallet" })
    .click();
  await expect(page).toHaveURL(/\/talent\/wallet$/);
  await expect(page.getByRole("heading", { level: 1, name: "Wallet" })).toBeVisible();
  await expect(page.getByText(/use the Barterly app/)).toBeVisible();

  await page.goto("/console");
  await expect(page.getByRole("heading", { name: "This page is for hosts" })).toBeVisible();
});

test.describe("on a 390px phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("the talent menu opens, and nothing scrolls sideways", async ({ page }) => {
    await signIn(page, { profile_complete: true });
    await page.route("**/api/v1/profiles/talent/me/", (route) => route.fulfill({ json: profile }));
    await page.goto("/talent");
    await expect(page.getByRole("heading", { level: 1, name: "Hi, Meera" })).toBeVisible();
    await page.getByRole("button", { name: "Open menu" }).click();
    await expect(
      page.getByRole("navigation", { name: "Talent" }).getByRole("link", { name: "Find gigs" }),
    ).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  });
});
