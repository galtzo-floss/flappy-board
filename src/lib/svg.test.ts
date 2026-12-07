import { describe, expect, it } from "vitest";
import { generateSvg } from "./svg.js";

function parse(svg: string): Document {
  const document = new DOMParser().parseFromString(svg, "image/svg+xml");
  expect(document.querySelector("parsererror")).toBeNull();
  return document;
}

describe("generateSvg", () => {
  it("generates a deterministic, self-contained image with a fixed size", () => {
    const options = { label: "Flight", phrases: ["On time", "Departs"] };
    const svg = generateSvg(options);
    expect(generateSvg(options)).toBe(svg);
    const document = parse(svg);
    expect(document.documentElement.namespaceURI).toBe(
      "http://www.w3.org/2000/svg",
    );
    expect(document.documentElement.getAttribute("viewBox")).toBe("0 0 422 58");
    expect(document.querySelector("title")?.textContent).toBe(
      "Flight: On time",
    );
    expect(document.querySelector("script, image, foreignObject")).toBeNull();
    for (const use of document.querySelectorAll("use")) {
      const href = use.getAttribute("href") ?? "";
      expect(href).toMatch(/^#/);
      expect(document.getElementById(href.slice(1))).not.toBeNull();
    }
  });

  it("escapes labels and phrases as XML text and keeps grapheme clusters together", () => {
    const document = parse(
      generateSvg({ label: ` <&"' `, phrases: ["👩‍🚀 </text>"] }),
    );
    expect(document.querySelector("title")?.textContent).toBe(
      `<&"': 👩‍🚀 </text>`,
    );
    const glyphs = Array.from(
      document.querySelectorAll("text"),
      (text) => text.textContent,
    );
    expect(glyphs).toEqual(expect.arrayContaining(["<", "&", '"', "'", "👩‍🚀"]));
  });

  it("has a static first phrase when animation styles are ignored", () => {
    const document = parse(
      generateSvg({ label: "Gate", phrases: ["12", "9", "8"] }),
    );
    const css = document.querySelector("style")?.textContent ?? "";
    expect(css).toContain("@media (prefers-reduced-motion: no-preference)");
    expect(css).toContain("9000ms step-end infinite");
    const cells = [
      ...document.querySelectorAll('g[aria-hidden="true"] > g'),
    ].slice(-2);
    expect(cells).toHaveLength(2);
    for (const [index, cell] of cells.entries()) {
      const href =
        cell.querySelector(":scope > use")?.getAttribute("href") ?? "";
      expect(document.getElementById(href.slice(1))?.textContent?.trim()).toBe(
        String(index + 1),
      );
      expect(
        cell.querySelectorAll(':scope > g[opacity="0"]').length,
      ).toBeGreaterThan(0);
    }
  });

  it("writes a custom palette and omits animation for static boards", () => {
    const svg = generateSvg({
      label: "Gate",
      phrases: ["12", "9"],
      interval: 0,
      colors: { background: "#112233", text: "#ABCDEF" },
    });
    expect(svg).toContain('fill="#112233"');
    expect(svg).toContain('fill="#ABCDEF"');
    expect(svg).not.toContain("<style>");
    expect(generateSvg({ label: "Gate", phrases: ["12", "12"] })).not.toContain(
      "<style>",
    );
  });

  it("rejects invalid text, colors, dimensions, and overlapping timings", () => {
    const options = { label: "Gate", phrases: ["12", "9"] };
    expect(() => generateSvg({ ...options, phrases: [] })).toThrow(/1 to 32/);
    expect(() => generateSvg({ ...options, phrases: ["   "] })).toThrow(
      /contain text/,
    );
    expect(() => generateSvg({ ...options, phrases: ["\u0000"] })).toThrow(
      /invalid XML/,
    );
    expect(() => generateSvg({ ...options, label: "\ud800" })).toThrow(
      /invalid XML/,
    );
    expect(() => generateSvg({ ...options, label: "a".repeat(64) })).toThrow(
      /64 cells/,
    );
    expect(() =>
      generateSvg({ ...options, colors: { text: '#123456" />' } }),
    ).toThrow(/hex color/);
    expect(() => generateSvg({ ...options, interval: Infinity })).toThrow(
      /integer/,
    );
    expect(() => generateSvg({ ...options, stagger: -1 })).toThrow(/integer/);
    expect(() => generateSvg({ ...options, interval: 395 })).toThrow(
      /total stagger/,
    );
  });
});
