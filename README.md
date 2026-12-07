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
- `stagger`: ms between neighbouring cells flipping. Default `40`.
- `variant`: `"full"` (default) or `"compact"`.
- `rowsPerPage`: rows shown at once. Default `5` (full) or `1` (compact).
- `labelWidth`, `valueWidth`: fixed widths in cells. Default to the longest text.
- `valueAlign`: `"end"` (default) or `"start"`.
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
- When label and value do not fit side by side, the value moves under the
  label. Text that still does not fit ends in `…`.
- Rotation pauses while hovered, focused, or off-screen, and with
  `prefers-reduced-motion` (manual next still works, without flaps).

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
