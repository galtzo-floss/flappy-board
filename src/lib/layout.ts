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
}

export type CellKind = "label" | "spacer" | "value";

export const DEFAULT_LOCALE = "en-US";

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
  const spacer = Math.max(options.spacer ?? 1, 0);
  const max =
    options.maxColumns == null ? Infinity : Math.max(options.maxColumns, 1);
  const labelWidth = options.labelWidth ?? longest(rows.map((r) => r.label));
  const hasNumbers = rows.some((r) => typeof r.value === "number");
  const modes = hasNumbers ? [false, true] : [false];
  const valueWidthFor = (compact: boolean) =>
    options.valueWidth ??
    longest(rows.map((r) => formatValue(r.value, compact, locale)));

  for (const compactNumbers of options.arrangement === "stacked" ? [] : modes) {
    const valueWidth = valueWidthFor(compactNumbers);
    const gap = labelWidth > 0 && valueWidth > 0 ? spacer : 0;
    const columns = labelWidth + gap + valueWidth;
    if (columns <= max) {
      return {
        columns,
        labelWidth,
        valueWidth,
        spacer: gap,
        stacked: false,
        compactNumbers,
        locale,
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
      columns: label + (label > 0 ? gap : 0) + valueWidth,
      labelWidth: label,
      valueWidth,
      spacer: label > 0 ? gap : 0,
      stacked: false,
      compactNumbers,
      locale,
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
    columns,
    labelWidth: columns,
    valueWidth: columns,
    spacer: 0,
    stacked: true,
    compactNumbers,
    locale,
  };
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

/** Text for a row's value under this layout. */
export function valueText(
  row: BoardRow | undefined,
  layout: BoardLayout,
): string {
  return row
    ? formatValue(row.value, layout.compactNumbers, layout.locale)
    : "";
}

/**
 * The character cells for one board row, as one line (inline) or two lines
 * (stacked). An empty slot renders as blank cells so the height stays fixed.
 */
export function rowLines(
  row: BoardRow | undefined,
  layout: BoardLayout,
  valueAlign: "start" | "end" = "end",
): string[][] {
  const label = row?.label ?? "";
  const value = valueText(row, layout);
  if (layout.stacked) {
    return [
      fitCells(label, layout.columns),
      fitCells(value, layout.columns, valueAlign),
    ];
  }
  return [
    [
      ...fitCells(label, layout.labelWidth),
      ...fitCells("", layout.spacer),
      ...fitCells(value, layout.valueWidth, valueAlign),
    ],
  ];
}

/** Whether each cell on a line belongs to the label, the spacer, or the value. */
export function lineKinds(layout: BoardLayout, lineIndex: number): CellKind[] {
  if (layout.stacked) {
    return Array.from({ length: layout.columns }, () =>
      lineIndex === 0 ? "label" : "value",
    );
  }
  return Array.from({ length: layout.columns }, (_, i) =>
    i < layout.labelWidth
      ? "label"
      : i < layout.labelWidth + layout.spacer
        ? "spacer"
        : "value",
  );
}

/** True when the row's label or value does not fit in full. */
export function isTruncated(
  row: BoardRow | undefined,
  layout: BoardLayout,
): boolean {
  if (!row) return false;
  const labelRoom = layout.stacked ? layout.columns : layout.labelWidth;
  const valueRoom = layout.stacked ? layout.columns : layout.valueWidth;
  return (
    toCharacters(row.label).length > labelRoom ||
    toCharacters(valueText(row, layout)).length > valueRoom ||
    valueText(row, layout) !== formatValue(row.value, false, layout.locale)
  );
}
