import { and, asc, chatSites, count, db, eq, ne, sql, storeChatKnowledge } from "@workspace/db";
import { getPlanLimits } from "@workspace/lib/plans";
import { readSellerPlan } from "../settings/settings.server";
import type { ChatScope } from "../sites/chat-scope";
import { ensureTallabySite } from "../sites/tallaby-site.server";
import { knowledgeInputSchema, MAX_BUTTONS, type KnowledgeEntry, type KnowledgeInput } from "./knowledge.dto";

const own = (scope: ChatScope) => and(eq(storeChatKnowledge.siteId, scope.siteId), eq(storeChatKnowledge.accountId, scope.accountId));

/** The store's own questions and answers, in the seller's order. */
export async function readKnowledge(scope: ChatScope): Promise<KnowledgeEntry[]> {
  return db
    .select({ id: storeChatKnowledge.id, question: storeChatKnowledge.question, answer: storeChatKnowledge.answer, isButton: storeChatKnowledge.isButton })
    .from(storeChatKnowledge)
    .where(own(scope))
    .orderBy(asc(storeChatKnowledge.position), asc(storeChatKnowledge.createdAt), asc(storeChatKnowledge.id));
}

export type SaveKnowledgeResult = { ok: true; id: string } | { ok: false; error: "not_found" | "limit" | "too_many_buttons" };

/** Adds an entry, or changes the one with `id`. The plan's limit counts for new ones only: a downgrade deletes nothing. */
export async function saveKnowledge(scope: ChatScope, input: KnowledgeInput, id: string | null = null, now = new Date()): Promise<SaveKnowledgeResult> {
  const values = knowledgeInputSchema.parse(input);
  return db.transaction(async (tx) => {
    if (!(await ensureTallabySite(tx, scope))) return { ok: false, error: "not_found" };
    // The site's row is locked, so two saves at once can't both take the last place.
    await tx.select({ id: chatSites.id }).from(chatSites).where(eq(chatSites.id, scope.siteId)).for("update");
    if (values.isButton) {
      const [buttons] = await tx.select({ value: count() }).from(storeChatKnowledge).where(and(own(scope), eq(storeChatKnowledge.isButton, true), id ? ne(storeChatKnowledge.id, id) : undefined));
      if ((buttons?.value ?? 0) >= MAX_BUTTONS) return { ok: false, error: "too_many_buttons" };
    }
    if (id) {
      const [row] = await tx.update(storeChatKnowledge).set({ ...values, updatedAt: sql`now()` }).where(and(own(scope), eq(storeChatKnowledge.id, id))).returning({ id: storeChatKnowledge.id });
      return row ? { ok: true, id: row.id } : { ok: false, error: "not_found" };
    }
    const [all] = await tx.select({ value: count(), last: sql<number>`coalesce(max(${storeChatKnowledge.position}), 0)::int` }).from(storeChatKnowledge).where(own(scope));
    if ((all?.value ?? 0) >= getPlanLimits(await readSellerPlan(scope.accountId, now, tx)).chatKnowledgeMax) return { ok: false, error: "limit" };
    const [row] = await tx.insert(storeChatKnowledge).values({ ...scope, ...values, position: (all?.last ?? 0) + 1 }).returning({ id: storeChatKnowledge.id });
    return { ok: true, id: row!.id };
  });
}

export async function deleteKnowledge(scope: ChatScope, id: string): Promise<boolean> {
  const rows = await db.delete(storeChatKnowledge).where(and(own(scope), eq(storeChatKnowledge.id, id))).returning({ id: storeChatKnowledge.id });
  return rows.length > 0;
}
