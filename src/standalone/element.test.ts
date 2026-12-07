import { flushSync } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { define, FlappyBoardElement } from "./element.svelte.js";

define();

const rows = [
  { label: "os", value: "493.5M", href: "https://github.com/rdp/os" },
  { label: "oauth2", value: "290M" },
  { label: "oauth", value: "176.2M" },
];
const groups = [
  { id: "top", label: "Top 24", rows },
  {
    id: "new",
    label: "Top 10 New",
    rows: [{ label: "nomono", value: "41.4K" }],
  },
];

function board(html: string): FlappyBoardElement {
  document.body.innerHTML = html;
  flushSync();
  return document.querySelector("flappy-board")!;
}

const shown = (el: FlappyBoardElement) =>
  [...el.shadowRoot!.querySelectorAll(".flappy-row .flappy-sr")].map(
    (n) => n.textContent,
  );

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  document.body.innerHTML = "";
  vi.useRealTimers();
});

describe("<flappy-board>", () => {
  it("registers once", () => {
    define();
    expect(customElements.get("flappy-board")).toBe(FlappyBoardElement);
  });

  it("reads rows from a JSON script child", () => {
    const el = board(`<flappy-board rows-per-page="2">
      <script type="application/json">${JSON.stringify(rows)}</script>
    </flappy-board>`);
    expect(shown(el)).toEqual(["os: 493.5M", "oauth2: 290M"]);
    expect(el.shadowRoot!.querySelector("a")?.getAttribute("href")).toBe(
      "https://github.com/rdp/os",
    );
  });

  it("reads groups from a JSON script child", () => {
    const el = board(`<flappy-board group="new">
      <script type="application/json">${JSON.stringify({ groups })}</script>
    </flappy-board>`);
    expect(shown(el)).toEqual(["nomono: 41.4K"]);
  });

  it("reads rows from an attribute and reacts to changes", () => {
    const el = board(`<flappy-board variant="compact"></flappy-board>`);
    el.setAttribute("rows", JSON.stringify(rows));
    flushSync();
    expect(shown(el)).toEqual(["os: 493.5M"]);
    expect(el.shadowRoot!.querySelector("section")?.className).toContain(
      "flappy-compact",
    );
  });

  it("prefers the rows property", () => {
    const el = board(
      `<flappy-board rows='${JSON.stringify(rows)}'></flappy-board>`,
    );
    el.rows = [{ label: "resque", value: "56.4M" }];
    flushSync();
    expect(shown(el)).toEqual(["resque: 56.4M"]);
  });

  it("rotates on its interval", () => {
    const el = board(
      `<flappy-board variant="compact" interval="1000" rows='${JSON.stringify(rows)}'></flappy-board>`,
    );
    vi.advanceTimersByTime(1000);
    flushSync();
    expect(shown(el)).toEqual(["oauth2: 290M"]);
  });

  it("exposes methods and dispatches DOM events", () => {
    const el = board(`<flappy-board rows-per-page="1">
      <script type="application/json">${JSON.stringify({ groups })}</script>
    </flappy-board>`);
    const events: string[] = [];
    for (const type of ["advance", "groupchange", "pausechange"]) {
      document.body.addEventListener(type, (e) =>
        events.push(`${type}:${JSON.stringify((e as CustomEvent).detail)}`),
      );
    }
    el.next();
    flushSync();
    expect(shown(el)).toEqual(["oauth2: 290M"]);
    el.selectGroup("new");
    flushSync();
    expect(el.group).toBe("new");
    el.pause();
    flushSync();
    expect(el.paused).toBe(true);
    expect(events).toEqual([
      'advance:{"group":"top","page":1,"pageCount":3}',
      'groupchange:{"group":"new"}',
      'pausechange:{"paused":true,"reasons":["user"]}',
    ]);
  });

  it("parses typed attributes", () => {
    const el = board(
      `<flappy-board controls="false" label="Gem downloads" rows='${JSON.stringify(rows)}'></flappy-board>`,
    );
    const root = el.shadowRoot!;
    expect(root.querySelector("button")).toBeNull();
    expect(root.querySelector("section")?.getAttribute("aria-label")).toBe(
      "Gem downloads",
    );
  });

  it("ignores invalid JSON", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const el = board(`<flappy-board rows="not json"></flappy-board>`);
    expect(shown(el)).toEqual([]);
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  it("survives being moved and unmounts when removed", async () => {
    const el = board(
      `<flappy-board rows='${JSON.stringify(rows)}'></flappy-board>`,
    );
    const section = el.shadowRoot!.querySelector("section");
    document.body.prepend(document.createElement("div"));
    document.body.append(el);
    await Promise.resolve();
    expect(el.shadowRoot!.querySelector("section")).toBe(section);
    el.remove();
    await Promise.resolve();
    flushSync();
    expect(el.shadowRoot!.querySelector("section")).toBeNull();
  });

  it("forces reduced motion from the attribute", () => {
    const el = board(
      `<flappy-board reduced-motion interval="1000" variant="compact" rows='${JSON.stringify(rows)}'></flappy-board>`,
    );
    expect(el.shadowRoot!.querySelector("section")?.classList).toContain(
      "flappy-reduced-motion",
    );
    vi.advanceTimersByTime(5000);
    flushSync();
    expect(shown(el)).toEqual(["os: 493.5M"]);
  });
});
