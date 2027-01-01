import { and, db, eq, sql, storeChatSettings } from "@workspace/db";
import { hasFeature, type PlanId } from "@workspace/lib/plans";
import { rightsOf } from "../accounts/account-rights.lib";
import { readChatAccount } from "../accounts/chat-account.server";
import type { ChatScope } from "../sites/chat-scope";
import { ensureSite } from "../sites/tallaby-site.server";
import { chatSettingsSchema, parseChatSettings, type ChatSettings } from "./settings.dto";

export type StoredChatSettings = { pilot: boolean; paused: boolean; settings: ChatSettings };

const own = (scope: ChatScope) => and(eq(storeChatSettings.siteId, scope.siteId), eq(storeChatSettings.accountId, scope.accountId));

export async function readChatSettings(scope: ChatScope): Promise<StoredChatSettings> {
  const [row] = await db.select({ pilot: storeChatSettings.pilot, paused: storeChatSettings.paused, config: storeChatSettings.config }).from(storeChatSettings).where(own(scope)).limit(1);
  return { pilot: row?.pilot ?? false, paused: row?.paused ?? false, settings: parseChatSettings(row?.config) };
}

/** Writes one part of the store's row. Nothing is written when the site isn't this account's. */
async function save(scope: ChatScope, values: Partial<Pick<typeof storeChatSettings.$inferInsert, "paused" | "config">>): Promise<boolean> {
  if (!(await ensureSite(db, scope))) return false;
  await db
    .insert(storeChatSettings)
    .values({ ...scope, ...values })
    .onConflictDoUpdate({ target: storeChatSettings.siteId, set: { ...values, updatedAt: sql`now()` }, setWhere: eq(storeChatSettings.accountId, scope.accountId) });
  return true;
}

export const mayHideCredit = async (scope: ChatScope, now = new Date()): Promise<boolean> => rightsOf(await readChatAccount(scope, now), now).hideCredit;

/** Only some plans may hide "Powered by Tallaby": checked here, and again when it is drawn. */
export async function saveChatSettings(scope: ChatScope, input: ChatSettings, now = new Date()): Promise<boolean> {
  const settings = chatSettingsSchema.parse(input);
  // An image of another site is never taken over.
  const image = settings.image?.startsWith(`chat/${scope.siteId}/`) ? settings.image : null;
  if (!(await ensureSite(db, scope))) return false;
  const showCredit = settings.showCredit || !rightsOf(await readChatAccount(scope, now), now).hideCredit;
  return save(scope, { config: { ...settings, image, showCredit } });
}

export const creditShown = (settings: Pick<ChatSettings, "showCredit">, plan: PlanId): boolean => settings.showCredit || !hasFeature(plan, "removeTallabyBadge");

export const setChatPaused = (scope: ChatScope, paused: boolean) => save(scope, { paused });
