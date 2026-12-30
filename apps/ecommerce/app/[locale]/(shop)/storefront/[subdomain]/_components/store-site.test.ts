import { createElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SectionInstance, SiteConfig } from "@workspace/store-sections";
import { catalogSection } from "@workspace/store-sections/catalog-section";
import { getCodeTemplate } from "@workspace/store-sections/templates";
import type { Storefront } from "@/lib/storefront.server";

/**
 * A header or footer that is all the seller's code, on the pages that draw no
 * code (checkout, orders, account) and while `code_sections` is off (F-119).
 */
const state = vi.hoisted(() => ({ codeOn: true, themeOn: true, hideCredit: false, queried: [] as string[], preview: null as string | null, photos: 0 }));
const nothing = vi.hoisted(() => (names: string[]) => Object.fromEntries(names.map((name) => [name, () => null])));

vi.mock("@/lib/platform-switches.server", () => ({ readRenderSwitch: async (key: string) => (key === "theme_files" ? state.themeOn : state.codeOn) }));
vi.mock("@/lib/store-site/remove-branding.server", () => ({ storeHidesTallabyCredit: async () => state.hideCredit }));
vi.mock("@/lib/store-site/preview.server", () => ({ getStorefrontSite: async () => ({ site: null, preview: state.preview }) }));
vi.mock("@/lib/store-site/catalog.server", () => ({
  resolveStoreCatalog: async (_seller: string, _store: string, queries: Record<string, unknown>) => {
    state.queried.push(...Object.keys(queries));
    return { products: {}, categories: [], withVariants: new Set() };
  },
  toProductSummaries: (rows: unknown[]) => ({ products: rows, withVariants: new Set() }),
}));
vi.mock("@/lib/store-site/optimize-image.lib", () => ({ optimizeStoreImage: (src: string) => (state.photos++, { src }) }));
vi.mock("@/lib/store-cms/cms.server", () => ({ getCachedSectionContent: async () => null, storeBlogIsEmpty: async () => false }));
vi.mock("@/lib/store-forms/public-forms.server", () => ({ getCachedPublicStoreForms: async () => ({}) }));
vi.mock("@/i18n/navigation", () => ({ Link: ({ href, children }: { href: string; children?: ReactNode }) => createElement("a", { href }, children) }));
vi.mock("./storefront-header", () => ({ StorefrontHeader: () => "[plain header]" }));
vi.mock("./storefront-footer", () => ({ StorefrontFooter: () => "[plain footer]" }));
vi.mock("./sticky-store-header.client", () => ({ StickyStoreHeader: ({ children }: { children?: ReactNode }) => createElement("div", { "data-sticky": true }, children) }));
vi.mock("./storefront-font", () => ({ storefrontFont: { variable: "" } }));
vi.mock("./powered-by-tallaby", () => ({ PoweredByTallaby: () => "[credit]" }));
vi.mock("./storefront-language.client", () => ({ StorefrontLanguageSwitcher: () => "[language]" }));
vi.mock("./store-app-install.client", () => ({ StoreAppInstallButton: () => "[app]" }));
vi.mock("./store-mobile-menu.client", () => ({ StoreMobileMenu: () => "[burger]" }));
vi.mock("./cart-sheet.client", () => nothing(["CartSheet", "StoreCartSheet"]));
vi.mock("./store-card-add-to-cart.client", () => nothing(["StoreCardAddToCart"]));
vi.mock("./store-cart-badge.client", () => nothing(["StoreCartBadge"]));
vi.mock("./store-search.client", () => nothing(["StoreSearchBox", "StoreSearchButton"]));
vi.mock("./store-form.client", () => nothing(["StoreForm"]));
vi.mock("./storefront-theme-toggle.client", () => nothing(["StorefrontThemeToggle"]));
vi.mock("./store-account-button.client", () => nothing(["StoreAccountButton"]));
vi.mock("./store-wishlist-button.client", () => nothing(["StoreWishlistButton"]));
vi.mock("./product-hooks.client", () =>
  nothing(["StoreProductBuyBox", "StoreProductGallery", "StoreProductLiveViews", "StoreProductPrice", "StoreProductReviews", "StoreProductStock", "StoreProductStockBadge", "StoreProductVariants"]),
);
vi.mock("@/components/storefront/cross-sell-offers.client", () => nothing(["CrossSellOffers"]));
vi.mock("@/components/storefront/size-finder.client", () => nothing(["SizeFinder"]));
vi.mock("@/components/storefront/store-offer.client", () => nothing(["OfferCountdown"]));

const { StoreSiteChrome, StoreSiteProductGrid } = await import("./store-site");

const store = {
  id: "s",
  storeId: "st",
  subdomain: "shop",
  displayName: "Shop",
  logoUrl: null,
  currency: "EGP",
  currencyLabel: "EGP",
  defaultLocale: "ar",
  supportedLocales: ["ar", "en"],
  paymentMethods: [],
  app: { showDownloadButton: true },
} as unknown as Storefront;

type Tree = NonNullable<SectionInstance["componentTree"]>;
const node = (id: string, type: Tree[number]["type"], props: Record<string, unknown> = {}, children: Tree = []): Tree[number] => ({ id, type, props, children });
const chrome = (children: Tree, props: Record<string, unknown> = {}): SectionInstance => ({ id: "c", sectionId: "custom-section", version: 1, props, componentTree: [node("root", "section", {}, children)] });
const code = node("code", "code", { apiVersion: 1, source: "<b>My code</b>", schema: { name: "x", settings: [], blocks: [] }, settings: {}, blocks: [] });
/** What replacing a part with code leaves on it (`CODE_PART_PROP`). */
const OWN = { codePart: true };

/** The result with its async components run, as the server does. */
async function resolve(value: ReactNode): Promise<ReactNode> {
  const element = value as ReactElement<Record<string, unknown>> | null;
  if (element && typeof element === "object" && "type" in element && typeof element.type === "function") {
    const drawn = (element.type as (props: unknown) => ReactNode | Promise<ReactNode>)(element.props);
    if (drawn instanceof Promise) return resolve(await drawn);
  }
  return value;
}
async function draw(part: "header" | "footer", instance: SectionInstance | null, passThrough: boolean, theme?: SiteConfig["theme"]): Promise<string> {
  const site = { schemaVersion: 1, header: null, footer: null, pages: [], designSystem: { colors: {}, typography: {}, spacing: {} }, settings: { defaultLocale: "ar" }, theme, [part]: instance } as unknown as SiteConfig;
  return renderToStaticMarkup(await resolve(await StoreSiteChrome({ store, site, locale: "en", part, passThrough })));
}

beforeEach(() => {
  state.codeOn = true;
  state.themeOn = true;
  state.hideCredit = false;
  state.queried = [];
  state.preview = null;
  state.photos = 0;
});

describe("the seller's own code header or footer", () => {
  it("is drawn as the code alone where code is drawn", async () => {
    const header = await draw("header", chrome([code], OWN), false);
    expect(header).toContain("<b>My code</b>");
    expect(header).not.toMatch(/plain header|\[burger\]|\[language\]/);
    const footer = await draw("footer", chrome([code], OWN), false);
    expect(footer).toContain("<b>My code</b>");
    expect(footer).toContain("https://www.tallaby.com");
    expect(footer).not.toContain("plain footer");
  });

  it("gives way to the plain ones on checkout, orders and account, and everywhere while code is off", async () => {
    for (const [codeOn, passThrough] of [[true, true], [false, false], [false, true]] as const) {
      state.codeOn = codeOn;
      expect(await draw("header", chrome([code], OWN), passThrough)).toBe("[plain header]");
      // The plain footer brings the credit and the app button itself; its text takes the store's paper colour.
      expect(await draw("footer", chrome([code], OWN), passThrough)).toBe('<div style="display:contents;--sf-footer-fg:var(--sf-paper)">[plain footer]</div>');
    }
  });

  it("keeps page sections moved above the header", async () => {
    const above = node("top", "div", { pageSection: { id: "s1" } }, [node("t", "text", { text: "Free delivery" })]);
    const html = await draw("header", chrome([above, code], OWN), true);
    expect(html).toMatch(/^<div data-sticky="true">[\s\S]*Free delivery[\s\S]*\[plain header\]<\/div>$/);
    expect(html).not.toMatch(/My code|\[burger\]|\[language\]/);
  });
});

describe("the theme's header and footer files (F-148)", () => {
  const file = (source: string) => ({ source, schema: { name: "x", settings: [], blocks: [] } });
  const theme = (header: string) => ({ version: 1, sections: { header: file(header), footer: file("<p>File footer</p>") }, snippets: {}, settings: { schema: [], values: {} }, words: { ar: {}, en: {} }, css: "" }) as SiteConfig["theme"];
  const cart = '<b>File header</b><a href="{{ routes.cart_url }}">Cart</a>';
  const stored = chrome([node("name", "text", { text: "Brand" })]);

  it("are drawn in place of the stored ones", async () => {
    const header = await draw("header", stored, false, theme(cart));
    expect(header).toContain("File header");
    expect(header).not.toMatch(/Brand|\[burger\]/);
    const footer = await draw("footer", stored, false, theme(cart));
    expect(footer).toContain("File footer");
    expect(footer).toContain("tallaby.com");
  });

  it("change nothing on checkout and account pages, or while a switch is off", async () => {
    for (const part of ["header", "footer"] as const) {
      const before = { shop: await draw(part, stored, false), shared: await draw(part, stored, true) };
      expect(await draw(part, stored, true, theme(cart))).toBe(before.shared);
      state.themeOn = false;
      expect(await draw(part, stored, false, theme(cart))).toBe(before.shop);
      state.themeOn = true;
      state.codeOn = false;
      expect(await draw(part, stored, false, theme(cart))).toBe(await draw(part, stored, false));
      state.codeOn = true;
    }
  });

  it("give way to the stored header when the file breaks or has no way to the cart", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    for (const source of ["", "<b>No cart</b>", "{% render 'missing' %}"]) expect(await draw("header", stored, false, theme(source))).toBe(await draw("header", stored, false));
    warn.mockRestore();
  });

  it("give way to a header the seller wrote", async () => {
    expect(await draw("header", chrome([code], OWN), false, theme(cart))).toContain("My code");
  });

  it("keep page sections moved above the header", async () => {
    const above = node("top", "div", { pageSection: { id: "s1" } }, [node("t", "text", { text: "Free delivery" })]);
    expect(await draw("header", chrome([above, node("name", "text", { text: "Brand" })]), false, theme(cart))).toMatch(/Free delivery[\s\S]*File header/);
  });
});

describe("every other store", () => {
  it("draws its own header and footer on every page, whatever the switch", async () => {
    const text = node("name", "text", { text: "Brand" });
    for (const [codeOn, passThrough] of [[true, false], [true, true], [false, false]] as const) {
      state.codeOn = codeOn;
      const header = await draw("header", chrome([text]), passThrough);
      expect(header).toMatch(/Brand/);
      expect(header).toMatch(/\[burger\]/);
      const footer = await draw("footer", chrome([text]), passThrough);
      expect(footer).toMatch(/Brand/);
      expect(footer).toMatch(/tallaby\.com/);
      expect(header + footer).not.toMatch(/plain/);
    }
  });

  it("keeps a header that was all code before F-119 as it was: its menu and language switch around the code", async () => {
    expect(await draw("header", chrome([code]), false)).toMatch(/\[burger\][\s\S]*My code[\s\S]*\[language\]/);
    expect(await draw("header", chrome([code]), true)).toMatch(/\[burger\][\s\S]*\[language\]/);
    expect(await draw("footer", chrome([code]), true)).toContain("tallaby.com");
  });

  it("without a footer still gets the app button and the credit, unless it removed the badge", async () => {
    expect(await draw("footer", null, true)).toMatch(/\[app\]\[credit\]/);
    state.hideCredit = true;
    const html = await draw("footer", null, true);
    expect(html).toContain("[app]");
    expect(html).not.toContain("[credit]");
  });
});

describe("the /products grid of a Liquid theme (F-154d)", () => {
  const rows = Array.from({ length: 24 }, (_, i) => ({ id: `r${i}`, title: `Row ${i}`, href: `/products/r${i}`, image: `https://x.test/r${i}.webp`, price: 10, inStock: true }));
  const rowsIn = (html: string) => rows.filter((row) => html.includes(`>${row.title}<`)).length;
  /** pure's products page; `source` replaces its grid's Liquid, `trees: false` leaves the site no tree list. */
  async function grid({ source, trees = true }: { source?: string; trees?: boolean } = {}) {
    const config = getCodeTemplate("pure")!.config();
    const instance = catalogSection(config.pages, { columns: 3, code: true })!;
    if (source) instance.componentTree![0]!.children[0]!.props.source = source;
    const site = trees ? config : { ...config, pages: [] };
    return renderToStaticMarkup(await StoreSiteProductGrid({ store, site, locale: "en", instance, rows, fallback: "[default cards]" }));
  }

  it("draws the page's 24 rows in the theme's card, in order, and loads no product again", async () => {
    const html = await grid();
    expect([...html.matchAll(/class="pc__title">Row (\d+)</g)].map((m) => Number(m[1]))).toEqual(rows.map((_, i) => i));
    expect(html).toContain("pc--shelf");
    expect(html).not.toContain("[default cards]");
    expect(state.queried).toEqual([]);
  });

  it("renders the grid once, in a preview (never cached) too", async () => {
    state.preview = "active";
    await grid();
    expect(state.photos).toBe(24);
  });

  it.each([
    ["throws", "{% render 'missing' %}"],
    ["draws nothing", "{% if false %}x{% endif %}"],
    ["draws empty boxes", '<section class="pg"><ul> </ul></section>'],
  ])("never leaves the page empty when the seller's copy %s", async (_name, source) => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    // The site's tree card first: pure's home has tree lists too.
    const tree = await grid({ source });
    expect(rowsIn(tree)).toBe(24);
    expect(tree).toMatch(/data-node-id="catalog-products"/);
    expect(tree).not.toMatch(/pc--shelf|\[default cards\]/);
    expect(warn.mock.calls.filter(([line]) => String(line).startsWith("[products-page]"))).toEqual([["[products-page] the Liquid grid drew nothing, using another card store=st"]]);
    // No tree list anywhere: the platform's card.
    expect(await grid({ source, trees: false })).toBe("[default cards]");
    expect(state.queried).toEqual([]);
    warn.mockRestore();
  });
});
