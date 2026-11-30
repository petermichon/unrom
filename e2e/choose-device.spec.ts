import { expect, test } from "@playwright/test";

test("choose a device ranks devices by current support", async ({
  page,
  request,
}) => {
  const ranked = (await (
    await request.get("/api/devices/current-support?limit=3")
  ).json()) as Array<{
    vendor: string;
    codename: string;
    romCount: number;
  }>;
  expect(ranked.length).toBeGreaterThan(0);

  await page.goto("/choose-device");

  await expect(
    page.getByRole("heading", { name: "Most supported devices", level: 1 }),
  ).toBeVisible();
  const first = page.locator("main ol > li").first();
  await expect(first).toContainText(String(ranked[0].romCount));
  await expect(
    first.locator(
      `a[href="/devices/${ranked[0].vendor}/${ranked[0].codename}"]`,
    ),
  ).toBeVisible();

  // The ranking is a shortlist; the full filtered directory is one click away.
  await expect(
    page
      .getByRole("link", { name: "See every device with current support" })
      .first(),
  ).toHaveAttribute("href", "/devices?updated=1");
});

test("the ranking page is honest about what it covers", async ({ page }) => {
  await page.goto("/choose-device");

  await expect(page.getByText(/not a phone review/i)).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Relock support", exact: true }),
  ).toHaveAttribute("href", "/choose-device?filter=relock");
  await expect(
    page.getByRole("link", { name: "Hardened", exact: true }),
  ).toHaveAttribute("href", "/choose-device?filter=hardened");
});

test("the ranking paginates and keeps the rank", async ({ page }) => {
  await page.goto("/choose-device");

  await page.getByRole("link", { name: "Next", exact: true }).click();
  await expect(page).toHaveURL(/page=2/);
  await expect(page.getByRole("status").first()).toContainText("51–100");
  await expect(page.locator("main ol > li").first()).toContainText("51");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    "noindex",
  );
});

test("the support filters narrow the ranking", async ({ page }) => {
  await page.goto("/choose-device?filter=hardened");

  await expect(page.getByRole("status").first()).toContainText("19 devices");
  await expect(
    page.getByRole("link", { name: "Hardened", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    "noindex",
  );
});
