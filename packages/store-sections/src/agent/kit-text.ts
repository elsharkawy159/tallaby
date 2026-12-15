/**
 * How the Liquid library's words are matched (ROADMAP F-146): the AI's ready
 * section picks (`kit-catalog.ts`) and the editor's Add › Sections search use
 * this one folding, so a seller finds the same sections either way. Pure, no
 * imports: safe in the browser.
 */

/** Lowercase, Arabic letter forms folded (أ/إ/آ → ا, ة → ه, ى → ي), marks and tatweel dropped, spaces collapsed. */
export function normalizeKitText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[ً-ٰٟـ]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/\s+/g, " ")
    .trim();
}

const escapeRe = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const ARABIC = /[؀-ۿ]/;

/** The attached Arabic prefixes a word may take: و ف ب ل ك, ال, لل. */
export const ARABIC_WORD_PREFIX = "(?:[وفبلك]?(?:ال)?|لل)?";

/**
 * A pattern that finds `word` at the start of a word (so "question" matches
 * "questions"). An Arabic word may take the usual attached prefixes.
 */
export function wordStartPattern(word: string): RegExp {
  const kw = escapeRe(normalizeKitText(word));
  const prefix = ARABIC.test(word) ? ARABIC_WORD_PREFIX : "";
  return new RegExp(`(?:^|[^\\p{L}\\p{N}])${prefix}${kw}`, "u");
}

/** `word` (normalised) without one leading attached Arabic prefix (والـ, بالـ, للـ, الـ …), when at least two letters remain; else the word. */
export function stripArabicPrefix(word: string): string {
  const match = /^(?:[وفبك]?ال|لل)(.+)$/u.exec(normalizeKitText(word));
  return match && match[1]!.length >= 2 ? match[1]! : normalizeKitText(word);
}
