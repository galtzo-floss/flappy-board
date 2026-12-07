import { describe, expect, it } from "vitest";
import {
  boardWidthFor,
  columnsForWidth,
  computeBoardLayout,
  DEFAULT_METRICS,
  ELLIPSIS,
  fitCells,
  formatValue,
  isTruncated,
  lineKinds,
  rowCells,
  rowLines,
  toCharacters,
} from "./layout.js";

const rows = [
  { label: "oauth", value: 12345 },
  { label: "flag_shih_tzu", value: 9 },
];

describe("toCharacters", () => {
  it("keeps surrogate pairs whole", () => {
    expect(toCharacters("a😀b")).toEqual(["a", "😀", "b"]);
  });
});

describe("fitCells", () => {
  it("pads at the end by default", () => {
    expect(fitCells("ab", 4)).toEqual(["a", "b", " ", " "]);
  });
  it("pads at the start when aligned to the end", () => {
    expect(fitCells(42, 4, "end")).toEqual([" ", " ", "4", "2"]);
  });
  it("truncates with an ellipsis", () => {
    expect(fitCells("abcdef", 4)).toEqual(["a", "b", "c", ELLIPSIS]);
    expect(fitCells("abc", 1)).toEqual([ELLIPSIS]);
    expect(fitCells("abc", 0)).toEqual([]);
  });
  it("drops spaces before the ellipsis", () => {
    expect(fitCells("oauth2 stars", 8).join("")).toBe("oauth2… ");
  });
});

describe("formatValue", () => {
  it("groups digits in numbers and leaves strings alone", () => {
    expect(formatValue(1234567)).toBe("1,234,567");
    expect(formatValue("1234567")).toBe("1234567");
  });
  it("shortens numbers in compact mode", () => {
    expect(formatValue(1234567, true)).toBe("1.2M");
    expect(formatValue(999, true)).toBe("999");
  });
  it("uses the given locale", () => {
    expect(formatValue(1234567, false, "de-DE")).toBe("1.234.567");
  });
});

describe("computeBoardLayout", () => {
  // "flag_shih_tzu" is 13 cells; 12345 is "12,345" (6) or "12.3K" (5).
  const base = {
    locale: "en-US",
    uppercase: true,
    wrap: "none",
    trimValues: false,
  };
  const inline = { ...base, linesPerRow: 1 };
  const stacked = { ...base, linesPerRow: 2 };

  it("fits label and value on one line when unconstrained", () => {
    expect(computeBoardLayout(rows)).toEqual({
      ...inline,
      columns: 13 + 1 + 6,
      labelWidth: 13,
      valueWidth: 6,
      spacer: 1,
      stacked: false,
      compactNumbers: false,
    });
  });

  it("stays inline when it exactly fits", () => {
    expect(computeBoardLayout(rows, { maxColumns: 20 })).toMatchObject({
      stacked: false,
      compactNumbers: false,
    });
  });

  it("shortens numbers before stacking", () => {
    expect(computeBoardLayout(rows, { maxColumns: 19 })).toEqual({
      ...inline,
      columns: 19,
      labelWidth: 13,
      valueWidth: 5,
      spacer: 1,
      stacked: false,
      compactNumbers: true,
    });
  });

  it("stacks label over value when still too narrow", () => {
    expect(computeBoardLayout(rows, { maxColumns: 18 })).toEqual({
      ...stacked,
      columns: 13,
      labelWidth: 13,
      valueWidth: 13,
      spacer: 0,
      stacked: true,
      compactNumbers: false,
    });
  });

  it("shortens long numbers when stacked", () => {
    const big = [{ label: "xxxxxx", value: 1234567890123 }];
    const layout = computeBoardLayout(big, { maxColumns: 8 });
    expect(layout).toMatchObject({ stacked: true, compactNumbers: true });
    expect(rowLines(big[0], layout, "start")[1]?.join("").trim()).toBe("1.2T");
  });

  it("caps stacked width so long text truncates", () => {
    const layout = computeBoardLayout(rows, { maxColumns: 8 });
    expect(layout.columns).toBe(8);
    expect(rowLines(rows[1], layout)[0]).toEqual(fitCells("FLAG_SHIH_TZU", 8));
  });

  it("never shortens strings that look like numbers", () => {
    const layout = computeBoardLayout([{ label: "a", value: "1,234,567" }], {
      maxColumns: 6,
    });
    expect(layout.compactNumbers).toBe(false);
  });

  it("keeps one line in inline mode by truncating the label", () => {
    const layout = computeBoardLayout(rows, {
      maxColumns: 10,
      arrangement: "inline",
    });
    expect(layout).toEqual({
      ...inline,
      columns: 10,
      labelWidth: 4,
      valueWidth: 5,
      spacer: 1,
      stacked: false,
      compactNumbers: true,
    });
  });

  it("truncates the value too when inline has no room", () => {
    const layout = computeBoardLayout(rows, {
      maxColumns: 3,
      arrangement: "inline",
    });
    expect(layout).toMatchObject({ columns: 3, labelWidth: 0, valueWidth: 3 });
  });

  it("always stacks in stacked mode", () => {
    expect(computeBoardLayout(rows, { arrangement: "stacked" })).toMatchObject({
      stacked: true,
      columns: 13,
      compactNumbers: false,
    });
  });

  it("honours fixed widths", () => {
    const layout = computeBoardLayout(rows, { labelWidth: 6, valueWidth: 3 });
    expect(layout.columns).toBe(10);
  });

  it("drops the spacer when there are no values", () => {
    const layout = computeBoardLayout([{ label: "only", value: "" }]);
    expect(layout).toMatchObject({ columns: 4, spacer: 0 });
  });

  it("handles no rows", () => {
    expect(computeBoardLayout([]).columns).toBe(0);
  });
});

describe("rowLines", () => {
  it("builds one inline line with an end-aligned value", () => {
    const layout = computeBoardLayout(rows);
    const [line] = rowLines(rows[0], layout);
    expect(line?.join("")).toBe("OAUTH         " + "12,345");
  });

  it("builds two lines when stacked", () => {
    const layout = computeBoardLayout(rows, { maxColumns: 13 });
    const lines = rowLines(rows[0], layout, "start");
    expect(lines.map((l) => l.join(""))).toEqual([
      "OAUTH        ",
      "12,345       ",
    ]);
  });

  it("renders a blank slot with the same shape", () => {
    const layout = computeBoardLayout(rows);
    const [line] = rowLines(undefined, layout);
    expect(line).toHaveLength(layout.columns);
    expect(line?.every((c) => c === " ")).toBe(true);
  });
});

describe("lineKinds", () => {
  it("marks label, spacer, and value cells inline", () => {
    const layout = computeBoardLayout([{ label: "ab", value: "c" }]);
    expect(lineKinds(layout, 0)).toEqual(["label", "label", "spacer", "value"]);
  });
  it("uses one kind per line when stacked", () => {
    const layout = computeBoardLayout([{ label: "ab", value: "cd" }], {
      maxColumns: 2,
    });
    expect(lineKinds(layout, 0)).toEqual(["label", "label"]);
    expect(lineKinds(layout, 1)).toEqual(["value", "value"]);
  });
});

describe("isTruncated", () => {
  it("is false when everything fits", () => {
    expect(isTruncated(rows[0], computeBoardLayout(rows))).toBe(false);
  });
  it("is true for cut text or shortened numbers", () => {
    expect(
      isTruncated(rows[1], computeBoardLayout(rows, { maxColumns: 8 })),
    ).toBe(true);
    expect(
      isTruncated(rows[0], computeBoardLayout(rows, { maxColumns: 19 })),
    ).toBe(true);
  });
});

describe("column metrics", () => {
  it("round-trips between width and columns", () => {
    for (const columns of [1, 5, 19, 40]) {
      const width = boardWidthFor(columns);
      expect(columnsForWidth(width)).toBe(columns);
      expect(columnsForWidth(width - 1)).toBe(Math.max(columns - 1, 1));
    }
  });

  it("never returns fewer than one column", () => {
    expect(columnsForWidth(0, DEFAULT_METRICS)).toBe(1);
  });
});

describe("rowCells with labelOverflow wrap", () => {
  const brand = [{ label: "Letter to LDS", value: "Members" }];

  it("flows the rest of the label onto the value line", () => {
    const layout = computeBoardLayout(brand, {
      arrangement: "stacked",
      labelOverflow: "wrap",
      preferWrap: true,
      maxColumns: 11,
    });
    expect(layout).toMatchObject({ wrap: "flow", columns: 11 });
    const cells = rowCells(brand[0], layout, "start");
    expect(cells.lines.map((l) => l.join(""))).toEqual([
      "LETTER TO L",
      "DS MEMBERS ",
    ]);
    expect(cells.kinds[1]?.slice(0, 4)).toEqual([
      "label",
      "label",
      "spacer",
      "value",
    ]);
    // The value flaps in order from its own first cell.
    expect(cells.order[1]?.slice(0, 5)).toEqual([0, 1, 2, 0, 1]);
  });

  it("never cuts a wrapped label", () => {
    const layout = computeBoardLayout(brand, {
      arrangement: "stacked",
      labelOverflow: "wrap",
      maxColumns: 3,
    });
    expect(layout.wrap).toBe("lines");
    expect(isTruncated(brand[0], layout)).toBe(false);
  });

  it("keeps the plain stacked layout when it fits", () => {
    const layout = computeBoardLayout(brand, {
      arrangement: "stacked",
      labelOverflow: "wrap",
      maxColumns: 40,
    });
    expect(layout).toMatchObject({ wrap: "none", columns: 13 });
  });
});
