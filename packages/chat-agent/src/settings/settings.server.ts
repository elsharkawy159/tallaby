import { and, db, eq, sellers, sql, storeChatSettings, stores } from "@workspace/db";
import { effectivePlanId } from "@workspace/lib/billing";
import { hasFeature, type PlanId } from "@workspace/lib/plans";
import { chatSettingsSchema, parseChatSettings, type ChatSettings } from "./settings.dto";

/** Ids checked by the caller: the session's seller and store, or the request host's store. */
export type ChatScope = { sellerId: string; storeId: string };

export type StoredChatSettings = { pilot: boolean; paused: boolean; settings: ChatSettings };

const own = (scope: ChatScope) => and(eq(storeChatSettings.storeId, scope.storeId), eq(storeChatSettings.sellerId, scope.sellerId));

export async function readChatSettings(scope: ChatScope): Promise<StoredChatSettings> {
  const [row] = await db.select({ pilot: storeChatSettings.pilot, paused: storeChatSettings.paused, config: storeChatSettings.config }).from(storeChatSettings).where(own(scope)).limit(1);
  return { pilot: row?.pilot ?? false, paused: row?.paused ?? false, settings: parseChatSettings(row?.config) };
}

/** The plan of the account that applies now. Throws when there is no such seller. */
export async function readSellerPlan(sellerId: string, now: Date, client: Pick<typeof db, "select"> = db): Promise<PlanId> {
  const [seller] = await client.select({ plan: sellers.plan, planExpiresAt: sellers.planExpiresAt, planGraceUntil: sellers.planGraceUntil }).from(sellers).where(eq(sellers.id, sellerId)).limit(1);
  if (!seller) throw new Error("store_chat: no such seller");
  return effectivePlanId(seller, now);
}

/** Writes one part of the store's row. Nothing is written when the store isn't this seller's. */
async function save(scope: ChatScope, values: Partial<Pick<typeof storeChatSettings.$inferInsert, "pilot" | "paused" | "config">>): Promise<boolean> {
  const [store] = await db.select({ id: stores.id }).from(stores).where(and(eq(stores.id, scope.storeId), eq(stores.sellerId, scope.sellerId))).limit(1);
  if (!store) return false;
  await db
    .insert(storeChatSettings)
    .values({ ...scope, ...values })
    .onConflictDoUpdate({ target: storeChatSettings.storeId, set: { ...values, updatedAt: sql`now()` }, setWhere: eq(storeChatSettings.sellerId, scope.sellerId) });
  return true;
}

/** Only Pro may hide "Powered by Tallaby": checked here, and again when it is drawn (`creditShown`). */
export async function saveChatSettings(scope: ChatScope, input: ChatSettings, now = new Date()): Promise<boolean> {
  const settings = chatSettingsSchema.parse(input);
  const showCredit = creditShown(settings, await readSellerPlan(scope.sellerId, now));
  return save(scope, { config: { ...settings, showCredit } });
}

export const creditShown = (settings: Pick<ChatSettings, "showCredit">, plan: PlanId): boolean => settings.showCredit || !hasFeature(plan, "removeTallabyBadge");

export const setChatPaused = (scope: ChatScope, paused: boolean) => save(scope, { paused });

/** Admin only: puts the store on the pilot list, or takes it off. */
export const setChatPilot = (scope: ChatScope, pilot: boolean) => save(scope, { pilot });
