# Changelog

All notable changes to this project are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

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

[Unreleased]: https://github.com/galtzo-floss/flappy-board/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/galtzo-floss/flappy-board/releases/tag/v0.1.0
