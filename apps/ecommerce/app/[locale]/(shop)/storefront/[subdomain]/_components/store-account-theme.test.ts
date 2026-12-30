import { createElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { withThemeFiles } from "@workspace/store-sections/config";
import { classicConfig, themeFilesConfig } from "@workspace/store-sections/templates";
import type { SiteConfig } from "@workspace/store-sections";
import type { Storefront } from "@/lib/storefront.server";

/** The sign-in and account pages of a theme (F-148): the theme's code goes beside our part, never around it. */
const state = vi.hoisted(() => ({ on: true }));
vi.mock("@/lib/platform-switches.server", () => ({ readRenderSwitch: async () => state.on }));
vi.mock("@/lib/store-site/remove-branding.server", () => ({ storeHidesTallabyCredit: async () => false }));
vi.mock("@/lib/store-site/preview.server", () => ({ getStorefrontSite: async () => ({ site: null, preview: null }) }));
vi.mock("@/lib/store-site/catalog.server", () => ({ resolveStoreCatalog: async () => ({ products: {}, categories: [], withVariants: new Set() }), toProductSummaries: () => ({ products: [], withVariants: new Set() }) }));
vi.mock("@/lib/store-cms/cms.server", () => ({ getCachedSectionContent: async () => null, storeBlogIsEmpty: async () => false }));
vi.mock("@/lib/store-forms/public-forms.server", () => ({ getCachedPublicStoreForms: async () => ({}) }));
vi.mock("@/i18n/navigation", () => ({ Link: ({ href, children }: { href: string; children?: ReactNode }) => createElement("a", { href }, children) }));
vi.mock("./storefront-header", () => ({ StorefrontHeader: () => null }));
vi.mock("./storefront-footer", () => ({ StorefrontFooter: () => null }));
vi.mock("./storefront-font", () => ({ storefrontFont: { variable: "" } }));

const { StoreTemplatePage } = await import("./store-site");
const store = { id: "s", storeId: "st", subdomain: "shop", displayName: "Shop", logoUrl: null, currency: "EGP", currencyLabel: "EGP", defaultLocale: "ar", supportedLocales: ["ar", "en"], paymentMethods: [], app: {} } as unknown as Storefront;

const form = createElement("input", { type: "password", name: "password" });

/** Classic with this Liquid in the login page's own sections, in order; `null` is Classic's marker. */
function site(sources: (string | null)[]): SiteConfig {
  const config = structuredClone(themeFilesConfig("tallaby-classic", classicConfig()))!;
  const page = config.pages.find((own: { kind?: string }) => own.kind === "login")!;
  const marker = page.content.sections[0]!;
  page.content.sections = sources.map((source, n) => {
    const section = structuredClone(marker);
    section.id = `s${n}`;
    const node = section.componentTree![0]!.children[0]!;
    node.id = `c${n}`;
    if (source !== null) {
      const props = { ...node.props };
      delete props.file;
      node.props = { ...props, source, schema: { name: "x", settings: [] } };
    }
    return section;
  });
  // As a stored site is read.
  return withThemeFiles(config);
}
async function draw(sources: (string | null)[]): Promise<string | null> {
  const drawn = await StoreTemplatePage({ store, site: site(sources), locale: "en", kind: "login", path: "/auth", part: form, info: { title: "Sign in" } });
  return drawn ? renderToStaticMarkup(drawn as ReactElement) : null;
}

beforeEach(() => {
  state.on = true;
});

describe("a theme's sign-in page", () => {
  it("is Classic's form alone", async () => {
    const html = (await draw([null]))!;
    expect(html.match(/type="password"/g)).toHaveLength(1);
    expect(html).not.toContain('class="code-node"');
  });

  it("puts the theme's sections beside the form, each clipped to its box, never around it", async () => {
    const html = (await draw(["<p>Before</p>", null, "<p>After</p>"]))!;
    const [before, after] = html.split(/<div data-page-part="login"[^>]*><input[^>]*\/><\/div>/);
    expect(before).toContain("Before");
    expect(after).toContain("After");
    // Every box opened before the form is closed before it.
    expect(before!.match(/<div/g)!.length).toBe(before!.match(/<\/div>/g)!.length);
    expect(html.match(/\[contain:paint\]/g)).toHaveLength(2);
  });

  it("shows nothing else of the section that asks for the form, and the form once", async () => {
    const html = (await draw(["<p>Mine</p>{% store_element 'login_form' %}", null]))!;
    expect(html).not.toContain("Mine");
    expect(html.match(/type="password"/g)).toHaveLength(1);
  });

  it("gives way to the fixed page without the form, or with theme files off", async () => {
    expect(await draw(["<p>No form</p>"])).toBeNull();
    state.on = false;
    expect(await draw([null])).toBeNull();
  });
});
