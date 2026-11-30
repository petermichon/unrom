import { expect, test } from "@playwright/test";

test("the install page routes to a device and the project's guide", async ({
  page,
}) => {
  await page.goto("/install");

  await expect(
    page.getByRole("heading", {
      name: "How to install a custom ROM",
      level: 1,
    }),
  ).toBeVisible();
  await expect(page.locator('form[action="/devices"]')).toHaveCount(1);
  await expect(
    page.getByRole("searchbox", { name: "Find your device" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "LineageOS install guides" }),
  ).toHaveAttribute("href", /wiki\.lineageos\.org/);
  await expect(
    page.getByRole("link", { name: "GrapheneOS install guides" }),
  ).toHaveAttribute("href", "https://grapheneos.org/install/");
  await expect(
    page.getByRole("heading", { name: "Why this page has no steps" }),
  ).toBeVisible();
});

test("a pair page links the project's install guide where one exists", async ({
  page,
}) => {
  await page.goto("/devices/google/cheetah/lineageos");
  await expect(
    page.getByRole("link", { name: "Official install guide" }),
  ).toHaveAttribute(
    "href",
    "https://wiki.lineageos.org/devices/cheetah/install",
  );

  // GrapheneOS has one guide for every device, so the page labels it as the
  // project's guide rather than a device-specific page.
  await page.goto("/devices/google/cheetah/grapheneos");
  await expect(
    page.getByRole("link", { name: "Project install guide" }),
  ).toHaveAttribute("href", "https://grapheneos.org/install/");
});
