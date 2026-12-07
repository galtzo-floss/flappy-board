<script lang="ts">
  import { onMount, untrack } from "svelte";
  import { BoardController, normalizeGroups } from "./controller.js";
  import type { BoardEvents } from "./controller.js";
  import {
    columnsForWidth,
    computeBoardLayout,
    DEFAULT_METRICS,
    rowLines,
  } from "./layout.js";
  import type { CellMetrics } from "./layout.js";
  import type { BoardGroup, BoardRow, BoardVariant } from "./types.js";

  interface Props {
    /** Rows to show. Ignored when `groups` is set. */
    rows?: BoardRow[];
    /** Switchable sets of rows. */
    groups?: BoardGroup[];
    /** Id of the selected group. Bindable. */
    group?: string;
    /** Milliseconds between pages. 0 turns automatic rotation off. */
    interval?: number;
    /** Delay between neighbouring cells flipping, in ms. */
    stagger?: number;
    variant?: BoardVariant;
    /** Rows shown at once. Defaults to 5 for `full` and 1 for `compact`. */
    rowsPerPage?: number;
    /** Fixed label width in cells. */
    labelWidth?: number;
    /** Fixed value width in cells. */
    valueWidth?: number;
    valueAlign?: "start" | "end";
    /** Paused by the user. Bindable. */
    paused?: boolean;
    /** Show pause, next, and group buttons. Defaults to true for `full`. */
    controls?: boolean;
    /** Accessible name for the board. */
    label?: string;
    class?: string;
    onadvance?: (detail: BoardEvents["advance"]) => void;
    ongroupchange?: (detail: BoardEvents["groupchange"]) => void;
    onpausechange?: (detail: BoardEvents["pausechange"]) => void;
  }

  let {
    rows = [],
    groups,
    group = $bindable(),
    interval = 5000,
    stagger = 40,
    variant = "full",
    rowsPerPage,
    labelWidth,
    valueWidth,
    valueAlign = "end",
    paused = $bindable(false),
    controls,
    label = "Board",
    class: className = "",
    onadvance,
    ongroupchange,
    onpausechange,
  }: Props = $props();

  const allGroups = $derived(normalizeGroups(rows, groups));
  const perPage = $derived(
    Math.max(rowsPerPage ?? (variant === "compact" ? 1 : 5), 1),
  );
  const showControls = $derived(controls ?? variant === "full");

  // Created once with the initial props; the effects below keep it in sync.
  // It starts paused as "hidden" so nothing rotates before mount (or on the server).
  const controller = untrack(
    () =>
      new BoardController({
        groups: allGroups,
        group,
        interval,
        rowsPerPage: perPage,
        paused: paused ? ["user", "hidden"] : ["hidden"],
      }),
  );

  let boardState = $state.raw(controller.state);
  controller.on("change", (s) => (boardState = s));
  controller.on("advance", (d) => onadvance?.(d));
  controller.on("groupchange", (d) => {
    group = d.group;
    ongroupchange?.(d);
  });
  controller.on("pausechange", (d) => {
    paused = d.reasons.includes("user");
    onpausechange?.(d);
  });

  $effect.pre(() => {
    controller.update({
      groups: allGroups,
      group,
      interval,
      rowsPerPage: perPage,
    });
  });

  $effect.pre(() => {
    if (paused) controller.pause("user");
    else controller.resume("user");
  });

  // Width every row of every group, so switching never resizes the board.
  let maxColumns = $state<number | null>(null);
  const layout = $derived(
    computeBoardLayout(
      allGroups.flatMap((g) => g.rows),
      { maxColumns, labelWidth, valueWidth },
    ),
  );

  const current = $derived(
    controller.rowsAt(boardState.groupIndex, boardState.page),
  );
  const previous = $derived(
    controller.rowsAt(boardState.previousGroupIndex, boardState.previousPage),
  );
  const pageCount = $derived(
    Math.ceil((allGroups[boardState.groupIndex]?.rows.length ?? 0) / perPage),
  );

  let root = $state<HTMLElement>();
  let board = $state<HTMLElement>();

  function measure() {
    if (!root || !board) return;
    const cell = board.querySelector<HTMLElement>(".flappy-cell");
    const line = cell?.parentElement;
    const metrics: CellMetrics = cell
      ? {
          cell: cell.getBoundingClientRect().width || DEFAULT_METRICS.cell,
          gap:
            parseFloat(getComputedStyle(line ?? cell).columnGap) ||
            DEFAULT_METRICS.gap,
          padding:
            board.getBoundingClientRect().width -
              (line?.getBoundingClientRect().width ?? 0) ||
            DEFAULT_METRICS.padding,
        }
      : DEFAULT_METRICS;
    const width = root.getBoundingClientRect().width;
    maxColumns = width > 0 ? columnsForWidth(width, metrics) : null;
  }

  onMount(() => {
    const motion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const syncMotion = () => {
      if (motion?.matches) controller.pause("reduced-motion");
      else controller.resume("reduced-motion");
    };
    syncMotion();
    motion?.addEventListener?.("change", syncMotion);

    const resize =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(() => measure());
    if (root) resize?.observe(root);
    measure();

    const visibility =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver(([entry]) => {
            if (entry?.isIntersecting) controller.resume("hidden");
            else controller.pause("hidden");
          });
    if (root && visibility) visibility.observe(root);
    else controller.resume("hidden");

    return () => {
      motion?.removeEventListener?.("change", syncMotion);
      resize?.disconnect();
      visibility?.disconnect();
      controller.destroy();
    };
  });

  /** Show the next page. */
  export function next() {
    controller.next();
  }
  /** Show the previous page. */
  export function previousPage() {
    controller.previous();
  }
  /** Switch to a group by id. */
  export function selectGroup(id: string) {
    controller.selectGroup(id);
  }
  /** Pause automatic rotation. */
  export function pause() {
    controller.pause("user");
  }
  /** Resume automatic rotation. */
  export function resume() {
    controller.resume("user");
  }

  function blank(char: string | undefined) {
    return char === undefined || char === " " ? " " : char;
  }

  function onfocusin() {
    controller.pause("focus");
  }
  function onfocusout(event: FocusEvent) {
    if (!root?.contains(event.relatedTarget as Node | null)) {
      controller.resume("focus");
    }
  }
</script>

{#snippet cellsFor(
  rowIndex: number,
  lineIndex: number,
  now: string[],
  before: string[],
)}
  <span class="flappy-line">
    {#each now as char, i (i)}
      {@const from = blank(before[i])}
      {@const to = blank(char)}
      {@const changed = from !== to && boardState.cycle > 0}
      <span
        class="flappy-cell"
        class:flappy-changed={changed}
        style:--flappy-delay="{(i + lineIndex * layout.columns) * stagger +
          rowIndex * stagger * 2}ms"
      >
        <span class="flappy-half flappy-top">{to}</span>
        <span class="flappy-half flappy-bottom">{to}</span>
        {#if changed}
          {#key boardState.cycle}
            <span class="flappy-leaf flappy-top flappy-leaf-out">{from}</span>
            <span class="flappy-leaf flappy-bottom flappy-leaf-in">{to}</span>
          {/key}
        {/if}
      </span>
    {/each}
  </span>
{/snippet}

<section
  bind:this={root}
  class="flappy-board flappy-{variant} {className}"
  class:flappy-stacked={layout.stacked}
  aria-label={label}
  data-paused={boardState.paused || undefined}
  onmouseenter={() => controller.pause("hover")}
  onmouseleave={() => controller.resume("hover")}
  {onfocusin}
  {onfocusout}
>
  {#if showControls && allGroups.length > 1}
    <div class="flappy-groups" role="group" aria-label="Groups">
      {#each allGroups as g, i (g.id)}
        <button
          type="button"
          class="flappy-button"
          aria-pressed={i === boardState.groupIndex}
          onclick={() => controller.selectGroup(g.id)}
        >
          {g.label}
        </button>
      {/each}
    </div>
  {/if}

  <div
    bind:this={board}
    class="flappy-panel"
    style:--flappy-columns={layout.columns}
  >
    {#each current as row, r (r)}
      {@const now = rowLines(row, layout, valueAlign)}
      {@const before = rowLines(previous[r], layout, valueAlign)}
      <svelte:element
        this={row?.href ? "a" : "div"}
        class="flappy-row"
        class:flappy-empty={!row}
        href={row?.href}
      >
        {#if row}
          <span class="flappy-sr">{row.label}: {row.value}</span>
        {/if}
        <span class="flappy-glyphs" aria-hidden="true">
          {#each now as line, l (l)}
            {@render cellsFor(r, l, line, before[l] ?? [])}
          {/each}
        </span>
      </svelte:element>
    {/each}
  </div>

  {#if showControls && pageCount > 1}
    <div class="flappy-controls">
      <button
        type="button"
        class="flappy-button"
        aria-pressed={paused}
        onclick={() => (paused = !paused)}
      >
        {paused ? "Play" : "Pause"}
      </button>
      <button
        type="button"
        class="flappy-button"
        onclick={() => controller.next()}
      >
        Next
      </button>
    </div>
  {/if}
</section>

<style>
  .flappy-board {
    --_bg: var(--flappy-board-bg, #1c1d21);
    --_border: var(--flappy-board-border, #2e3036);
    --_radius: var(--flappy-board-radius, 0.5rem);
    --_padding: var(--flappy-board-padding, 0.5rem);
    --_cell-w: var(--flappy-cell-width, 1.3rem);
    --_cell-h: var(--flappy-cell-height, 2.4rem);
    --_cell-gap: var(--flappy-cell-gap, 0.18rem);
    --_cell-radius: var(--flappy-cell-radius, 0.3rem);
    --_cell-bg: var(--flappy-cell-bg, #2a2c31);
    --_cell-fg: var(--flappy-cell-fg, #f4f4f2);
    --_split: var(--flappy-split-color, rgb(0 0 0 / 0.45));
    --_row-gap: var(--flappy-row-gap, 0.25rem);
    --_duration: var(--flappy-flip-duration, 640ms);
    --_font: var(
      --flappy-font,
      ui-monospace,
      "SFMono-Regular",
      Menlo,
      monospace
    );
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.5rem;
    width: 100%;
    max-width: 100%;
  }

  .flappy-panel {
    display: inline-flex;
    flex-direction: column;
    gap: var(--_row-gap);
    max-width: 100%;
    padding: var(--_padding);
    border: 1px solid var(--_border);
    border-radius: var(--_radius);
    background: var(--_bg);
    box-shadow: var(
      --flappy-board-shadow,
      inset 0 1px 0 rgb(255 255 255 / 0.08),
      0 6px 16px rgb(0 0 0 / 0.12)
    );
  }

  .flappy-row {
    display: block;
    color: inherit;
    text-decoration: none;
    border-radius: calc(var(--_cell-radius) + 2px);
  }

  a.flappy-row:hover .flappy-half,
  a.flappy-row:focus-visible .flappy-half {
    color: var(--flappy-link-hover-fg, var(--_cell-fg));
    filter: brightness(1.2);
  }

  .flappy-row:focus-visible {
    outline: 2px solid var(--flappy-focus-ring, #7aa7ff);
    outline-offset: 2px;
  }

  .flappy-glyphs {
    display: flex;
    flex-direction: column;
    gap: var(--_row-gap);
  }

  .flappy-line {
    display: flex;
    column-gap: var(--_cell-gap);
  }

  .flappy-cell {
    position: relative;
    display: inline-flex;
    flex-shrink: 0;
    width: var(--_cell-w);
    height: var(--_cell-h);
    overflow: hidden;
    border-radius: var(--_cell-radius);
    background: var(--_cell-bg);
    color: var(--_cell-fg);
    font-family: var(--_font);
    font-size: var(--flappy-font-size, calc(var(--_cell-w) * 1.06));
    font-weight: var(--flappy-font-weight, 700);
    line-height: 1;
    text-transform: var(--flappy-text-transform, uppercase);
    perspective: 240px;
    box-shadow: inset 0 -1px 0 rgb(0 0 0 / 0.25);
  }

  .flappy-cell::after {
    content: "";
    position: absolute;
    inset: 50% 0 auto;
    z-index: 5;
    height: 1px;
    background: var(--_split);
  }

  .flappy-half,
  .flappy-leaf {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    line-height: var(--_cell-h);
    backface-visibility: hidden;
    background: var(--_cell-bg);
  }

  .flappy-top {
    clip-path: inset(0 0 50% 0);
    transform-origin: center bottom;
  }

  .flappy-bottom {
    clip-path: inset(50% 0 0 0);
    transform-origin: center top;
  }

  .flappy-leaf {
    z-index: 6;
  }

  .flappy-leaf-out {
    animation: flappy-top var(--_duration) cubic-bezier(0.6, 0, 0.4, 1) both;
    animation-delay: var(--flappy-delay);
  }

  .flappy-leaf-in {
    transform: rotateX(90deg);
    animation: flappy-bottom var(--_duration) cubic-bezier(0.2, 0.8, 0.2, 1)
      both;
    animation-delay: calc(var(--flappy-delay) + 70ms);
  }

  @keyframes flappy-top {
    from {
      transform: rotateX(0deg);
      filter: brightness(1);
    }
    to {
      transform: rotateX(-90deg);
      filter: brightness(0.7);
    }
  }

  @keyframes flappy-bottom {
    from {
      transform: rotateX(90deg);
      filter: brightness(0.7);
    }
    to {
      transform: rotateX(0deg);
      filter: brightness(1);
    }
  }

  .flappy-groups,
  .flappy-controls {
    display: flex;
    flex-wrap: wrap;
    gap: 0.375rem;
  }

  .flappy-button {
    min-height: 2.75rem;
    min-width: 2.75rem;
    padding: 0.25rem 0.75rem;
    border: 1px solid var(--_border);
    border-radius: var(--flappy-button-radius, 0.375rem);
    background: var(--flappy-button-bg, transparent);
    color: var(--flappy-button-fg, inherit);
    font: inherit;
    cursor: pointer;
  }

  .flappy-button[aria-pressed="true"] {
    background: var(--flappy-button-active-bg, var(--_bg));
    color: var(--flappy-button-active-fg, var(--_cell-fg));
  }

  .flappy-button:focus-visible {
    outline: 2px solid var(--flappy-focus-ring, #7aa7ff);
    outline-offset: 2px;
  }

  .flappy-sr {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  @media (prefers-reduced-motion: reduce) {
    .flappy-leaf {
      display: none;
    }
  }
</style>
