# Changelog

All notable changes to this project are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- Svelte 5 + TypeScript package scaffold, CI, and tag-driven npm release.
- `FlappyBoard` component, ported from Palmyra's split-flap board: staggered
  flaps, responsive column fitting (inline, stacked, then truncated), fixed
  height, and a reduced-motion fallback.
- Headless `BoardController` with rotation, pause reasons, next/previous, and
  group switching. Usable without Svelte.
- Layout helpers: `computeBoardLayout`, `rowLines`, `fitCells`,
  `columnsForWidth`.
