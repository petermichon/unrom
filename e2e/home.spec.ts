import { expect, test } from "@playwright/test";

test("featured groups lead, then the device finder", async ({ page }) => {
  await page.goto("/");

  const hero = await page.locator(".hero-panel").boundingBox();
  const hardened = await page
    .locator("section[aria-labelledby='group-hardened']")
    .boundingBox();
  const relock = await page
    .locator("section[aria-labelledby='group-relock-supported']")
    .boundingBox();
  const finder = await page
    .locator("section[aria-labelledby='find-device']")
    .boundingBox();

  expect(hero).not.toBeNull();
  expect(hardened).not.toBeNull();
  expect(relock).not.toBeNull();
  expect(finder).not.toBeNull();
  if (!hero || !hardened || !relock || !finder) return;

  expect(hardened.y).toBeGreaterThan(hero.y + hero.height);
  expect(relock.y).toBeGreaterThan(hardened.y);
  expect(finder.y).toBeGreaterThan(relock.y);
  await expect(
    page.getByRole("link", { name: /All [\d,]+ brands/ }).first(),
  ).toHaveAttribute("href", "/brands");
});

test("recent builds list devices with a build date", async ({ page }) => {
  await page.goto("/");

  const section = page.locator("section[aria-labelledby='recently-updated']");
  await expect(section).toBeVisible();

  const row = section.locator("li").first();
  await expect(row.locator("time")).toHaveAttribute(
    "datetime",
    /^\d{4}-\d{2}-\d{2}$/,
  );
  await expect(row.locator('a[href^="/devices/"]').first()).toBeVisible();
  await expect(row.locator('a[href^="/roms/"]').first()).toBeVisible();
  await expect(
    section.getByRole("link", { name: "Updated in the last 90 days" }),
  ).toHaveAttribute("href", "/device-groups/recently-updated");
});
