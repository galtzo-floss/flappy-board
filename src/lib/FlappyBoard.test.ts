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
  [...container.querySelectorAll(".flappy-row .flappy-sr")].map(
    (n) => n.textContent,
  );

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
    expect(button.hasAttribute("aria-pressed")).toBe(false);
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

  it("keeps the old lower half until the new one lands, like a physical flap", () => {
    const { container } = render(FlappyBoard, {
      props: {
        rows: [
          { label: "a", value: "x" },
          { label: "b", value: "y" },
        ],
        variant: "compact",
        interval: 1000,
      },
    });
    vi.advanceTimersByTime(1000);
    flushSync();
    const cell = container.querySelector(".flappy-label.flappy-changed")!;
    const text = (selector: string) =>
      cell.querySelector(selector)?.textContent;
    // Static halves already hold the new letter; leaves cover them in order.
    expect(text(".flappy-half.flappy-top")).toBe("B");
    expect(text(".flappy-leaf-hold")).toBe("A");
    expect(text(".flappy-leaf-out")).toBe("A");
    expect(text(".flappy-leaf-in")).toBe("B");
    const order = [...cell.querySelectorAll(".flappy-leaf")].map((n) =>
      ["hold", "out", "in"].find((k) =>
        n.classList.contains(`flappy-leaf-${k}`),
      ),
    );
    expect(order).toEqual(["hold", "out", "in"]);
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
    await fireEvent.pointerEnter(container.querySelector("section")!, {
      pointerType: "mouse",
    });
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

  describe("accessibility", () => {
    it("does not pause on touch, which has no hover-out", async () => {
      const { container } = render(FlappyBoard, {
        props: { groups, rowsPerPage: 2, interval: 1000 },
      });
      await fireEvent.pointerEnter(container.querySelector("section")!, {
        pointerType: "touch",
      });
      vi.advanceTimersByTime(1000);
      flushSync();
      expect(srText(container)).toEqual(["resque: 80"]);
    });

    it("pauses while focused and resumes when focus leaves", async () => {
      const { container, getByRole } = render(FlappyBoard, {
        props: { groups, rowsPerPage: 2, interval: 1000 },
      });
      const next = getByRole("button", { name: "Next" });
      await fireEvent.focusIn(next);
      vi.advanceTimersByTime(5000);
      flushSync();
      expect(srText(container)).toEqual(["oauth2: 100", "os: 90"]);
      await fireEvent.focusOut(next, { relatedTarget: document.body });
      vi.advanceTimersByTime(1000);
      flushSync();
      expect(srText(container)).toEqual(["resque: 80"]);
    });

    it("hides empty slots and glyphs from assistive tech", async () => {
      const { container, getByRole } = render(FlappyBoard, {
        props: { groups, rowsPerPage: 2 },
      });
      await fireEvent.click(getByRole("button", { name: "Next" }));
      const slots = container.querySelectorAll("li.flappy-slot");
      expect(slots).toHaveLength(2);
      expect(slots[0]?.hasAttribute("aria-hidden")).toBe(false);
      expect(slots[1]?.getAttribute("aria-hidden")).toBe("true");
      for (const glyphs of container.querySelectorAll(".flappy-glyphs")) {
        expect(glyphs.getAttribute("aria-hidden")).toBe("true");
      }
    });

    it("points every button at the rows it controls", () => {
      const { container, getAllByRole } = render(FlappyBoard, {
        props: { groups, rowsPerPage: 2 },
      });
      const list = container.querySelector("ul.flappy-panel")!;
      expect(list.id).not.toBe("");
      for (const button of getAllByRole("button")) {
        expect(button.getAttribute("aria-controls")).toBe(list.id);
      }
    });

    it("announces manual changes but not automatic rotation", async () => {
      const { container, getByRole } = render(FlappyBoard, {
        props: { groups, rowsPerPage: 2, interval: 1000 },
      });
      const live = container.querySelector("[aria-live=polite]")!;
      vi.advanceTimersByTime(1000);
      flushSync();
      expect(live.textContent).toBe("");
      await fireEvent.click(getByRole("button", { name: "Next" }));
      expect(live.textContent).toBe("Top, page 1 of 2");
      await fireEvent.click(getByRole("button", { name: "New" }));
      expect(live.textContent).toBe("New");
    });

    it("starts static with reduced motion but still advances manually", async () => {
      const matchMedia = vi.fn(() => ({
        matches: true,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }));
      vi.stubGlobal("matchMedia", matchMedia);
      try {
        const { container, getByRole } = render(FlappyBoard, {
          props: { groups, rowsPerPage: 2, interval: 1000 },
        });
        expect(matchMedia).toHaveBeenCalledWith(
          "(prefers-reduced-motion: reduce)",
        );
        vi.advanceTimersByTime(5000);
        flushSync();
        expect(srText(container)).toEqual(["oauth2: 100", "os: 90"]);
        await fireEvent.click(getByRole("button", { name: "Next" }));
        expect(srText(container)).toEqual(["resque: 80"]);
      } finally {
        vi.unstubAllGlobals();
      }
    });

    it("pauses while off-screen", () => {
      let report: (
        entries: Array<{ isIntersecting: boolean }>,
      ) => void = () => {};
      vi.stubGlobal(
        "IntersectionObserver",
        class {
          constructor(callback: typeof report) {
            report = callback;
          }
          observe() {}
          disconnect() {}
        },
      );
      try {
        const { container } = render(FlappyBoard, {
          props: { groups, rowsPerPage: 2, interval: 1000 },
        });
        // Not reported visible yet: stays still.
        vi.advanceTimersByTime(2000);
        flushSync();
        expect(srText(container)).toEqual(["oauth2: 100", "os: 90"]);
        report([{ isIntersecting: true }]);
        vi.advanceTimersByTime(1000);
        flushSync();
        expect(srText(container)).toEqual(["resque: 80"]);
        report([{ isIntersecting: false }]);
        vi.advanceTimersByTime(5000);
        flushSync();
        expect(srText(container)).toEqual(["resque: 80"]);
      } finally {
        vi.unstubAllGlobals();
      }
    });
  });

  it("forces reduced motion with the prop", async () => {
    const { container, getByRole } = render(FlappyBoard, {
      props: { groups, rowsPerPage: 2, interval: 1000, reducedMotion: true },
    });
    expect(container.querySelector("section")?.classList).toContain(
      "flappy-reduced-motion",
    );
    vi.advanceTimersByTime(5000);
    flushSync();
    expect(srText(container)).toEqual(["oauth2: 100", "os: 90"]);
    await fireEvent.click(getByRole("button", { name: "Next" }));
    expect(srText(container)).toEqual(["resque: 80"]);
  });

  it("can force motion on despite the viewer setting", () => {
    vi.stubGlobal("matchMedia", () => ({
      matches: true,
      addEventListener() {},
      removeEventListener() {},
    }));
    try {
      const { container } = render(FlappyBoard, {
        props: { groups, rowsPerPage: 2, interval: 1000, reducedMotion: false },
      });
      vi.advanceTimersByTime(1000);
      flushSync();
      expect(srText(container)).toEqual(["resque: 80"]);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  describe("wrap and phrase", () => {
    const brandRows = ["Members", "Family"].map((value) => ({
      label: "Letter to LDS",
      value,
    }));
    const lineText = (container: HTMLElement) =>
      [...container.querySelectorAll(".flappy-line")].map((line) =>
        [...line.querySelectorAll(".flappy-top")]
          .map((c) => c.textContent)
          .join(""),
      );

    it("wraps a long label instead of cutting it", () => {
      const { container } = render(FlappyBoard, {
        props: {
          rows: brandRows,
          rowsPerPage: 1,
          layout: "stacked",
          labelOverflow: "wrap",
          preferWrap: true,
          valueAlign: "start",
        },
      });
      // Before the width is known, preferWrap picks the narrower layout:
      // the label on two lines, the value on a third (as Palmyra did).
      expect(lineText(container)).toEqual([
        "LETTER\u00A0",
        "TO\u00A0LDS\u00A0",
        "MEMBERS",
      ]);
      const kinds = [...container.querySelectorAll(".flappy-line")].map(
        (line) => line.querySelector(".flappy-cell")?.classList[1],
      );
      expect(kinds).toEqual(["flappy-label", "flappy-label", "flappy-value"]);
      expect(srText(container)).toEqual(["Letter to LDS: Members"]);
    });

    it("truncates by default instead of wrapping", () => {
      const { container } = render(FlappyBoard, {
        props: {
          rows: brandRows,
          rowsPerPage: 1,
          layout: "stacked",
          labelWidth: 6,
          valueWidth: 6,
        },
      });
      expect(lineText(container)[0]).toBe("LETTE…");
    });

    it("keeps case when uppercase is off", () => {
      const { container } = render(FlappyBoard, {
        props: { rows: [{ label: "os", value: "1" }], uppercase: false },
      });
      expect(lineText(container)[0]).toBe("os\u00A01");
    });

    it("shows whole phrases in phrase display", () => {
      const { container } = render(FlappyBoard, {
        props: {
          rows: [{ label: "رسالة", value: "العائلة" }],
          display: "phrase",
          dir: "rtl",
        },
      });
      const section = container.querySelector("section")!;
      expect(section.getAttribute("dir")).toBe("rtl");
      expect(container.querySelector(".flappy-cell")).toBeNull();
      expect(container.querySelector(".flappy-phrase-label")?.textContent).toBe(
        "رسالة",
      );
      expect(container.querySelector(".flappy-phrase-value")?.textContent).toBe(
        "العائلة",
      );
      expect(
        container.querySelector(".flappy-phrases")?.getAttribute("aria-hidden"),
      ).toBe("true");
      expect(srText(container)).toEqual(["رسالة: العائلة"]);
    });
  });
});
