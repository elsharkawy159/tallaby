import type { ProductQuery, SearchGroup } from "../connectors/store-connector.types";
import { SAME_WORDS, STOP_WORDS, TOPIC_WORDS } from "./words.data";
import { withoutArticle, wordsOf } from "./words.lib";

export type Topic = keyof typeof TOPIC_WORDS;

/** More words than this only blur a search. */
const MAX_GROUPS = 8;

const sameWords = new Map<string, readonly string[]>(SAME_WORDS.flatMap((group) => group.map((word) => [word, group] as const)));
const topicStarts = Object.entries(TOPIC_WORDS).map(([topic, words]) => [topic as Topic, words.split(" ")] as const);

const startsTopic = (word: string, starts: readonly string[]) => starts.some((start) => (start.length > 3 ? word.startsWith(start) : word === start));

/** What the message asks about the store itself. */
export function topicsIn(text: string): Set<Topic> {
  const words = wordsOf(text).map(withoutArticle);
  return new Set(topicStarts.filter(([, starts]) => words.some((word) => startsTopic(word, starts))).map(([topic]) => topic));
}

function groupFor(word: string): SearchGroup {
  const same = sameWords.get(word) ?? sameWords.get(withoutArticle(word));
  if (same) return [...same];
  const bare = withoutArticle(word);
  // "محفظه" also finds "محفظ…": the ending of a plural or a possessive.
  return bare.length > 3 && bare.endsWith("ه") ? [bare, bare.slice(0, -1)] : [bare];
}

const LIMIT_BEFORE = "(?:تحت|اقل من|لحد|لغايه|حدود|ميزانيتي|ميزانيه|under|below|less than|up to|max|budget|ta7t|a2al mn)";
const BUDGET = new RegExp(`${LIMIT_BEFORE}\\s+(?:ال)?(\\d{2,7})(?!\\d)`);

/** "تحت 500", "ميزانيتي ٥٠٠", "under 1,000". */
export function budgetIn(text: string): number | undefined {
  const match = BUDGET.exec(wordsOf(text.replace(/(\d)[,٬](?=\d{3})/g, "$1")).join(" "));
  return match ? Number(match[1]) : undefined;
}

const BEST_SELLERS = /(?:^| )(?:ال)?(?:اكثر|اكتر|اعلي)(?: \S+){0,2} (?:مبيع\S*|طلبا|بيتباع|بتتباع)|(?:^| )(?:بيتباع|بتتباع) (?:اكثر|اكتر)|(?:^| )(?:best ?sell|top ?sell|most popular|most sold)/;
const SALES_WORD = /^(?:(?:ال)?مبيع.*|طلبا|بيتباع|بتتباع|top|most|popular|sold|(?:best|top)?sell(?:er|ers|ing)?)$/;

/** "الأكثر مبيعًا", "best sellers": the chat isn't told what sells. */
export const asksBestSellers = (text: string): boolean => BEST_SELLERS.test(wordsOf(text).join(" "));

export type ParsedSearch = Pick<ProductQuery, "groups" | "exclude" | "maxPrice" | "sort">;

/** Not "من غير ريحة": that is "without". */
const EXCEPT = /(?:^| )(?<!(?:^| )من )(?:غير|ماعدا|عدا|except|besides|beside|other than|apart from) (.+)$/;

/** The first word after "غير" that names something: "ايه غير الشموع؟". Not "غير كده". */
function exceptedWord(words: string[]): string | null {
  const after = EXCEPT.exec(words.join(" "))?.[1]?.split(" ")[0];
  return after && after.length > 2 && !STOP_WORDS.has(after) && !STOP_WORDS.has(withoutArticle(after)) ? after : null;
}

/** A shopper's sentence as a product search: what they want, their budget and "the cheapest". */
export function searchTerms(text: string): ParsedSearch {
  const maxPrice = budgetIn(text);
  const words = wordsOf(text);
  const excepted = exceptedWord(words);
  const bestSellers = asksBestSellers(text);
  const groups: SearchGroup[] = [];
  const seen = new Set<string>();
  for (const word of words) {
    const bare = withoutArticle(word);
    if (word === excepted || (bestSellers && SALES_WORD.test(word))) continue;
    if (word.length < 2 || STOP_WORDS.has(word) || STOP_WORDS.has(bare)) continue;
    if (maxPrice !== undefined && word === String(maxPrice)) continue;
    if (topicStarts.some(([, starts]) => startsTopic(bare, starts))) continue;
    const group = groupFor(word);
    if (seen.has(group[0]!)) continue;
    seen.add(group[0]!);
    groups.push(group);
  }
  const has = (...options: string[]) => options.some((option) => words.includes(option) || words.includes(`ال${option}`));
  const sort = has("ارخص", "cheapest", "ar5as") ? "cheapest" : has("اغلي", "dearest", "expensive") ? "dearest" : undefined;
  return { groups: groups.slice(0, MAX_GROUPS), ...(excepted && { exclude: [groupFor(excepted)] }), ...(maxPrice !== undefined && { maxPrice }), ...(sort && { sort }) };
}
