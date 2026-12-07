export { default as FlappyBoard } from "./FlappyBoard.svelte";
export {
  BoardController,
  normalizeGroups,
  pageCountFor,
} from "./controller.js";
export type {
  BoardEvents,
  BoardState,
  ControllerOptions,
} from "./controller.js";
export {
  boardWidthFor,
  columnsForWidth,
  computeBoardLayout,
  DEFAULT_METRICS,
  ELLIPSIS,
  fitCells,
  rowCells,
  rowLines,
  boardText,
  toCharacters,
} from "./layout.js";
export type {
  BoardLayout,
  CellKind,
  CellMetrics,
  LayoutOptions,
  RowCells,
} from "./layout.js";
export type {
  BoardGroup,
  BoardRow,
  BoardVariant,
  PauseReason,
} from "./types.js";
