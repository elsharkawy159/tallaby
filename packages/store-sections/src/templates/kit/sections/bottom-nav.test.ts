import { describe, expect, it } from "vitest";
import type { CodeNodeProps } from "../../../code/code-node";
import { drawCode, storeContext } from "../../../code/from-tree/store.test-lib";
import { kitSections } from "../compose";
import { BOTTOM_NAV_ENTRIES } from "../library/entries/bottom-nav";
import { bottomNav } from "./bottom-nav";

function draw(locale: "ar" | "en", layout: string, overrides = {}) {
  const node = kitSections("test")("nav", bottomNav(), { layout, ...overrides }).componentTree![0]!.children[0]!;
  const ctx = storeContext(locale);
  return drawCode(node.props as CodeNodeProps, { ...ctx, codeSections: { ...ctx.codeSections!, pageType: "catalog" } });
}

describe.each(["ar", "en"] as const)("mobile navigation in %s", (locale) => {
  it.each(BOTTOM_NAV_ENTRIES)("$id draws five store links and one cart", (entry) => {
    const layout = String(entry.settings!.layout);
    const { html, css, cssIssues } = draw(locale, layout);
    expect(html.match(/<svg /g)).toHaveLength(5);
    expect(cssIssues).toEqual([]);
    expect(css).toContain("position: fixed");
    expect(css).toContain("@media (max-width:767px)");
    expect(html).toContain("sf-liquid-bottom-nav");
    expect(html).toContain(locale === "ar" ? 'dir="rtl"' : 'dir="ltr"');
    expect(html).toContain("bn--" + layout);
    expect(html).toContain(locale === "ar" ? "الرئيسية" : "Home");
    expect(html).toContain('aria-current="page"');
    expect(html.match(/<a /g)).toHaveLength(5);
    expect([...html.matchAll(/<a class="bn-link bn-(\w+)"/g)].map((match) => match[1])).toEqual(
      layout === "lift" ? ["home", "shop", "cart", "saved", "account"] : ["home", "shop", "saved", "account", "cart"],
    );
    expect(html.match(/data-tl-cart-count/g)).toHaveLength(1);
    expect(html).toContain("profile/wishlist");
    expect(html).toContain("/products");
    expect(html).toContain("/cart");
  });

  it("respects custom links and drops the default active state", () => {
    const { html } = draw(locale, "tabs", { shop_url: "/custom", shop_label: "Custom" });
    expect(html).toContain("/custom");
    expect(html).toContain("Custom");
    expect(html).not.toContain("aria-current");
  });
});
