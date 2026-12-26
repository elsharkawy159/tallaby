import { describe, expect, it } from "vitest";
import { APPS, getApp } from "@workspace/apps";
import { isOwnerOnlyApp, staffMayConnectProvider, staffMayUseApp, staffMayUseProvider } from "./app-staff.lib";

/** Which apps a manager of a shared store may use (F-09d); the App Center pages 404 the rest for staff. */
describe("staff app policy", () => {
  it("keeps payments, API keys, AI connections, domains, COD deposit, staff and phone alerts with the owner", () => {
    for (const app of APPS.filter((a) => a.mechanism === "gateway")) expect(staffMayUseApp(app)).toBe(false);
    for (const id of ["tallaby_pay", "paymob", "developer_api", "ai_assistants", "custom_domain", "cod_deposit", "staff", "phone_alerts"]) {
      expect(isOwnerOnlyApp(getApp(id)!)).toBe(true);
      expect(staffMayUseApp(getApp(id)!)).toBe(false);
    }
  });

  it("keeps every app that can charge the wallet with the owner", () => {
    for (const app of APPS.filter((a) => a.pricing.model !== "free" || a.orderStatusPiastres !== undefined)) {
      expect(staffMayUseApp(app)).toBe(false);
    }
    for (const id of ["remove_branding", "whatsapp", "customer_notifications"]) expect(staffMayUseApp(getApp(id)!)).toBe(false);
  });

  it("no owner-only settings screen is ever reachable by staff", () => {
    const ownerScreens = new Set(["gateway", "developer_api", "ai_assistants", "whatsapp", "order_emails"]);
    for (const app of APPS) {
      if (app.settingsRoute && ownerScreens.has(app.settingsRoute)) expect(staffMayUseApp(app)).toBe(false);
      if (app.opens && ["custom_domain", "cod_deposit", "staff", "phone_alerts"].includes(app.opens)) expect(staffMayUseApp(app)).toBe(false);
    }
  });

  it("opens the free store apps", () => {
    for (const id of ["bosta", "wassalha", "meta_capi", "meta_pixel", "google_sheets", "shopify_import", "size_chart", "downsell", "qr_codes", "top_loader", "whatsapp_button", "product_feeds", "google_search_console"]) {
      expect(staffMayUseApp(getApp(id)!)).toBe(true);
    }
  });

  it("maps connection providers to their app, deny by default", () => {
    expect(staffMayUseProvider("bosta")).toBe(true);
    expect(staffMayUseProvider("meta_pixel")).toBe(true);
    for (const provider of ["paymob", "kashier", "easykash", "tallaby_pay", "unknown", ""]) expect(staffMayUseProvider(provider)).toBe(false);
  });

  it("lets only the owner connect Google Sheets (an OAuth grant of the connecting person's own account)", () => {
    expect(staffMayUseProvider("google_sheets")).toBe(true);
    expect(staffMayConnectProvider("google_sheets")).toBe(false);
    expect(staffMayConnectProvider("bosta")).toBe(true);
    expect(staffMayConnectProvider("paymob")).toBe(false);
  });
});
