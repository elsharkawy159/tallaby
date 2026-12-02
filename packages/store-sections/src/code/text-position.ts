/**
 * Lines and columns in a text. A leaf module: `blocked.ts` and
 * `code-issues.ts` (which imports `blocked.ts`) both need it.
 */
export type TextPosition = { line: number; column: number };

/**
 * 1-based line and column of offsets in `text`. The line starts are found once,
 * on the first call, so a text with thousands of problems is read once and not
 * once per problem.
 */
export function positionsIn(text: string): (offset: number) => TextPosition {
  let starts: number[] | undefined;
  return (offset) => {
    if (!starts) {
      starts = [0];
      for (let at = text.indexOf("\n"); at >= 0; at = text.indexOf("\n", at + 1)) starts.push(at + 1);
    }
    const end = Math.min(Math.max(offset, 0), text.length);
    // The last line that starts at or before the offset.
    let low = 0;
    let high = starts.length - 1;
    while (low < high) {
      const middle = (low + high + 1) >> 1;
      if (starts[middle]! <= end) low = middle;
      else high = middle - 1;
    }
    return { line: low + 1, column: end - starts[low]! + 1 };
  };
}

/** One offset's place. For more than a few offsets of one text use `positionsIn`. */
export const positionAt = (text: string, offset: number): TextPosition => positionsIn(text)(offset);
