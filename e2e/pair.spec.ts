import { expect, test } from "@playwright/test";

test("an indexable pair page states its facts and sources", async ({
  page,
}) => {
  await page.goto("/devices/google/cheetah/grapheneos");

  await expect(
    page.getByRole("heading", {
      name: "GrapheneOS on Google Pixel 7 Pro",
      level: 1,
    }),
  ).toBeVisible();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    "https://unrom.com/devices/google/cheetah/grapheneos",
  );
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0);

  await expect(page.getByText("18 Nov 2026")).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Project statement" }),
  ).toHaveAttribute("href", /grapheneos\.org/);
  await expect(
    page.getByRole("link", { name: "Security updates source" }),
  ).toHaveAttribute("href", /grapheneos\.org/);
  await expect(
    page.getByRole("link", { name: "Exploit protections source" }),
  ).toHaveAttribute("href", /grapheneos\.org/);

  await expect(
    page.getByRole("link", { name: "All ROMs for Google Pixel 7 Pro" }),
  ).toHaveAttribute("href", "/devices/google/cheetah");
  await expect(
    page.getByRole("link", { name: "All devices for GrapheneOS" }),
  ).toHaveAttribute("href", "/roms/grapheneos");
});

test("a reference-only pair is noindex and canonical to the device", async ({
  page,
}) => {
  await page.goto("/devices/google/cheetah/axionaosp");

  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    "noindex",
  );
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    "https://unrom.com/devices/google/cheetah",
  );
  await expect(
    page.getByText("No build date published for this pairing."),
  ).toBeVisible();
});

test("the device table links a ROM to its pair page", async ({ page }) => {
  await page.goto("/devices/google/cheetah");

  await expect(
    page.locator('a[href="/devices/google/cheetah/grapheneos"]').first(),
  ).toBeVisible();
});
