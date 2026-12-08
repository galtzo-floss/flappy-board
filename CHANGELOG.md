# Changelog

All notable changes to this project are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.3.1] - 2026-12-08

### Fixed

- Flips now follow a physical split-flap. The old lower half stays until the
  new one lands on it, and the upper leaf finishes falling before the lower
  leaf moves. Before, the new lower half showed at once and both leaves moved
  together.

### Changed

- `--flappy-flip-overlap` now means how early the lower leaf starts before the
  upper leaf reaches vertical. Its default is `0ms` (was a `70ms` delay from
  the start of the flip).

## [0.3.0]

### Added

- `flappy-board/svg` generates self-contained split-flap SVG images for READMEs
  and other image embeds. Images loop through supplied phrases with configurable
  timing and colors, and show the first phrase with reduced motion.

## [0.2.0] - 2026-12-07

### Added

- `labelOverflow="wrap"`: a stacked label too wide for the board wraps
  instead of being cut, flowing onto the value's line or onto its own line.
  `preferWrap` balances it over two lines even when it fits. Ported from
  Palmyra, and tested cell by cell against Palmyra's original layout.
- `display="phrase"`: whole-text labels and values that swap as a unit, for
  scripts that cannot be split into cells and right-to-left pages.
- `uppercase` prop (uppercases in JavaScript), `dir`, `fitMetrics`, and
  `style` props.
- `rowCells` and `boardText` layout helpers.
- `<flappy-board>` attributes `label-overflow`, `prefer-wrap`, `uppercase`,
  and `display`.

### Changed

- Cell text is uppercased in JavaScript rather than CSS.
  `--flappy-text-transform` now defaults to `none`.
- The `palmyra` theme shrinks cells in containers narrower than `48rem`,
  matching Palmyra's header on phones, and styles phrase display.

## [0.1.0] - 2026-12-07

First release. The board was originally built for Palmyra and is released
under MIT with the owner's permission.

### Added

- `FlappyBoard` Svelte 5 component: rows of `label` / `value` pairs with
  optional switchable groups, staggered split flaps, and a fixed height.
- `full` and `compact` variants.
- Fitting: label and value share a line, numbers shorten (`48.2M`), the value
  moves under the label, then text is cut with `…`. The `layout` prop picks
  `auto`, `inline`, or `stacked`. Cut rows get a `title` with the full text.
- Props for groups, interval, rows per page, widths, alignment, `locale`, and
  `reducedMotion`. Bindable `group` and `paused`. Callbacks `onadvance`,
  `ongroupchange`, and `onpausechange`. Methods `next`, `previousPage`,
  `pause`, `resume`, and `selectGroup`.
- Theming: every visual is a documented `--flappy-*` custom property,
  including flap timing. Example themes ship as
  `flappy-board/themes/{neutral,neon,palmyra}.css`.
- Accessibility: server-rendered rows are a plain list of links before or
  without JavaScript. The flap glyphs are hidden from screen readers, and
  each row's full text is exposed once. Rotation is silent, and changes the
  viewer makes are announced politely. Rotation pauses on hover, focus,
  off-screen, and with `prefers-reduced-motion`.
- `<flappy-board>` custom element for pages without Svelte, published as
  `flappy-board/standalone` (about 26 KB gzipped, Svelte bundled).
- Headless `BoardController` and layout helpers (`computeBoardLayout`,
  `rowLines`, `fitCells`, `columnsForWidth`).
- Demo site at https://galtzo-floss.github.io/flappy-board/.

[Unreleased]: https://github.com/galtzo-floss/flappy-board/compare/v0.3.0...HEAD
[0.3.0]: https://github.com/galtzo-floss/flappy-board/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/galtzo-floss/flappy-board/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/galtzo-floss/flappy-board/releases/tag/v0.1.0
