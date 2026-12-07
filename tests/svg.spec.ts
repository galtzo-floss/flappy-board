import { expect, test } from "@playwright/test";
import { generateSvg } from "../src/lib/svg.js";

test.use({ javaScriptEnabled: false });

test("an SVG image plays each phrase, loops, and respects reduced motion", async ({
  page,
}) => {
  const phrases = ["AB", "CD", "EF"];
  const options = {
    label: "Gate",
    phrases,
    interval: 1700,
    flipDuration: 320,
    stagger: 80,
  };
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
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("https://board.test/");
  const board = page.getByRole("img", { name: "Gate status" });
  await expect(board).toBeVisible();

  const phrasePixels = async (name: string) => {
    const image = page.getByRole("img", { name, exact: true });
    const bounds = await image.boundingBox();
    if (!bounds) throw new Error(`Missing image: ${name}`);
    // Sample the face interiors so rounded-corner antialiasing cannot mask a phrase change.
    return page.screenshot({
      clip: { x: bounds.x + 140, y: bounds.y + 13, width: 48, height: 32 },
    });
  };
  const expected = new Map<string, Awaited<ReturnType<typeof phrasePixels>>>();
  for (const phrase of phrases)
    expected.set(phrase, await phrasePixels(phrase));
  expect(expected.get("AB")).not.toEqual(expected.get("CD"));
  expect(expected.get("CD")).not.toEqual(expected.get("EF"));

  for (const phrase of ["CD", "EF", "AB", "CD"]) {
    await expect
      .poll(() => phrasePixels("Gate status"), { timeout: 6500 })
      .toEqual(expected.get(phrase));
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect
    .poll(() => phrasePixels("Gate status"))
    .toEqual(expected.get("AB"));
});
