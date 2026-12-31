import { getApp, isBuiltInApp, type AppManifest } from "@workspace/apps";
import { lockPlan, type LockPlan } from "@/components/dashboard/plan-lock.lib";
import { isPaidAppPricing } from "@workspace/lib/billing/app-pricing";
import { STORE_CHAT_APP } from "@workspace/chat-agent/settings";
import { cartReminderChannelOf, type CartReminderApp } from "@workspace/lib/cart-reminders";
import {
  getStoreApp,
  isStoreAppDefaultInstalled,
  isStoreAppFreeWithPro,
  isStoreAppLive,
  isStoreAppRequestable,
  storeAppPricing,
  storeAppProvider,
  type StoreApp,
} from "@workspace/lib/integrations";

/**
 * One store's state for every App Center app (ROADMAP.md F-93). Pure: the
 * list, the detail page and the settings header all read it, so a card and
 * its page never disagree. The inputs are that store's rows only (rule 5);
 * nothing here is cached across stores (rule 8).
 */

export type AppRequestStatus = "requested" | "enabled" | "declined";

/** What `listStoreIntegrations` returns, narrowed to what the state needs. */
export type AppIntegrationRow = { provider: string; status: "connected" | "error" | "disconnected" };

export type AppCenterStoreState = {
  integrations: AppIntegrationRow[];
  /** Live `store_app_installs` rows (0139), and the order message apps that are on (F-127). */
  installs: { appKey: string; cancelAtPeriodEnd: boolean }[];
  /** `store_app_requests` rows (0143, F-62). */
  requests: { appKey: string; status: AppRequestStatus }[];
  /** Google OAuth env present: Google Sheets can't connect without it. */
  googleSheetsEnabled: boolean;
  /** The owner's plan has no Google Sheets, and this store did not connect it before the locks (F-204). */
  googleSheetsLocked?: boolean;
  /** Billing is on: a paid app can't be bought before it. */
  billingLive: boolean;
  /** The admin's WhatsApp switch (F-109, 0180). Off or unknown: the WhatsApp app is "Coming soon". */
  whatsappLive?: boolean;
  /** The cart reminder apps whose Admin switch is on (F-158). Off or unknown: "Coming soon". */
  cartReminders?: readonly CartReminderApp[];
  /** Tallaby Chat is on for this store (F-206b): its Admin switch, and the store is on the pilot list. Off or unknown: the app isn't there. */
  storeChat?: boolean;
  /** The seller's Pro plan is active (effectivePlanId is `pro`; Basic doesn't count): a free-with-Pro app costs nothing (F-110). */
  isPro?: boolean;
  /** The store wallet's balance in piastres, read fresh; null when unknown (the server then decides). */
  walletPiastres?: number | null;
};

/** The one badge a card shows, most important first. */
export type AppBadge =
  | "error"
  | "connected"
  | "installed"
  | "requested"
  | "enabled"
  | "request"
  | "coming_soon"
  | "paid_locked"
  | "available";

export type AppState = {
  /** Built, and usable on this deployment. */
  available: boolean;
  /** Under the Installed tab: built in, connected, or bought. */
  installed: boolean;
  /** Has a `store_integrations` row. */
  connected: boolean;
  failing: boolean;
  /** Has a live install row (the install engine's apps). */
  hasInstallRow: boolean;
  /** Removed, but a paid month keeps it until the period ends. */
  cancelAtPeriodEnd: boolean;
  /** Paid, not bought, and billing is not on yet. */
  paidLocked: boolean;
  /** Free for this seller because the app is free with Pro and they are on Pro (F-110). */
  freeWithPro: boolean;
  /** Paid for this seller, not bought, and the wallet holds less than its price: offer a top-up (F-110). */
  needsTopUp: boolean;
  requestable: boolean;
  requestStatus: AppRequestStatus | null;
  badge: AppBadge;
  /** The plan this app needs, when the store owner's plan lacks it (F-204): shown in place of the badge and the price. */
  planBadge: LockPlan | null;
};

export function appState(app: StoreApp, store: AppCenterStoreState): AppState {
  const provider = storeAppProvider(app);
  const row = provider ? store.integrations.find((item) => item.provider === provider) : undefined;
  const install = store.installs.find((item) => item.appKey === app.key);
  const request = store.requests.find((item) => item.appKey === app.key);
  const available =
    isStoreAppLive(app) &&
    isAppOpenTo(app.key, store) &&
    (app.key !== "google_sheets" || store.googleSheetsEnabled) &&
    // WhatsApp ships dark (owner, 2026-11-26): coming soon until the admin turns it on.
    (app.key !== "whatsapp" || store.whatsappLive === true) &&
    (cartReminderChannelOf(app.key) === null || (store.cartReminders ?? []).some((key) => key === app.key));
  // A turned-off Tallaby Pay keeps its row as `disconnected` (F-100), so in-flight orders still settle.
  const connected = Boolean(row) && !(row?.provider === "tallaby_pay" && row.status === "disconnected");
  const failing = row?.status === "error";
  const hasInstallRow = Boolean(install);
  const installed = available && (isStoreAppDefaultInstalled(app) || connected || hasInstallRow);
  const pricing = storeAppPricing(app);
  const paidLocked = isPaidAppPricing(pricing) && !store.billingLive && !hasInstallRow;
  const freeWithPro = isStoreAppFreeWithPro(app) && store.isPro === true;
  // A hint only: the install engine checks the wallet again and decides. A removed app still
  // in its paid month reinstalls for free, so it never asks for a top-up. Only the models
  // charged on install (per-order and usage apps install with no charge).
  const needsTopUp =
    (pricing.model === "monthly" || pricing.model === "one_time") &&
    !freeWithPro &&
    !paidLocked &&
    !hasInstallRow &&
    store.walletPiastres != null &&
    pricing.piastres !== undefined &&
    store.walletPiastres < pricing.piastres;
  const requestable = isStoreAppRequestable(app);
  const requestStatus = request?.status ?? null;

  const badge: AppBadge =
    requestStatus === "enabled"
      ? "enabled"
      : requestStatus === "requested"
        ? "requested"
        : requestable
          ? "request"
          : !available
            ? "coming_soon"
            : failing
              ? "error"
              : connected
                ? "connected"
                : installed
                  ? "installed"
                  : paidLocked
                    ? "paid_locked"
                    : "available";

  return {
    available,
    installed,
    connected,
    failing,
    hasInstallRow,
    cancelAtPeriodEnd: install?.cancelAtPeriodEnd ?? false,
    paidLocked,
    freeWithPro,
    needsTopUp,
    requestable,
    requestStatus,
    badge,
    planBadge: app.key === "google_sheets" && available && store.googleSheetsLocked === true ? lockPlan("googleSheets") : null,
  };
}

/**
 * The detail page's main button.
 * - `settings`: open its settings (connect flows start there too).
 * - `install` / `remove`: the install engine's confirm dialog.
 * - `request`: ask for it (F-62). `requested`: already asked.
 * - `top_up`: paid, and the wallet holds less than its price: top up first (F-110).
 * - `none`: coming soon, or locked until billing is on.
 */
export type AppPrimaryAction = "settings" | "install" | "top_up" | "remove" | "request" | "requested" | "none";

export function appPrimaryAction(manifest: AppManifest, state: AppState): AppPrimaryAction {
  if (state.requestable) return state.requestStatus ? "requested" : "request";
  if (!state.available) return "none";
  if (manifest.installMode === "toggle") {
    if (!state.hasInstallRow || state.cancelAtPeriodEnd) return state.paidLocked ? "none" : state.needsTopUp ? "top_up" : "install";
    return manifest.settingsRoute ? "settings" : "remove";
  }
  return manifest.settingsRoute ? "settings" : "none";
}

/** Whether the detail page also offers "Remove" next to the main button (installed toggle apps with settings). */
export function appCanRemove(manifest: AppManifest, state: AppState): boolean {
  return manifest.installMode === "toggle" && state.hasInstallRow && !state.cancelAtPeriodEnd;
}

/**
 * Whether the App Center list (and the "Other apps" carousel) shows this app: a
 * real add-on (F-193), not a feature with a home in the dashboard. Shipping
 * companies and payment gateways are add-ons too (F-207); Tallaby Pay is built in.
 */
export function isAppCenterListed(manifest: Pick<AppManifest, "id" | "hidden" | "opens">, store: Pick<AppCenterStoreState, "storeChat">): boolean {
  const pilot = manifest.id === STORE_CHAT_APP && isAppOpenTo(manifest.id, store);
  return (!manifest.hidden || pilot) && !isBuiltInApp(manifest);
}

/** Whether this store may open the app at all. Tallaby Chat is only for the pilot stores (F-206b); any other store gets a 404. */
export const isAppOpenTo = (appId: string, store: Pick<AppCenterStoreState, "storeChat">): boolean => appId !== STORE_CHAT_APP || store.storeChat === true;

/** Both views of one app; null for an unknown id. */
export function appEntry(id: string): { manifest: AppManifest; app: StoreApp } | null {
  const manifest = getApp(id);
  const app = getStoreApp(id);
  return manifest && app ? { manifest, app } : null;
}

export type AppTab = "all" | "installed";

