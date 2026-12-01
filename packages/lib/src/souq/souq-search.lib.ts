const MAX_TERMS = 6;

/** Lowercase, strip Arabic marks and tatweel, unify alef, teh marbuta and alef maksura. */
export function normalizeArabicSearch(text: string): string {
  return text
    .toLowerCase()
    .replace(new RegExp("[\u064B-\u065F\u0670\u0640]", "g"), "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/\s+/g, " ")
    .trim();
}

export function souqSearchTerms(q: string | null): string[] {
  if (!q) return [];
  const seen = new Set<string>();
  for (const term of normalizeArabicSearch(q).split(" ")) {
    if (term.length >= 2) seen.add(term);
  }
  return [...seen].slice(0, MAX_TERMS);
}

/** Escapes LIKE wildcards (backslash is the escape character). */
export function escapeLikePattern(term: string): string {
  return term.replace(/[\\%_]/g, (c) => `\\${c}`);
}
