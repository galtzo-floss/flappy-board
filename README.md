# flappy-board

A themeable split-flap board for Svelte 5. It rotates through rows of
`label` / `value` pairs, with optional switchable groups.

> Pre-release. The API may change before 1.0.

## Install

```sh
npm install flappy-board
```

Svelte 5 is a peer dependency.

## Use

```svelte
<script lang="ts">
  import { FlappyBoard } from "flappy-board";

  const groups = [
    {
      id: "top",
      label: "Top 24",
      rows: [
        {
          label: "rails",
          value: "1.2B",
          href: "https://rubygems.org/gems/rails",
        },
        { label: "rack", value: "980M" },
      ],
    },
    {
      id: "new",
      label: "Top 10 New",
      rows: [{ label: "kettle-dev", value: "12K" }],
    },
  ];
</script>

<FlappyBoard {groups} interval={5000} label="Gem downloads" />
```

Pass `rows` instead of `groups` for a single set.

### Props

- `rows`: `{ label, value, href? }[]`. Ignored when `groups` is set.
- `groups`: `{ id, label, rows }[]`.
- `group` (bindable): id of the selected group.
- `paused` (bindable): paused by the user.
- `interval`: ms between pages. `0` turns rotation off. Default `5000`.
- `variant`: `"full"` (default) or `"compact"`. See [Variants](#variants).
- `rowsPerPage`: rows shown at once. Default `5` (full) or `1` (compact).
- `layout`: `"auto"`, `"inline"`, or `"stacked"`. Default `"auto"` (full) or
  `"inline"` (compact). See [Fitting](#fitting).
- `labelWidth`, `valueWidth`: fixed widths in cells. Default to the longest text.
- `valueAlign`: `"end"` (default) or `"start"`.
- `locale`: locale for numeric values. Default `"en-US"`, so server and
  client render the same text.
- `controls`: show group, pause, and next buttons. Default `true` for full.
- `label`: accessible name. Default `"Board"`.

### Events

Callback props: `onadvance`, `ongroupchange`, `onpausechange`.

### Methods

Bind the component (`bind:this={board}`) and call `next()`, `previousPage()`,
`pause()`, `resume()`, or `selectGroup(id)`.

### Behaviour

- Width is computed from every row in every group, and missing rows render
  blank, so the board never changes size.
- Rotation pauses while hovered, focused, or off-screen, and with
  `prefers-reduced-motion` (manual next still works, without flaps).

## Variants

- **`full`**: homepage board. Several rows per page, group buttons
  (Top 24 / Top 10 New), and pause and next buttons.
- **`compact`**: one row for a docs header, such as per-gem stats. Smaller
  cells, no buttons, and it never grows past one line.

```svelte
<FlappyBoard
  variant="compact"
  rows={[
    { label: "downloads", value: 48213977 },
    { label: "version", value: "2.4.1" },
  ]}
/>
```

## Fitting

Pass numeric values as numbers. They render with digit grouping
(`48,213,977`) and can shorten to `48.2M` when space runs out. Strings are
never reformatted.

When the board is too wide for its container, it tries these in order:

1. Label and value on one line.
2. The same, with numbers shortened.
3. `auto` only: the value moves under the label, numbers shortened if needed.
4. Text is cut with `…`. `inline` cuts the label first, to keep the value.

Assistive tech always gets the full label and value. Rows that were cut also
get a `title` tooltip with the full text.

## Theming

Every visual is a CSS custom property with a neutral dark default. Set them
on the board (`class` prop) or on any ancestor.

Three example themes ship in the package:

```js
import "flappy-board/themes/neutral.css"; // light or dark, follows the page
import "flappy-board/themes/neon.css"; // dark tiles with a glow on the active row
import "flappy-board/themes/palmyra.css"; // Palmyra's original look
```

```svelte
<FlappyBoard class="flappy-theme-neon" {groups} />
```

`neutral` follows `prefers-color-scheme`. Set `data-color-scheme="light"` or
`"dark"` on an ancestor to force a scheme. Its text colors, and `neon`'s,
are tested to meet WCAG AA (4.5:1).

`palmyra` reads Palmyra's design tokens (`--site-*`, `--font-mono`,
`--radius-md`) and follows Palmyra's `html.dark`. Use it with
`layout="stacked"`, `valueAlign="start"`, and the brand as every row's label.
Put the class on the board itself, because the cell width depends on the
column count.

Brand themes live in
[sm-urb-design](https://github.com/9thBit-llc/sm-urb-design).

### Custom properties

The board:

- `--flappy-board-bg`: board background. Any `background` value.
- `--flappy-board-border`: board border color.
- `--flappy-board-radius`: board corner radius.
- `--flappy-board-padding`: space inside the board.
- `--flappy-board-shadow`: board `box-shadow`.
- `--flappy-row-gap`: space between lines.
- `--flappy-controls-gap`: space between the board and its buttons.

Cells:

- `--flappy-cell-width`, `--flappy-cell-height`: cell size.
- `--flappy-cell-gap`: space between cells.
- `--flappy-cell-radius`: cell corner radius.
- `--flappy-cell-bg`, `--flappy-cell-fg`: value cell colors.
- `--flappy-cell-face`: value cell face, for gradients. Defaults to the bg.
- `--flappy-cell-shadow`: value cell `box-shadow`.
- `--flappy-label-cell-bg`, `--flappy-label-cell-fg`,
  `--flappy-label-cell-face`, `--flappy-label-cell-shadow`: the same for
  label and spacer cells. Default to the value cell properties.
- `--flappy-split-color`: the line across the middle of each cell.

Text:

- `--flappy-font`: font family. Defaults to the system monospace font.
- `--flappy-font-size`: font size. Defaults to scaling with the cell width.
- `--flappy-font-weight`: font weight. Default `700`.
- `--flappy-text-transform`: text transform. Default `uppercase`.
- `--flappy-glow`: `text-shadow` for every row. Default `none`.
- `--flappy-active-glow`: `text-shadow` for the active row (hovered or
  focused, else the first).
- `--flappy-link-hover-filter`: filter on linked rows when hovered or
  focused. Default `brightness(1.25)`.

Flaps:

- `--flappy-flip-duration`: length of one flap. Default `640ms`.
- `--flappy-stagger`: delay between neighbouring cells. Default `40ms`.
- `--flappy-flip-overlap`: delay before the lower leaf falls. Default `70ms`.
- `--flappy-flip-easing-out`, `--flappy-flip-easing-in`: easing for the
  upper and lower leaf.
- `--flappy-leaf-out-bg`, `--flappy-leaf-in-bg`: leaf backgrounds while
  flipping.
- `--flappy-leaf-shade`: brightness of a leaf at its steepest. Default `0.7`.

Buttons and focus:

- `--flappy-button-bg`, `--flappy-button-fg`, `--flappy-button-border`,
  `--flappy-button-radius`, `--flappy-button-font`.
- `--flappy-button-active-bg`, `--flappy-button-active-fg`: the selected
  group and the pressed pause button.
- `--flappy-focus-ring`: focus outline color.

Cells also carry `flappy-label`, `flappy-spacer`, or `flappy-value` classes
for selectors the properties do not cover.

## Headless use

`BoardController` holds the rotation state with no DOM or Svelte dependency:

```ts
import { BoardController } from "flappy-board";

const board = new BoardController({ groups, interval: 5000, rowsPerPage: 5 });
board.on("change", (state) => render(board.visibleRows));
board.pause("user");
board.next();
board.selectGroup("new");
board.destroy();
```

## Develop

```sh
npm install
npm test        # Vitest
npm run check   # svelte-check
npm run lint    # Prettier + ESLint
npm run build   # dist/ via svelte-package, then publint
```

## Release

1. Update `CHANGELOG.md` and `version` in `package.json`.
2. Push a matching tag, such as `v0.1.0`. CI publishes to npm (needs the
   `NPM_TOKEN` secret) and creates a GitHub release.

## License

[MIT](LICENSE). The board was originally built for Palmyra and is released
under MIT with the owner's permission.
