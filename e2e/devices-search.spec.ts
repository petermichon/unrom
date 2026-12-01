import { expect, test } from "@playwright/test";

// `/devices` is both the browsable directory and the search results page. These
// tests pin the switch between the two modes, because the page header and the
// filter chips are what make the results state legible.

test("a query turns the directory into a results page", async ({ page }) => {
  await page.goto("/devices?q=pixel");

  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Results for “pixel”",
  );
  await expect(page.getByRole("status")).toContainText(
    /Showing 1–\d+ of [\d,]+/,
  );
  // The standing note about bootloaders belongs to the directory, not results.
  await expect(page.getByText(/bootloader/i)).toHaveCount(0);
});

test("the unfiltered directory keeps its title", async ({ page }) => {
  await page.goto("/devices");

  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Find your device",
  );
});

test("a device row expands to its ROM options", async ({ page }) => {
  await page.goto("/devices?q=pixel%207%20pro");

  const row = page.locator("main ul.divide-y > li").first();
  await row
    .getByRole("button", { name: "Show ROM options for Pixel 7 Pro" })
    .click();

  const panel = row.getByRole("region", {
    name: "ROM options for Pixel 7 Pro",
  });
  await expect(panel).toBeVisible();
  const graphene = panel.getByRole("listitem").filter({
    hasText: "GrapheneOS",
  });
  await expect(graphene.first()).toContainText("relock");
  await expect(graphene.first()).toContainText("hardened");

  await row
    .getByRole("button", { name: "Hide ROM options for Pixel 7 Pro" })
    .click();
  await expect(panel).toHaveCount(0);
});

test("each active filter is a chip that removes only itself", async ({
  page,
}) => {
  await page.goto("/devices?roms=1&relock=supported");

  const chip = page.getByRole("link", { name: "Remove filter: Has ROMs" });
  await expect(chip).toBeVisible();
  await expect(chip).toHaveAttribute("href", "/devices?relock=supported");

  const relock = page.getByRole("link", {
    name: "Remove filter: Relock supported",
  });
  await expect(relock).toHaveAttribute("href", "/devices?roms=1");

  await chip.click();
  await page.waitForURL("**/devices?relock=supported");
  await expect(
    page.getByRole("link", { name: "Remove filter: Has ROMs" }),
  ).toHaveCount(0);
});

test("an empty query result suggests a codename and a way back", async ({
  page,
}) => {
  await page.goto("/devices?q=zzzznotadevice");

  await expect(
    page.getByText(/Nothing in the directory matches/),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "shiba" })).toBeVisible();
  await expect(
    page.getByRole("link", { name: "browse every device" }),
  ).toBeVisible();
});

test("the directory offers ROM coverage as a filter", async ({ page }) => {
  await page.goto("/devices");

  await page.locator('label[for="directory-filters-toggle"]').click();
  await expect(page.getByRole("link", { name: /Has ROMs/ })).toHaveAttribute(
    "href",
    "/devices?roms=1",
  );
  // The count line states position and scope only.
  const status = page.getByRole("status");
  await expect(status).toContainText(/Showing 1–\d+ of [\d,]+ devices/);
  await expect(status.getByRole("link")).toHaveCount(0);
});

test("filters stay behind one disclosure", async ({ page }) => {
  await page.goto("/devices");

  // Nothing between the field and the results but the count.
  await expect(page.getByText("Or browse", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Properties", { exact: true })).toBeHidden();
  await expect(page.getByText("Brand", { exact: true })).toHaveCount(0);

  await page.locator('label[for="directory-filters-toggle"]').click();
  await expect(page.getByText("Properties", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: /Has ROMs/ })).toBeVisible();
  // Coverage is the count line, not a third control.
  await expect(page.getByText("Coverage", { exact: true })).toHaveCount(0);
});

test("the column labels sort the list", async ({ page }) => {
  await page.goto("/devices");

  await expect(
    page.getByRole("link", { name: /sorted by name/i }),
  ).toHaveAttribute("aria-current", "page");

  await page.getByRole("link", { name: /sort by ROM count/i }).click();
  await expect(page).toHaveURL(/sort=roms/);
  await expect(
    page.getByRole("link", { name: /sorted by ROM count/i }),
  ).toHaveAttribute("aria-current", "page");

  await page.getByRole("link", { name: /sort by name/i }).click();
  await expect(page).not.toHaveURL(/sort=/);
});

test("a ROM name finds the ROM, not just an empty device list", async ({
  page,
}) => {
  await page.goto("/devices?q=lineageos");

  await expect(page.getByText(/ROMs matching/)).toBeVisible();
  await expect(
    page.getByRole("link", { name: "LineageOS", exact: true }),
  ).toHaveAttribute("href", "/roms/lineageos");
});

test("a group page carries its property as one removable chip", async ({
  page,
}) => {
  await page.goto("/device-groups/hardened");

  await expect(
    page.getByRole("link", { name: "Remove filter: Hardened ROMs" }),
  ).toHaveAttribute("href", "/devices");
  // The duplicate switcher between groups is gone.
  await expect(
    page.getByRole("link", { name: "Relock supported", exact: true }),
  ).toHaveCount(0);
});

test("the directory keeps one search affordance", async ({ page }) => {
  await page.goto("/devices");

  await expect(
    page.getByRole("button", { name: "Search devices", exact: true }),
  ).toHaveCount(0);

  await page.keyboard.press("Control+K");
  await expect(
    page.getByRole("combobox", { name: "Search devices" }),
  ).toBeFocused();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("the field can be submitted on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/devices");

  await page.getByRole("combobox", { name: "Search devices" }).fill("pixel");
  await page.getByRole("button", { name: "Search", exact: true }).click();

  await expect(page).toHaveURL(/q=pixel/);
});

test("typing suggests devices and the keyboard opens one", async ({ page }) => {
  await page.goto("/devices");

  const field = page.getByRole("combobox", { name: "Search devices" });
  await field.fill("sweet");

  const listbox = page.getByRole("listbox", { name: "Device suggestions" });
  await expect(listbox).toBeVisible();
  await expect(listbox.getByRole("option").first()).toContainText(
    "Redmi Note 10 Pro",
  );

  await field.press("ArrowDown");
  await field.press("Enter");
  await expect(page).toHaveURL(/\/devices\/xiaomi\/sweet$/);
});

test("an arriving query does not open the suggestion panel", async ({
  page,
}) => {
  await page.goto("/devices?q=pixel");
  await expect(
    page.getByRole("combobox", { name: "Search devices" }),
  ).toHaveValue("pixel");
  await expect(page.getByRole("listbox")).toHaveCount(0);
});

test("clearing empties the field and the slash key focuses it", async ({
  page,
}) => {
  await page.goto("/devices");

  const field = page.getByRole("combobox", { name: "Search devices" });
  await field.fill("pixel");
  await expect(page.getByRole("listbox")).toBeVisible();

  await page.getByRole("button", { name: "Clear search" }).click();
  await expect(field).toHaveValue("");

  await page.getByRole("heading", { level: 1 }).click();
  await page.keyboard.press("/");
  await expect(field).toBeFocused();
});
