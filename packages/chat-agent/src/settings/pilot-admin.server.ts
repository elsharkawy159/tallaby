import { and, db, eq, sql, storeChatSettings, stores } from "@workspace/db";
import { AdminActorError, assertAdminActor, writeAdminAudit } from "@workspace/lib/admin/server";
import { tallabyScope, type ChatScope } from "../sites/chat-scope";
import { ensureTallabySite } from "../sites/tallaby-site.server";

export type SetPilotResult = { success: true; scope: ChatScope } | { success: false; error: "not_admin" | "not_found" };

/**
 * Admin › Store: puts a store on Tallaby Chat's pilot list, or takes it off. The
 * seller comes from the database, never from the caller, and the change and its
 * audit row are one transaction. The seller's settings and answers are kept.
 */
export async function setStoreChatPilot(actorId: string, input: { storeId: string; pilot: boolean; reason: string }): Promise<SetPilotResult> {
  const { storeId, pilot, reason } = input;
  try {
    return await db.transaction(async (tx) => {
      await assertAdminActor(tx, actorId);
      // Locked, so two changes at once are logged one after the other.
      const [store] = await tx.select({ sellerId: stores.sellerId }).from(stores).where(eq(stores.id, storeId)).for("update");
      if (!store) return { success: false as const, error: "not_found" as const };
      const scope = tallabyScope(store.sellerId, storeId);
      if (!(await ensureTallabySite(tx, scope))) return { success: false as const, error: "not_found" as const };
      const own = and(eq(storeChatSettings.siteId, scope.siteId), eq(storeChatSettings.accountId, scope.accountId));
      const [row] = await tx.select({ pilot: storeChatSettings.pilot }).from(storeChatSettings).where(own);
      const before = row?.pilot ?? false;
      if (before === pilot) return { success: true as const, scope };
      await tx
        .insert(storeChatSettings)
        .values({ ...scope, pilot })
        .onConflictDoUpdate({ target: storeChatSettings.siteId, set: { pilot, updatedAt: sql`now()` }, setWhere: eq(storeChatSettings.accountId, scope.accountId) });
      await writeAdminAudit(tx, { actorId, sellerId: store.sellerId, storeId, action: "set_store_chat_pilot", before: { pilot: before }, after: { pilot }, reason });
      return { success: true as const, scope };
    });
  } catch (error) {
    if (error instanceof AdminActorError) return { success: false, error: "not_admin" };
    throw error;
  }
}
