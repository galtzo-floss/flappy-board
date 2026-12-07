import { describe, expect, it } from "vitest";
import {
  boardWidthFor,
  columnsForWidth,
  computeBoardLayout,
  DEFAULT_METRICS,
  ELLIPSIS,
  fitCells,
  rowLines,
  toCharacters,
} from "./layout.js";

const rows = [
  { label: "rails", value: 12345 },
  { label: "activesupport", value: 9 },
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
});

describe("computeBoardLayout", () => {
  it("fits label and value on one line when unconstrained", () => {
    expect(computeBoardLayout(rows)).toEqual({
      columns: 13 + 1 + 5,
      labelWidth: 13,
      valueWidth: 5,
      spacer: 1,
      stacked: false,
    });
  });

  it("stays inline when it exactly fits", () => {
    expect(computeBoardLayout(rows, { maxColumns: 19 }).stacked).toBe(false);
  });

  it("stacks label over value when too narrow", () => {
    expect(computeBoardLayout(rows, { maxColumns: 18 })).toEqual({
      columns: 13,
      labelWidth: 13,
      valueWidth: 13,
      spacer: 0,
      stacked: true,
    });
  });

  it("caps stacked width so long text truncates", () => {
    const layout = computeBoardLayout(rows, { maxColumns: 8 });
    expect(layout.columns).toBe(8);
    expect(rowLines(rows[1], layout)[0]).toEqual(fitCells("activesupport", 8));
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
    expect(line?.join("")).toBe("rails         " + "12345");
  });

  it("builds two lines when stacked", () => {
    const layout = computeBoardLayout(rows, { maxColumns: 13 });
    const lines = rowLines(rows[0], layout, "start");
    expect(lines.map((l) => l.join(""))).toEqual([
      "rails        ",
      "12345        ",
    ]);
  });

  it("renders a blank slot with the same shape", () => {
    const layout = computeBoardLayout(rows);
    const [line] = rowLines(undefined, layout);
    expect(line).toHaveLength(layout.columns);
    expect(line?.every((c) => c === " ")).toBe(true);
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
