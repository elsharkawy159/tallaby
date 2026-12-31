import { describe, expect, it } from "vitest";
import ar from "../../messages/ar.json";
import en from "../../messages/en.json";
import { STORE_SETTINGS_MENU, storeSettingsMenu } from "@/app/[locale]/(main)/stores/[storeId]/settings/store-settings-menu.lib";
import { SIDEBAR_CONFIG, resolveSidebar, type ResolvedEntry } from "@/components/dashboard/sidebar.config";
import { buildPalettePages, type PaletteFeatures, type PalettePage } from "./command-palette-pages.lib";

const STORE = "33333333-3333-4333-8333-333333333333";
const S = `/stores/${STORE}`;
const ALL: PaletteFeatures = { storeBuilder: true, selfDelivery: true, tallabyPayEarnings: true, talent: true, phoneAlerts: true };

const hrefs = (pages: PalettePage[]) => pages.map((p) => p.href);
const sidebarHrefs = (entries: ResolvedEntry[]) =>
  entries.flatMap((e) => (e.kind === "link" ? [e.href] : e.kind === "group" ? e.items.filter((i) => !i.disabled).map((i) => i.href) : []));
/** What the seller typed, matched like cmdk does against keywords (words, case-insensitive). */
const findsBy = (pages: PalettePage[], query: string) =>
  pages.filter((p) => p.keywords.some((k) => k.toLowerCase().includes(query.toLowerCase())));

describe("buildPalettePages", () => {
  const pages = buildPalettePages({ storeId: STORE, features: ALL });

  it("lists every sidebar page, with the same store and feature rules", () => {
    for (const features of [ALL, {}, { storeBuilder: true }]) {
      const listed = new Set(hrefs(buildPalettePages({ storeId: STORE, features })));
      for (const href of sidebarHrefs(resolveSidebar(SIDEBAR_CONFIG, { storeId: STORE, features }))) {
        expect(listed.has(href), href).toBe(true);
      }
    }
  });

  it("lists every Store settings page, filled with the selected store", () => {
    const listed = new Set(hrefs(pages));
    for (const group of storeSettingsMenu(STORE, { phoneAlerts: true })) {
      for (const item of group.items) expect(listed.has(item.href), item.href).toBe(true);
    }
    for (const path of ["/payments", "/delivery", "/domain", "/seo", "/app", "/trash", "/connect-ai", "/api-keys", "#contact", "#social", "#languages", "#policies"]) {
      expect(listed.has(`${S}/settings${path}`), path).toBe(true);
    }
  });

  it("lists the pages that open from another page", () => {
    expect(hrefs(pages)).toEqual(expect.arrayContaining(["/wallet", "/wallet/transactions", "/stores", "/settings/plan", "/earn", "/freelancers", "/help", `${S}/marketing/discounts`, `${S}/apps`, `${S}/website/blog/categories`]));
  });

  it("lists Marketing tools and Delete account once each, found by their words", () => {
    expect(pages.filter((p) => p.href === "/settings/account/delete").map((p) => p.label)).toEqual([{ ns: "nav", key: "deleteAccount" }]);
    expect(pages.filter((p) => p.href === `${S}/marketing/tools`).map((p) => p.label)).toEqual([{ ns: "nav", key: "marketingTools" }]);
    for (const word of ["sales", "بيع", "مبيعات"]) expect(findsBy(pages, word).map((p) => p.label.key), word).toContain("marketingTools");
    expect(findsBy(pages, "حذف الحساب").map((p) => p.label.key)).toContain("deleteAccount");
  });

  it("lists each page once; a page in two menus keeps the other label as an alias", () => {
    expect(new Set(hrefs(pages)).size).toBe(pages.length);
    const settings = pages.find((p) => p.href === `${S}/settings`)!;
    expect(settings.label).toEqual({ ns: "nav", key: "settingsGroup" });
    expect(settings.aliases).toEqual([{ ns: "storeSettingsMenu", key: "general" }]);
    expect(settings.keywords).toEqual(expect.arrayContaining(["logo", "هاتف"]));
  });

  it("hides Your riders without self-delivery (B8), and earnings without Tallaby Pay", () => {
    const listed = hrefs(buildPalettePages({ storeId: STORE, features: { ...ALL, selfDelivery: false, tallabyPayEarnings: false } }));
    expect(listed).not.toContain(`${S}/orders/riders`);
    expect(listed).not.toContain(`${S}/earnings`);
    expect(hrefs(pages)).toEqual(expect.arrayContaining([`${S}/orders/riders`, `${S}/earnings`]));
  });

  it("hides Freelancers until it is open", () => {
    expect(hrefs(buildPalettePages({ storeId: STORE, features: { ...ALL, talent: false } }))).not.toContain("/freelancers");
  });

  it("hides the Online store pages without the store builder, and Phone alerts until push is set up", () => {
    const listed = hrefs(buildPalettePages({ storeId: STORE, features: { selfDelivery: true } }));
    expect(listed.some((href) => href.startsWith(`${S}/website`) || href.startsWith(`${S}/editor`))).toBe(false);
    expect(listed).not.toContain(`${S}/settings/notifications`);
    expect(hrefs(pages)).toContain(`${S}/settings/notifications`);
  });

  it("still finds the editor, which is not in the sidebar", () => {
    expect(pages.filter((p) => p.href === `${S}/editor`).map((p) => p.label)).toEqual([{ ns: "nav", key: "websiteBuilder" }]);
    expect(findsBy(pages, "editor").map((p) => p.label.key)).toContain("websiteBuilder");
  });

  it("keeps only account pages when the seller has no store", () => {
    const listed = hrefs(buildPalettePages({ storeId: null, features: ALL }));
    expect(listed.some((href) => href.includes("/stores/"))).toBe(false);
    expect(listed).toEqual(expect.arrayContaining(["/", "/wallet", "/settings/plan", "/stores", "/help", "/settings/account/delete"]));
  });

  it("finds pages by common words in both languages", () => {
    const keys = (query: string) => findsBy(pages, query).map((p) => p.label.key);
    expect(keys("شحن")).toEqual(expect.arrayContaining(["delivery", "deliveryTracking"]));
    expect(keys("shipping")).toEqual(expect.arrayContaining(["delivery", "deliveryTracking"]));
    expect(keys("دومين")).toContain("domain");
    expect(keys("نطاق")).toContain("domain");
    expect(keys("دفع")).toContain("payments");
    expect(keys("payment")).toContain("payments");
    expect(keys("هاتف")).toEqual(expect.arrayContaining(["settingsGroup", "contact"]));
    expect(keys("pixel")).toContain("tracking");
    expect(keys("بيكسل")).toContain("tracking");
    expect(keys("تقريب")).toContain("apps");
    expect(keys("شريط التحميل")).toContain("designSystem");
  });

  it("has a label in both languages for every page and section", () => {
    for (const page of pages) {
      for (const label of [page.label, ...(page.section ? [page.section] : []), ...page.aliases]) {
        for (const [name, messages] of [["en", en], ["ar", ar]] as const) {
          const ns = messages[label.ns] as Record<string, unknown>;
          expect(ns[label.key], `${name} ${label.ns}.${label.key}`).toBeTruthy();
        }
      }
    }
  });
});

describe("STORE_SETTINGS_MENU", () => {
  it("keeps the approved hub order (docs/dashboard-ux-map.md §9.2)", () => {
    expect(STORE_SETTINGS_MENU.map((g) => [g.key, g.items.map((i) => i.key)])).toEqual([
      ["store", ["general", "plan", "billing", "staff"]],
      ["selling", ["payments", "checkout", "delivery", "protection"]],
      ["online", ["seo", "storeApp"]],
      ["other", ["developers", "phoneAlerts", "trash"]],
    ]);
  });

  it("drops Phone alerts while push is off", () => {
    const other = storeSettingsMenu(STORE, { phoneAlerts: false }).find((g) => g.key === "other")!;
    expect(other.items.map((i) => i.href)).toEqual([`${S}/settings/connect-ai`, `${S}/settings/trash`]);
  });

});
