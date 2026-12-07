import type { BoardGroup, BoardRow, PauseReason } from "./types.js";

export interface ControllerOptions {
  groups: readonly BoardGroup[];
  /** Group to show first. Defaults to the first group. */
  group?: string | undefined;
  /** Milliseconds between automatic advances. 0 or less turns rotation off. */
  interval?: number;
  /** Rows shown at once. */
  rowsPerPage?: number;
  /** Start paused for these reasons. */
  paused?: readonly PauseReason[];
}

export interface BoardState {
  groupIndex: number;
  page: number;
  previousGroupIndex: number;
  previousPage: number;
  /** Increments on every change, so views can restart animations. */
  cycle: number;
  paused: boolean;
  pauseReasons: ReadonlySet<PauseReason>;
}

export interface BoardEvents {
  advance: { group: string; page: number; pageCount: number };
  groupchange: { group: string };
  pausechange: { paused: boolean; reasons: PauseReason[] };
  change: BoardState;
}

type Listener<T> = (detail: T) => void;

/**
 * Framework-agnostic rotation state for a board: which group and page are
 * showing, and whether automatic rotation is paused.
 *
 * Pause reasons stack. Rotation runs only when no reason is active, so a
 * hover ending does not resume a board the user paused.
 */
export class BoardController {
  #groups: readonly BoardGroup[];
  #interval: number;
  #rowsPerPage: number;
  #reasons = new Set<PauseReason>();
  #timer: ReturnType<typeof setTimeout> | undefined;
  #listeners = new Map<keyof BoardEvents, Set<Listener<never>>>();
  #destroyed = false;
  #state: BoardState;

  constructor(options: ControllerOptions) {
    this.#groups = options.groups;
    this.#interval = options.interval ?? 5000;
    this.#rowsPerPage = Math.max(options.rowsPerPage ?? 1, 1);
    for (const reason of options.paused ?? []) this.#reasons.add(reason);
    const groupIndex = Math.max(this.#indexOf(options.group), 0);
    this.#state = {
      groupIndex,
      page: 0,
      previousGroupIndex: groupIndex,
      previousPage: 0,
      cycle: 0,
      paused: this.#reasons.size > 0,
      pauseReasons: new Set(this.#reasons),
    };
    this.#schedule();
  }

  get state(): BoardState {
    return this.#state;
  }

  get groups(): readonly BoardGroup[] {
    return this.#groups;
  }

  get group(): BoardGroup | undefined {
    return this.#groups[this.#state.groupIndex];
  }

  get pageCount(): number {
    return pageCountFor(this.group, this.#rowsPerPage);
  }

  get rowsPerPage(): number {
    return this.#rowsPerPage;
  }

  /** Rows on the current page, padded with `undefined` to a fixed height. */
  get visibleRows(): Array<BoardRow | undefined> {
    return this.rowsAt(this.#state.groupIndex, this.#state.page);
  }

  /** Rows on the page shown before the last change. */
  get previousRows(): Array<BoardRow | undefined> {
    return this.rowsAt(
      this.#state.previousGroupIndex,
      this.#state.previousPage,
    );
  }

  rowsAt(groupIndex: number, page: number): Array<BoardRow | undefined> {
    const rows = this.#groups[groupIndex]?.rows ?? [];
    const start = page * this.#rowsPerPage;
    return Array.from({ length: this.#rowsPerPage }, (_, i) => rows[start + i]);
  }

  /** Show the next page, wrapping to the first. Restarts the timer. */
  next(): void {
    this.#step(1);
  }

  /** Show the previous page, wrapping to the last. Restarts the timer. */
  previous(): void {
    this.#step(-1);
  }

  /** Switch to a group by id. Unknown ids are ignored. */
  selectGroup(id: string): void {
    const index = this.#indexOf(id);
    if (index < 0 || index === this.#state.groupIndex) return;
    this.#set({
      previousGroupIndex: this.#state.groupIndex,
      previousPage: this.#state.page,
      groupIndex: index,
      page: 0,
    });
    this.#emit("groupchange", { group: id });
    this.#schedule();
  }

  pause(reason: PauseReason = "user"): void {
    if (this.#reasons.has(reason)) return;
    this.#reasons.add(reason);
    this.#pauseChanged();
  }

  resume(reason: PauseReason = "user"): void {
    if (!this.#reasons.delete(reason)) return;
    this.#pauseChanged();
  }

  /** Replace the data and settings. Keeps the selected group when it still exists. */
  update(options: Partial<ControllerOptions>): void {
    const currentId = this.group?.id;
    const groupsChanged =
      options.groups !== undefined && options.groups !== this.#groups;
    if (options.groups) this.#groups = options.groups;
    if (options.interval !== undefined) this.#interval = options.interval;
    if (options.rowsPerPage !== undefined) {
      this.#rowsPerPage = Math.max(options.rowsPerPage, 1);
    }
    const wanted = options.group ?? currentId;
    const index = Math.max(this.#indexOf(wanted), 0);
    if (groupsChanged || index !== this.#state.groupIndex) {
      const groupSwitched = this.#groups[index]?.id !== currentId;
      this.#set({
        groupIndex: index,
        page: 0,
        previousGroupIndex: index,
        previousPage: 0,
      });
      if (groupSwitched && this.group) {
        this.#emit("groupchange", { group: this.group.id });
      }
    } else if (this.#state.page >= this.pageCount) {
      this.#set({ page: 0, previousPage: 0 });
    }
    this.#schedule();
  }

  on<K extends keyof BoardEvents>(
    event: K,
    listener: Listener<BoardEvents[K]>,
  ): () => void {
    let set = this.#listeners.get(event);
    if (!set) this.#listeners.set(event, (set = new Set()));
    set.add(listener as Listener<never>);
    return () => set.delete(listener as Listener<never>);
  }

  destroy(): void {
    this.#destroyed = true;
    clearTimeout(this.#timer);
    this.#listeners.clear();
  }

  #indexOf(id: string | undefined): number {
    return id === undefined ? -1 : this.#groups.findIndex((g) => g.id === id);
  }

  #step(direction: 1 | -1): void {
    const count = this.pageCount;
    if (count < 2) return;
    const page = (this.#state.page + direction + count) % count;
    this.#set({
      previousGroupIndex: this.#state.groupIndex,
      previousPage: this.#state.page,
      page,
    });
    this.#emit("advance", {
      group: this.group?.id ?? "",
      page,
      pageCount: count,
    });
    this.#schedule();
  }

  #pauseChanged(): void {
    const paused = this.#reasons.size > 0;
    const wasPaused = this.#state.paused;
    this.#state = {
      ...this.#state,
      paused,
      pauseReasons: new Set(this.#reasons),
    };
    this.#emit("change", this.#state);
    if (paused !== wasPaused) {
      this.#emit("pausechange", { paused, reasons: [...this.#reasons] });
    }
    this.#schedule();
  }

  #set(patch: Partial<BoardState>): void {
    this.#state = { ...this.#state, ...patch, cycle: this.#state.cycle + 1 };
    this.#emit("change", this.#state);
  }

  #schedule(): void {
    clearTimeout(this.#timer);
    this.#timer = undefined;
    if (
      this.#destroyed ||
      this.#state.paused ||
      this.#interval <= 0 ||
      this.pageCount < 2
    ) {
      return;
    }
    this.#timer = setTimeout(() => this.next(), this.#interval);
  }

  #emit<K extends keyof BoardEvents>(event: K, detail: BoardEvents[K]): void {
    for (const listener of this.#listeners.get(event) ?? []) {
      (listener as Listener<BoardEvents[K]>)(detail);
    }
  }
}

export function pageCountFor(
  group: BoardGroup | undefined,
  rowsPerPage: number,
): number {
  return Math.ceil((group?.rows.length ?? 0) / Math.max(rowsPerPage, 1));
}

/** Wrap bare rows in a single default group. */
export function normalizeGroups(
  rows: readonly BoardRow[] | undefined,
  groups: readonly BoardGroup[] | undefined,
): BoardGroup[] {
  if (groups && groups.length > 0) return [...groups];
  return [{ id: "default", label: "", rows: [...(rows ?? [])] }];
}
