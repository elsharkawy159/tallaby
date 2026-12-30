/**
 * Monaco's own words in the seller's language (ROADMAP F-119j). Monaco has no
 * Arabic; it looks every text up by number in one global list before it falls
 * back to its English. The numbers belong to the pinned version of
 * `monaco-editor`: `monaco-words.test.ts` fails when an upgrade moves them.
 */

/** Number → [the English it stands for, our own text]. */
export const MONACO_WORDS = {
  2: ["Match Case", "matchCase"],
  3: ["Match Whole Word", "byWord"],
  4: ["Use Regular Expression", "regexp"],
  6: ["Preserve Case", "preserveCase"],
  1025: ["Find / Replace", "find"],
  1026: ["Find", "find"],
  1027: ["Find", "find"],
  1028: ["Previous Match", "previous"],
  1029: ["Next Match", "next"],
  1030: ["Find in Selection", "inSelection"],
  1031: ["Close", "close"],
  1032: ["Replace", "replace"],
  1033: ["Replace", "replace"],
  1034: ["Replace", "replace"],
  1035: ["Replace All", "replaceAll"],
  1036: ["Toggle Replace", "toggleReplace"],
  1038: ["{0} of {1}", "count"],
  1039: ["No results", "noResults"],
  1074: ["Click to expand the range.", "expand"],
  1075: ["Click to collapse the range.", "collapse"],
  1089: ["Error", "problem"],
  1094: ["{0} of {1} problems", "count"],
  1095: ["{0} of {1} problem", "count"],
  1204: ["View Problem", "viewProblem"],
  1205: ["No quick fixes available", "noFixes"],
  1206: ["Checking for quick fixes...", "loading"],
  1207: ["No quick fixes available", "noFixes"],
  1564: ["Loading...", "loading"],
  1565: ["No suggestions.", "noSuggestions"],
} as const satisfies Record<number, readonly [english: string, key: string]>;

export type MonacoWord = (typeof MONACO_WORDS)[keyof typeof MONACO_WORDS][1];

/** Call it before Monaco loads: most of its texts are read once, while its files run. */
export function setMonacoWords(word: (key: MonacoWord) => string): void {
  const messages: string[] = [];
  for (const [number, [, key]] of Object.entries(MONACO_WORDS)) messages[Number(number)] = word(key);
  (globalThis as { _VSCODE_NLS_MESSAGES?: string[] })._VSCODE_NLS_MESSAGES = messages;
}
