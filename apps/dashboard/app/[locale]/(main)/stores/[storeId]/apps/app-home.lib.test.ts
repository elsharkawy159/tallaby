import { describe, expect, it } from "vitest";
import { APPS, BUILT_IN_APPS, getApp, isBuiltInApp } from "@workspace/apps";
import { appHomeHref } from "./app-home.lib";

const home = (id: string) => appHomeHref("s1", getApp(id)!);

describe("where a built-in feature lives (F-192, F-193)", () => {
  it("sends settings, marketing tools and tracking to their own pages", () => {
    expect(home("ai_assistants")).toBe("/stores/s1/settings/connect-ai");
    expect(home("developer_api")).toBe("/stores/s1/settings/api-keys");
    expect(home("top_loader")).toBe("/stores/s1/website/design#loading");
    expect(home("tallaby_pay")).toBe("/stores/s1/settings/payments#payments-card-gateway");
    expect(home("cross_sell")).toBe("/stores/s1/marketing/tools/cross-sell");
    expect(home("meta_pixel")).toBe("/stores/s1/marketing/tracking/meta-pixel");
  });

  it("sends a feature with its own page straight there", () => {
    expect(home("customer_requirements")).toBe("/stores/s1/products");
    expect(home("automatic_discounts")).toBe("/stores/s1/marketing/discounts");
  });

  it("gives every built-in app a real home, and no add-on one", () => {
    for (const app of APPS) {
      const href = appHomeHref("s1", app);
      expect(href !== null, app.id).toBe(isBuiltInApp(app));
      if (href) expect(href, app.id).not.toMatch(/undefined|\/apps\//);
    }
    for (const id of ["price_rounding", "google_sheets", "shopify_import", "whatsapp", "customer_notifications", "whatsapp_button", "remove_branding", "bosta", "wassalha", "paymob", "kashier", "easykash"]) expect(home(id), id).toBeNull();
  });

  it("gives every built-in app outside Store settings a settings screen", () => {
    for (const id of [...BUILT_IN_APPS.tools, ...BUILT_IN_APPS.tracking]) expect(getApp(id)?.settingsRoute, id).toBeTruthy();
  });
});
