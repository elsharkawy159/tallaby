import bundleJson from "./docs-bundle.generated.json";
import type { DocsBundle, DocsBundleLocale, DocsBundlePage } from "./docs-bundle.types";
import { DOCS_LINKS } from "./docs-links";
import { docsSearchTerms, normalizeDocsSearch, prepareDocsSearch, scoreDocsTerm, type PreparedDocsEntry } from "./docs-search.lib";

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

/**
 * Words people use for the same thing. A group counts as one word of the
 * question, scored by its best spelling on the page; the spelling the seller
 * typed counts fully, the others a little less. Longer spellings are matched
 * first, so "شحن الرصيد" (top up) is the wallet and not shipping. Verbs
 * ("add", "connect") only break ties between topics, so they weigh less.
 */
const SYNONYM_GROUPS: readonly { spellings: readonly string[]; weight?: number }[] = [
  { spellings: ["كوبون", "كود خصم", "كود الخصم", "خصم", "coupon", "discount code", "promo code", "promo", "discount"] },
  { spellings: ["دومين", "نطاق", "domain"] },
  { spellings: ["شحن", "توصيل", "مناطق التوصيل", "delivery", "shipping", "ship", "zone"] },
  // "my delivery guys" are riders: two words, so they win over shipping's "delivery".
  { spellings: ["مندوب", "مناديب", "rider", "courier", "driver", "delivery guy", "delivery boy", "delivery man"] },
  { spellings: ["منتج", "product"] },
  { spellings: ["طلب", "اوردر", "order"] },
  { spellings: ["ثيم", "قالب", "تصميم", "theme", "template"] },
  { spellings: ["محفظه", "رصيد", "شحن الرصيد", "شحن رصيد", "wallet", "balance", "top up"] },
  { spellings: ["دفع", "payment", "pay", "paid"] },
  { spellings: ["بطاقه", "فيزا", "كارت", "card", "visa"] },
  { spellings: ["بيكسل", "بكسل", "pixel", "تتبع", "tracking"] },
  { spellings: ["فيسبوك", "ميتا", "facebook", "meta"] },
  // The docs say «الفئات»; sellers say «تصنيفات».
  { spellings: ["فئه", "فئات", "تصنيف", "category", "categories", "collection"] },
  { spellings: ["مرتجع", "استرجاع", "يرجع", "ترجيع", "الغاء", "return", "refund", "cancel"] },
  { spellings: ["محذوف", "حذف", "مسح", "اتمسح", "delete", "trash", "removed"] },
  { spellings: ["نشر", "انشر", "publish"] },
  { spellings: ["رقمي", "digital", "ebook", "e-book", "pdf", "download"] },
  { spellings: ["رسوم", "عموله", "fee", "commission"] },
  // "add the order myself": the docs say "yourself" / «بنفسك».
  { spellings: ["بنفسي", "بنفسك", "يدوي", "myself", "yourself", "manually"] },
  { spellings: ["لون", "الوان", "color", "colour"] },
  // Every page is about the store: the word only breaks ties, like the verbs.
  { spellings: ["متجر", "store", "shop"], weight: 0.5 },
  { spellings: ["اضافه", "اضيف", "اضف", "ضيف", "add"], weight: 0.5 },
  { spellings: ["ربط", "اربط", "connect", "link"], weight: 0.5 },
  { spellings: ["تعديل", "اعدل", "عدل", "اغير", "edit", "change", "modify"], weight: 0.5 },
  { spellings: ["اكتب", "write"], weight: 0.5 },
];

/**
 * A page answers only when the question's topic words (not the verbs or
 * "store" above) reach this score on it: one word in its description, or
 * three in its text. Less is a passing mention, so "who won the match" finds
 * nothing and Mate can refuse it for free.
 */
const MIN_TOPIC_SCORE = 6;

/** Another spelling than the one typed counts this much. */
const SYNONYM_FACTOR = 0.8;

/** Words that mean the seller asks about the API or code, where the developers and code pages belong. */
const TECH_WORDS = ["api", "webhook", "liquid", "css", "html", "json", "endpoint", "token", "developer", "code", "كود", "مطور", "برمج", "ويبهوك"].map(
  normalizeDocsSearch,
);

/** Developer and code pages repeat the seller pages' words; without a tech word they count half. */
const TECH_SECTIONS = new Set(["developers", "code"]);

/** Words that say nothing about the topic: question words, pronouns, the brand. */
const STOP_WORDS = new Set(
  [
    // English
    "how", "do", "does", "did", "i", "me", "my", "mine", "we", "our", "you", "your", "the", "a", "an", "to", "of", "in", "on", "at",
    "for", "from", "with", "and", "or", "is", "are", "was", "be", "can", "could", "should", "would", "will", "where", "what", "when",
    "why", "which", "who", "it", "its", "this", "that", "there", "here", "please", "want", "need", "help", "tallaby", "find", "see",
    "get", "i'm", "im", "dashboard", "set", "up", "one", "make", "use", "using", "new", "not", "cant", "can't",
    "whats", "what's", "hows", "how's", "it's", "much", "many", "per", "r", "u", "pls", "plz", "something",
    // Arabic (normalized: ا for أإآ, ه for ة, ي for ى)
    "كيف", "ازاي", "فين", "اين", "وين", "هل", "ما", "ماذا", "ايه", "اي", "في", "من", "الي", "علي", "عن", "مع", "انا", "اني", "عايز",
    "عاوز", "اريد", "ابغي", "محتاج", "ممكن", "يمكن", "لو", "هو", "هي", "ده", "دي", "دا", "هذا", "هذه", "ثم", "او", "و", "يا", "طلبي",
    "لوحه", "التحكم", "بتاعي", "بتاعتي", "بتاع", "جديد", "جديده", "اعمل", "مش", "ليه", "بس", "كده",
  ].flatMap(docsSearchTerms),
);

/** One word of the question, or one synonym group: `typed` are the spellings found in the question. */
export type DocsQuestionConcept = { terms: readonly string[]; typed: readonly string[]; weight: number };

type Synonym = { group: number; spelling: string; words: string[] };

/** Every spelling, longest first (by words, then letters); `words` as docsSearchTerms writes the question. */
const SYNONYMS: readonly Synonym[] = SYNONYM_GROUPS.flatMap(({ spellings }, group) =>
  spellings.map((raw) => ({ group, spelling: normalizeDocsSearch(raw), words: docsSearchTerms(raw) })),
).sort((a, b) => b.words.length - a.words.length || b.spelling.length - a.spelling.length);

/**
 * «للمنتجات», «والالوان», «بالسحب» → «المنتجات», «الالوان», «السحب»: a joined
 * «لل» or و/ف/ب/ك before «ال» becomes «ال», which docsSearchTerms then drops.
 */
const stripArabicPrefix = (word: string) => normalizeDocsSearch(word).replace(/^(?:لل|[وفبك]ال)(?=\p{L}{3})/u, "ال");

/**
 * A light stem for a word outside the synonym groups. Page words are matched
 * as substrings, so a shorter stem only widens the match. English: "policy" →
 * "polic" (finds "policies"), "orders" → "order". Arabic: «سياسه» → «سياس»
 * (finds «سياسات»), «تصنيفات» → «تصنيف».
 */
function stem(token: string): string {
  if (/\p{Script=Arabic}/u.test(token)) {
    if (token.length >= 5 && token.endsWith("ات")) return token.slice(0, -2);
    if (token.length >= 4 && token.endsWith("ه")) return token.slice(0, -1);
    return token;
  }
  if (!/^[a-z]+$/.test(token)) return token;
  if (token.length > 5 && (token.endsWith("ies") || token.endsWith("ing"))) return token.slice(0, -3);
  if (token.length > 4 && token.endsWith("ed")) return token.slice(0, -2);
  if (token.length > 3 && token.endsWith("s") && !token.endsWith("ss")) return token.slice(0, -1);
  if (token.length > 4 && token.endsWith("y")) return token.slice(0, -1);
  return token;
}

/** The question's topic words, stop words out, synonyms grouped. */
export function docsQuestionConcepts(question: string): DocsQuestionConcept[] {
  const raw = question.replace(/[^\p{L}\p{M}\p{N}\s'-]/gu, " ").split(/\s+/).map(stripArabicPrefix);
  const tokens = docsSearchTerms(raw.join(" ")).filter((token) => !STOP_WORDS.has(token));
  const used = new Array<boolean>(tokens.length).fill(false);
  const typed = new Map<number, string[]>();

  for (const synonym of SYNONYMS) {
    for (let start = 0; start + synonym.words.length <= tokens.length; start++) {
      const fits = synonym.words.every((word, offset) => !used[start + offset] && tokens[start + offset]!.startsWith(word));
      if (!fits) continue;
      synonym.words.forEach((_, offset) => (used[start + offset] = true));
      typed.set(synonym.group, [...(typed.get(synonym.group) ?? []), synonym.spelling]);
    }
  }

  const groups = [...typed].map(([group, spellings]): DocsQuestionConcept => {
    const { spellings: all, weight = 1 } = SYNONYM_GROUPS[group]!;
    return { terms: [...new Set(all.map(normalizeDocsSearch))], typed: [...new Set(spellings)], weight };
  });
  const words = tokens
    .filter((token, index) => !used[index] && token.length > 1)
    .map(stem)
    .map((token): DocsQuestionConcept => ({ terms: [token], typed: [token], weight: 1 }));
  return [...groups, ...words];
}

/** A concept's score on one page: its typed spelling's, or a little less for another spelling. */
function conceptScore(item: PreparedDocsEntry, concept: DocsQuestionConcept): number {
  let best = 0;
  for (const term of concept.terms) {
    const score = scoreDocsTerm(item, term) * (concept.typed.includes(term) ? 1 : SYNONYM_FACTOR);
    if (score > best) best = score;
  }
  return best * concept.weight;
}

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
      pages.map((page) => ({ path: page.path, title: page.title, description: page.description, section: page.section, headings: page.headings, ...searchFields(page.body) })),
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
 * topic words score under MIN_TOPIC_SCORE doesn't match. A question with no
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
  // Only the words outside a synonym group: "discount code" is a coupon, not code.
  const technical = concepts.some(({ terms }) => terms.length === 1 && TECH_WORDS.some((word) => terms[0]!.startsWith(word)));

  // Only verbs or "store" ("how do I add one?") say no more than no words at all.
  if (!concepts.some((concept) => concept.weight >= 1)) {
    return [...boosted].flatMap((path) => index.byPath.get(path) ?? []).slice(0, limit).map(knowledgePage);
  }

  // scores[page][concept]; a word on fewer pages says more about which page is meant.
  const scores = index.prepared.map((item) => concepts.map((concept) => conceptScore(item, concept)));
  const rarity = concepts.map((_, c) => {
    const pagesWithIt = scores.filter((row) => row[c]! > 0).length;
    return Math.log((1 + scores.length) / (1 + pagesWithIt)) + 1;
  });

  return scores
    .map((row, position) => {
      const item = index.prepared[position]!;
      const halved = !technical && TECH_SECTIONS.has(item.entry.section) ? 0.5 : 1;
      const topic = row.reduce((sum, found, c) => (concepts[c]!.weight >= 1 ? sum + found : sum), 0) * halved;
      let score = topic < MIN_TOPIC_SCORE ? 0 : row.reduce((sum, found, c) => sum + found * rarity[c]!, 0) * halved;
      if (boosted.has(item.entry.path)) score *= PAGE_BOOST;
      return { score, page: index.pages[position]! };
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
