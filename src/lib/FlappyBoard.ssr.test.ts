// @vitest-environment node
import { render } from "svelte/server";
import { describe, expect, it } from "vitest";
import FlappyBoard from "./FlappyBoard.svelte";

const groups = [
  {
    id: "top",
    label: "Top 24",
    rows: [
      { label: "os", value: "493.5M", href: "https://github.com/rdp/os" },
      { label: "oauth2", value: 290_000_000 },
    ],
  },
  { id: "new", label: "Top 10 New", rows: [{ label: "nomono", value: 1 }] },
];

describe("server render (no JavaScript)", () => {
  const { body } = render(FlappyBoard, {
    props: { groups, rowsPerPage: 1, label: "Gem downloads" },
  });

  it("renders the first row as plain, linked HTML", () => {
    const link = body.indexOf('href="https://github.com/rdp/os"');
    const text = body.indexOf(">os: 493.5M</span>");
    expect(link).toBeGreaterThan(-1);
    expect(text).toBeGreaterThan(link);
    expect(body.slice(link, text)).not.toContain("</a>");
    expect(body).toContain('aria-label="Gem downloads"');
  });

  it("renders only the first page", () => {
    expect(body).not.toContain("oauth2");
  });

  it("renders no buttons, which would not work without JavaScript", () => {
    expect(body).not.toContain("<button");
  });
});
