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

async function allRanked(
  request: import("@playwright/test").APIRequestContext,
) {
  const all: RankedDevice[] = [];
  let total = Number.POSITIVE_INFINITY;
  for (let offset = 0; all.length < total; offset += 200) {
    const response = await request.get(
      `/api/devices/support-ranking?limit=200&offset=${offset}`,
    );
    total = Number(response.headers()["x-total-count"] ?? 0);
    const page = (await response.json()) as RankedDevice[];
    all.push(...page);
    if (page.length === 0) break;
  }
  return all;
}

test("choose a device opens with a shortlist, not a table", async ({
  page,
  request,
}) => {
  const all = await allRanked(request);
  expect(all.length).toBeGreaterThan(0);
  const top = all[0];
  const hardenedTotal = all.filter((device) => device.hardened > 0).length;

  await page.goto("/choose-device");

  await expect(
    page.getByRole("heading", { name: "Most supported devices", level: 1 }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "The shortlist", level: 2 }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Also consider", level: 2 }),
  ).toBeVisible();

  const cards = page.locator('section[aria-labelledby="shortlist"] ul > li');
  await expect(cards).toHaveCount(6);
  const first = cards.first();
  await expect(first).toContainText(top.name ?? top.codename);
  await expect(
    first.locator(`a[href="/devices/${top.vendor}/${top.codename}"]`),
  ).toBeVisible();
  await expect(first.getByText("See support and sources")).toBeVisible();

  await expect(
    page.getByRole("link", {
      name: "Compare all devices by documented support",
    }),
  ).toHaveAttribute("href", "/choose-device?view=all");
  await expect(
    page.getByRole("link", { name: `See all ${hardenedTotal}` }),
  ).toHaveAttribute("href", "/choose-device?view=all#hardened-support");
  await expect(
    page.getByText(/no price, hardware or availability/i).first(),
  ).toBeVisible();
});

test("the full comparison keeps the three documented-support tiers", async ({
  page,
  request,
}) => {
  const all = await allRanked(request);
  const firstRelockOnly = all.find(
    (device) => device.hardened === 0 && device.relock > 0,
  );
  const firstRest = all.find(
    (device) => device.hardened === 0 && device.relock === 0,
  );

  await page.goto("/choose-device?view=all");

  await expect(
    page.getByRole("heading", { name: "Hardened support", level: 2 }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Relock support", level: 2 }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Other current support", level: 2 }),
  ).toBeVisible();

  const tables = page.locator("main table");
  await expect(tables).toHaveCount(3);
  for (let index = 0; index < 3; index += 1) {
    await expect(
      tables
        .nth(index)
        .getByRole("columnheader", { name: "Hardened", exact: true }),
    ).toHaveCount(0);
  }
  await expect(
    tables.first().getByRole("columnheader", { name: /Relock/ }),
  ).toBeVisible();
  await expect(
    page.getByText(/a zero or dash means no current project documents it/i),
  ).toBeVisible();

  if (firstRelockOnly) {
    await expect(tables.nth(1).locator("tbody tr").first()).toContainText(
      firstRelockOnly.name ?? firstRelockOnly.codename,
    );
  }
  if (firstRest) {
    await expect(tables.nth(2).locator("tbody tr").first()).toContainText(
      firstRest.name ?? firstRest.codename,
    );
  }

  // The comparison is a secondary view, not a second indexable page.
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    "noindex",
  );
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    "https://unrom.com/choose-device",
  );
  await expect(
    page.getByRole("link", { name: "Back to the shortlist" }),
  ).toHaveAttribute("href", "/choose-device");
});

test("stale page and filter parameters return to the clean view", async ({
  page,
}) => {
  await page.goto("/choose-device?page=2");
  await expect(page).toHaveURL(/\/choose-device$/);

  await page.goto("/choose-device?filter=hardened");
  await expect(page).toHaveURL(/\/choose-device$/);

  await page.goto("/choose-device?view=all&page=2");
  await expect(page).toHaveURL(/\/choose-device\?view=all$/);
  await expect(
    page.getByRole("heading", { name: "Hardened support", level: 2 }),
  ).toBeVisible();
});

test("the ranking text is at least 14px", async ({ page }) => {
  for (const path of ["/choose-device", "/choose-device?view=all"]) {
    for (const viewport of [
      { width: 1440, height: 1000 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(viewport);
      await page.goto(path);

      const small = await page.evaluate(() => {
        const out: string[] = [];
        const walker = document.createTreeWalker(
          document.body,
          NodeFilter.SHOW_TEXT,
        );
        const seen = new Set<Element>();
        let node: Node | null;
        while ((node = walker.nextNode())) {
          const text = node.textContent?.trim();
          const el = node.parentElement;
          if (!text || !el || seen.has(el)) continue;
          seen.add(el);
          const style = getComputedStyle(el);
          if (style.display === "none" || style.visibility === "hidden")
            continue;
          const rect = el.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) continue;
          if (parseFloat(style.fontSize) < 14) {
            out.push(`${style.fontSize}: ${text.slice(0, 40)}`);
          }
        }
        return out;
      });

      expect(small, `${path} at ${viewport.width}px`).toEqual([]);
    }
  }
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
