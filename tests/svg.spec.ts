import { chromium, expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { generateSvg } from "../src/lib/svg.js";

test.use({ javaScriptEnabled: false });

const phrases = ["AB", "CD", "EF"];
const options = {
  label: "Gate",
  phrases,
  interval: 1700,
  flipDuration: 320,
  stagger: 80,
};

async function openBoard(page: Page) {
  await page.route("https://board.test/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/") {
      await route.fulfill({
        contentType: "text/html",
        body:
          phrases
            .map((phrase) => `<img src="/${phrase}.svg" alt="${phrase}"><br>`)
            .join("") + '<img src="/animated.svg" alt="Gate status">',
      });
    } else {
      const phrase = path.slice(1, -4);
      const svg =
        phrase === "animated"
          ? generateSvg(options)
          : generateSvg({ ...options, phrases: [phrase], interval: 0 });
      await route.fulfill({ contentType: "image/svg+xml", body: svg });
    }
  });
  await page.goto("https://board.test/");
  await expect(page.getByRole("img", { name: "Gate status" })).toBeVisible();
}

async function phrasePixels(page: Page, name: string) {
  const image = page.getByRole("img", { name, exact: true });
  const bounds = await image.boundingBox();
  if (!bounds) throw new Error(`Missing image: ${name}`);
  // Sample the face interiors so rounded-corner antialiasing cannot mask a phrase change.
  return page.screenshot({
    clip: { x: bounds.x + 140, y: bounds.y + 13, width: 48, height: 32 },
  });
}

test("an SVG image plays each phrase and loops", async ({ page }) => {
  await openBoard(page);
  const first = await phrasePixels(page, "AB");
  const second = await phrasePixels(page, "CD");
  const third = await phrasePixels(page, "EF");
  expect(first.equals(second)).toBe(false);
  expect(second.equals(third)).toBe(false);

  for (const phrase of [second, third, first, second]) {
    await expect
      .poll(
        async () => (await phrasePixels(page, "Gate status")).equals(phrase),
        { timeout: 6500 },
      )
      .toBe(true);
  }
});

test("the SVG image keeps showing the first phrase with reduced motion", async ({
  browserName,
}) => {
  test.skip(browserName !== "chromium");
  // A preference override on the HTML document does not reach SVG image documents.
  const browser = await chromium.launch({
    args: ["--force-prefers-reduced-motion"],
  });
  try {
    const page = await browser.newPage({
      javaScriptEnabled: false,
      reducedMotion: null,
    });
    await openBoard(page);
    const first = await phrasePixels(page, "AB");
    expect((await phrasePixels(page, "Gate status")).equals(first)).toBe(true);
    // Check again when normal playback would be holding the second phrase.
    await page.waitForTimeout(options.interval + 300);
    expect((await phrasePixels(page, "Gate status")).equals(first)).toBe(true);
  } finally {
    await browser.close();
  }
});
