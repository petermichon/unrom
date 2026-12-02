import { expect, test } from "@playwright/test";

interface RankedDevice {
  vendor: string;
  codename: string;
  name: string | null;
  updated30: number;
  updated90: number;
  hardened: number;
  relock: number;
}

test("choose a device opens with the documented-support ranking", async ({
  page,
  request,
}) => {
  const ranked = (await (
    await request.get("/api/devices/support-ranking?limit=3")
  ).json()) as RankedDevice[];
  expect(ranked.length).toBeGreaterThan(0);
  const top = ranked[0];
  const all = (await (
    await request.get("/api/devices/support-ranking?limit=200")
  ).json()) as RankedDevice[];
  const firstOther = all.find((device) => device.hardened === 0);

  await page.goto("/choose-device");

  await expect(
    page.getByRole("heading", { name: "Most supported devices", level: 1 }),
  ).toBeVisible();

  await expect(
    page.getByRole("heading", { name: "Hardened support", level: 2 }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Other current support", level: 2 }),
  ).toBeVisible();

  const tables = page.locator("main table");
  await expect(tables).toHaveCount(2);
  await expect(
    tables.first().getByRole("columnheader", { name: "Hardened", exact: true }),
  ).toBeVisible();
  await expect(
    tables.nth(1).getByRole("columnheader", { name: "Hardened", exact: true }),
  ).toHaveCount(0);
  await expect(
    tables.first().getByRole("columnheader", { name: "Relock", exact: true }),
  ).toBeVisible();

  const first = page.locator("main table tbody tr").first();
  await expect(first).toContainText(top.name ?? top.codename);
  await expect(
    first.locator(`a[href="/devices/${top.vendor}/${top.codename}"]`),
  ).toBeVisible();

  if (firstOther) {
    await expect(tables.nth(1).locator("tbody tr").first()).toContainText(
      firstOther.name ?? firstOther.codename,
    );
  }

  await expect(
    page.getByRole("link", { name: "See every device with current support" }),
  ).toHaveAttribute("href", "/devices?updated=1");
});

test("the table labels its facts and does not read zero as absence", async ({
  page,
}) => {
  await page.goto("/choose-device");

  await expect(page.getByText(/not a phone review/i)).toBeVisible();
  await expect(
    page.getByText(/a zero or dash means no current project documents it/i),
  ).toBeVisible();
  await expect(page.getByText(/hardened devices come first/i)).toBeVisible();
});

test("stale page and filter parameters return to the clean ranking", async ({
  page,
}) => {
  await page.goto("/choose-device?page=2");
  await expect(page).toHaveURL(/\/choose-device$/);

  await page.goto("/choose-device?filter=hardened");
  await expect(page).toHaveURL(/\/choose-device$/);
  await expect(
    page.getByRole("heading", { name: "Most supported devices", level: 1 }),
  ).toBeVisible();
});

test("the API orders by hardened, then recency, then relock", async ({
  request,
}) => {
  const ranked = (await (
    await request.get("/api/devices/support-ranking?limit=200")
  ).json()) as RankedDevice[];
  expect(ranked.length).toBeGreaterThan(1);

  const firstWithoutHardening = ranked.findIndex(
    (device) => device.hardened === 0,
  );
  if (firstWithoutHardening > 0) {
    for (const device of ranked.slice(0, firstWithoutHardening)) {
      expect(device.hardened).toBeGreaterThan(0);
    }
  }

  // Strict lexicographic order: each key only breaks the previous key's tie.
  const keys = ["hardened", "updated30", "updated90", "relock"] as const;
  for (let index = 1; index < ranked.length; index += 1) {
    const before = ranked[index - 1];
    const after = ranked[index];
    for (const key of keys) {
      if (before[key] > after[key]) break;
      if (before[key] < after[key]) {
        throw new Error(
          `${key} out of order at ${index}: ${before[key]} < ${after[key]}`,
        );
      }
    }
  }
});
