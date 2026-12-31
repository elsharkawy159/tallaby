import type { SearchGroup } from "../store-connector.types";

/**
 * LIKE patterns for text that `searchTextSql` prepared: one spelling, words
 * parted by single spaces, a space at each end. Words hold only letters and
 * digits, so no pattern character can come from a shopper.
 */

const safe = (word: string) => /^[\p{L}\p{N}]+$/u.test(word);

export function exactPatterns(group: SearchGroup): string[] {
  return group.filter(safe).flatMap((word) => {
    // "42" is not "420", and two letters are inside too many words.
    if (/^\d+$/.test(word) || word.length < 3) return [`% ${word} %`, `% ال${word} %`];
    return word.length < 5 ? [`% ${word}%`, `% ال${word}%`] : [`%${word}%`];
  });
}

/** Whole words only: leaving out "شمع" keeps a "شمعدان". */
export const wordPatterns = (group: SearchGroup): string[] => group.filter(safe).flatMap((word) => [`% ${word} %`, `% ال${word} %`]);

/** The same words with one letter wrong, missing, added or two swapped. */
export function typoPatterns(group: SearchGroup): string[] {
  const word = group[0];
  if (!word || !safe(word) || /\d/.test(word) || word.length < 4 || word.length > 14) return [];
  const letters = [...word];
  const variants = new Set<string>();
  for (let i = 0; i < letters.length; i++) {
    const before = letters.slice(0, i).join("");
    const after = letters.slice(i + 1).join("");
    variants.add(`${before}_${after}`);
    variants.add(`${before}_${letters[i]}${after}`);
    if (word.length > 4) variants.add(before + after);
    if (letters[i + 1]) variants.add(before + letters[i + 1] + letters[i] + letters.slice(i + 2).join(""));
  }
  return [...variants].flatMap((variant) => [`% ${variant}%`, `% ال${variant}%`]);
}

const FRANCO: [RegExp, string][] = [
  [/sh|ch/g, "ش"], [/kh|5/g, "خ"], [/gh/g, "غ"], [/th/g, "ث"], [/3/g, "ع"], [/7/g, "ح"], [/2/g, "ق"],
  [/b|p/g, "ب"], [/t/g, "ت"], [/g|j/g, "ج"], [/d/g, "د"], [/r/g, "ر"], [/z/g, "ز"], [/s/g, "س"], [/f|v/g, "ف"],
  [/k|c|q/g, "ك"], [/l/g, "ل"], [/m/g, "م"], [/n/g, "ن"], [/h/g, ""], [/[aeiouwy]/g, ""],
];

/** "samsonag" and Franco words by their consonants in Arabic, for `skeletonSql` text. */
export function francoPattern(group: SearchGroup): string | null {
  const word = group[0];
  if (!word || !/^[a-z][a-z0-9]*$|^[2357][a-z][a-z0-9]*$/.test(word)) return null;
  const bones = FRANCO.reduce((text, [from, to]) => text.replace(from, to), word).replace(/(.)\1+/g, "$1");
  return [...bones].length >= 3 && safe(bones) ? `% ${bones}%` : null;
}
