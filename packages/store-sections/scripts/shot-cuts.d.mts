export const TOP_HEIGHT: Readonly<Record<string, number>>;
export const PART: Readonly<{ width: number; height: number; count: number; quality: number }>;
/** Where the parts of a 1200 px wide page start, from how much each of its rows changes. */
export function partTops(noise: readonly number[], pageHeight: number): number[];
