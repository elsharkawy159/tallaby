import { randomUUID } from "node:crypto";
import { runTurn, type AiQuota, type TurnDeps } from "@workspace/agent/core";
import { and, asc, chatDocuments, chatSites, chatTexts, count, db, desc, eq } from "@workspace/db";
import { rightsOf } from "../accounts/account-rights.lib";
import { readChatAccount } from "../accounts/chat-account.server";
import { documentRoots } from "../connectors/external/match-texts.lib";
import type { ChatScope } from "../sites/chat-scope";
import { clean } from "../sites/read-site-job.server";
import { textPieces } from "../sites/text-pieces.lib";
import { documentInputSchema } from "./documents.dto";
import { searchWordsFeature } from "./search-words.feature";

/** The documents of an outside website. The chat answers from their text, as it does from the website's pages. */

export type SavedDocument = { id: string; name: string; kind: string; chars: number; createdAt: string };
export type SaveDocumentResult = { ok: true; id: string; /** False: only questions in its own language find it. */ bothLanguages: boolean } | { ok: false; error: "invalid" | "limit" | "not_found" };

/** Ours to pay: a document isn't an answer to a shopper. The number of documents is the limit. */
export const FREE_QUOTA: AiQuota = { claim: async (turnId) => ({ ok: true, claimId: turnId }), refund: async () => undefined, balance: async () => null };

const own = ({ accountId, siteId }: ChatScope) => and(eq(chatDocuments.siteId, siteId), eq(chatDocuments.accountId, accountId));

export async function listDocuments(scope: ChatScope): Promise<SavedDocument[]> {
  const rows = await db.select({ id: chatDocuments.id, name: chatDocuments.name, kind: chatDocuments.kind, chars: chatDocuments.chars, createdAt: chatDocuments.createdAt }).from(chatDocuments).where(own(scope)).orderBy(desc(chatDocuments.createdAt));
  return rows.map((row) => ({ ...row, createdAt: new Date(row.createdAt).toISOString() }));
}

/** Room for one more? The site's row stays locked, so two saves at once can't both take the last place. */
async function hasRoom(tx: Pick<typeof db, "select">, scope: ChatScope, now: Date): Promise<"limit" | "not_found" | null> {
  const [site] = await tx.select({ id: chatSites.id }).from(chatSites).where(and(eq(chatSites.id, scope.siteId), eq(chatSites.accountId, scope.accountId))).for("update");
  if (!site) return "not_found";
  const [all] = await tx.select({ value: count() }).from(chatDocuments).where(own(scope));
  return (all?.value ?? 0) >= rightsOf(await readChatAccount(scope, now, tx as never), now).documents ? "limit" : null;
}

export async function saveDocument(scope: ChatScope, input: unknown, deps: Partial<TurnDeps> = {}, now = new Date()): Promise<SaveDocumentResult> {
  const document = documentInputSchema.safeParse(input);
  if (!document.success) return { ok: false, error: "invalid" };
  const { kind } = document.data;
  const [name, text] = [clean(document.data.name), clean(document.data.text)];
  const pieces = textPieces(text);
  if (!pieces.length) return { ok: false, error: "invalid" };
  // Before the AI call, so a full account costs nothing.
  const refused = await db.transaction((tx) => hasRoom(tx as never, scope, now));
  if (refused) return { ok: false, error: refused };

  const id = randomUUID();
  const turn = await runTurn(searchWordsFeature, pieces, { turnId: id, ownerRef: scope.accountId, refId: scope.siteId, quota: FREE_QUOTA }, deps);
  const words = turn.status === "answered" ? turn.answer : null;
  return db.transaction(async (tx) => {
    const full = await hasRoom(tx as never, scope, now);
    if (full) return { ok: false, error: full };
    await tx.insert(chatDocuments).values({ ...scope, id, name, kind, chars: text.length });
    await tx.insert(chatTexts).values(pieces.map((body, piece) => ({ ...scope, run: id, documentId: id, url: `document:${id}`, title: name, piece, body, searchText: "", roots: documentRoots(`${name} ${body}`, clean(words?.[piece] ?? "")) })));
    return { ok: true, id, bothLanguages: words !== null };
  });
}

/** What the chat answers from, as it was saved. */
export async function readDocument(scope: ChatScope, id: string): Promise<{ name: string; text: string } | null> {
  const [document] = await db.select({ name: chatDocuments.name }).from(chatDocuments).where(and(own(scope), eq(chatDocuments.id, id)));
  if (!document) return null;
  const pieces = await db.select({ body: chatTexts.body }).from(chatTexts).where(and(eq(chatTexts.siteId, scope.siteId), eq(chatTexts.documentId, id))).orderBy(asc(chatTexts.piece));
  return { ...document, text: pieces.map(({ body }) => body).join("\n") };
}

/** Its pieces go with it (ON DELETE CASCADE). */
export async function deleteDocument(scope: ChatScope, id: string): Promise<boolean> {
  return (await db.delete(chatDocuments).where(and(own(scope), eq(chatDocuments.id, id))).returning({ id: chatDocuments.id })).length > 0;
}
