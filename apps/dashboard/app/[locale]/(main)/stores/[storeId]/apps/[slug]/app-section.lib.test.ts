import { describe, expect, it } from "vitest";
import { getApp, type AppId } from "@workspace/apps";
import { appSection } from "./app-section.lib";

const S = "22222222-2222-4222-8222-222222222222";
const sectionOf = (id: AppId) => appSection(getApp(id)!, S);

describe("appSection", () => {
  it("puts the offer apps under Marketing › Offers", () => {
    for (const id of ["cross_sell", "downsell", "quantity_offers", "bundles", "sales_popup"] as const) {
      expect(sectionOf(id), id).toEqual({ section: "marketing", page: "offers", href: `/stores/${S}/offers` });
    }
  });

  it("puts pixels, Google Analytics and Search Console under Tracking & pixels", () => {
    for (const id of ["meta_pixel", "google_analytics", "google_search_console", "google_tag_manager"] as const) {
      expect(sectionOf(id), id).toEqual({ section: "settingsGroup", page: "tracking", href: `/stores/${S}/settings/tracking` });
    }
  });

  it("puts shipping carriers under Delivery prices and gateways under Payments", () => {
    expect(sectionOf("bosta")).toEqual({ section: "settingsGroup", page: "delivery", href: `/stores/${S}/settings/delivery` });
    expect(sectionOf("paymob")).toEqual({ section: "settingsGroup", page: "payments", href: `/stores/${S}/settings/payments` });
  });

  it("leaves other apps out", () => {
    expect(sectionOf("size_chart")).toBeNull();
    expect(sectionOf("coupons")).toBeNull();
  });
});
