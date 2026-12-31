import { describe, expect, it } from "vitest";
import {
  APP_CATEGORIES,
  APP_IDS,
  APP_PAYMENT_METHODS,
  APP_SETTINGS_ROUTES,
  appManifestSchema,
} from "./manifest";
import { MANIFESTS } from "./manifests";
import { APPS, appPaths, appsInCategory, getApp, getAppBySlug, matchesAppQuery, usedCategories } from "./registry";

describe("app manifests", () => {
  it("validates every manifest against the schema", () => {
    for (const manifest of MANIFESTS) {
      const result = appManifestSchema.safeParse(manifest);
      expect(result.success, `${manifest.id}: ${result.success ? "" : result.error.message}`).toBe(true);
    }
  });

  it("has exactly one manifest per id, and unique slugs", () => {
    expect(APPS.map((app) => app.id).sort()).toEqual([...APP_IDS].sort());
    expect(new Set(APPS.map((app) => app.slug)).size).toBe(APPS.length);
  });

  it("writes every visible text in Arabic and English", () => {
    for (const app of APPS) {
      for (const text of [app.name, app.vendor, app.summary, app.description, ...app.highlights]) {
        expect(text.ar.trim(), app.id).not.toBe("");
        expect(text.en.trim(), app.id).not.toBe("");
      }
      // Arabic copy really is Arabic where the brand isn't a Latin name.
      expect(/[؀-ۿ]/.test(app.summary.ar), `${app.id} summary.ar`).toBe(true);
    }
  });

  it("uses only known categories and settings routes", () => {
    for (const app of APPS) {
      expect(APP_CATEGORIES).toContain(app.category);
      if (app.settingsRoute) expect(APP_SETTINGS_ROUTES).toContain(app.settingsRoute);
    }
    expect(usedCategories()).toEqual([...APP_CATEGORIES]);
  });

  it("gives every live app a way to be set up, and no coming-soon app settings", () => {
    for (const app of APPS) {
      if (app.status === "coming_soon") expect(app.settingsRoute, app.id).toBeNull();
      // Only Remove Tallaby badge installs with nothing to set.
      if (app.status === "live" && app.settingsRoute === null) expect(app.id).toBe("remove_branding");
    }
  });

  it("points `requires` at real apps", () => {
    for (const app of APPS) for (const id of app.requires) expect(getApp(id), `${app.id} → ${id}`).not.toBeNull();
    expect(getApp("meta_capi")!.requires).toEqual(["meta_pixel"]);
  });

  it("lists shopper payment methods only for EasyKash, and rejects them on a non-gateway", () => {
    expect(getApp("easykash")!.paymentMethods).toEqual([...APP_PAYMENT_METHODS]);
    for (const app of APPS) if (app.id !== "easykash") expect(app.paymentMethods, app.id).toEqual([]);
    const metaPixel = MANIFESTS.find((m) => m.id === "meta_pixel")!;
    expect(appManifestSchema.safeParse({ ...metaPixel, paymentMethods: ["card"] }).success).toBe(false);
    const easykash = MANIFESTS.find((m) => m.id === "easykash")!;
    expect(appManifestSchema.safeParse({ ...easykash, paymentMethods: ["card", "card"] }).success).toBe(false);
  });

  it("makes only Remove Tallaby badge free with Pro, and only a monthly app can be (F-110)", () => {
    expect(APPS.filter((app) => app.freeWithPro).map((app) => app.id)).toEqual(["remove_branding"]);
    expect(getApp("remove_branding")!.pricing).toEqual({ model: "monthly", usdCents: 100, piastres: 5000 });
    const notifications = MANIFESTS.find((m) => m.id === "customer_notifications")!;
    expect(appManifestSchema.safeParse({ ...notifications, freeWithPro: true }).success).toBe(false);
  });

  it("sells order status messages only in the two free order message apps, and hides only SMS (F-127)", () => {
    expect(APPS.filter((app) => app.orderStatusUsdCents).map((app) => [app.id, app.pricing.model, app.orderStatusUsdCents])).toEqual([
      ["customer_notifications", "free", 1],
      ["whatsapp", "free", 5],
    ]);
    // The EGP price of each pack, in piastres per order (docs/plans/egp-pricing.md).
    expect(APPS.filter((app) => app.orderStatusPiastres).map((app) => [app.id, app.orderStatusPiastres])).toEqual([
      ["customer_notifications", 50],
      ["whatsapp", 400],
    ]);
    const chat = MANIFESTS.find((m) => m.id === "customer_notifications")!;
    expect(appManifestSchema.safeParse({ ...chat, orderStatusPiastres: undefined }).success).toBe(false);
    expect(appManifestSchema.safeParse({ ...chat, orderStatusUsdCents: undefined }).success).toBe(false);
    expect(APPS.filter((app) => app.hidden).map((app) => app.id)).toEqual(["tallaby_chat", "catalog_share", "sms"]);
    const badge = MANIFESTS.find((m) => m.id === "remove_branding")!;
    expect(appManifestSchema.safeParse({ ...badge, orderStatusUsdCents: 1 }).success).toBe(false);
    expect(appManifestSchema.safeParse({ ...badge, orderStatusPiastres: 50 }).success).toBe(false);
  });

  it("keeps the old dashboard URLs: slugs bosta, wassalha, size-chart and ai-assistants", () => {
    expect(getAppBySlug("bosta")?.id).toBe("bosta");
    expect(getAppBySlug("wassalha")?.id).toBe("wassalha");
    expect(getAppBySlug("size-chart")?.id).toBe("size_chart");
    expect(getAppBySlug("ai-assistants")?.id).toBe("ai_assistants");
    expect(getAppBySlug("nope")).toBeNull();
  });

  it("builds store-scoped paths", () => {
    const bosta = getApp("bosta")!;
    expect(appPaths.detail("s1", bosta)).toBe("/stores/s1/apps/bosta");
    expect(appPaths.settings("s1", bosta)).toBe("/stores/s1/apps/bosta/settings");
  });

  it("searches both languages and Latin keywords", () => {
    const bosta = getApp("bosta")!;
    expect(matchesAppQuery(bosta, "بوسطة")).toBe(true);
    expect(matchesAppQuery(bosta, "BOSTA")).toBe(true);
    expect(matchesAppQuery(getApp("wassalha")!, "egypt post")).toBe(true);
    expect(matchesAppQuery(bosta, "paymob")).toBe(false);
    expect(matchesAppQuery(bosta, "  ")).toBe(true);
  });

  it("groups apps by category in order", () => {
    expect(appsInCategory("storefront").map((a) => a.id)).toEqual(["size_chart", "qr_codes", "remove_branding", "store_app", "languages", "custom_domain", "customer_requirements", "shoppable_gallery", "top_loader", "whatsapp_button", "trust_badges", "forms", "blog", "checkout_form", "store_seo", "digital_products"]);
    expect(appsInCategory("shipping").map((a) => a.id)).toEqual(["bosta", "shipblu", "wassalha", "mylerz", "jt_express", "aramex"]);
  });

  it("rejects a bad manifest", () => {
    const bosta = MANIFESTS.find((m) => m.id === "bosta")!;
    expect(appManifestSchema.safeParse({ ...bosta, slug: "Bosta" }).success).toBe(false);
    expect(appManifestSchema.safeParse({ ...bosta, name: { ar: "", en: "Bosta" } }).success).toBe(false);
    expect(appManifestSchema.safeParse({ ...bosta, category: "games" }).success).toBe(false);
    expect(appManifestSchema.safeParse({ ...bosta, settingsRoute: "nowhere" }).success).toBe(false);
    expect(appManifestSchema.safeParse({ ...bosta, docsUrl: "http://tallaby.com" }).success).toBe(false);
    expect(appManifestSchema.safeParse({ ...bosta, secret: "x" }).success).toBe(false);
    expect(appManifestSchema.safeParse({ ...bosta, status: "coming_soon" }).success).toBe(false);
  });
});
