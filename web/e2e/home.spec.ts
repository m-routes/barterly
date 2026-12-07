import { expect, test } from "@playwright/test";

test("landing page leads to sign-in", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName(
    "Find the right talent for your stay.",
  );
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Sign in" })
    .click();
  await expect(page).toHaveURL(/\/login$/);
});

test("posting a gig asks a signed-out host to sign in first", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Post a gig" }).click();
  await expect(page).toHaveURL(/\/login\?next=%2Fconsole%2Fgigs%2Fnew$/);
});

test("the hero search works from the keyboard and keeps the query", async ({ page }) => {
  await page.goto("/");
  const search = page.getByRole("searchbox", { name: "Search skills or cities" });
  await search.focus();
  await expect(search).toBeFocused();
  await page.keyboard.type("Goa");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/login\?next=%2Fconsole%2Ftalent%3Fq%3DGoa$/);
});

test.describe("on a 390px phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("nothing scrolls sideways and the calls to action stay on screen", async ({ page }) => {
    await page.goto("/");
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
    await expect(page.getByRole("link", { name: "Post a gig" })).toBeInViewport();
    await expect(page.getByRole("link", { name: "I'm a traveller" })).toBeInViewport();
    await expect(page.getByRole("link", { name: "Barterly home" })).toBeVisible();
  });
});

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("the landing has no running animations", async ({ page }) => {
    await page.goto("/");
    const running = await page.evaluate(
      () => document.getAnimations().filter((a) => a.playState === "running").length,
    );
    expect(running).toBe(0);
  });
});
