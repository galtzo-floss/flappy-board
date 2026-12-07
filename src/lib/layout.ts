import type { BoardRow } from "./types.js";

/** Rendered when a field is cut short. */
export const ELLIPSIS = "…";

export interface LayoutOptions {
  /** Most cells that fit across. Omit for unlimited. */
  maxColumns?: number | null;
  /** Fixed label width in cells. Defaults to the longest label. */
  labelWidth?: number;
  /** Fixed value width in cells. Defaults to the longest value. */
  valueWidth?: number;
  /** Blank cells between label and value when inline. */
  spacer?: number;
  /**
   * `auto` stacks the value under the label only when one line is too narrow.
   * `inline` never stacks; it truncates the label instead.
   * `stacked` always puts the value under the label.
   */
  arrangement?: "auto" | "inline" | "stacked";
  /** Locale for numeric values. Fixed by default so server and client agree. */
  locale?: string;
  /**
   * What a stacked label does when it is wider than the board.
   * `truncate` cuts it with an ellipsis. `wrap` continues it on the next
   * line, sharing the value's line when there is room. Default `truncate`.
   */
  labelOverflow?: "truncate" | "wrap";
  /**
   * With `labelOverflow: "wrap"`, wrap a long label to balance two lines even
   * when one line would fit.
   */
  preferWrap?: boolean;
  /** Uppercase text before splitting it into cells. Default `true`. */
  uppercase?: boolean;
}

export interface BoardLayout {
  /** Cells per line. */
  columns: number;
  /** Cells reserved for the label. */
  labelWidth: number;
  /** Cells reserved for the value. */
  valueWidth: number;
  /** Blank cells between label and value (0 when stacked). */
  spacer: number;
  /** Label and value sit on separate lines when they cannot share one. */
  stacked: boolean;
  /** Numeric values use short forms such as 3.7M. */
  compactNumbers: boolean;
  locale: string;
  /**
   * How a long label wraps when stacked: `none` (it fits or is truncated),
   * `flow` (the rest of the label shares the value's line), or `lines` (the
   * rest gets its own line, above the value).
   */
  wrap: "none" | "flow" | "lines";
  /** Lines per row, the same for every row. */
  linesPerRow: number;
  /** Leading spaces are dropped from values (in `flow`, as Palmyra did). */
  trimValues: boolean;
  uppercase: boolean;
}

export type CellKind = "label" | "spacer" | "value";

export const DEFAULT_LOCALE = "en-US";

/** Text as the board shows it: uppercased unless turned off. */
export function boardText(
  value: string,
  layout: Pick<BoardLayout, "uppercase" | "locale">,
): string {
  return layout.uppercase ? value.toLocaleUpperCase(layout.locale) : value;
}

/** Split text into display characters, keeping emoji and surrogate pairs whole. */
export function toCharacters(value: string | number): string[] {
  return Array.from(String(value));
}

/**
 * Text for a value. Numbers get digit grouping (1,234,567), or a short form
 * (1.2M) when `compact` is set. Strings pass through unchanged.
 */
export function formatValue(
  value: string | number,
  compact = false,
  locale: string = DEFAULT_LOCALE,
): string {
  if (typeof value !== "number") return value;
  return new Intl.NumberFormat(
    locale,
    compact ? { notation: "compact", maximumFractionDigits: 1 } : {},
  ).format(value);
}

/**
 * Fit text into exactly `width` cells: pad with spaces, or cut it short and
 * end with an ellipsis so the cut is visible.
 */
export function fitCells(
  value: string | number,
  width: number,
  align: "start" | "end" = "start",
): string[] {
  if (width <= 0) return [];
  let chars = toCharacters(value);
  if (chars.length > width) {
    const kept = chars.slice(0, width - 1);
    // Drop spaces before the ellipsis: "oauth2…", not "oauth2 …".
    while (kept.at(-1) === " ") kept.pop();
    chars = [...kept, ELLIPSIS];
  }
  const pad = Array.from({ length: width - chars.length }, () => " ");
  return align === "end" ? [...pad, ...chars] : [...chars, ...pad];
}

function longest(values: string[]): number {
  return values.reduce(
    (max, value) => Math.max(max, toCharacters(value).length),
    0,
  );
}

/**
 * Choose cell widths for every row the board might show, so the board never
 * changes size while it rotates or switches groups.
 *
 * Tries, in order, until something fits in `maxColumns`:
 * 1. label and value on one line;
 * 2. the same, with numbers shortened (1,234,567 -> 1.2M);
 * 3. value under label, then with numbers shortened;
 * 4. value under label, truncated with an ellipsis.
 */
export function computeBoardLayout(
  rows: readonly BoardRow[],
  options: LayoutOptions = {},
): BoardLayout {
  const locale = options.locale ?? DEFAULT_LOCALE;
  const uppercase = options.uppercase ?? true;
  const text = (value: string) =>
    uppercase ? value.toLocaleUpperCase(locale) : value;
  const base = {
    locale,
    uppercase,
    wrap: "none",
    linesPerRow: 1,
    trimValues: false,
  } as const;
  const spacer = Math.max(options.spacer ?? 1, 0);
  const max =
    options.maxColumns == null ? Infinity : Math.max(options.maxColumns, 1);
  const labelWidth =
    options.labelWidth ?? longest(rows.map((r) => text(r.label)));
  const hasNumbers = rows.some((r) => typeof r.value === "number");
  const modes = hasNumbers ? [false, true] : [false];
  const valueWidthFor = (compact: boolean) =>
    options.valueWidth ??
    longest(rows.map((r) => text(formatValue(r.value, compact, locale))));
  const wrap = options.labelOverflow === "wrap";
  const tryInline =
    options.arrangement !== "stacked" && !(wrap && options.preferWrap);

  for (const compactNumbers of tryInline ? modes : []) {
    const valueWidth = valueWidthFor(compactNumbers);
    const gap = labelWidth > 0 && valueWidth > 0 ? spacer : 0;
    const columns = labelWidth + gap + valueWidth;
    if (columns <= max) {
      return {
        ...base,
        columns,
        labelWidth,
        valueWidth,
        spacer: gap,
        stacked: false,
        compactNumbers,
      };
    }
  }

  if (options.arrangement === "inline") {
    // Keep one line: shorten numbers, then give the label what is left.
    const compactNumbers = hasNumbers;
    const valueWidth = Math.min(valueWidthFor(compactNumbers), max);
    const gap = valueWidth > 0 && valueWidth < max ? spacer : 0;
    const room = Math.max(max - gap - valueWidth, 0);
    const label = Math.min(labelWidth, room);
    return {
      ...base,
      columns: label + (label > 0 ? gap : 0) + valueWidth,
      labelWidth: label,
      valueWidth,
      spacer: label > 0 ? gap : 0,
      stacked: false,
      compactNumbers,
    };
  }

  if (wrap) {
    return {
      ...base,
      ...wrapLayout(
        labelWidth,
        rows.map((r) => text(formatValue(r.value, false, locale))),
        max,
        options.preferWrap ?? false,
      ),
    };
  }

  // Too wide: give each field its own line, then truncate whatever still overflows.
  let compactNumbers = hasNumbers;
  let natural = Math.max(labelWidth, valueWidthFor(true));
  if (Math.max(labelWidth, valueWidthFor(false)) <= max) {
    compactNumbers = false;
    natural = Math.max(labelWidth, valueWidthFor(false));
  }
  const columns = Math.min(natural, max);
  return {
    ...base,
    columns,
    labelWidth: columns,
    valueWidth: columns,
    spacer: 0,
    stacked: true,
    compactNumbers,
    linesPerRow: 2,
  };
}

function trimStart(value: string): string {
  return value.replace(/^ +/, "");
}

/**
 * Stacked layouts that wrap the label instead of cutting it. Ported from
 * Palmyra's split-flap board, where the label is a brand name and the values
 * rotate beneath it.
 *
 * - plain: label and value each get a line as wide as the longer of them.
 * - flow: narrower; the rest of the label continues on the value's line,
 *   then a blank cell, then the value.
 * - lines: narrower still; the label takes two lines and the value a third.
 *
 * Picks the first that fits `max` columns, in that order (skipping plain
 * with `preferWrap`). Before the width is known, it uses plain, or with
 * `preferWrap` the narrower wrapped layout.
 */
function wrapLayout(
  label: number,
  values: string[],
  max: number,
  preferWrap: boolean,
): Omit<BoardLayout, "locale" | "uppercase"> {
  const rawValue = longest(values);
  const common = { spacer: 0, stacked: true, compactNumbers: false };

  const plainColumns = Math.max(label, rawValue);
  const plain = {
    ...common,
    columns: plainColumns,
    labelWidth: plainColumns,
    valueWidth: plainColumns,
    wrap: "none" as const,
    linesPerRow: 2,
    trimValues: false,
  };

  // Balance label and value over two lines; one blank cell separates them.
  const unspaced = Math.max(rawValue, Math.ceil((label + rawValue) / 2));
  const mightFlow = label > unspaced;
  const trimmed = mightFlow ? longest(values.map(trimStart)) : rawValue;
  const balanced = Math.max(
    trimmed,
    Math.ceil((label + trimmed + (mightFlow ? 1 : 0)) / 2),
  );
  const flowColumns = Math.max(trimmed, Math.min(label, balanced));
  const flowSpill = Math.max(label - flowColumns, 0);
  const flow = {
    ...common,
    columns: flowColumns,
    labelWidth: flowColumns,
    valueWidth: Math.max(flowColumns - flowSpill - (flowSpill > 0 ? 1 : 0), 0),
    wrap: "flow" as const,
    linesPerRow: 2,
    trimValues: mightFlow,
  };

  const linesColumns = Math.max(rawValue, Math.ceil(label / 2));
  const lines = {
    ...common,
    columns: linesColumns,
    labelWidth: linesColumns,
    valueWidth: linesColumns,
    wrap: "lines" as const,
    linesPerRow: label > linesColumns ? 3 : 2,
    trimValues: false,
  };

  if (max === Infinity) {
    if (!preferWrap) return plain;
    return lines.columns < flow.columns ? lines : flow;
  }
  if (!preferWrap && plain.columns <= max) return plain;
  if (flow.columns <= max) return flow;
  return lines;
}

export interface CellMetrics {
  /** Width of one cell in px. */
  cell: number;
  /** Gap between cells in px. */
  gap: number;
  /** Horizontal padding and borders around the board in px. */
  padding: number;
}

/** Default metrics, matching the default skin at a 16px root font size. */
export const DEFAULT_METRICS: CellMetrics = {
  cell: 1.3 * 16,
  gap: 0.18 * 16,
  padding: 18,
};

/** Board width in px for a given number of columns. */
export function boardWidthFor(
  columns: number,
  metrics: CellMetrics = DEFAULT_METRICS,
): number {
  return (
    columns * metrics.cell +
    Math.max(columns - 1, 0) * metrics.gap +
    metrics.padding
  );
}

/** Most columns that fit in `width` px. Always at least 1. */
export function columnsForWidth(
  width: number,
  metrics: CellMetrics = DEFAULT_METRICS,
): number {
  const usable = width - metrics.padding + metrics.gap;
  // The epsilon absorbs float error from fractional px measurements.
  const columns = Math.floor(usable / (metrics.cell + metrics.gap) + 1e-6);
  return Math.max(columns, 1);
}

/** Text for a row's value under this layout, before uppercasing. */
export function valueText(
  row: BoardRow | undefined,
  layout: BoardLayout,
): string {
  return row
    ? formatValue(row.value, layout.compactNumbers, layout.locale)
    : "";
}

export interface RowCells {
  /** Characters, one array per line. */
  lines: string[][];
  /** What each cell belongs to, for styling. */
  kinds: CellKind[][];
  /**
   * Flap order for each cell. On stacked lines, value cells count from the
   * start of the value, so wrapped label text before it adds no delay.
   */
  order: number[][];
}

function pad(chars: string[], width: number): string[] {
  return [
    ...chars,
    ...Array.from({ length: Math.max(width - chars.length, 0) }, () => " "),
  ];
}

/**
 * The cells for one board row. An empty slot renders as blank cells with the
 * same shape, so the board's height stays fixed.
 */
export function rowCells(
  row: BoardRow | undefined,
  layout: BoardLayout,
  valueAlign: "start" | "end" = "end",
): RowCells {
  const label = boardText(row?.label ?? "", layout);
  let value = boardText(valueText(row, layout), layout);
  if (layout.trimValues) value = trimStart(value);
  const width = layout.columns;
  const lines: string[][] = [];
  const kinds: CellKind[][] = [];
  const add = (chars: string[], kind: (i: number) => CellKind) => {
    lines.push(chars);
    kinds.push(chars.map((_, i) => kind(i)));
  };

  if (!layout.stacked) {
    add(
      [
        ...fitCells(label, layout.labelWidth),
        ...fitCells("", layout.spacer),
        ...fitCells(value, layout.valueWidth, valueAlign),
      ],
      (i) =>
        i < layout.labelWidth
          ? "label"
          : i < layout.labelWidth + layout.spacer
            ? "spacer"
            : "value",
    );
  } else if (layout.wrap === "flow") {
    const chars = toCharacters(label);
    const spill = chars.slice(width);
    add(pad(chars.slice(0, width), width), () => "label");
    if (spill.length > 0) {
      const room = Math.max(width - spill.length - 1, 0);
      add([...spill, " ", ...fitCells(value, room, valueAlign)], (i) =>
        i < spill.length ? "label" : i === spill.length ? "spacer" : "value",
      );
    } else {
      add(fitCells(value, width, valueAlign), () => "value");
    }
  } else if (layout.wrap === "lines") {
    const chars = toCharacters(label);
    add(pad(chars.slice(0, width), width), () => "label");
    if (layout.linesPerRow === 3) {
      add(pad(chars.slice(width, width * 2), width), () => "label");
    }
    add(fitCells(value, width, valueAlign), () => "value");
  } else {
    add(fitCells(label, width), () => "label");
    add(fitCells(value, width, valueAlign), () => "value");
  }

  const order = kinds.map((line) => {
    const start = layout.stacked ? Math.max(line.indexOf("value"), 0) : 0;
    return line.map((kind, i) => (kind === "value" ? i - start : i));
  });
  return { lines, kinds, order };
}

/** The character cells for one board row: one line inline, more when stacked. */
export function rowLines(
  row: BoardRow | undefined,
  layout: BoardLayout,
  valueAlign: "start" | "end" = "end",
): string[][] {
  return rowCells(row, layout, valueAlign).lines;
}

/**
 * Whether each cell on a line belongs to the label, the spacer, or the value.
 * When labels wrap, kinds vary by row: use `rowCells` instead.
 */
export function lineKinds(layout: BoardLayout, lineIndex: number): CellKind[] {
  return (
    rowCells({ label: "", value: "" }, layout).kinds[lineIndex] ??
    Array.from({ length: layout.columns }, () => "value")
  );
}

/** True when the row's label or value does not show in full. */
export function isTruncated(
  row: BoardRow | undefined,
  layout: BoardLayout,
): boolean {
  if (!row) return false;
  if (valueText(row, layout) !== formatValue(row.value, false, layout.locale)) {
    return true;
  }
  const shown = rowCells(row, layout).lines.flat().join("");
  const full = boardText(row.label + valueText(row, layout), layout);
  return shown.includes(ELLIPSIS) && !full.includes(ELLIPSIS);
}
