// Palmyra's original split-flap layout, vendored unchanged (MIT, with the
// owner's permission) so flappy-board's wrap layout can be tested against it.
// Source: 9thBit-llc/palmyra src/components/split-flap-layout.ts @ 0ba5658.
export type SplitFlapLayout = {
  boardWidth: number;
  brandTopLine: string[];
  brandSpillLine: string[];
  paddedBrandLine: string[];
  paddedBrandSpillLine: string[];
  paddedTermCharacters: string[][];
  termSlotWidth: number;
  stackTermsBelowBrandSpill: boolean;
};

type SplitFlapLayoutOptions = {
  allowBrandSpill?: boolean;
  stackTermsBelowBrandSpill?: boolean;
};

export function normalizeSplitFlapText(value: string) {
  return value.toUpperCase();
}

export function getSplitFlapCharacters(value: string) {
  return Array.from(normalizeSplitFlapText(value));
}

export function padSplitFlapCharacters(characters: string[], length: number) {
  return [
    ...characters,
    ...Array.from(
      { length: Math.max(length - characters.length, 0) },
      () => " ",
    ),
  ];
}

function getNormalizedTerms(source: string[]) {
  return source
    .map((term) => getSplitFlapCharacters(term))
    .filter((term) => term.length > 0);
}

function stripLeadingSpaces(characters: string[]) {
  const firstNonSpaceIndex = characters.findIndex((char) => char !== " ");
  return firstNonSpaceIndex === -1 ? [] : characters.slice(firstNonSpaceIndex);
}

export function computeSplitFlapLayout(
  brandName: string,
  terms: string[] = [],
  {
    allowBrandSpill = true,
    stackTermsBelowBrandSpill = false,
  }: SplitFlapLayoutOptions = {},
): SplitFlapLayout {
  const boardBrandName = getSplitFlapCharacters(brandName);
  const normalizedTermCharacters = getNormalizedTerms(terms);
  const maxTermLength = Math.max(
    ...normalizedTermCharacters.map((term) => term.length),
    0,
  );

  if (!allowBrandSpill) {
    const boardWidth = Math.max(boardBrandName.length, maxTermLength);
    const paddedBrandLine = padSplitFlapCharacters(boardBrandName, boardWidth);
    const paddedTermCharacters = normalizedTermCharacters.map((term) =>
      padSplitFlapCharacters(term, boardWidth),
    );

    return {
      boardWidth,
      brandTopLine: boardBrandName,
      brandSpillLine: [],
      paddedBrandLine,
      paddedBrandSpillLine: [],
      paddedTermCharacters,
      termSlotWidth: boardWidth,
      stackTermsBelowBrandSpill: false,
    };
  }

  const rawMaxTermLength = Math.max(
    ...normalizedTermCharacters.map((term) => term.length),
    0,
  );
  const unspacedBalancedRowWidth = Math.max(
    rawMaxTermLength,
    Math.ceil((boardBrandName.length + rawMaxTermLength) / 2),
  );
  const mightSpillBrand = boardBrandName.length > unspacedBalancedRowWidth;
  const rowTermCharacters = stackTermsBelowBrandSpill
    ? normalizedTermCharacters
    : mightSpillBrand
      ? normalizedTermCharacters.map((term) => stripLeadingSpaces(term))
      : normalizedTermCharacters;
  const balancedMaxTermLength = Math.max(
    ...rowTermCharacters.map((term) => term.length),
    0,
  );
  const balancedRowWidth = Math.max(
    balancedMaxTermLength,
    Math.ceil(
      (boardBrandName.length +
        balancedMaxTermLength +
        (mightSpillBrand ? 1 : 0)) /
        2,
    ),
  );
  const boardWidth = stackTermsBelowBrandSpill
    ? Math.max(rawMaxTermLength, Math.ceil(boardBrandName.length / 2))
    : Math.max(
        balancedMaxTermLength,
        Math.min(boardBrandName.length, balancedRowWidth),
      );
  const brandTopLine = boardBrandName.slice(0, boardWidth);
  const brandSpillLine = boardBrandName.slice(boardWidth);
  const spillSpacerWidth =
    brandSpillLine.length > 0 && !stackTermsBelowBrandSpill ? 1 : 0;
  const termSlotWidth = Math.max(
    stackTermsBelowBrandSpill
      ? boardWidth
      : boardWidth - brandSpillLine.length - spillSpacerWidth,
    0,
  );
  const paddedBrandLine = padSplitFlapCharacters(brandTopLine, boardWidth);
  const paddedBrandSpillLine = padSplitFlapCharacters(
    brandSpillLine,
    stackTermsBelowBrandSpill ? boardWidth : brandSpillLine.length,
  );
  const paddedTermCharacters = rowTermCharacters.map((term) =>
    padSplitFlapCharacters(term, termSlotWidth),
  );

  return {
    boardWidth,
    brandTopLine,
    brandSpillLine,
    paddedBrandLine,
    paddedBrandSpillLine,
    paddedTermCharacters,
    termSlotWidth,
    stackTermsBelowBrandSpill,
  };
}
