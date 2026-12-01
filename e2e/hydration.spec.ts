import { expect, test } from "@playwright/test";

// Tables render every row on the first document and paginate client-side. Any
// difference between the server and hydration render surfaces as a page error,
// or as a console error when React keeps the server's markup instead of
// patching it.
for (const colorScheme of ["light", "dark"] as const) {
  test(`table pages hydrate without errors (${colorScheme})`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });

    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });

    for (const path of ["/devices/xiaomi/sweet", "/roms", "/roms/lineageos"]) {
      await page.goto(path);
      await page.waitForTimeout(400);
    }

    expect(errors).toEqual([]);
  });
}

// A stored or system preference is only known in the browser, so the server
// renders the light label. After hydration the control must name the theme it
// really switches to; a dark visitor left with "Switch to dark" gets a button
// that claims to do what the page already does.
test("the theme control names the next theme after hydration", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");

  await expect(page.locator("html")).toHaveClass(/dark/);
  await expect(
    page.getByRole("button", { name: "Switch to light theme" }),
  ).toBeVisible();
});
