import { normalizeDocsSearch } from "@workspace/lib/docs/docs-search";

/** The words of a message in one spelling: Arabic letters and digits unified, no punctuation. */
export function wordsOf(text: string): string[] {
  return normalizeDocsSearch(text)
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .split(" ")
    .filter(Boolean);
}

/** "بالشنطه", "والشنطه", "للشنطه" and "الشنطه" are all "شنطه". */
export function withoutArticle(word: string): string {
  return word.length > 4 ? word.replace(/^(?:[وفبك]?ال|ول?ل|لل)(?=.{3})/, "") : word;
}
