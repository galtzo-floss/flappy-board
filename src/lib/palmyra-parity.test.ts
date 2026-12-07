// Differential test: flappy-board's `labelOverflow: "wrap"` must lay out a
// brand and its rotating terms exactly as Palmyra's original board did.
import { describe, expect, it } from "vitest";
import {
  computeSplitFlapLayout,
  type SplitFlapLayout,
} from "../../tests/fixtures/palmyra-split-flap-layout.js";
import {
  columnsForWidth,
  computeBoardLayout,
  DEFAULT_METRICS,
  rowCells,
} from "./layout.js";

/** Palmyra's choice between its three layouts (SplitFlapBoard.svelte). */
function palmyraLayout(
  brand: string,
  terms: string[],
  width: number | null,
  preferBrandSpill: boolean,
): SplitFlapLayout {
  const estimate = (columns: number) =>
    columns * 1.3 * 16 + Math.max(columns - 1, 0) * 0.18 * 16 + 18;
  const noSpill = computeSplitFlapLayout(brand, terms, {
    allowBrandSpill: false,
  });
  const spill = computeSplitFlapLayout(brand, terms, { allowBrandSpill: true });
  const stacked = computeSplitFlapLayout(brand, terms, {
    allowBrandSpill: true,
    stackTermsBelowBrandSpill: true,
  });
  if (width === null) {
    if (preferBrandSpill) {
      return stacked.boardWidth < spill.boardWidth ? stacked : spill;
    }
    return noSpill;
  }
  if (!preferBrandSpill && estimate(noSpill.boardWidth) <= width) {
    return noSpill;
  }
  if (estimate(spill.boardWidth) <= width) return spill;
  return stacked;
}

/** The lines Palmyra rendered for one term. */
function palmyraLines(layout: SplitFlapLayout, term: number): string[] {
  const lines = [layout.paddedBrandLine.join("")];
  const value = (layout.paddedTermCharacters[term] ?? []).join("");
  if (layout.brandSpillLine.length > 0) {
    const spill = layout.paddedBrandSpillLine.join("");
    if (layout.stackTermsBelowBrandSpill) lines.push(spill, value);
    else lines.push(`${spill} ${value}`);
  } else {
    lines.push(value);
  }
  return lines;
}

function flappyLines(
  brand: string,
  terms: string[],
  width: number | null,
  preferWrap: boolean,
): string[][] {
  const rows = terms.map((value) => ({ label: brand, value }));
  const layout = computeBoardLayout(rows, {
    arrangement: "stacked",
    labelOverflow: "wrap",
    preferWrap,
    maxColumns: width === null ? null : columnsForWidth(width, DEFAULT_METRICS),
  });
  return rows.map((row) =>
    rowCells(row, layout, "start").lines.map((line) => line.join("")),
  );
}

const cases: Array<[string, string[]]> = [
  [
    "LDS Statistics",
    ["1950: 1,111,314", "1951: 1,169,501", "2024: 17,509,781"],
  ],
  ["Letter to LDS", ["Family", "General Authorities", "Members"]],
  ["Letter to LDS", ["Bishops", "Stake presidents", "Youth"]],
  ["A Very Long Brand Name", ["short", "medium"]],
  [
    "Carta a la Iglesia de Jesucristo de los Santos de los Ultimos Dias",
    ["Bufete de abogados de la iglesia", "Familia"],
  ],
  ["Lettre aux saints", ["  Membres", "Dirigeants généraux"]],
  ["Brief an die Heiligen der Letzten Tage", ["Straße", "Familie", "Jugend"]],
  ["Palmyra", ["Letter to LDS", "Statistics"]],
  ["X", ["a much longer rotating term than the brand"]],
];

// Seeded random cases: brands and terms of many lengths, some with leading
// spaces, which Palmyra trims when the brand flows onto the term's line.
let seed = 42;
const random = () => (seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31;
const words =
  "lds letter to the saints of latter day church family members youth general authorities stake ward 1950: 1,111,314".split(
    " ",
  );
const phrase = (n: number) =>
  Array.from(
    { length: n },
    () => words[Math.floor(random() * words.length)],
  ).join(" ");
for (let i = 0; i < 200; i++) {
  const terms = Array.from(
    { length: 1 + Math.floor(random() * 3) },
    () => (random() < 0.2 ? "  " : "") + phrase(1 + Math.floor(random() * 4)),
  );
  cases.push([phrase(1 + Math.floor(random() * 8)), terms]);
}

describe("wrap layout matches Palmyra", () => {
  for (const [i, [brand, terms]] of cases.entries()) {
    it(`${i}: ${brand}`, () => {
      for (const preferWrap of [false, true]) {
        const widths: Array<number | null> = [null];
        for (let px = 60; px <= 1400; px += 7) widths.push(px);
        for (const width of widths) {
          const expected = palmyraLayout(brand, terms, width, preferWrap);
          const actual = flappyLines(brand, terms, width, preferWrap);
          terms.forEach((_, term) => {
            expect(
              actual[term],
              `${brand} | width ${width} | preferWrap ${preferWrap} | term ${term}`,
            ).toEqual(palmyraLines(expected, term));
          });
        }
      }
    });
  }
});
