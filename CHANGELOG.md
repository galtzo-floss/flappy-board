# Changelog

All notable changes to this project are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- Demo site (`demo/`, deployed to GitHub Pages) with both variants, every
  theme in light and dark, reduced motion, and a server-rendered no-JS
  board. Playwright screenshot tests run against it at desktop and mobile
  widths in CI.
- `reducedMotion` prop to force reduced motion on or off.
- `<flappy-board>` custom element for pages without Svelte, published as
  `flappy-board/standalone` (`dist/standalone/flappy-board.js`, about 26 KB
  gzipped with Svelte bundled). Rows come from attributes, properties, or a
  JSON script child. CI enforces a 30 KB gzip budget.
- Accessibility: rows render as a list. Buttons render only after JavaScript
  loads. Viewer-initiated changes are announced politely. Buttons carry
  `aria-controls`. Touch no longer pauses the board.

- Svelte 5 + TypeScript package scaffold, CI, and tag-driven npm release.
- `FlappyBoard` component, ported from Palmyra's split-flap board: staggered
  flaps, responsive column fitting (inline, stacked, then truncated), fixed
  height, and a reduced-motion fallback.
- Headless `BoardController` with rotation, pause reasons, next/previous, and
  group switching. Usable without Svelte.
- Layout helpers: `computeBoardLayout`, `rowLines`, `fitCells`,
  `columnsForWidth`.
- Theming: every visual is a documented `--flappy-*` custom property, including
  flap timing (`--flappy-stagger` replaces the `stagger` prop). Example themes
  ship as `flappy-board/themes/{neutral,neon,palmyra}.css`.
- `full` and `compact` variants. Compact uses smaller cells and stays on one
  line.
- `layout` prop (`auto`, `inline`, `stacked`) and `locale` prop.
- Truncation drops spaces before the ellipsis (`oauth2…`, not `oauth2 …`).
- Numbers are grouped (`48,213,977`) and shorten (`48.2M`) before anything is
  cut. Cut rows get a `title` with the full text.
