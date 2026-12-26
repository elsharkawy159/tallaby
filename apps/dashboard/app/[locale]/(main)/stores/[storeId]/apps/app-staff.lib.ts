import { APPS, getApp, type AppManifest } from "@workspace/apps";

/**
 * Which App Center apps a staff member of a shared store may open (ROADMAP.md
 * F-09d, docs/superpowers/specs/2026-10-30-staff-accounts-design.md §0.3).
 * Only `integrations.manage` (the manager role) reaches the App Center; within
 * it these stay with the store OWNER:
 * - payment gateways and Tallaby Pay (`mechanism: "gateway"`): where customers'
 *   money goes;
 * - Developer API (API keys, webhooks) and AI assistants (MCP connections);
 * - Custom domain, COD deposit, Staff and Phone alerts: their pages (Settings ›
 *   Domain, Payments, Staff, Phone alerts) are owner only;
 * - every paid app (`pricing.model !== "free"`): installing or removing it is
 *   a charge to, or a decision about, the owner's wallet;
 * - a free app that sells the paid order status pack (`orderStatusPiastres`:
 *   WhatsApp, customer notifications): its screen shows what the owner was
 *   charged (T3) and its switch bills the owner's wallet per order.
 * Pure: the pages 404 an app staff may not use and the App Center leaves it
 * out; the server actions check the same rule.
 */
const OWNER_ONLY_APPS: ReadonlySet<string> = new Set(["developer_api", "ai_assistants", "custom_domain", "cod_deposit", "staff", "phone_alerts"]);

export function isOwnerOnlyApp(app: Pick<AppManifest, "id" | "mechanism">): boolean {
  return app.mechanism === "gateway" || OWNER_ONLY_APPS.has(app.id);
}

/** Whether a staff member with integrations.manage may see and set up this app. */
export function staffMayUseApp(app: Pick<AppManifest, "id" | "mechanism" | "pricing" | "orderStatusPiastres">): boolean {
  return !isOwnerOnlyApp(app) && app.pricing.model === "free" && app.orderStatusPiastres === undefined;
}

/**
 * Providers whose connection is an OAuth grant of the connecting person's OWN
 * account: Google Sheets. A staff member's Google account would keep getting
 * the store's customer data (the daily export) after they leave, so only the
 * owner connects it; staff may still use the owner's connection (create the
 * sheet, export, disconnect). The OAuth routes refuse staff (requireStore).
 */
const OWNER_ONLY_CONNECT_PROVIDERS: ReadonlySet<string> = new Set(["google_sheets"]);

/** Whether a staff member may CONNECT this provider (not only use it). */
export function staffMayConnectProvider(provider: string): boolean {
  return staffMayUseProvider(provider) && !OWNER_ONLY_CONNECT_PROVIDERS.has(provider);
}

/**
 * The same rule for a `store_integrations.provider` (connect, disconnect): the
 * app that stores its connection under it. Deny by default: a provider no app
 * names (or a payment gateway's) is the owner's.
 */
export function staffMayUseProvider(provider: string): boolean {
  const app = APPS.find((a) => a.internal.provider === provider) ?? getApp(provider);
  return app !== null && app !== undefined && staffMayUseApp(app);
}
