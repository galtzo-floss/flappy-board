/// <reference types="vite/client" />
import board from "./FlappyBoard.svelte?raw";
import neon from "./themes/neon.css?raw";
import neutral from "./themes/neutral.css?raw";
import { describe, expect, it } from "vitest";

// WCAG 2.x relative luminance and contrast ratio.
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [
    number,
    number,
  ];
  return (hi + 0.05) / (lo + 0.05);
}

/** Each `{ ... }` block's hex custom properties. */
function blocks(css: string): Array<Record<string, string>> {
  return [...css.matchAll(/\{([^{}]*)\}/g)].map((m) =>
    Object.fromEntries(
      [...m[1]!.matchAll(/(--flappy-[\w-]+):\s*(#[0-9a-f]{6})\s*;/gi)].map(
        (d) => [d[1]!, d[2]!.toLowerCase()],
      ),
    ),
  );
}

const pairs = [
  ["--flappy-cell-fg", "--flappy-cell-bg"],
  ["--flappy-label-cell-fg", "--flappy-label-cell-bg"],
  ["--flappy-button-active-fg", "--flappy-button-active-bg"],
] as const;

describe.each([
  ["neutral.css", neutral],
  ["neon.css", neon],
])("%s", (_name, css) => {
  const found = blocks(css).filter((b) => "--flappy-cell-fg" in b);

  it("defines colors for every scheme block", () => {
    expect(found.length).toBeGreaterThan(0);
  });

  it.each(pairs)("%s on %s meets WCAG AA (4.5:1)", (fg, bg) => {
    for (const block of found) {
      expect(contrast(block[fg]!, block[bg]!)).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("built-in default skin", () => {
  it("meets WCAG AA", () => {
    const fg = board.match(/--flappy-cell-fg, (#[0-9a-f]{6})/)![1]!;
    const bg = board.match(/--flappy-cell-bg, (#[0-9a-f]{6})/)![1]!;
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });
});
