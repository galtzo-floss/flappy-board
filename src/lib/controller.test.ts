import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BoardController, normalizeGroups } from "./controller.js";
import type { BoardGroup } from "./types.js";

const row = (n: number) => ({ label: `gem${n}`, value: n });
const groups: BoardGroup[] = [
  { id: "top", label: "Top 24", rows: [1, 2, 3, 4, 5].map(row) },
  { id: "new", label: "Top 10 New", rows: [6, 7].map(row) },
];

let board: BoardController;

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  board?.destroy();
  vi.useRealTimers();
});

describe("rotation", () => {
  it("advances a page every interval and wraps", () => {
    board = new BoardController({ groups, interval: 1000, rowsPerPage: 2 });
    expect(board.pageCount).toBe(3);
    expect(board.visibleRows).toEqual([row(1), row(2)]);
    vi.advanceTimersByTime(1000);
    expect(board.state.page).toBe(1);
    vi.advanceTimersByTime(1000);
    expect(board.visibleRows).toEqual([row(5), undefined]);
    vi.advanceTimersByTime(1000);
    expect(board.state.page).toBe(0);
  });

  it("tracks the previous page for flap diffs", () => {
    board = new BoardController({ groups, interval: 1000, rowsPerPage: 2 });
    vi.advanceTimersByTime(1000);
    expect(board.previousRows).toEqual([row(1), row(2)]);
    expect(board.state.cycle).toBe(1);
  });

  it("does not rotate a single page", () => {
    board = new BoardController({ groups, interval: 1000, rowsPerPage: 5 });
    const advance = vi.fn();
    board.on("advance", advance);
    vi.advanceTimersByTime(5000);
    expect(advance).not.toHaveBeenCalled();
  });

  it("does not rotate when the interval is 0", () => {
    board = new BoardController({ groups, interval: 0 });
    vi.advanceTimersByTime(60_000);
    expect(board.state.page).toBe(0);
  });

  it("emits advance events", () => {
    board = new BoardController({ groups, interval: 1000 });
    const advance = vi.fn();
    board.on("advance", advance);
    vi.advanceTimersByTime(1000);
    expect(advance).toHaveBeenCalledWith({
      group: "top",
      page: 1,
      pageCount: 5,
    });
  });

  it("stops after destroy", () => {
    board = new BoardController({ groups, interval: 1000 });
    board.destroy();
    vi.advanceTimersByTime(5000);
    expect(board.state.page).toBe(0);
  });
});

describe("pause", () => {
  it("stops and resumes rotation", () => {
    board = new BoardController({ groups, interval: 1000 });
    board.pause();
    vi.advanceTimersByTime(5000);
    expect(board.state.page).toBe(0);
    board.resume();
    vi.advanceTimersByTime(1000);
    expect(board.state.page).toBe(1);
  });

  it("stacks reasons so hover ending keeps a user pause", () => {
    board = new BoardController({ groups, interval: 1000 });
    board.pause("user");
    board.pause("hover");
    board.resume("hover");
    vi.advanceTimersByTime(5000);
    expect(board.state.paused).toBe(true);
    expect(board.state.page).toBe(0);
  });

  it("emits pausechange only when the paused flag flips", () => {
    board = new BoardController({ groups, interval: 1000 });
    const change = vi.fn();
    board.on("pausechange", change);
    board.pause("hover");
    board.pause("focus");
    board.resume("hover");
    board.resume("focus");
    expect(change.mock.calls).toEqual([
      [{ paused: true, reasons: ["hover"] }],
      [{ paused: false, reasons: [] }],
    ]);
  });

  it("can start paused", () => {
    board = new BoardController({ groups, interval: 1000, paused: ["user"] });
    vi.advanceTimersByTime(5000);
    expect(board.state.page).toBe(0);
  });

  it("restarts the full interval after resuming", () => {
    board = new BoardController({ groups, interval: 1000 });
    vi.advanceTimersByTime(900);
    board.pause();
    board.resume();
    vi.advanceTimersByTime(900);
    expect(board.state.page).toBe(0);
    vi.advanceTimersByTime(100);
    expect(board.state.page).toBe(1);
  });
});

describe("next and previous", () => {
  it("advance manually while paused", () => {
    board = new BoardController({ groups, interval: 1000, paused: ["user"] });
    board.next();
    expect(board.state.page).toBe(1);
    board.previous();
    board.previous();
    expect(board.state.page).toBe(4);
  });

  it("restart the timer so pages are not skipped", () => {
    board = new BoardController({ groups, interval: 1000 });
    vi.advanceTimersByTime(900);
    board.next();
    vi.advanceTimersByTime(900);
    expect(board.state.page).toBe(1);
    vi.advanceTimersByTime(100);
    expect(board.state.page).toBe(2);
  });
});

describe("groups", () => {
  it("starts on the requested group", () => {
    board = new BoardController({ groups, group: "new" });
    expect(board.group?.id).toBe("new");
  });

  it("falls back to the first group for unknown ids", () => {
    board = new BoardController({ groups, group: "nope" });
    expect(board.group?.id).toBe("top");
  });

  it("switches group, resets the page, and emits", () => {
    board = new BoardController({ groups, interval: 1000 });
    const change = vi.fn();
    board.on("groupchange", change);
    board.next();
    board.selectGroup("new");
    expect(board.state.page).toBe(0);
    expect(board.visibleRows).toEqual([row(6)]);
    expect(board.previousRows).toEqual([row(2)]);
    expect(change).toHaveBeenCalledWith({ group: "new" });
  });

  it("ignores unknown or current groups", () => {
    board = new BoardController({ groups });
    const change = vi.fn();
    board.on("groupchange", change);
    board.selectGroup("top");
    board.selectGroup("nope");
    expect(change).not.toHaveBeenCalled();
  });

  it("keeps the selected group when data is replaced", () => {
    board = new BoardController({ groups, group: "new" });
    board.update({ groups: [...groups] });
    expect(board.group?.id).toBe("new");
  });

  it("resets an out-of-range page when rowsPerPage grows", () => {
    board = new BoardController({ groups, rowsPerPage: 1 });
    board.next();
    board.next();
    board.next();
    board.update({ rowsPerPage: 5 });
    expect(board.state.page).toBe(0);
  });

  it("wraps bare rows in a default group", () => {
    expect(normalizeGroups([row(1)], undefined)).toEqual([
      { id: "default", label: "", rows: [row(1)] },
    ]);
    expect(normalizeGroups([row(1)], groups)).toEqual(groups);
  });
});
