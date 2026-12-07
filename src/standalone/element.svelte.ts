import { mount, unmount, type ComponentProps } from "svelte";
import FlappyBoard from "../lib/FlappyBoard.svelte";
import type { BoardGroup, BoardRow } from "../lib/types.js";

type Props = ComponentProps<typeof FlappyBoard>;
type Board = ReturnType<typeof mount<Props, Record<string, () => void>>> & {
  next(): void;
  previousPage(): void;
  pause(): void;
  resume(): void;
  selectGroup(id: string): void;
};

/** Attribute name -> how to turn its string into a prop. */
const ATTRIBUTES = {
  rows: ["rows", json],
  groups: ["groups", json],
  group: ["group", text],
  interval: ["interval", number],
  variant: ["variant", text],
  "rows-per-page": ["rowsPerPage", number],
  layout: ["layout", text],
  "label-width": ["labelWidth", number],
  "value-width": ["valueWidth", number],
  "value-align": ["valueAlign", text],
  locale: ["locale", text],
  label: ["label", text],
  controls: ["controls", boolean],
  paused: ["paused", boolean],
  "reduced-motion": ["reducedMotion", boolean],
  "label-overflow": ["labelOverflow", text],
  "prefer-wrap": ["preferWrap", boolean],
  uppercase: ["uppercase", boolean],
  display: ["display", text],
} as const satisfies Record<
  string,
  readonly [keyof Props, (value: string | null) => unknown]
>;

function json(value: string | null): unknown {
  if (value === null || value.trim() === "") return undefined;
  try {
    return JSON.parse(value);
  } catch (error) {
    console.error("<flappy-board>: invalid JSON", error);
    return undefined;
  }
}
function text(value: string | null) {
  return value ?? undefined;
}
function number(value: string | null) {
  if (value === null || value.trim() === "") return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
}
function boolean(value: string | null) {
  return value === null ? undefined : value !== "false";
}

/**
 * Data from a `<script type="application/json">` child: either an array of
 * rows, or `{ rows }` / `{ groups }`.
 */
function childData(host: HTMLElement): Partial<Props> {
  const script = host.querySelector(':scope > script[type="application/json"]');
  const data = json(script?.textContent ?? null);
  if (Array.isArray(data)) return { rows: data as BoardRow[] };
  if (data && typeof data === "object") {
    const { rows, groups } = data as {
      rows?: BoardRow[];
      groups?: BoardGroup[];
    };
    return { rows, groups };
  }
  return {};
}

const HOST_STYLE =
  ":host { display: block; } :host([hidden]) { display: none; }";

/**
 * `<flappy-board>`: the board as a custom element, for pages without Svelte.
 *
 * Content inside the element (other than the JSON script) shows until the
 * element upgrades, so put a plain list there as the no-JavaScript fallback.
 *
 * Events: `advance`, `groupchange`, `pausechange`, each with the same
 * `detail` as the Svelte callbacks.
 */
export class FlappyBoardElement extends HTMLElement {
  static observedAttributes = Object.keys(ATTRIBUTES);

  #props: Props = $state({});
  #board: Board | undefined;
  #rows: BoardRow[] | undefined;
  #groups: BoardGroup[] | undefined;

  /** Rows, overriding the attribute and JSON child. */
  get rows(): BoardRow[] | undefined {
    return this.#props.rows;
  }
  set rows(rows: BoardRow[] | undefined) {
    this.#rows = rows;
    this.#sync();
  }

  /** Groups, overriding the attribute and JSON child. */
  get groups(): BoardGroup[] | undefined {
    return this.#props.groups;
  }
  set groups(groups: BoardGroup[] | undefined) {
    this.#groups = groups;
    this.#sync();
  }

  /** Id of the selected group. */
  get group(): string | undefined {
    return this.#props.group;
  }

  /** Whether the viewer paused rotation. */
  get paused(): boolean {
    return this.#props.paused ?? false;
  }

  next() {
    this.#board?.next();
  }
  previousPage() {
    this.#board?.previousPage();
  }
  pause() {
    this.#board?.pause();
  }
  resume() {
    this.#board?.resume();
  }
  selectGroup(id: string) {
    this.#board?.selectGroup(id);
  }

  connectedCallback() {
    if (this.#board) return;
    this.#sync();
    const root = this.shadowRoot ?? this.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = HOST_STYLE;
    root.replaceChildren(style);
    this.#board = mount(FlappyBoard, {
      target: root,
      props: this.#props,
    }) as Board;
  }

  disconnectedCallback() {
    // Moving the element fires disconnect then connect; only tear down if it
    // stays detached.
    queueMicrotask(() => {
      if (this.isConnected || !this.#board) return;
      void unmount(this.#board);
      this.#board = undefined;
    });
  }

  attributeChangedCallback() {
    this.#sync();
  }

  /** Rebuild props from properties, attributes, and the JSON child. */
  #sync() {
    const next: Record<string, unknown> = { ...childData(this) };
    for (const [attribute, [prop, parse]] of Object.entries(ATTRIBUTES)) {
      const value = parse(this.getAttribute(attribute));
      if (value !== undefined) next[prop] = value;
    }
    if (this.#rows) next.rows = this.#rows;
    if (this.#groups) next.groups = this.#groups;
    // Keep the board's own state unless an attribute sets it.
    next.group ??= this.#props.group;
    next.paused ??= this.#props.paused ?? false;

    const props = this.#props as Record<string, unknown>;
    for (const key of Object.keys(props)) {
      if (!(key in next)) delete props[key];
    }
    Object.assign(props, next, {
      onadvance: (detail: unknown) => this.#emit("advance", detail),
      ongroupchange: (detail: { group: string }) => {
        this.#props.group = detail.group;
        this.#emit("groupchange", detail);
      },
      onpausechange: (detail: { reasons: string[] }) => {
        this.#props.paused = detail.reasons.includes("user");
        this.#emit("pausechange", detail);
      },
    });
  }

  #emit(type: string, detail: unknown) {
    this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true }));
  }
}

/** Register `<flappy-board>` (or another tag name) once. */
export function define(tag = "flappy-board"): void {
  if (!customElements.get(tag)) customElements.define(tag, FlappyBoardElement);
}

declare global {
  interface HTMLElementTagNameMap {
    "flappy-board": FlappyBoardElement;
  }
}
