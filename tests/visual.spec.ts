import { expect, test, type Page } from "@playwright/test";

// ?static stops rotation and pins fonts, so screenshots are deterministic.
async function open(page: Page, scheme: "light" | "dark") {
  await page.emulateMedia({ colorScheme: scheme });
  await page.goto("./?static");
  await page.locator(".flappy-cell").first().waitFor();
  await page.evaluate(() => document.fonts.ready);
}

for (const scheme of ["light", "dark"] as const) {
  test.describe(`${scheme} scheme`, () => {
    for (const section of ["full", "compact", "reduced-motion", "no-js"]) {
      test(section, async ({ page }) => {
        await open(page, scheme);
        await expect(page.locator(`#${section}`)).toHaveScreenshot(
          `${section}-${scheme}.png`,
        );
      });
    }
  });
}

// Theme swatches set their own scheme, so one pass covers them.
test("themes", async ({ page }) => {
  await open(page, "light");
  await expect(page.locator("#themes")).toHaveScreenshot("themes.png");
});

test("no-JS board has links and no buttons", async ({ page }) => {
  await open(page, "light");
  const board = page.locator("#no-js section.flappy-board");
  await expect(board.locator("a.flappy-row").first()).toHaveAttribute(
    "href",
    "https://github.com/rdp/os",
  );
  await expect(board.locator("button")).toHaveCount(0);
});

test("keyboard focus is visible on controls", async ({ page }) => {
  await open(page, "light");
  const next = page.locator("#full").getByRole("button", { name: "Next" });
  await next.focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(next).toBeFocused();
  const outline = await next.evaluate(
    (el) => getComputedStyle(el).outlineStyle,
  );
  expect(outline).toBe("solid");
});
