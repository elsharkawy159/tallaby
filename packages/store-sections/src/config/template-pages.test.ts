import { describe, expect, it } from "vitest";
import { isTemplatePage, navPages, pageKindField, pageKindOf, TEMPLATE_PAGE_KINDS, templatePageOf, templatePageSlug } from "./product-page.lib";
import { siteConfigSchema, slugSchema, type SitePage } from "./schema";

const page = (slug: string, extra: Partial<SitePage> = {}) => ({ id: `p-${slug}`, slug, isHome: false, name: slug, seo: {}, content: { sections: [] }, ...extra });
const issues = (...pages: unknown[]) => {
  const parsed = siteConfigSchema.safeParse({ schemaVersion: 1, pages: [page("home", { isHome: true }), ...pages] });
  return parsed.success ? [] : parsed.error.issues.map((issue) => issue.message);
};

describe("template pages", () => {
  it("accepts one page of every kind, each on its own slug", () => {
    expect(issues(...TEMPLATE_PAGE_KINDS.map((kind) => page(templatePageSlug(kind), { kind })))).toEqual([]);
    expect(new Set(TEMPLATE_PAGE_KINDS.map(templatePageSlug)).size).toBe(TEMPLATE_PAGE_KINDS.length);
  });

  it("never clashes with a page a seller already has", () => {
    expect(issues(page("collection"), page("article"), page("template-collection", { kind: "collection" }))).toEqual([]);
  });

  it("refuses a second one, another slug, and a home page", () => {
    expect(issues(page("template-cart", { kind: "cart" }), page("template-cart", { id: "p2", kind: "cart" }))).toContain("one_template_page");
    expect(issues(page("cart", { kind: "cart" }))).toContain("template_page_slug");
    expect(issues(page("template-cart", { kind: "cart", isHome: true }))).toContain("template_page_not_home");
  });

  it("keeps their slugs from normal pages", () => {
    expect(slugSchema.safeParse("template-cart").success).toBe(false);
    expect(slugSchema.safeParse("template-offers").success).toBe(true);
    expect(issues(page("template-cart"))).toContain("reserved_slug");
  });

  it("reads a stored kind, and an unknown one as a normal page", () => {
    expect([pageKindOf("cart"), pageKindOf("page"), pageKindOf("nope"), pageKindOf(null)]).toEqual(["cart", "page", "page", "page"]);
    expect([pageKindField("cart"), pageKindField("page"), pageKindField("nope")]).toEqual([{ kind: "cart" }, {}, {}]);
    expect(isTemplatePage({})).toBe(false);
  });

  it("leaves them out of the menus", () => {
    const pages = [page("home", { isHome: true }), page("template-cart", { kind: "cart" }), page("about")] as SitePage[];
    expect(navPages({ pages }).map((p) => p.slug)).toEqual(["home", "about"]);
    expect(templatePageOf({ pages }, "cart")?.slug).toBe("template-cart");
    expect(templatePageOf({ pages }, "blog")).toBeUndefined();
  });
});
