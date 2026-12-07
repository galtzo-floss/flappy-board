/** Colors for the neutral SVG palette. Values are six-digit hex colors. */
export interface SvgColors {
  background?: string;
  flap?: string;
  text?: string;
  seam?: string;
}

export interface SvgOptions {
  label: string;
  phrases: readonly string[];
  colors?: SvgColors;
  /** Time between phrases in milliseconds. Use 0 for a static image. */
  interval?: number;
  /** Time for both halves of a flip in milliseconds. */
  flipDuration?: number;
  /** Delay between neighboring cells in milliseconds. */
  stagger?: number;
}

const neutral = {
  background: "#1c1d21",
  flap: "#2a2c31",
  text: "#f4f4f2",
  seam: "#16171a",
};

const cellWidth = 28;
const cellHeight = 42;
const hinge = cellHeight / 2;
const gap = 3;
const padding = 8;
const segmenter = new Intl.Segmenter();

function cleanText(value: string, field: string): string {
  if (typeof value !== "string")
    throw new TypeError(`${field} must be a string`);
  for (const char of value) {
    const code = char.codePointAt(0) ?? 0;
    if (
      (code < 32 && code !== 9 && code !== 10 && code !== 13) ||
      (code >= 0xd800 && code <= 0xdfff) ||
      code === 0xfffe ||
      code === 0xffff
    ) {
      throw new TypeError(`${field} contains an invalid XML character`);
    }
  }
  const normalized = value.trim().replace(/\s+/gu, " ");
  if (!normalized) throw new RangeError(`${field} must contain text`);
  return normalized;
}

function xml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function milliseconds(value: number, min: number, field: string): void {
  if (!Number.isSafeInteger(value) || value < min || value > 60_000) {
    throw new RangeError(`${field} must be an integer from ${min} to 60000 ms`);
  }
}

function characters(value: string): string[] {
  return Array.from(
    segmenter.segment(value.toUpperCase()),
    ({ segment }) => segment,
  );
}

/** Generate a standalone SVG image. Each phrase is a fixed-width row of split flaps. */
export function generateSvg({
  label,
  phrases,
  colors = {},
  interval = 3000,
  flipDuration = 360,
  stagger = 35,
}: SvgOptions): string {
  const name = cleanText(label, "label");
  if (!Array.isArray(phrases) || !phrases.length || phrases.length > 32) {
    throw new RangeError("phrases must contain 1 to 32 strings");
  }
  const values = Array.from(phrases, (value, index) =>
    cleanText(value, `phrases[${index}]`),
  );
  const palette = { ...neutral };
  for (const key of ["background", "flap", "text", "seam"] as const) {
    const color = colors[key] ?? neutral[key];
    if (
      typeof color !== "string" ||
      color.length !== 7 ||
      !/^#[0-9a-f]{6}$/i.test(color)
    ) {
      throw new TypeError(`colors.${key} must be a six-digit hex color`);
    }
    palette[key] = color;
  }
  milliseconds(interval, 0, "interval");
  milliseconds(flipDuration, 1, "flipDuration");
  milliseconds(stagger, 0, "stagger");

  const labelCells = characters(name);
  const frames = values.map(characters);
  const columns = Math.max(...frames.map((frame) => frame.length));
  if (labelCells.length + columns > 64) {
    throw new RangeError("The label and longest phrase must fit in 64 cells");
  }
  const firstFrame = frames[0] ?? [];
  const animated =
    interval > 0 &&
    frames.some((frame) => frame.join("") !== firstFrame.join(""));
  const sweep = flipDuration + (columns - 1) * stagger;
  if (animated && sweep >= interval) {
    throw new RangeError(
      "interval must exceed flipDuration plus the total stagger",
    );
  }

  const glyphs = new Map<string, number>();
  const rules: string[] = [];
  const duration = interval * frames.length;
  const percent = (ms: number) => `${(ms / duration) * 100}%`;
  const cell = (letter: string) => {
    let id = glyphs.get(letter);
    if (id === undefined) {
      id = glyphs.size;
      glyphs.set(letter, id);
    }
    return `<use href="#flappy-glyph-${id}"/>`;
  };

  const cells = labelCells.map(
    (letter, column) =>
      `<g transform="translate(${padding + column * (cellWidth + gap)} ${padding})">${cell(letter)}<use href="#flappy-seam"/></g>`,
  );
  for (let column = 0; column < columns; column++) {
    const letters = frames.map((frame) => frame[column] ?? " ");
    const changes = letters.flatMap((letter, index) => {
      const previous = letters[index - 1];
      return index > 0 && letter !== previous
        ? [{ step: index, from: previous ?? " ", to: letter }]
        : [];
    });
    const first = firstFrame[column] ?? " ";
    const last = letters.at(-1) ?? " ";
    if (last !== first)
      changes.push({ step: frames.length, from: last, to: first });

    const delay = column * stagger;
    const startFor = (step: number) => step * interval - sweep + delay;
    const layers = animated
      ? changes.map(({ step, from, to }, index) => {
          const start = startFor(step);
          const middle = start + flipDuration / 2;
          const end = start + flipDuration;
          const next = changes[index + 1];
          const until = next ? startFor(next.step) : duration;
          const id = `flappy-${column}-${step}`;
          // The old top folds over the new top, then the new bottom unfolds over the old bottom.
          rules.push(
            `.${id}{animation:${id} ${duration}ms step-end infinite}`,
            `.${id}-top{animation:${id}-top ${duration}ms ease-in infinite}`,
            `.${id}-bottom{animation:${id}-bottom ${duration}ms ease-out infinite}`,
            `@keyframes ${id}{0%,${percent(until)}{opacity:0}${percent(start)}{opacity:1}}`,
            `@keyframes ${id}-top{0%,${percent(start)}{transform:scaleY(1)}${percent(middle)},100%{transform:scaleY(0)}}`,
            `@keyframes ${id}-bottom{0%,${percent(middle)}{transform:scaleY(0)}${percent(end)},100%{transform:scaleY(1)}}`,
          );
          return `<g class="${id}" opacity="0">
<g clip-path="url(#flappy-top)">${cell(to)}</g>
<g clip-path="url(#flappy-bottom)">${cell(from)}</g>
<g class="${id}-top" transform-origin="0 ${hinge}px"><g clip-path="url(#flappy-top)">${cell(from)}</g></g>
<g class="${id}-bottom" transform-origin="0 ${hinge}px"><g clip-path="url(#flappy-bottom)">${cell(to)}</g></g>
</g>`;
        })
      : [];
    const x =
      padding + (labelCells.length + column) * (cellWidth + gap) + gap * 2;
    cells.push(`<g transform="translate(${x} ${padding})">
${cell(first)}
${layers.join("\n")}
<use href="#flappy-seam"/>
</g>`);
  }

  const width =
    padding * 2 + (labelCells.length + columns) * (cellWidth + gap) + gap;
  const height = cellHeight + padding * 2;
  const definitions = Array.from(
    glyphs,
    ([letter, id]) => `<g id="flappy-glyph-${id}" clip-path="url(#flappy-cell)">
<rect width="${cellWidth}" height="${cellHeight}" rx="3" fill="${palette.flap}"/>
${letter === " " ? "" : `<text x="${cellWidth / 2}" y="29" text-anchor="middle" fill="${palette.text}" font-family="monospace" font-size="24" font-weight="700">${xml(letter)}</text>`}
</g>`,
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="flappy-title">
<title id="flappy-title">${xml(`${name}: ${values[0]}`)}</title>
${rules.length ? `<style>\n@media (prefers-reduced-motion: no-preference) {\n${rules.join("\n")}\n}\n</style>` : ""}
<defs>
<clipPath id="flappy-cell"><rect width="${cellWidth}" height="${cellHeight}" rx="3"/></clipPath>
<clipPath id="flappy-top"><rect width="${cellWidth}" height="${hinge}"/></clipPath>
<clipPath id="flappy-bottom"><rect y="${hinge}" width="${cellWidth}" height="${hinge}"/></clipPath>
<path id="flappy-seam" d="M0 ${hinge}h${cellWidth}" stroke="${palette.seam}"/>
${definitions.join("\n")}
</defs>
<rect width="${width}" height="${height}" rx="7" fill="${palette.background}"/>
<g aria-hidden="true">
${cells.join("\n")}
</g>
</svg>\n`;
}
