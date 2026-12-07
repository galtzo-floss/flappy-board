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
}

/** Split text into display characters, keeping emoji and surrogate pairs whole. */
export function toCharacters(value: string | number): string[] {
  return Array.from(String(value));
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
    chars = width === 1 ? [ELLIPSIS] : [...chars.slice(0, width - 1), ELLIPSIS];
  }
  const pad = Array.from({ length: width - chars.length }, () => " ");
  return align === "end" ? [...pad, ...chars] : [...chars, ...pad];
}

function longest(values: Array<string | number>): number {
  return values.reduce<number>(
    (max, value) => Math.max(max, toCharacters(value).length),
    0,
  );
}

/**
 * Choose cell widths for every row the board might show, so the board never
 * changes size while it rotates or switches groups.
 *
 * Label and value share a line when they fit in `maxColumns`. Otherwise the
 * value moves under the label. Text that still does not fit is truncated.
 */
export function computeBoardLayout(
  rows: readonly BoardRow[],
  options: LayoutOptions = {},
): BoardLayout {
  const spacer = Math.max(options.spacer ?? 1, 0);
  const naturalLabel = options.labelWidth ?? longest(rows.map((r) => r.label));
  const naturalValue = options.valueWidth ?? longest(rows.map((r) => r.value));
  const max =
    options.maxColumns == null ? Infinity : Math.max(options.maxColumns, 1);
  const gap = naturalLabel > 0 && naturalValue > 0 ? spacer : 0;
  const inline = naturalLabel + gap + naturalValue;

  if (inline <= max) {
    return {
      columns: inline,
      labelWidth: naturalLabel,
      valueWidth: naturalValue,
      spacer: gap,
      stacked: false,
    };
  }

  // Too wide: give each field its own line, then truncate whatever still overflows.
  const columns = Math.min(Math.max(naturalLabel, naturalValue), max);
  return {
    columns,
    labelWidth: columns,
    valueWidth: columns,
    spacer: 0,
    stacked: true,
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
  const value = row?.value ?? "";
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
