/**
 * Tallaby's own contact points and fixed seller links, shared by the apps and
 * the WhatsApp templates (ROADMAP.md F-138). Pure, safe on the client.
 */

/** Tallaby seller-support WhatsApp username. Our mobile number is never shown. */
export const SUPPORT_WHATSAPP_HANDLE = "@tallaby";

export const SUPPORT_WHATSAPP_URL = `https://wa.me/${SUPPORT_WHATSAPP_HANDLE}`;

/**
 * The support link of WhatsApp template buttons: our own domain, which
 * redirects to SUPPORT_WHATSAPP_URL (apps/marketing/app/wa/support), because a
 * button URL is fixed at approval and Meta may refuse wa.me links.
 */
export const SUPPORT_WHATSAPP_BUTTON_URL = "https://tallaby.com/wa/support";

/** The production dashboard origin, for links fixed at approval time (WhatsApp template buttons). */
export const TALLABY_DASHBOARD_ORIGIN = "https://dashboard.tallaby.com";

/** The wallet page opened on its top-up form, with the "your store is offline" notice. */
export const STORE_OFFLINE_WALLET_PATH = "/wallet?topup=1&notice=store-offline";
