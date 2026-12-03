/** Docs search, in the browser over one JSON file per language (docs-files.server.ts writes it). */

export type DocsSearchEntry = {
  /** "/section/slug", without a language. */
  path: string;
  title: string;
  description: string;
  /** The section's title. */
  section: string;
  headings: { id: string; text: string }[];
  /** The page's inline code: field names, filters, settings. */
  code: string;
  /** The start of the page's text. */
  text: string;
};

export type DocsSearchResult = {
  path: string;
  title: string;
  description: string;
  section: string;
  /** The heading that answers the search better than the title. */
  heading: { id: string; text: string } | null;
};

/**
 * One spelling for what people type in different ways: أ إ آ ٱ → ا, ة → ه,
 * ى → ي, no harakat or tatweel, Arabic digits as 0-9, lowercase.
 */
export function normalizeDocsSearch(value: string): string {
  return value
    .toLowerCase()
    .replace(/[ؐ-ًؚ-ٰٟـ]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/\s+/g, " ")
    .trim();
}

type PreparedEntry = {
  entry: DocsSearchEntry;
  title: string;
  headings: string[];
  description: string;
  code: string;
  text: string;
};

export function prepareDocsSearch(entries: readonly DocsSearchEntry[]): PreparedEntry[] {
  return entries.map((entry) => ({
    entry,
    title: normalizeDocsSearch(entry.title),
    headings: entry.headings.map((heading) => normalizeDocsSearch(heading.text)),
    description: normalizeDocsSearch(entry.description),
    code: normalizeDocsSearch(entry.code),
    text: normalizeDocsSearch(entry.text),
  }));
}

/** The words of a search. "المنتجات" also finds "منتجات": a longer word drops its article. */
function searchTerms(query: string): string[] {
  return normalizeDocsSearch(query)
    .split(" ")
    .filter(Boolean)
    .map((term) => (term.length > 4 && term.startsWith("ال") ? term.slice(2) : term));
}

/** Every word must be somewhere on the page; words in the title count most, then headings, code, description, text. */
export function searchDocs(index: readonly PreparedEntry[], query: string, limit = 8): DocsSearchResult[] {
  const terms = searchTerms(query);
  if (!terms.length) return [];
  const startsWord = (value: string, term: string) => value === term || value.startsWith(term) || value.includes(` ${term}`) || value.includes(` ال${term}`);

  return index
    .map((item) => {
      let score = 0;
      for (const term of terms) {
        const found =
          (item.title.includes(term) ? (startsWord(item.title, term) ? 40 : 25) : 0) +
          (item.headings.some((heading) => heading.includes(term)) ? 12 : 0) +
          (item.code.includes(term) ? 8 : 0) +
          (item.description.includes(term) ? 6 : 0) +
          (item.text.includes(term) ? 2 : 0);
        if (!found) return null;
        score += found;
      }
      const inTitle = terms.every((term) => item.title.includes(term));
      const headingIndex = inTitle ? -1 : item.headings.findIndex((heading) => terms.every((term) => heading.includes(term)));
      const { path, title, description, section, headings } = item.entry;
      return { score, result: { path, title, description, section, heading: headings[headingIndex] ?? null } };
    })
    .filter((match) => match !== null)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((match) => match.result);
}
