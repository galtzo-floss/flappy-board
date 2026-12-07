/** One line on the board: a label on the left and a value on the right. */
export interface BoardRow {
  label: string;
  value: string | number;
  /** Optional link target for the whole row. */
  href?: string;
}

/** A named set of rows the viewer can switch to, such as "Top 10 New". */
export interface BoardGroup {
  id: string;
  label: string;
  rows: BoardRow[];
}

export type BoardVariant = "full" | "compact";

export type PauseReason =
  "user" | "hover" | "focus" | "hidden" | "reduced-motion";
