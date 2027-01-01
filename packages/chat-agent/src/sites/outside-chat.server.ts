import { and, chatSites, db, eq, isNull } from "@workspace/db";
import { isSwitchOn } from "@workspace/lib/stores/switches/server";
import { readChatAccount } from "../accounts/chat-account.server";
import { rightsOf } from "../accounts/account-rights.lib";
import { allowancesOf } from "../quota/allowances.lib";
import { readChatSettings } from "../settings/settings.server";
import type { ChatSettings } from "../settings/settings.dto";
import type { ChatScope } from "./chat-scope";

/** Hides sign-up and every chat on other websites. */
export const OUTSIDE_CHAT_SWITCH = "tallaby_chat_external";

const KEY = /^[\w-]{22}$/;

export type OutsideChat = { scope: ChatScope; host: string; settings: ChatSettings; credit: boolean };

/** The website a public key belongs to. */
export async function findOutsideSite(publicKey: string): Promise<{ scope: ChatScope; host: string; website: string } | null> {
  if (!KEY.test(publicKey)) return null;
  const [site] = await db
    .select({ siteId: chatSites.id, accountId: chatSites.accountId, host: chatSites.host, website: chatSites.website })
    .from(chatSites)
    .where(and(eq(chatSites.publicKey, publicKey), isNull(chatSites.storeId)))
    .limit(1);
  return site?.host && site.website ? { scope: { accountId: site.accountId, siteId: site.siteId }, host: site.host, website: site.website } : null;
}

/** The chat of another website, or null when it may not show: unknown key, switched off, paused, or the trial or plan is over. Read fresh, so a pause works at once. */
export async function openOutsideChat(publicKey: string, now = new Date()): Promise<OutsideChat | null> {
  const [on, site] = await Promise.all([isSwitchOn(OUTSIDE_CHAT_SWITCH), findOutsideSite(publicKey)]);
  if (!on || !site) return null;
  const [stored, account] = await Promise.all([readChatSettings(site.scope), readChatAccount(site.scope, now)]);
  if (stored.paused || account.kind !== "outside" || !allowancesOf(account, now).length) return null;
  return { scope: site.scope, host: site.host, settings: stored.settings, credit: stored.settings.showCredit || !rightsOf(account, now).hideCredit };
}
