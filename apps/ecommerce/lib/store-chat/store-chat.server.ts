import { cacheProfiles, createCachedQuery, storeTags } from "@workspace/cache";
import { creditShown, readChatSettings, readKnowledge, readSellerPlan, replyAllowance, STORE_CHAT_APP, tallabyScope, type ChatScope, type ChatSettings } from "@workspace/chat-agent";
import { isStoreAppActive } from "@workspace/lib/billing/apps";
import { formatStoreAddress } from "@workspace/lib/stores/address-text";
import { isSwitchOn } from "@workspace/lib/stores/switches/server";
import { whatsAppButtonDigits, whatsAppButtonHref } from "@workspace/lib/stores/whatsapp-button";
import { getRequestStoreSubdomain, getStorefrontBySubdomain, isStorefrontOfflineForVisitors, type Storefront } from "@/lib/storefront.server";

/**
 * Tallaby Chat on a store's website (ROADMAP.md F-206b). The store always comes
 * from the request host. Settings and the app's state are read fresh for every
 * message, so a pause works at once; only the seller's own answers are cached.
 */

export type OpenChat = { store: Storefront; scope: ChatScope; settings: ChatSettings; credit: boolean };

/** Installed, on the pilot list, not paused, and a plan with AI replies. */
export async function readOpenChat(scope: ChatScope, now = new Date()): Promise<Pick<OpenChat, "settings" | "credit"> | null> {
  const [active, stored, plan] = await Promise.all([isStoreAppActive(scope.accountId, scope.siteId, STORE_CHAT_APP), readChatSettings(scope), readSellerPlan(scope.accountId, now)]);
  if (!active || !stored.pilot || stored.paused || replyAllowance(plan, now).limit === 0) return null;
  return { settings: stored.settings, credit: creditShown(stored.settings, plan) };
}

/** The chat of the request's own store, or null: a marketplace host, an offline store, or no chat. */
export async function openRequestChat(): Promise<OpenChat | null> {
  if (!(await isSwitchOn("tallaby_chat"))) return null;
  const subdomain = await getRequestStoreSubdomain();
  const store = subdomain ? await getStorefrontBySubdomain(subdomain) : null;
  if (!store) return null;
  const scope = tallabyScope(store.id, store.storeId);
  const [offline, chat] = await Promise.all([isStorefrontOfflineForVisitors(store), readOpenChat(scope)]);
  return offline || !chat ? null : { store, scope, ...chat };
}

/** Purged with the store's integrations tag when the seller saves an answer. */
export const cachedChatKnowledge = createCachedQuery({
  name: "storefront:chat-knowledge:v1",
  ttl: cacheProfiles.listing,
  tags: (sellerId: string, storeId: string) => [storeTags.integrations(sellerId, storeId)],
  query: (sellerId: string, storeId: string) => readKnowledge(tallabyScope(sellerId, storeId)),
});

export type ChatContact = { whatsapp: string | null; phone: string | null; address: string | null };

/** How to reach the store, from its own settings. Null when the seller keeps it out of the chat, or there is nothing to show. */
export function chatContact(store: Pick<Storefront, "supportWhatsapp" | "supportPhone" | "address">, settings: ChatSettings, locale: "ar" | "en"): ChatContact | null {
  if (!settings.can.shareContact) return null;
  const digits = whatsAppButtonDigits({ phone: null }, { whatsapp: store.supportWhatsapp, phone: store.supportPhone });
  const contact = { whatsapp: digits && whatsAppButtonHref(digits, ""), phone: store.supportPhone?.trim() || null, address: formatStoreAddress(store.address, locale) || null };
  return contact.whatsapp || contact.phone || contact.address ? contact : null;
}
