import bundleJson from "./docs-bundle.generated.json";
import type { DocsBundle, DocsBundleLocale, DocsBundlePage } from "./docs-bundle.types";
import { DOCS_LINKS } from "./docs-links";
import { DOCS_MIN_TOPIC_SCORE, docsKeywordScore, prepareDocsSearch, scoreDocsPages, type PreparedDocsEntry } from "./docs-search.lib";
import { docsQuestionConcepts, docsSearchPhrase } from "./docs-words.lib";

export { docsQuestionConcepts };

/**
 * Tallaby Mate's docs knowledge (docs/plans/tallaby-mate.md §3, §5.1): finds
 * the docs.tallaby.com pages that answer a seller's question, from the bundle
 * that `pnpm --filter @workspace/lib docs:bundle` writes. Server only: the
 * bundle is about 1 MB and must never reach the browser.
 */

const bundle = bundleJson as DocsBundle;

/** Changes whenever a docs page changes: part of Mate's answer cache key. */
export const DOCS_BUNDLE_VERSION: string = bundle.version;

export type DocsKnowledgePage = {
  /** "/section/slug", without a language. */
  path: string;
  title: string;
  description: string;
  section: string;
  /** The page's Markdown, at most DOCS_KNOWLEDGE_BODY_MAX characters. */
  body: string;
};

export const DOCS_KNOWLEDGE_BODY_MAX = 6000;

/** Mate caps a question at 500 characters; this only bounds the work here. */
const QUESTION_MAX = 1000;

/** The guide of the dashboard page the seller is on counts this much more, when it matches the question at all. */
const PAGE_BOOST = 1.5;

type LocaleIndex = { pages: DocsBundlePage[]; prepared: PreparedDocsEntry[]; byPath: ReadonlyMap<string, DocsBundlePage>; paths: ReadonlySet<string> };

const indexes = new Map<DocsBundleLocale, LocaleIndex>();

/** A page's text for scoring: code blocks and link addresses out (a link to a coupons page doesn't make a page about coupons), inline code apart. */
function searchFields(body: string): { text: string; code: string } {
  const prose = body.replace(/^(```|~~~)[^\n]*\n[\s\S]*?^\1[^\n]*$/gm, " ").replace(/\]\([^)\s]*\)/g, "]");
  const code = [...prose.matchAll(/`([^`\n]+)`/g)].map((match) => match[1]).join(" ");
  return { text: prose, code };
}

/** Built once per language, on first use. */
function localeIndex(locale: DocsBundleLocale): LocaleIndex {
  let index = indexes.get(locale);
  if (!index) {
    const pages = bundle.pages[locale];
    const prepared = prepareDocsSearch(
      pages.map((page) => ({ path: page.path, title: page.title, description: page.description, section: page.section, headings: page.headings, keywords: page.keywords, ...searchFields(page.body) })),
    );
    const byPath = new Map(pages.map((page) => [page.path, page]));
    index = { pages, prepared, byPath, paths: new Set(byPath.keys()) };
    indexes.set(locale, index);
  }
  return index;
}

/** "/ar/stores/<id>/coupons?x=1" → "/stores/[storeId]/coupons". */
function dashboardRoute(pagePath: string): string {
  const path = pagePath.split(/[?#]/)[0]!.replace(/^\/(?:ar|en)(?=\/|$)/, "") || "/";
  const route = path.replace(/^\/stores\/[^/]+(?=\/|$)/, "/stores/[storeId]").replace(/\/+$/, "");
  return route || "/";
}

/** The docs pages that explain the dashboard page at `pagePath`: its own entry, else the nearest parent's ("/" only exactly). */
export function docsPathsForDashboardPage(pagePath: string): string[] {
  const route = dashboardRoute(pagePath);
  const keys = Object.keys(DOCS_LINKS).filter((key) => key.startsWith("/") && !key.includes("#"));
  const key = keys.includes(route)
    ? route
    : keys.filter((candidate) => candidate !== "/" && route.startsWith(`${candidate}/`)).sort((a, b) => b.length - a.length)[0];
  return key ? [DOCS_LINKS[key]!.split("#")[0]!] : [];
}

function capBody(body: string): string {
  if (body.length <= DOCS_KNOWLEDGE_BODY_MAX) return body;
  const paragraph = body.lastIndexOf("\n\n", DOCS_KNOWLEDGE_BODY_MAX);
  const line = body.lastIndexOf("\n", DOCS_KNOWLEDGE_BODY_MAX);
  const cut = paragraph >= DOCS_KNOWLEDGE_BODY_MAX / 2 ? paragraph : line >= DOCS_KNOWLEDGE_BODY_MAX / 2 ? line : DOCS_KNOWLEDGE_BODY_MAX;
  return body.slice(0, cut).trimEnd();
}

const knowledgePage = (page: DocsBundlePage): DocsKnowledgePage => ({
  path: page.path,
  title: page.title,
  description: page.description,
  section: page.section,
  body: capBody(page.body),
});

/**
 * The docs pages that best answer a question, best first, at most `limit`.
 * Each word (or synonym group) adds its best score on the page, times its
 * rarity (a word on fewer pages counts more, so "categories" beats "products");
 * the guide of the dashboard page the seller is on gets a boost. A page whose
 * topic words score under DOCS_MIN_TOPIC_SCORE doesn't match, unless the question
 * is one of its `keywords`, which comes first. A question with no
 * topic words returns that guide alone; nothing that matches returns [].
 */
export function findDocsForQuestion({
  question,
  locale,
  pagePath,
  limit = 3,
}: {
  question: string;
  locale: DocsBundleLocale;
  pagePath?: string;
  limit?: number;
}): DocsKnowledgePage[] {
  const index = localeIndex(locale);
  const boosted = new Set(pagePath ? docsPathsForDashboardPage(pagePath) : []);
  const concepts = docsQuestionConcepts(question.slice(0, QUESTION_MAX));

  const phrase = docsSearchPhrase(question.slice(0, QUESTION_MAX));
  const keywords = index.prepared.map((item) => docsKeywordScore(item, phrase, { whole: true }));

  // Only verbs or "store" ("how do I add one?") say no more than no words at all.
  if (!keywords.some(Boolean) && !concepts.some((concept) => concept.weight >= 1)) {
    return [...boosted].flatMap((path) => index.byPath.get(path) ?? []).slice(0, limit).map(knowledgePage);
  }

  return scoreDocsPages(index.prepared, concepts)
    .map((found, position) => {
      const page = index.pages[position]!;
      let score = (found.topic < DOCS_MIN_TOPIC_SCORE ? 0 : found.score) + keywords[position]!;
      if (boosted.has(page.path)) score *= PAGE_BOOST;
      return { score, page };
    })
    .filter((match) => match.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.max(0, limit))
    .map((match) => knowledgePage(match.page));
}

/** One page by its "/section/slug" (a "#heading" is ignored), or null. */
export function docsPageByPath(locale: DocsBundleLocale, path: string): DocsKnowledgePage | null {
  const page = localeIndex(locale).byPath.get(path.split("#")[0]!);
  return page ? knowledgePage(page) : null;
}

/** Every page path of a language, to check the links an AI answer returns. */
export function docsPagePaths(locale: DocsBundleLocale): ReadonlySet<string> {
  return localeIndex(locale).paths;
}
