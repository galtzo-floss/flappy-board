import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { flushSync } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import FlappyBoard from "./FlappyBoard.svelte";

const groups = [
  {
    id: "top",
    label: "Top",
    rows: [
      {
        label: "oauth2",
        value: 100,
        href: "https://github.com/ruby-oauth/oauth2",
      },
      { label: "os", value: 90 },
      { label: "resque", value: 80 },
    ],
  },
  { id: "new", label: "New", rows: [{ label: "nomono", value: 7 }] },
];

const srText = (container: HTMLElement) =>
  [...container.querySelectorAll(".flappy-sr")].map((n) => n.textContent);

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("FlappyBoard", () => {
  it("renders the first page as linked, readable HTML", () => {
    const { container } = render(FlappyBoard, {
      props: { groups, rowsPerPage: 2 },
    });
    expect(srText(container)).toEqual(["oauth2: 100", "os: 90"]);
    const link = container.querySelector("a.flappy-row");
    expect(link?.getAttribute("href")).toBe(
      "https://github.com/ruby-oauth/oauth2",
    );
    expect(
      container.querySelector(".flappy-glyphs")?.getAttribute("aria-hidden"),
    ).toBe("true");
  });

  it("keeps a fixed number of row slots", () => {
    const { container, getByRole } = render(FlappyBoard, {
      props: { groups, rowsPerPage: 2 },
    });
    fireEvent.click(getByRole("button", { name: "New" }));
    flushSync();
    expect(container.querySelectorAll(".flappy-row")).toHaveLength(2);
    expect(srText(container)).toEqual(["nomono: 7"]);
  });

  it("advances with the Next button and reports it", async () => {
    const onadvance = vi.fn();
    const { container, getByRole } = render(FlappyBoard, {
      props: { groups, rowsPerPage: 2, onadvance },
    });
    await fireEvent.click(getByRole("button", { name: "Next" }));
    expect(srText(container)).toEqual(["resque: 80"]);
    expect(onadvance).toHaveBeenCalledWith({
      group: "top",
      page: 1,
      pageCount: 2,
    });
  });

  it("toggles pause and reports it", async () => {
    const onpausechange = vi.fn();
    const { getByRole } = render(FlappyBoard, {
      props: { groups, rowsPerPage: 2, onpausechange },
    });
    const button = getByRole("button", { name: "Pause" });
    await fireEvent.click(button);
    expect(button.textContent).toBe("Play");
    expect(button.getAttribute("aria-pressed")).toBe("true");
    expect(onpausechange).toHaveBeenLastCalledWith(
      expect.objectContaining({ paused: true }),
    );
  });

  it("rotates automatically once mounted", () => {
    const { container } = render(FlappyBoard, {
      props: { groups, rowsPerPage: 2, interval: 1000 },
    });
    vi.advanceTimersByTime(1000);
    flushSync();
    expect(srText(container)).toEqual(["resque: 80"]);
  });

  it("does not rotate while paused by prop", () => {
    const { container } = render(FlappyBoard, {
      props: { groups, rowsPerPage: 2, interval: 1000, paused: true },
    });
    vi.advanceTimersByTime(5000);
    flushSync();
    expect(srText(container)).toEqual(["oauth2: 100", "os: 90"]);
  });

  it("pauses on hover", async () => {
    const { container } = render(FlappyBoard, {
      props: { groups, rowsPerPage: 2, interval: 1000 },
    });
    await fireEvent.mouseEnter(container.querySelector("section")!);
    vi.advanceTimersByTime(5000);
    flushSync();
    expect(srText(container)).toEqual(["oauth2: 100", "os: 90"]);
  });

  it("selects a group from the prop and reports button changes", async () => {
    const ongroupchange = vi.fn();
    const { container, getByRole } = render(FlappyBoard, {
      props: { groups, group: "new", ongroupchange },
    });
    expect(srText(container)).toEqual(["nomono: 7"]);
    await fireEvent.click(getByRole("button", { name: "Top" }));
    expect(ongroupchange).toHaveBeenCalledWith({ group: "top" });
    expect(
      getByRole("button", { name: "Top" }).getAttribute("aria-pressed"),
    ).toBe("true");
  });

  it("hides controls in the compact variant", () => {
    const { queryByRole, container } = render(FlappyBoard, {
      props: { groups, variant: "compact" },
    });
    expect(queryByRole("button")).toBeNull();
    expect(container.querySelectorAll(".flappy-row")).toHaveLength(1);
  });

  it("marks label, spacer, and value cells for theming", () => {
    const { container } = render(FlappyBoard, {
      props: { rows: [{ label: "ab", value: "c" }], rowsPerPage: 1 },
    });
    const kinds = [...container.querySelectorAll(".flappy-cell")].map(
      (c) => c.classList[1],
    );
    expect(kinds).toEqual([
      "flappy-label",
      "flappy-label",
      "flappy-spacer",
      "flappy-value",
    ]);
  });

  it("stacks when asked, like Palmyra's brand over term", () => {
    const { container } = render(FlappyBoard, {
      props: {
        rows: [{ label: "Palmyra", value: "Statistics" }],
        layout: "stacked",
        valueAlign: "start",
        rowsPerPage: 1,
      },
    });
    expect(container.querySelectorAll(".flappy-line")).toHaveLength(2);
    expect(container.querySelector("section")?.classList).toContain(
      "flappy-stacked",
    );
  });

  it("exposes full numbers to assistive tech", () => {
    const { container } = render(FlappyBoard, {
      props: { rows: [{ label: "downloads", value: 1234567 }] },
    });
    expect(srText(container)).toEqual(["downloads: 1,234,567"]);
    expect(container.querySelector(".flappy-row")?.hasAttribute("title")).toBe(
      false,
    );
  });

  it("adds a title with the full text when cut short", () => {
    const { container } = render(FlappyBoard, {
      props: {
        rows: [{ label: "flag_shih_tzu", value: 1234567 }],
        labelWidth: 6,
        valueWidth: 4,
      },
    });
    expect(container.querySelector(".flappy-row")?.getAttribute("title")).toBe(
      "flag_shih_tzu: 1,234,567",
    );
    expect(srText(container)).toEqual(["flag_shih_tzu: 1,234,567"]);
  });
});
