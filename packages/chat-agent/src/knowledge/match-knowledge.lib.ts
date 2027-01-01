import { normalizeDocsSearch } from "@workspace/lib/docs/docs-search";
import { topicsIn } from "../facts/search-terms.lib";
import { SAME_WORDS, STOP_WORDS } from "../facts/words.data";
import { withoutArticle, wordsOf } from "../facts/words.lib";
import type { KnowledgeEntry } from "./knowledge.dto";

/** Finds the seller's answers that fit a message, in code: no AI and no vector search. */

const sameWord = new Map<string, string>(SAME_WORDS.flatMap((group) => group.map((word) => [word, group[0]!] as const)));

/** "بتفتحوا", "يفتح" and "الفتح" are one word. Rough on purpose: both sides go through it. */
function rootOf(word: string): string {
  const bare = withoutArticle(word);
  const same = sameWord.get(word) ?? sameWord.get(bare);
  if (same) return same;
  if (!/[ء-ي]/.test(bare)) return bare.length > 4 ? bare.replace(/(?:ing|es|s)$/, "") : bare;
  return bare.replace(/^[بهح]?[يتن](?=.{3})/, "").replace(/(?<=.{3})(?:وا|ها|كم|كو|ين|ون|ات|ه|و|ي)$/, "");
}

export const rootsOf = (text: string): Set<string> => new Set(wordsOf(text).filter((word) => word.length > 1 && !STOP_WORDS.has(word) && !STOP_WORDS.has(withoutArticle(word))).map(rootOf));

const IN_QUESTION = 3;
const IN_ANSWER = 1;
const SAME_TOPIC = 2;
/** A word of the question, or the same topic with a word of the answer. */
const ENOUGH = 3;

export function matchKnowledge(entries: readonly KnowledgeEntry[], text: string, limit = 3): KnowledgeEntry[] {
  const asked = rootsOf(text);
  const topics = topicsIn(text);
  if (!asked.size && !topics.size) return [];
  return entries
    .map((entry) => {
      const [question, answer] = [rootsOf(entry.question), rootsOf(entry.answer)];
      let score = 0;
      for (const root of asked) score += question.has(root) ? IN_QUESTION : answer.has(root) ? IN_ANSWER : 0;
      for (const topic of topicsIn(entry.question)) if (topics.has(topic)) score += SAME_TOPIC;
      return { entry, score };
    })
    .filter(({ score }) => score >= ENOUGH)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ entry }) => entry);
}

/** Room for the answers that no word matched: about 500 tokens. */
export const OTHERS_CHARS = 1500;

/**
 * What the AI gets: the answers that fit, then the store's others in the seller's
 * order while there is room. Words alone miss "working hours" for "مواعيد العمل".
 */
export function knowledgeFor(entries: readonly KnowledgeEntry[], text: string): KnowledgeEntry[] {
  const fitting = matchKnowledge(entries, text);
  let room = OTHERS_CHARS;
  const others = entries.filter((entry) => {
    const size = entry.question.length + entry.answer.length;
    if (fitting.includes(entry) || size > room) return false;
    room -= size;
    return true;
  });
  return [...fitting, ...others];
}

/** The entry whose question the shopper wrote word for word: the seller's own answer, with no AI. */
export function sameQuestion(entries: readonly KnowledgeEntry[], text: string): KnowledgeEntry | null {
  const plain = (value: string) => wordsOf(normalizeDocsSearch(value)).join(" ");
  const asked = plain(text);
  return (asked && entries.find((entry) => plain(entry.question) === asked)) || null;
}
