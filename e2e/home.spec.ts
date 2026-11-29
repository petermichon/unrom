import { expect, test } from "@playwright/test";

test("the device finder is the first block after the hero", async ({
  page,
}) => {
  await page.goto("/");

  const hero = await page.locator(".hero-panel").boundingBox();
  const finder = await page
    .locator("section[aria-labelledby='find-device']")
    .boundingBox();
  const supported = await page
    .locator("section[aria-labelledby='top-devices']")
    .boundingBox();

  expect(hero).not.toBeNull();
  expect(finder).not.toBeNull();
  expect(supported).not.toBeNull();
  if (!hero || !finder || !supported) return;

  expect(finder.y).toBeGreaterThan(hero.y + hero.height);
  expect(supported.y).toBeGreaterThan(finder.y);
  await expect(
    page.getByRole("link", { name: /All [\d,]+ devices/ }).first(),
  ).toHaveAttribute("href", "/devices");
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
  await expect(row.getByRole("link").first()).toHaveAttribute(
    "href",
    /^\/devices\//,
  );
  await expect(
    section.getByRole("link", { name: "Updated in the last 90 days" }),
  ).toHaveAttribute("href", "/device-groups/recently-updated");
});
