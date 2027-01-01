import { topicsIn } from "../../facts/search-terms.lib";
import { rootsOf } from "../../knowledge/match-knowledge.lib";

/** Finds the pieces of a website's own pages that fit a message, in code. */

export type SiteText = { id: string; title: string; body: string; /** A document's words, worked out when it was saved (`documentRoots`). */ roots?: readonly string[] };

/** The words and "#topics" a document's piece is found by. `words`: the same things in the other language. */
export const documentRoots = (text: string, words = ""): string[] => [...rootsOf(`${text} ${words}`), ...[...topicsIn(`${text} ${words}`)].map((topic) => `#${topic}`)];

export const MAX_TEXTS = 3;
export const TEXTS_CHARS = 1500;

const IN_TITLE = 3;
const IN_BODY = 2;
const SAME_TOPIC = 3;

export function matchTexts(texts: readonly SiteText[], text: string): SiteText[] {
  const asked = rootsOf(text);
  const topics = topicsIn(text);
  if (!asked.size && !topics.size) return [];
  const scored = texts.map((piece) => {
    const [title, body] = [rootsOf(piece.title), piece.roots ? new Set(piece.roots) : rootsOf(piece.body)];
    let score = 0;
    for (const root of asked) score += (title.has(root) ? IN_TITLE : 0) + (body.has(root) ? IN_BODY : 0);
    for (const topic of topicsIn(piece.title)) if (topics.has(topic)) score += SAME_TOPIC;
    for (const topic of topics) if (piece.roots ? body.has(`#${topic}`) : topicsIn(piece.body).has(topic)) score += SAME_TOPIC;
    return { piece, score };
  });
  let room = TEXTS_CHARS;
  return scored
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_TEXTS)
    .flatMap(({ piece }) => {
      const size = piece.title.length + piece.body.length;
      if (size > room) return [];
      room -= size;
      return [piece];
    });
}
