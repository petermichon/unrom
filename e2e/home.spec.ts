import { expect, test } from "@playwright/test";

test("the most supported path leads, then the device finder", async ({
  page,
}) => {
  await page.goto("/");

  const hero = await page.locator(".hero-panel").boundingBox();
  const most = await page
    .locator("section[aria-labelledby='most-supported']")
    .boundingBox();
  const finder = await page
    .locator("section[aria-labelledby='find-device']")
    .boundingBox();

  expect(hero).not.toBeNull();
  expect(most).not.toBeNull();
  expect(finder).not.toBeNull();
  if (!hero || !most || !finder) return;

  expect(most.y).toBeGreaterThan(hero.y + hero.height);
  expect(finder.y).toBeGreaterThan(most.y);
  await expect(
    page
      .locator(".hero-panel")
      .getByRole("link", { name: "Most supported devices" }),
  ).toHaveAttribute("href", "/choose-device");
  await expect(
    page.getByRole("link", { name: /See all [\d,]+ devices/ }),
  ).toHaveAttribute("href", "/choose-device");
  await expect(
    page.getByRole("link", { name: /All [\d,]+ brands/ }).first(),
  ).toHaveAttribute("href", "/brands");
});

test("recent builds list a device and its ROM", async ({ page }) => {
  await page.goto("/");

  const section = page.locator("section[aria-labelledby='recently-updated']");
  await expect(section).toBeVisible();

  const row = section.locator("li").first();
  await expect(row.locator('a[href^="/devices/"]').first()).toHaveText(/\S/);
  await expect(row.locator('a[href^="/roms/"]').first()).toBeVisible();
  await expect(
    section.getByRole("link", { name: "Updated in the last 90 days" }),
  ).toHaveAttribute("href", "/device-groups/recently-updated");
});
