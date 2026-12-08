<script lang="ts">
  import { onMount, untrack } from "svelte";
  import { BoardController, normalizeGroups } from "./controller.js";
  import type { BoardEvents } from "./controller.js";
  import {
    columnsForWidth,
    computeBoardLayout,
    DEFAULT_LOCALE,
    DEFAULT_METRICS,
    formatValue,
    isTruncated,
    rowCells,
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
    variant?: BoardVariant;
    /**
     * `auto` puts the value under the label only when one line is too narrow.
     * `inline` never stacks and truncates the label instead. `stacked` always
     * stacks. Defaults to `auto` for `full` and `inline` for `compact`.
     */
    layout?: "auto" | "inline" | "stacked";
    /** Rows shown at once. Defaults to 5 for `full` and 1 for `compact`. */
    rowsPerPage?: number;
    /** Fixed label width in cells. */
    labelWidth?: number;
    /** Fixed value width in cells. */
    valueWidth?: number;
    valueAlign?: "start" | "end";
    /** Locale for numeric values. Default `en-US`, so server and client render the same text. */
    locale?: string;
    /**
     * Force reduced motion on (`true`) or off (`false`). By default the board
     * follows the viewer's `prefers-reduced-motion` setting.
     */
    reducedMotion?: boolean;
    /**
     * When a stacked label is wider than the board: `truncate` cuts it with
     * an ellipsis, `wrap` continues it on the next line. Default `truncate`.
     */
    labelOverflow?: "truncate" | "wrap";
    /** With `labelOverflow="wrap"`, balance a long label over two lines even when it fits on one. */
    preferWrap?: boolean;
    /** Uppercase cell text (in JavaScript, so `ß` takes two cells). Default `true`. */
    uppercase?: boolean;
    /**
     * `cells` (default) shows split-flap cells. `phrase` shows each label and
     * value as whole text that swaps as a unit, for scripts that cannot be
     * split into cells, such as Arabic, or right-to-left pages.
     */
    display?: "cells" | "phrase";
    /** Text direction for the board. Defaults to the page's. */
    dir?: "ltr" | "rtl" | "auto";
    /**
     * Cell size used to decide how many columns fit. By default the board
     * measures its rendered cells.
     */
    fitMetrics?: CellMetrics;
    /** Paused by the user. Bindable. */
    paused?: boolean;
    /** Show pause, next, and group buttons. Defaults to true for `full`. */
    controls?: boolean;
    /** Accessible name for the board. */
    label?: string;
    class?: string;
    /** Inline style for the board element, such as `--flappy-stagger: 42ms`. */
    style?: string;
    onadvance?: (detail: BoardEvents["advance"]) => void;
    ongroupchange?: (detail: BoardEvents["groupchange"]) => void;
    onpausechange?: (detail: BoardEvents["pausechange"]) => void;
  }

  let {
    rows = [],
    groups,
    group = $bindable(),
    interval = 5000,
    variant = "full",
    layout: arrangementProp,
    rowsPerPage,
    labelWidth,
    valueWidth,
    valueAlign = "end",
    locale = DEFAULT_LOCALE,
    reducedMotion,
    labelOverflow = "truncate",
    preferWrap = false,
    uppercase = true,
    display = "cells",
    dir,
    fitMetrics,
    paused = $bindable(false),
    controls,
    label = "Board",
    class: className = "",
    style,
    onadvance,
    ongroupchange,
    onpausechange,
  }: Props = $props();

  const allGroups = $derived(normalizeGroups(rows, groups));
  const perPage = $derived(
    Math.max(rowsPerPage ?? (variant === "compact" ? 1 : 5), 1),
  );
  const showControls = $derived(controls ?? variant === "full");
  const arrangement = $derived(
    arrangementProp ?? (variant === "compact" ? "inline" : "auto"),
  );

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
      {
        maxColumns,
        labelWidth,
        valueWidth,
        locale,
        arrangement,
        labelOverflow,
        preferWrap,
        uppercase,
      },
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

  const uid = $props.id();
  // Buttons only work with JavaScript, so they appear after mount. Without
  // JavaScript the board is plain, linked HTML.
  let mounted = $state(false);
  // Polite announcement for changes the viewer asked for. Automatic rotation
  // never writes here, so screen readers are not interrupted.
  let announcement = $state("");

  let root = $state<HTMLElement>();
  let board = $state<HTMLElement>();

  function measure() {
    if (!root || !board) return;
    const cell = board.querySelector<HTMLElement>(".flappy-cell");
    const line = cell?.parentElement;
    const metrics: CellMetrics = fitMetrics
      ? fitMetrics
      : cell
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

  // The viewer's setting, tracked after mount. Starts off on the server.
  let prefersReducedMotion = $state(false);
  const motionReduced = $derived(reducedMotion ?? prefersReducedMotion);

  $effect(() => {
    if (motionReduced) controller.pause("reduced-motion");
    else controller.resume("reduced-motion");
  });

  onMount(() => {
    mounted = true;
    const motion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const syncMotion = () => {
      prefersReducedMotion = motion?.matches ?? false;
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

  function announce() {
    const g = allGroups[controller.state.groupIndex];
    const where =
      pageCount > 1 ? `page ${controller.state.page + 1} of ${pageCount}` : "";
    announcement = [g?.label, where].filter(Boolean).join(", ");
  }

  /** Show the next page. */
  export function next() {
    controller.next();
    announce();
  }
  /** Show the previous page. */
  export function previousPage() {
    controller.previous();
    announce();
  }
  /** Switch to a group by id. */
  export function selectGroup(id: string) {
    const before = controller.state.groupIndex;
    controller.selectGroup(id);
    if (controller.state.groupIndex !== before) announce();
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

  // Touch and pen have no real hover: a tap would pause the board for good.
  function onpointerenter(event: PointerEvent) {
    if (event.pointerType === "mouse") controller.pause("hover");
  }
  function onpointerleave() {
    controller.resume("hover");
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
  now: string[],
  before: string[],
  kinds: string[],
  order: number[],
)}
  <span class="flappy-line">
    {#each now as char, i (i)}
      {@const from = blank(before[i])}
      {@const to = blank(char)}
      {@const changed = from !== to && boardState.cycle > 0}
      <span
        class="flappy-cell flappy-{kinds[i]}"
        class:flappy-changed={changed}
        style:--flappy-i={(order[i] ?? i) + rowIndex * 2}
      >
        <span class="flappy-half flappy-top">{to}</span>
        <span class="flappy-half flappy-bottom">{to}</span>
        {#if changed}
          {#key boardState.cycle}
            <!-- Like a physical flap: the old bottom stays until the new one
                 lands on it, after the old top has fallen. -->
            <span class="flappy-leaf flappy-bottom flappy-leaf-hold">
              {from}
            </span>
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
  class:flappy-reduced-motion={reducedMotion === true}
  class:flappy-full-motion={reducedMotion === false}
  class:flappy-phrases-mode={display === "phrase"}
  {style}
  style:--flappy-columns={layout.columns}
  {dir}
  aria-label={label}
  data-paused={boardState.paused || undefined}
  {onpointerenter}
  {onpointerleave}
  {onfocusin}
  {onfocusout}
>
  {#if mounted && showControls && allGroups.length > 1}
    <div class="flappy-groups" role="group" aria-label="Groups">
      {#each allGroups as g, i (g.id)}
        <button
          type="button"
          class="flappy-button"
          aria-pressed={i === boardState.groupIndex}
          aria-controls="{uid}-rows"
          onclick={() => selectGroup(g.id)}
        >
          {g.label}
        </button>
      {/each}
    </div>
  {/if}

  <ul bind:this={board} id="{uid}-rows" class="flappy-panel">
    {#each current as row, r (r)}
      {@const now = rowCells(row, layout, valueAlign)}
      {@const before = rowCells(previous[r], layout, valueAlign).lines}
      <!-- Empty slots keep the height fixed but are not list items to a screen reader. -->
      <li class="flappy-slot" aria-hidden={row ? undefined : "true"}>
        <svelte:element
          this={row?.href ? "a" : "div"}
          class="flappy-row"
          class:flappy-empty={!row}
          href={row?.href}
          title={row && isTruncated(row, layout)
            ? `${row.label}: ${formatValue(row.value, false, locale)}`
            : undefined}
        >
          {#if row}
            <span class="flappy-sr">
              {row.label}: {formatValue(row.value, false, locale)}
            </span>
          {/if}
          {#if display === "phrase"}
            <span class="flappy-phrases" aria-hidden="true">
              <span class="flappy-phrase flappy-phrase-label">
                {row?.label ?? "\u00A0"}
              </span>
              <span class="flappy-phrase-window">
                {#key boardState.cycle}
                  <span class="flappy-phrase flappy-phrase-value">
                    {row ? formatValue(row.value, false, locale) : ""}
                  </span>
                {/key}
              </span>
            </span>
          {:else}
            <span class="flappy-glyphs" aria-hidden="true">
              {#each now.lines as line, l (l)}
                {@render cellsFor(
                  r,
                  line,
                  before[l] ?? [],
                  now.kinds[l] ?? [],
                  now.order[l] ?? [],
                )}
              {/each}
            </span>
          {/if}
        </svelte:element>
      </li>
    {/each}
  </ul>

  {#if mounted && showControls && pageCount > 1}
    <div class="flappy-controls">
      <button
        type="button"
        class="flappy-button"
        aria-controls="{uid}-rows"
        onclick={() => (paused = !paused)}
      >
        {paused ? "Play" : "Pause"}
      </button>
      <button
        type="button"
        class="flappy-button"
        aria-controls="{uid}-rows"
        onclick={next}
      >
        Next
      </button>
    </div>
  {/if}

  <span class="flappy-sr" aria-live="polite" aria-atomic="true">
    {announcement}
  </span>
</section>

<style>
  /*
   * Every visual is a --flappy-* custom property (see README "Theming").
   * Private --_* copies hold the defaults: the neutral dark skin.
   */
  .flappy-board {
    --_board-bg: var(--flappy-board-bg, #1c1d21);
    --_board-border: var(--flappy-board-border, #2e3036);
    --_cell-w: var(--flappy-cell-width, 1.3rem);
    --_cell-h: var(--flappy-cell-height, 2.4rem);
    --_focus: var(--flappy-focus-ring, #7aa7ff);
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--flappy-controls-gap, 0.5rem);
    width: 100%;
    max-width: 100%;
  }

  .flappy-compact {
    --_cell-w: var(--flappy-cell-width, 0.95rem);
    --_cell-h: var(--flappy-cell-height, 1.75rem);
    flex-direction: row;
    align-items: center;
  }

  .flappy-panel {
    margin: 0;
    list-style: none;
    /* Before JavaScript fits the board, scroll rather than spill. */
    overflow-x: auto;
    display: inline-flex;
    flex-direction: column;
    gap: var(--flappy-row-gap, 0.25rem);
    max-width: 100%;
    padding: var(--flappy-board-padding, 0.5rem);
    border: 1px solid var(--_board-border);
    border-radius: var(--flappy-board-radius, 0.5rem);
    background: var(--_board-bg);
    box-shadow: var(
      --flappy-board-shadow,
      inset 0 1px 0 rgb(255 255 255 / 0.08),
      0 6px 16px rgb(0 0 0 / 0.12)
    );
  }

  .flappy-compact .flappy-panel {
    padding: var(--flappy-board-padding, 0.25rem);
    border-radius: var(--flappy-board-radius, 0.375rem);
  }

  .flappy-slot {
    display: block;
  }

  .flappy-row {
    --_glow: var(--flappy-glow, none);
    display: block;
    color: inherit;
    text-decoration: none;
    border-radius: calc(var(--flappy-cell-radius, 0.3rem) + 2px);
  }

  /* The active row is the one hovered or focused, else the first. */
  .flappy-row:hover,
  .flappy-row:focus-visible,
  .flappy-panel:not(:has(.flappy-row:hover, .flappy-row:focus-visible))
    .flappy-slot:first-child
    .flappy-row {
    --_glow: var(--flappy-active-glow, var(--flappy-glow, none));
  }

  a.flappy-row:hover .flappy-half,
  a.flappy-row:focus-visible .flappy-half {
    filter: var(--flappy-link-hover-filter, brightness(1.25));
  }

  .flappy-row:focus-visible {
    outline: 2px solid var(--_focus);
    outline-offset: 2px;
  }

  .flappy-glyphs {
    display: flex;
    flex-direction: column;
    gap: var(--flappy-row-gap, 0.25rem);
  }

  .flappy-line {
    display: flex;
    column-gap: var(--flappy-cell-gap, 0.18rem);
  }

  .flappy-cell {
    --_bg: var(--flappy-cell-bg, #2a2c31);
    --_fg: var(--flappy-cell-fg, #f4f4f2);
    --_face: var(--flappy-cell-face, var(--_bg));
    position: relative;
    display: inline-flex;
    flex-shrink: 0;
    width: var(--_cell-w);
    height: var(--_cell-h);
    overflow: hidden;
    border-radius: var(--flappy-cell-radius, 0.3rem);
    background: var(--_bg);
    color: var(--_fg);
    font-family: var(
      --flappy-font,
      ui-monospace,
      "SFMono-Regular",
      Menlo,
      monospace
    );
    font-size: var(--flappy-font-size, calc(var(--_cell-w) * 1.06));
    font-weight: var(--flappy-font-weight, 700);
    line-height: 1;
    text-shadow: var(--_glow);
    text-transform: var(--flappy-text-transform, none);
    perspective: 240px;
    box-shadow: var(--flappy-cell-shadow, inset 0 -1px 0 rgb(0 0 0 / 0.25));
  }

  .flappy-label,
  .flappy-spacer {
    --_bg: var(--flappy-label-cell-bg, var(--flappy-cell-bg, #2a2c31));
    --_fg: var(--flappy-label-cell-fg, var(--flappy-cell-fg, #f4f4f2));
    --_face: var(--flappy-label-cell-face, var(--flappy-cell-face, var(--_bg)));
    box-shadow: var(
      --flappy-label-cell-shadow,
      var(--flappy-cell-shadow, inset 0 -1px 0 rgb(0 0 0 / 0.25))
    );
  }

  .flappy-cell::after {
    content: "";
    position: absolute;
    inset: 50% 0 auto;
    z-index: 5;
    height: 1px;
    background: var(--flappy-split-color, rgb(0 0 0 / 0.45));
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
    background: var(--_face);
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
    --_delay: calc(var(--flappy-i, 0) * var(--flappy-stagger, 40ms));
    --_half: calc(var(--flappy-flip-duration, 640ms) / 2);
    z-index: 6;
  }

  /* The upper leaf falls to vertical, then its back (the new lower half)
     lands. Each takes half the flip, so only one half moves at a time. */
  .flappy-leaf-out {
    background: var(--flappy-leaf-out-bg, var(--_face));
    animation: flappy-top var(--_half)
      var(--flappy-flip-easing-out, cubic-bezier(0.45, 0, 0.85, 0.4)) both;
    animation-delay: var(--_delay);
  }

  .flappy-leaf-in {
    background: var(--flappy-leaf-in-bg, var(--_face));
    transform: rotateX(90deg);
    animation: flappy-bottom var(--_half)
      var(--flappy-flip-easing-in, cubic-bezier(0, 0.55, 0.45, 1)) both;
    animation-delay: calc(
      var(--_delay) + var(--_half) - var(--flappy-flip-overlap, 0ms)
    );
  }

  @keyframes flappy-top {
    from {
      transform: rotateX(0deg);
      filter: brightness(1);
    }
    to {
      transform: rotateX(-90deg);
      filter: brightness(var(--flappy-leaf-shade, 0.7));
    }
  }

  @keyframes flappy-bottom {
    from {
      transform: rotateX(90deg);
      filter: brightness(var(--flappy-leaf-shade, 0.7));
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
    border: 1px solid var(--flappy-button-border, var(--_board-border));
    border-radius: var(--flappy-button-radius, 0.375rem);
    background: var(--flappy-button-bg, transparent);
    color: var(--flappy-button-fg, inherit);
    font: var(--flappy-button-font, inherit);
    cursor: pointer;
  }

  .flappy-button[aria-pressed="true"] {
    background: var(--flappy-button-active-bg, var(--_board-bg));
    color: var(--flappy-button-active-fg, var(--flappy-cell-fg, #f4f4f2));
  }

  .flappy-button:focus-visible {
    outline: 2px solid var(--_focus);
    outline-offset: 2px;
  }

  /* Phrase display: whole text per field, swapped as a unit. */
  .flappy-phrases-mode .flappy-panel {
    min-width: min(100%, var(--flappy-phrase-min-width, 28rem));
  }

  .flappy-phrases {
    display: flex;
    flex-direction: column;
    gap: var(--flappy-row-gap, 0.25rem);
  }

  .flappy-phrase {
    display: flex;
    align-items: center;
    color: var(--flappy-phrase-fg, var(--flappy-cell-fg, #f4f4f2));
    font-family: var(--flappy-phrase-font, inherit);
    font-size: var(--flappy-phrase-font-size, 1.15rem);
    font-weight: var(--flappy-phrase-font-weight, 700);
    letter-spacing: var(--flappy-phrase-letter-spacing, 0.02em);
  }

  .flappy-phrase-label {
    padding: var(--flappy-phrase-padding, 0.5rem 0.75rem);
    border: var(--flappy-phrase-label-border, 1px solid var(--_board-border));
    border-radius: var(--flappy-phrase-radius, 0.5rem);
    background: var(
      --flappy-phrase-label-bg,
      var(--flappy-label-cell-bg, var(--flappy-cell-bg, #2a2c31))
    );
    box-shadow: var(--flappy-phrase-label-shadow, none);
  }

  .flappy-phrase-window {
    position: relative;
    min-height: var(--flappy-phrase-window-min-height, 2.9rem);
    overflow: hidden;
    padding: var(--flappy-phrase-padding, 0.5rem 0.75rem);
    border: var(--flappy-phrase-window-border, 1px solid var(--_board-border));
    border-radius: var(--flappy-phrase-radius, 0.5rem);
    background: var(--flappy-phrase-window-bg, var(--flappy-cell-bg, #2a2c31));
    box-shadow: var(--flappy-phrase-window-shadow, none);
  }

  .flappy-phrase-value {
    position: absolute;
    inset: 0;
    justify-content: center;
    padding-inline: 0.75rem;
    text-align: center;
    animation: flappy-phrase-swap var(--flappy-phrase-duration, 620ms)
      var(--flappy-phrase-easing, cubic-bezier(0.22, 0.8, 0.22, 1)) both;
  }

  @keyframes flappy-phrase-swap {
    from {
      opacity: 0;
      transform: translateY(0.55rem) rotateX(-70deg);
      filter: brightness(0.8);
    }
    to {
      opacity: 1;
      transform: translateY(0) rotateX(0deg);
      filter: brightness(1);
    }
  }

  .flappy-reduced-motion .flappy-phrase-value {
    animation: none;
  }

  .flappy-sr {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  .flappy-reduced-motion .flappy-leaf {
    display: none;
  }

  @media (prefers-reduced-motion: reduce) {
    .flappy-board:not(.flappy-full-motion) .flappy-leaf {
      display: none;
    }
    .flappy-board:not(.flappy-full-motion) .flappy-phrase-value {
      animation: none;
    }
  }
</style>
