import { cache } from "react";
import { notFound } from "next/navigation";
import { effectivePlanId } from "@workspace/lib/billing";
import { listStoreAppInstalls } from "@workspace/lib/billing/apps";
import { loadBillingState } from "@/lib/billing/billing-state.server";
import { readChatSettings, tallabyScope } from "@workspace/chat-agent";
import { CART_REMINDER_APPS } from "@workspace/lib/cart-reminders";
import { canUseGoogleSheets, listStoreAppRequests, listStoreIntegrations, type StoreIntegrationSummary } from "@workspace/lib/integrations/server";
import type { StoreRow } from "@workspace/lib/stores/server";
import { getOrderEmailSwitches, isOrderMessageApp, ORDER_EMAILS_APP, WHATSAPP_APP } from "@workspace/lib/order-messages/server";
import { getWhatsAppGlobalSettings, isStoreWhatsAppOn } from "@workspace/lib/whatsapp/store/server";
import { loadSeller } from "@/lib/auth/require-seller.server";
import { isGoogleSheetsConfigured } from "@/lib/integrations/google-oauth.server";
import { isSwitchOn } from "@/lib/stores/platform-switches.server";
import type { StaffPermission } from "@workspace/lib/staff";
import { loadStorePageFor } from "@/lib/stores/store-page.server";
import { getStoreWalletBalance } from "../../../wallet/store-wallet.server";
import type { AppCenterStoreState } from "./app-center.lib";

/** Tallaby Chat (F-206b): its Admin switch is on, and the store is on the pilot list. */
export async function isStoreChatOpen(sellerId: string, storeId: string): Promise<boolean> {
  return (await isSwitchOn("tallaby_chat")) && (await readChatSettings(tallabyScope(sellerId, storeId))).pilot;
}

/**
 * One store's App Center state (ROADMAP.md F-93). Every query is scoped to the
 * session seller's store (`loadStorePageFor` already checked it; the lib queries
 * filter by seller and store again, rule 5). Never cached: install state is
 * per store and changes on every connect (rule 8).
 *
 * `staff` (F-09d): a staff member of a shared store never gets the OWNER's
 * plan or wallet balance (T3); they see only free apps (app-staff.lib.ts).
 */
export async function loadAppCenterState(
  store: StoreRow,
  { staff = false }: { staff?: boolean } = {},
): Promise<AppCenterStoreState & { summaries: StoreIntegrationSummary[] }> {
  const [integrations, installs, requests, billing, whatsappOn, emailSwitches, whatsappGlobal, cartReminderSwitches, seller, wallet, googleSheetsAllowed, storeChat] = await Promise.all([
    listStoreIntegrations(store.sellerId, store.id),
    listStoreAppInstalls(store.sellerId, store.id),
    listStoreAppRequests(store.sellerId, store.id),
    loadBillingState(),
    // The order message apps are installed by default and keep their own switch (F-127): an install row is only their paid status pack.
    // A read failure (0180 not applied yet) shows it as not installed instead of breaking the App Center.
    isStoreWhatsAppOn(store.sellerId, store.id).catch(() => false),
    getOrderEmailSwitches(store.id),
    getWhatsAppGlobalSettings(),
    // F-158. A failed read shows the app as coming soon; the install checks the switch again.
    Promise.all(Object.values(CART_REMINDER_APPS).map(async (key) => ((await isSwitchOn(key).catch(() => false)) ? [key] : []))),
    // F-110: Pro makes a free-with-Pro app free; the wallet balance decides the "Top up wallet" hint (sellers.id = the store's seller, rule 5).
    staff ? null : loadSeller(store.sellerId),
    staff ? null : getStoreWalletBalance(store.sellerId),
    // F-204, for staff too: only whether this store may use it, never the owner's plan. A failed read shows no plan pill.
    canUseGoogleSheets(store.sellerId, store.id).catch(() => true),
    isStoreChatOpen(store.sellerId, store.id).catch(() => false),
  ]);
  if (!integrations) notFound();
  return {
    summaries: integrations,
    integrations: integrations.map(({ provider, status }) => ({ provider, status })),
    installs: [
      ...installs.filter(({ appKey }) => !isOrderMessageApp(appKey)).map(({ appKey, cancelAtPeriodEnd }) => ({ appKey, cancelAtPeriodEnd })),
      ...(whatsappOn ? [{ appKey: WHATSAPP_APP, cancelAtPeriodEnd: false }] : []),
      ...(emailSwitches.enabled ? [{ appKey: ORDER_EMAILS_APP, cancelAtPeriodEnd: false }] : []),
    ],
    requests,
    googleSheetsEnabled: isGoogleSheetsConfigured(),
    googleSheetsLocked: !googleSheetsAllowed,
    billingLive: billing.billingLive,
    whatsappLive: whatsappGlobal.enabled,
    cartReminders: cartReminderSwitches.flat(),
    storeChat,
    // Free-with-Pro apps (F-110) are a Pro feature: Basic pays for them like Free.
    isPro: seller ? effectivePlanId(seller) === "pro" : false,
    walletPiastres: wallet ? Math.round(wallet.balance * 100) : null,
  };
}

/**
 * The store and its App Center state, once per request: the app layout and
 * its pages both call this (React `cache`, keyed by the store id string).
 * The owner, or a staff member of this shared store with `view` (F-09d, F-196;
 * anyone else or any other store is a 404), and read only for one without
 * `edit`. `staff` is true for a staff member:
 * the pages then leave out and 404 the owner-only and paid apps (app-staff.lib.ts).
 */
export const loadAppCenterPage = cache(async (storeId: string, view: StaffPermission = "integrations.manage", edit: StaffPermission = view) => {
  const { actor, store } = await loadStorePageFor(storeId, view);
  const staff = actor.kind === "staff";
  const state = await loadAppCenterState(store, { staff });
  return { store, state, readOnly: store.status !== "active" || !actor.permissions.includes(edit), staff, permissions: actor.permissions };
});
