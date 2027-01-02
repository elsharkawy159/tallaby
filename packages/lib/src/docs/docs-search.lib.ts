/**
 * Docs search, in the browser over one JSON file per language (apps/marketing
 * docs-files.server.ts writes it), and on the dashboard server for Tallaby Mate
 * (docs-knowledge.server.ts). Pure, with no Node imports: it ships to the browser.
 */

import { docsQuestionConcepts, docsSearchPhrase, docsSearchTerms, normalizeDocsSearch, type DocsQuestionConcept } from "./docs-words.lib";

export { docsSearchTerms, normalizeDocsSearch };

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
  /** Searches this page answers best, in the words people type: "pricing", «بكام». */
  keywords?: readonly string[];
};

export type DocsSearchResult = {
  path: string;
  title: string;
  description: string;
  section: string;
  /** The heading that answers the search better than the title. */
  heading: { id: string; text: string } | null;
};

export type PreparedDocsEntry = {
  entry: DocsSearchEntry;
  title: string;
  headings: string[];
  description: string;
  code: string;
  text: string;
  /** As docsSearchPhrase writes a search. */
  keywords: string[];
};

export function prepareDocsSearch(entries: readonly DocsSearchEntry[]): PreparedDocsEntry[] {
  return entries.map((entry) => ({
    entry,
    title: normalizeDocsSearch(entry.title),
    headings: entry.headings.map((heading) => normalizeDocsSearch(heading.text)),
    description: normalizeDocsSearch(entry.description),
    code: normalizeDocsSearch(entry.code),
    text: normalizeDocsSearch(entry.text),
    keywords: (entry.keywords ?? []).map(docsSearchPhrase),
  }));
}

const startsWord = (value: string, term: string) => value === term || value.startsWith(term) || value.includes(` ${term}`) || value.includes(` ال${term}`);

const includes = (value: string, term: string) => value.includes(term);

/** One word's score on one page, 0 when the page doesn't have it: title most, then headings, code, description, text. */
function scoreDocsTerm(item: PreparedDocsEntry, term: string, has: (value: string, term: string) => boolean): number {
  return (
    (has(item.title, term) ? (startsWord(item.title, term) ? 40 : 25) : 0) +
    (item.headings.some((heading) => has(heading, term)) ? 12 : 0) +
    (has(item.code, term) ? 8 : 0) +
    (has(item.description, term) ? 6 : 0) +
    (has(item.text, term) ? 2 : 0)
  );
}

/** Words that mean the seller asks about the API or code, where the developers and code pages belong. */
const TECH_WORDS = ["api", "webhook", "liquid", "css", "html", "json", "endpoint", "token", "developer", "code", "كود", "مطور", "برمج", "ويبهوك"].map(
  normalizeDocsSearch,
);

/** Developer and code pages repeat the seller pages' words; without a tech word they count half. */
const TECH_SECTIONS = /^\/(?:developers|code)\//;

/** Only the words outside a synonym group: "discount code" is a coupon, not code. A field name ("product.price") is code too. */
const isTechnical = (concepts: readonly DocsQuestionConcept[]) =>
  concepts.some(({ terms }) => terms.length === 1 && (/[a-z][._][a-z]/.test(terms[0]!) || TECH_WORDS.some((word) => terms[0]!.startsWith(word))));

const sectionFactor = (item: PreparedDocsEntry, technical: boolean) => (!technical && TECH_SECTIONS.test(item.entry.path) ? 0.5 : 1);

/** Another spelling than the one typed counts this much. */
const SYNONYM_FACTOR = 0.8;

const wordStarts = new Map<string, RegExp>();

/** The term begins a word, after a joined «و» or «ال»: «شعار» (logo) is in «والشعار», not in «إشعار» (notification). */
function beginsWord(value: string, term: string): boolean {
  let pattern = wordStarts.get(term);
  if (!pattern) wordStarts.set(term, (pattern = new RegExp(`(?<![\\p{L}\\p{N}])[وفبلك]?(?:ال|لل)?${term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "u")));
  return pattern.test(value);
}

/** A word (or synonym group) on one page: its typed spelling's score, or a little less for another spelling. */
function conceptScore(item: PreparedDocsEntry, concept: DocsQuestionConcept): number {
  let best = 0;
  for (const term of concept.terms) {
    const score = concept.typed.includes(term) ? scoreDocsTerm(item, term, includes) : scoreDocsTerm(item, term, beginsWord) * SYNONYM_FACTOR;
    if (score > best) best = score;
  }
  return best * concept.weight;
}

/**
 * A page answers only when the search's topic words (not the verbs or "store",
 * which weigh less than 1) reach this score on it: one word in its description,
 * or three in its text. Less is a passing mention, so "who won the match" finds
 * nothing.
 */
export const DOCS_MIN_TOPIC_SCORE = 6;

/** More than a page can score on its words, so the page named for a search comes first. */
const KEYWORD_SCORE = 1000;
const KEYWORD_START_SCORE = 20;
const KEYWORD_START_MIN = 3;

/** The search is one of the page's keywords, or (while typing) the start of one. */
export function docsKeywordScore(item: PreparedDocsEntry, phrase: string, { whole = false } = {}): number {
  if (!phrase) return 0;
  if (item.keywords.includes(phrase)) return KEYWORD_SCORE;
  return !whole && phrase.length >= KEYWORD_START_MIN && item.keywords.some((keyword) => keyword.startsWith(phrase)) ? KEYWORD_START_SCORE : 0;
}

export type DocsPageScore = {
  /** The topic words alone, to compare with DOCS_MIN_TOPIC_SCORE. */
  topic: number;
  /** Every word, times its rarity: a word on fewer pages says more about which page is meant. */
  score: number;
};

/** How well each page answers, in the order of `index`. Not every word has to be on a page. */
export function scoreDocsPages(index: readonly PreparedDocsEntry[], concepts: readonly DocsQuestionConcept[]): DocsPageScore[] {
  const scores = index.map((item) => concepts.map((concept) => conceptScore(item, concept)));
  const rarity = concepts.map((_, c) => {
    const pagesWithIt = scores.filter((row) => row[c]! > 0).length;
    return Math.log((1 + scores.length) / (1 + pagesWithIt)) + 1;
  });
  const technical = isTechnical(concepts);
  return scores.map((row, position) => {
    const factor = sectionFactor(index[position]!, technical);
    return {
      topic: factor * row.reduce((sum, found, c) => (concepts[c]!.weight >= 1 ? sum + found : sum), 0),
      score: factor * row.reduce((sum, found, c) => sum + found * rarity[c]!, 0),
    };
  });
}

/**
 * The pages for a search, best first: a page with the search in its `keywords`,
 * then pages that have every word (or a synonym of it), where words in the title
 * count most, then headings, code, description, text. When no page has them all,
 * the pages that answer most of the search.
 */
export function searchDocs(index: readonly PreparedDocsEntry[], query: string, limit = 8): DocsSearchResult[] {
  const typed = docsSearchTerms(query);
  if (!typed.length) return [];
  const phrase = docsSearchPhrase(query);
  const topic = docsQuestionConcepts(query);
  // Only words like "help" or one letter: search for them as typed.
  const concepts = topic.length ? topic : typed.map((term): DocsQuestionConcept => ({ terms: [term], typed: [term], weight: 1 }));

  const technical = isTechnical(concepts);

  let matches = index.flatMap((item) => {
    const keyword = docsKeywordScore(item, phrase);
    const scores = concepts.map((concept) => conceptScore(item, concept));
    if (!keyword && scores.includes(0)) return [];
    return [{ item, keyword, score: keyword + sectionFactor(item, technical) * scores.reduce((sum, score) => sum + score, 0) }];
  });
  if (!matches.length) {
    matches = scoreDocsPages(index, concepts).flatMap(({ topic: found, score }, position) =>
      found >= DOCS_MIN_TOPIC_SCORE ? [{ item: index[position]!, keyword: 0, score }] : [],
    );
  }

  return matches
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ item, keyword }) => {
      const { path, title, description, section, headings } = item.entry;
      const has = (value: string) => concepts.every(({ terms, typed }) => terms.some((term) => (typed.includes(term) ? includes : beginsWord)(value, term)));
      const headingIndex = keyword || has(item.title) ? -1 : item.headings.findIndex(has);
      return { path, title, description, section, heading: headings[headingIndex] ?? null };
    });
}
