import { describe, expect, it } from "vitest";
import { APPS, getApp } from "@workspace/apps";
import { appCanRemove, appEntry, appPrimaryAction, appState, isAppCenterListed, isAppOpenTo, type AppCenterStoreState } from "./app-center.lib";

const EMPTY: AppCenterStoreState = { integrations: [], installs: [], requests: [], googleSheetsEnabled: true, billingLive: true };

const entry = (id: string) => appEntry(id)!;
const stateOf = (id: string, store: Partial<AppCenterStoreState> = {}) => appState(entry(id).app, { ...EMPTY, ...store });
const actionOf = (id: string, store: Partial<AppCenterStoreState> = {}) => appPrimaryAction(entry(id).manifest, stateOf(id, store));

describe("App Center state (F-93)", () => {
  it("treats built-in apps as installed", () => {
    expect(stateOf("ai_assistants")).toMatchObject({ installed: true, badge: "installed" });
    expect(stateOf("product_feeds")).toMatchObject({ installed: true, badge: "installed" });
    // Moved out of Website › SEO: a store that verified before needs no install step.
    expect(stateOf("google_search_console")).toMatchObject({ installed: true, badge: "installed" });
    expect(actionOf("google_search_console")).toBe("settings");
    expect(actionOf("ai_assistants")).toBe("settings");
  });

  it("shows a connected integration as installed, and an error first", () => {
    expect(stateOf("bosta", { integrations: [{ provider: "bosta", status: "connected" }] })).toMatchObject({ installed: true, connected: true, badge: "connected" });
    expect(stateOf("bosta", { integrations: [{ provider: "bosta", status: "error" }] }).badge).toBe("error");
    expect(stateOf("bosta").badge).toBe("available");
    expect(actionOf("bosta")).toBe("settings");
  });

  it("shows Tallaby Pay as connected only while it is on: turning it off keeps a disconnected row (F-100b)", () => {
    expect(stateOf("tallaby_pay", { integrations: [{ provider: "tallaby_pay", status: "connected" }] })).toMatchObject({ connected: true, badge: "connected" });
    expect(stateOf("tallaby_pay", { integrations: [{ provider: "tallaby_pay", status: "disconnected" }] })).toMatchObject({ connected: false, badge: "available" });
    expect(actionOf("tallaby_pay")).toBe("settings");
  });

  it("names the plan on Google Sheets only while the store may not use it (F-204)", () => {
    expect(stateOf("google_sheets", { googleSheetsLocked: true }).planBadge).toBe("basic");
    expect(stateOf("google_sheets", { googleSheetsLocked: false }).planBadge).toBeNull();
    expect(stateOf("google_sheets", { googleSheetsLocked: true, googleSheetsEnabled: false }).planBadge).toBeNull();
    expect(stateOf("bosta", { googleSheetsLocked: true }).planBadge).toBeNull();
  });

  it("never mixes up another app's row", () => {
    expect(stateOf("kashier", { integrations: [{ provider: "paymob", status: "connected" }] }).connected).toBe(false);
  });

  it("installs toggle apps through the engine, then opens their settings", () => {
    expect(actionOf("size_chart")).toBe("install");
    const installed = { installs: [{ appKey: "size_chart", cancelAtPeriodEnd: false }] };
    expect(actionOf("size_chart", installed)).toBe("settings");
    expect(appCanRemove(entry("size_chart").manifest, stateOf("size_chart", installed))).toBe(true);
    // Remove Tallaby badge has nothing to set: once bought, the main button removes it.
    expect(actionOf("remove_branding", { installs: [{ appKey: "remove_branding", cancelAtPeriodEnd: false }] })).toBe("remove");
    // Removed but paid until the period ends: it can be kept again.
    expect(actionOf("remove_branding", { installs: [{ appKey: "remove_branding", cancelAtPeriodEnd: true }] })).toBe("install");
  });

  it("locks a paid app while billing is off, unless it is already bought", () => {
    expect(stateOf("remove_branding", { billingLive: false })).toMatchObject({ paidLocked: true, badge: "paid_locked" });
    expect(actionOf("remove_branding", { billingLive: false })).toBe("none");
    expect(stateOf("remove_branding", { billingLive: false, installs: [{ appKey: "remove_branding", cancelAtPeriodEnd: false }] }).paidLocked).toBe(false);
  });

  it("keeps the order message apps free, with settings and Remove while they are on (F-127)", () => {
    for (const id of ["customer_notifications", "whatsapp"]) {
      const on = { whatsappLive: true, walletPiastres: 0, installs: [{ appKey: id, cancelAtPeriodEnd: false }] };
      expect(stateOf(id, on), id).toMatchObject({ installed: true, badge: "installed", paidLocked: false, needsTopUp: false });
      expect(actionOf(id, on), id).toBe("settings");
      expect(appCanRemove(entry(id).manifest, stateOf(id, on)), id).toBe(true);
      expect(actionOf(id, { ...on, installs: [] }), id).toBe("install");
    }
  });

  it("keeps a cart reminder app coming soon until its own Admin switch is on, then installs with no top-up (F-158)", () => {
    expect(stateOf("cart_reminders_whatsapp")).toMatchObject({ available: false, badge: "coming_soon" });
    expect(actionOf("cart_reminders_whatsapp", { cartReminders: ["cart_reminders_email"] })).toBe("none");
    const on = { cartReminders: ["cart_reminders_whatsapp"] as const, walletPiastres: 0 };
    expect(actionOf("cart_reminders_whatsapp", on)).toBe("install");
    const installed = { ...on, installs: [{ appKey: "cart_reminders_whatsapp", cancelAtPeriodEnd: false }] };
    expect(actionOf("cart_reminders_whatsapp", installed)).toBe("settings");
    expect(appCanRemove(entry("cart_reminders_whatsapp").manifest, stateOf("cart_reminders_whatsapp", installed))).toBe(true);
  });

  it("asks for a top-up when the wallet holds less than a monthly app's price (F-110)", () => {
    expect(actionOf("remove_branding", { walletPiastres: 0 })).toBe("top_up");
    expect(actionOf("remove_branding", { walletPiastres: 4999 })).toBe("top_up");
    expect(actionOf("remove_branding", { walletPiastres: 5000 })).toBe("install");
    // Unknown balance: the server decides.
    expect(actionOf("remove_branding", { walletPiastres: null })).toBe("install");
    // Removed but still paid for: keeping it again is free.
    expect(actionOf("remove_branding", { walletPiastres: 0, installs: [{ appKey: "remove_branding", cancelAtPeriodEnd: true }] })).toBe("install");
    expect(actionOf("remove_branding", { walletPiastres: 0, installs: [{ appKey: "remove_branding", cancelAtPeriodEnd: false }] })).toBe("remove");
  });

  it("makes a free-with-Pro app free for Pro sellers, with no top-up (F-110)", () => {
    expect(stateOf("remove_branding", { isPro: true, walletPiastres: 0 })).toMatchObject({ freeWithPro: true, needsTopUp: false });
    expect(actionOf("remove_branding", { isPro: true, walletPiastres: 0 })).toBe("install");
    expect(stateOf("remove_branding", { isPro: false }).freeWithPro).toBe(false);
    expect(stateOf("customer_notifications", { isPro: true }).freeWithPro).toBe(false);
  });

  it("offers a request for requestable apps, once", () => {
    expect(actionOf("sms")).toBe("request");
    expect(actionOf("sms", { requests: [{ appKey: "sms", status: "requested" }] })).toBe("requested");
    expect(stateOf("sms", { requests: [{ appKey: "sms", status: "enabled" }] }).badge).toBe("enabled");
  });

  it("shows coming-soon apps with no action", () => {
    expect(stateOf("mylerz").badge).toBe("coming_soon");
    expect(actionOf("mylerz")).toBe("none");
  });

  it("opens the identifier settings for the TikTok and Snap pixels (F-103)", () => {
    expect(actionOf("tiktok_pixel")).toBe("settings");
    expect(actionOf("snapchat_pixel")).toBe("settings");
  });

  it("hides Google Sheets when its OAuth env is missing", () => {
    expect(stateOf("google_sheets", { googleSheetsEnabled: false })).toMatchObject({ available: false, badge: "coming_soon" });
  });
});

describe("App Center list", () => {
  it("leaves out hidden apps: SMS (owner, 2026-12-03)", () => {
    const listed = APPS.filter((app) => isAppCenterListed(app, EMPTY)).map((app) => app.id);
    expect(listed).not.toContain("sms");
    expect(listed).toEqual(expect.arrayContaining(["whatsapp", "customer_notifications"]));
  });

  it("lists every shipping company and payment gateway; only Tallaby Pay and the dashboard's own pages are built in (F-207)", () => {
    const left = APPS.filter((app) => app.category === "payments" && !isAppCenterListed(app, EMPTY)).map((app) => app.id);
    expect(left.filter((id) => getApp(id)!.mechanism === "gateway")).toEqual(["tallaby_pay"]);
    const carriers = APPS.filter((app) => app.mechanism === "carrier" || app.id === "wassalha");
    expect(carriers.length).toBeGreaterThan(1);
    expect(carriers.every((app) => isAppCenterListed(app, EMPTY))).toBe(true);
  });
});

describe("Tallaby Chat, for the pilot stores (F-206b)", () => {
  it("is there only for a store on the list, and no other hidden app comes with it", () => {
    const listed = (store: Partial<AppCenterStoreState>) => APPS.filter((app) => isAppCenterListed(app, { ...EMPTY, ...store })).map((app) => app.id);
    expect(listed({})).not.toContain("tallaby_chat");
    const pilot = listed({ storeChat: true });
    expect(pilot).toContain("tallaby_chat");
    expect(pilot).toHaveLength(listed({}).length + 1);
  });

  it("can't be opened or installed by any other store, also after it was installed", () => {
    const installs = [{ appKey: "tallaby_chat", cancelAtPeriodEnd: false }];
    expect([isAppOpenTo("tallaby_chat", {}), isAppOpenTo("tallaby_chat", { storeChat: true }), isAppOpenTo("bosta", {})]).toEqual([false, true, true]);
    expect([actionOf("tallaby_chat"), actionOf("tallaby_chat", { installs })]).toEqual(["none", "none"]);
    expect([actionOf("tallaby_chat", { storeChat: true }), actionOf("tallaby_chat", { storeChat: true, installs })]).toEqual(["install", "settings"]);
  });
});

describe("features that were apps (F-192, F-193)", () => {
  it("lists only real add-ons in the App Center", () => {
    const listed = APPS.filter((app) => isAppCenterListed(app, EMPTY)).map((app) => app.id);
    expect([...listed].sort()).toEqual([
      "aramex",
      "bosta",
      "cart_reminders_email",
      "cart_reminders_whatsapp",
      "customer_notifications",
      "easykash",
      "fawaterak",
      "google_sheets",
      "jt_express",
      "kashier",
      "label_printer",
      "moyasar",
      "myfatoorah",
      "mylerz",
      "opay",
      "order_rules",
      "paylink",
      "paymob",
      "paypal",
      "paytabs",
      "price_rounding",
      "remove_branding",
      "seo_audit",
      "shipblu",
      "shopify_import",
      "tabby",
      "wassalha",
      "whatsapp",
      "whatsapp_button",
      "xpay",
    ]);
  });
});
