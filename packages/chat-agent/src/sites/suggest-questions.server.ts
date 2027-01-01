import { createHash, randomUUID } from "node:crypto";
import { runTurn, type TurnDeps } from "@workspace/agent/core";
import { and, asc, chatSiteReads, chatTexts, db, eq, isNull, sql } from "@workspace/db";
import { z } from "zod";
import { FREE_QUOTA } from "../documents/documents.server";
import { readKnowledge, saveKnowledge, type SaveKnowledgeResult } from "../knowledge/knowledge.server";
import type { ChatScope } from "./chat-scope";
import { SUGGEST_CHARS, suggestQuestionsFeature, type SitePage } from "./suggest-questions.feature";

const suggestionSchema = z.object({ id: z.uuid(), question: z.string(), answer: z.string(), url: z.string() });
export type Suggestion = z.infer<typeof suggestionSchema>;

const own = ({ accountId, siteId }: ChatScope) => and(eq(chatSiteReads.siteId, siteId), eq(chatSiteReads.accountId, accountId));

async function readPages(scope: ChatScope): Promise<SitePage[]> {
  const pieces = await db
    .select({ url: chatTexts.url, title: chatTexts.title, body: chatTexts.body })
    .from(chatTexts)
    .innerJoin(chatSiteReads, and(own(scope), eq(chatSiteReads.liveRun, chatTexts.run)))
    .where(and(eq(chatTexts.siteId, scope.siteId), isNull(chatTexts.documentId)))
    .orderBy(asc(chatTexts.url), asc(chatTexts.piece));
  const pages = new Map<string, SitePage>();
  let room = SUGGEST_CHARS;
  for (const { url, title, body } of pieces) {
    if (body.length > room) continue;
    room -= body.length;
    const page = pages.get(url);
    if (page) page.text += `\n${body}`;
    else pages.set(url, { url, title, text: body });
  }
  return [...pages.values()];
}

/** After a first reading. Later ones change a page a little every day, and would bring back questions the seller refused. */
export async function suggestFirstQuestions(scope: ChatScope): Promise<void> {
  const [first] = await db.select({ siteId: chatSiteReads.siteId }).from(chatSiteReads).where(and(own(scope), isNull(chatSiteReads.suggestedFor)));
  if (first) await suggestQuestions(scope);
}

/** Reads the website's pages for questions, once for the same pages. Returns how many wait for the seller's yes, or null when there was nothing new. */
export async function suggestQuestions(scope: ChatScope, deps: Partial<TurnDeps> = {}): Promise<number | null> {
  const pages = await readPages(scope);
  if (!pages.length) return null;
  const hash = createHash("sha256").update(JSON.stringify(pages)).digest("hex");
  // Taken before the call, so two at once pay for one.
  const taken = await db.update(chatSiteReads).set({ suggestedFor: hash }).where(and(own(scope), sql`${chatSiteReads.suggestedFor} IS DISTINCT FROM ${hash}`)).returning({ siteId: chatSiteReads.siteId });
  if (!taken.length) return null;
  const turn = await runTurn(suggestQuestionsFeature, pages, { turnId: randomUUID(), ownerRef: scope.accountId, refId: scope.siteId, quota: FREE_QUOTA }, deps);
  const mine = and(own(scope), eq(chatSiteReads.suggestedFor, hash));
  if (turn.status !== "answered") {
    await db.update(chatSiteReads).set({ suggestedFor: null }).where(mine);
    return null;
  }
  const known = new Set((await readKnowledge(scope)).map(({ question }) => question));
  const suggestions = turn.answer.filter(({ question }) => !known.has(question)).map((found): Suggestion => ({ id: randomUUID(), ...found }));
  await db.update(chatSiteReads).set({ suggestions }).where(mine);
  return suggestions.length;
}

export async function readSuggestions(scope: ChatScope): Promise<Suggestion[]> {
  const [row] = await db.select({ suggestions: chatSiteReads.suggestions }).from(chatSiteReads).where(own(scope));
  return z.array(suggestionSchema).safeParse(row?.suggestions).data ?? [];
}

export async function dropSuggestion(scope: ChatScope, id: string): Promise<void> {
  await db
    .update(chatSiteReads)
    .set({ suggestions: sql`(SELECT coalesce(jsonb_agg(item), '[]'::jsonb) FROM jsonb_array_elements(${chatSiteReads.suggestions}) AS item WHERE item->>'id' <> ${id})` })
    .where(own(scope));
}

/** The seller said yes: it becomes one of their own answers. */
export async function acceptSuggestion(scope: ChatScope, id: string): Promise<SaveKnowledgeResult> {
  const suggestion = (await readSuggestions(scope)).find((item) => item.id === id);
  if (!suggestion) return { ok: false, error: "not_found" };
  const saved = await saveKnowledge(scope, { question: suggestion.question, answer: suggestion.answer, isButton: false });
  if (saved.ok) await dropSuggestion(scope, id);
  return saved;
}
