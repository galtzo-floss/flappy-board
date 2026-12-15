# 🕊️ flappy-board

A themeable split-flap board for Svelte 5. It rotates through rows of
`label` / `value` pairs, with optional switchable groups.

![A split-flap board mid-flip, listing Peter Boling's top gems by downloads](docs/images/hero.png)

**[Live demo](https://galtzo-floss.github.io/flappy-board/)**: both
variants, every theme in light and dark, reduced motion, animated SVG, and no JavaScript.

> Pre-release. The API may change before 1.0.

[Animated SVG export](#animated-svg) is also available for READMEs and image embeds.

## Install

```sh
npm install flappy-board
```

Svelte 5 is a peer dependency.

## Animated SVG

![Flight 17 status board cycling through On time, Boarding, and Departed](docs/images/animated-board.svg)

Generate a standalone image from Node.js and commit it alongside your README:

```js
import { writeFile } from "node:fs/promises";
import { generateSvg } from "flappy-board/svg";

await writeFile(
  "flight-board.svg",
  generateSvg({
    label: "Flight 17",
    phrases: ["On time", "Boarding", "Departed"],
  }),
);
```

Embed it with alt text that conveys the information in the animation. In HTML,
use the same description in the `alt` attribute of an `<img>`.

```md
![Flight 17 status board cycling through On time, Boarding, and Departed](flight-board.svg)
```

- `label` and `phrases` supply the fixed label and 1–32 phrases in playback
  order. The label and longest phrase together can occupy up to 64 cells.
- `interval` (default `3000`), `flipDuration` (default `360`), and `stagger`
  (default `35`) are whole milliseconds. The interval must exceed the flip
  duration plus the delays across the phrase cells. Set `interval: 0` to
  export a static image.
- `colors` overrides the neutral dark palette with six-digit hex values for
  `background`, `flap`, `text`, and `seam`.

The SVG loops through its embedded phrases using CSS. With reduced motion or
without animation support, it shows the first phrase. It uses a fixed,
single-row, uppercase cell layout and scales as an image. Wrapping,
right-to-left layout, live data, and playback controls are available through
the Svelte component.

To regenerate this README's example, run `npm run build` then `npm run readme:svg`.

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
          label: "os",
          value: "493.5M",
          href: "https://github.com/rdp/os",
        },
        {
          label: "oauth2",
          value: "290M",
          href: "https://github.com/ruby-oauth/oauth2",
        },
        { label: "oauth", value: "176.2M" },
      ],
    },
    {
      id: "new",
      label: "Top 10 New",
      rows: [
        { label: "turbo_tests2", value: "361.5K" },
        { label: "kettle-rb", value: "144.5K" },
      ],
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
- `reducedMotion`: `true` or `false` forces reduced motion on or off. By
  default the board follows `prefers-reduced-motion`.
- `labelOverflow`: `"truncate"` (default) or `"wrap"`. See [Fitting](#fitting).
- `preferWrap`: with `labelOverflow="wrap"`, balance a long label over two
  lines even when it fits on one.
- `display`: `"cells"` (default) or `"phrase"`. See
  [Phrase display](#phrase-display).
- `uppercase`: uppercase cell text. Default `true`. Done in JavaScript, so
  `ß` becomes `SS` across two cells instead of overflowing one.
- `dir`: text direction for the board. Defaults to the page's.
- `fitMetrics`: `{ cell, gap, padding }` in px, used to decide how many
  columns fit, instead of measuring the rendered cells.
- `style`: inline style for the board element, such as
  `--flappy-stagger: 42ms`.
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

## Phrase display

`display="phrase"` shows each label and value as whole text instead of
cells. The value swaps as a unit, with a short flip-in. Use it for scripts
that cannot be split into cells, such as Arabic, where letters join, and
for right-to-left pages:

```svelte
<FlappyBoard display="phrase" dir="rtl" {rows} />
```

Phrase styling has its own properties; see
[Custom properties](#custom-properties).

## Accessibility

- **No JavaScript:** the server render is a plain list of linked rows
  showing the first page. Buttons appear only after JavaScript loads, since
  they would not work before.
- **Screen readers:** the flap glyphs are hidden. Each row exposes its full
  label and value once, inside a list, and empty slots are hidden.
  Automatic rotation is silent. Next and group changes made by the viewer
  are announced politely, such as "Top 24, page 2 of 4".
- **Controls:** native buttons, so they work with keyboard and touch, with a
  visible focus ring and 44px touch targets. Each one points at the rows it
  controls with `aria-controls`.
- **Pausing:** rotation pauses while the board is hovered with a mouse,
  while anything in it has focus, and while it is off-screen. A tap does not
  pause it, because touch has no hover-out.
- **Reduced motion:** with `prefers-reduced-motion`, the board starts still
  and never rotates on its own. Next still works, without the flap animation.

## Variants

- **`full`**: homepage board. Several rows per page, group buttons
  (Top 24 / Top 10 New), and pause and next buttons.
- **`compact`**: one row for a docs header, such as per-gem stats. Smaller
  cells, no buttons, and it never grows past one line.

```svelte
<FlappyBoard
  variant="compact"
  rows={[
    { label: "oauth2 stars", value: 2181 },
    { label: "oauth2 downloads", value: 290_000_000 },
  ]}
/>
```

![Compact board: OAUTH2 STARS 2,181](docs/images/compact.png)

## Fitting

Pass numeric values as numbers. They render with digit grouping
(`48,213,977`) and can shorten to `48.2M` when space runs out. Strings are
never reformatted.

When the board is too wide for its container, it tries these in order:

1. Label and value on one line.
2. The same, with numbers shortened.
3. `auto` only: the value moves under the label, numbers shortened if needed.
4. Text is cut with `…`. `inline` cuts the label first, to keep the value.

<img src="docs/images/narrow.png" width="250" alt="At 375px, each value moves under its label">
<img src="docs/images/compact-narrow.png" width="300" alt="At 300px, the compact board shortens the label to OAUTH2… and the number to 2.2K">

With `labelOverflow="wrap"`, a stacked label that is too wide is never cut.
It wraps at the cell edge, as split-flap boards do. The board tries, in
order:

1. Label and value each on their own line (skipped with `preferWrap`).
2. A narrower board where the rest of the label continues on the value's
   line, then a blank cell, then the value.
3. Narrower still: the label on two lines and the value on a third.

```svelte
<FlappyBoard
  layout="stacked"
  labelOverflow="wrap"
  valueAlign="start"
  rows={terms.map((value) => ({ label: "Letter to LDS", value }))}
/>
```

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

`neutral`, light:

![neutral theme, light](docs/images/theme-neutral-light.png)

`neutral`, dark:

![neutral theme, dark](docs/images/theme-neutral-dark.png)

`neon`:

![neon theme](docs/images/theme-neon.png)

`neutral` follows `prefers-color-scheme`. Set `data-color-scheme="light"` or
`"dark"` on an ancestor to force a scheme. Its text colors, and `neon`'s,
are tested to meet WCAG AA (4.5:1).

`palmyra` reads Palmyra's design tokens (`--site-*`, `--font-mono`,
`--font-ui`, `--radius-md`) and follows Palmyra's `html.dark`. Use it with
`layout="stacked"`, `labelOverflow="wrap"`, `valueAlign="start"`, and the
brand as every row's label. Add `display="phrase"` for right-to-left pages.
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
- `--flappy-text-transform`: CSS text transform. Default `none`; use the
  `uppercase` prop instead.
- `--flappy-glow`: `text-shadow` for every row. Default `none`.
- `--flappy-active-glow`: `text-shadow` for the active row (hovered or
  focused, else the first).
- `--flappy-link-hover-filter`: filter on linked rows when hovered or
  focused. Default `brightness(1.25)`.

Flaps:

- `--flappy-flip-duration`: length of one flap. Default `640ms`. As on a
  physical board, the upper leaf falls in the first half and the lower leaf
  lands in the second. The old lower half shows until it is covered.
- `--flappy-stagger`: delay between neighbouring cells. Default `40ms`.
- `--flappy-flip-overlap`: how early the lower leaf starts, before the upper
  leaf reaches vertical. Default `0ms`.
- `--flappy-flip-easing-out`, `--flappy-flip-easing-in`: easing for the
  upper and lower leaf.
- `--flappy-leaf-out-bg`, `--flappy-leaf-in-bg`: leaf backgrounds while
  flipping.
- `--flappy-leaf-shade`: brightness of a leaf at its steepest. Default `0.7`.

Phrase display:

- `--flappy-phrase-font`, `--flappy-phrase-font-size`,
  `--flappy-phrase-font-weight`, `--flappy-phrase-letter-spacing`,
  `--flappy-phrase-fg`: phrase text.
- `--flappy-phrase-padding`, `--flappy-phrase-radius`: both boxes.
- `--flappy-phrase-label-bg`, `--flappy-phrase-label-border`,
  `--flappy-phrase-label-shadow`: the label box.
- `--flappy-phrase-window-bg`, `--flappy-phrase-window-border`,
  `--flappy-phrase-window-shadow`, `--flappy-phrase-window-min-height`: the
  value box.
- `--flappy-phrase-duration`, `--flappy-phrase-easing`: the swap animation.
- `--flappy-phrase-min-width`: the board's minimum width. Default `28rem`.

Buttons and focus:

- `--flappy-button-bg`, `--flappy-button-fg`, `--flappy-button-border`,
  `--flappy-button-radius`, `--flappy-button-font`.
- `--flappy-button-active-bg`, `--flappy-button-active-fg`: the selected
  group and the pressed pause button.
- `--flappy-focus-ring`: focus outline color.

Cells also carry `flappy-label`, `flappy-spacer`, or `flappy-value` classes
for selectors the properties do not cover.

## Without Svelte: `<flappy-board>`

For static pages such as YARD output, the package ships a custom element
with Svelte and the styles bundled in. No build step needed:

```html
<link
  rel="stylesheet"
  href="https://cdn.jsdelivr.net/npm/flappy-board/dist/themes/neutral.css"
/>
<script
  type="module"
  src="https://cdn.jsdelivr.net/npm/flappy-board/dist/standalone/flappy-board.js"
></script>

<flappy-board
  class="flappy-theme-neutral"
  label="Gem downloads"
  rows-per-page="5"
>
  <!-- Shown until the element loads, and without JavaScript. -->
  <ul>
    <li><a href="https://github.com/rdp/os">os: 493.5M</a></li>
  </ul>
  <script type="application/json">
    {
      "groups": [
        {
          "id": "top",
          "label": "Top 24",
          "rows": [
            {
              "label": "os",
              "value": "493.5M",
              "href": "https://github.com/rdp/os"
            }
          ]
        },
        {
          "id": "new",
          "label": "Top 10 New",
          "rows": [{ "label": "turbo_tests2", "value": "361.5K" }]
        }
      ]
    }
  </script>
</flappy-board>
```

With a bundler, `import "flappy-board/standalone"` does the same.

- **Data:** a `<script type="application/json">` child holding an array of
  rows or `{ "rows": [...] }` / `{ "groups": [...] }`, or a `rows` /
  `groups` attribute holding JSON, or the `rows` / `groups` properties.
  Properties win over attributes, which win over the JSON child.
- **Attributes:** the props, in kebab case: `group`, `interval`,
  `variant`, `rows-per-page`, `layout`, `label-width`, `value-width`,
  `value-align`, `locale`, `label`, `controls`, `paused`, `reduced-motion`,
  `label-overflow`, `prefer-wrap`, `uppercase`, `display`. Set `dir` on the
  element itself.
  `controls="false"` turns a boolean off. Changes apply live.
- **Events:** `advance`, `groupchange`, and `pausechange`, as bubbling
  `CustomEvent`s with the same `detail` as the Svelte callbacks.
- **Methods:** `next()`, `previousPage()`, `pause()`, `resume()`, and
  `selectGroup(id)`. Read `group` and `paused` as properties.
- **Styling:** the board renders in shadow DOM, so page styles do not leak
  in. Themes still work: put the theme class on `<flappy-board>`, or set
  `--flappy-*` properties on it or any ancestor.
- **Tag name:** to use another name, import `define` from
  `flappy-board/standalone` and call `define("my-board")`.
- **Size:** about 72 KB minified, 26 KB gzipped, because it includes the
  Svelte runtime. CI fails the build past 30 KB gzipped.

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
npm run demo    # demo site at http://localhost:5173
npm run test:visual   # Playwright screenshots of the built demo
```

Visual tests screenshot each demo section at 1280px and 375px wide, in
light and dark. Baselines live in `tests/__screenshots__/`. After an
intended visual change, update them and review the diff:

```sh
npx playwright install chromium   # once
npm run test:visual -- --update-snapshots
```

The demo deploys to GitHub Pages on every push to `main`.

## README images

The images in `docs/images/` are screenshots of the real component, made
from `scripts/readme-images/`. After a visual change, run:

```sh
npm run readme:images   # needs Chrome or Chromium; set CHROME to its path if needed
```

## Release

1. Update `CHANGELOG.md` and `version` in `package.json`.
2. Push a matching tag, such as `v0.2.0`. The release workflow publishes to
   npm with [trusted publishing](https://docs.npmjs.com/trusted-publishers)
   (no npm token, provenance included) and creates a GitHub release.

npm trusts `.github/workflows/release.yml` and the `npm` environment in this
repository (limited to `v*` tags). Renaming either
means updating the trusted publisher on npmjs.com.

## License

[MIT](LICENSE). The board was originally built for Palmyra and is released
under MIT with the owner's permission.
