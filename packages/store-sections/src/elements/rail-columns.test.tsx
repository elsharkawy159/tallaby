/**
 * The carousel row (`rail`) of a product list (ROADMAP F-143j): its cards are
 * sized by the list's own `columns` (desktop and tablet), and a row with
 * fewer products than columns grows its cards, never past 20rem or a card four
 * across, so they are never far bigger than the rows around it (owner, 2026-12-24).
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { ComponentNode, SectionInstance } from "../config/schema";
import { collectCatalogQueries } from "../core/registry";
import type { RenderContext } from "../core/types";
import { SectionRenderer } from "../render/render";
import { storeSectionRegistry } from "../sections";

let n = 0;
const node = (type: string, props: Record<string, unknown> = {}, children: ComponentNode[] = [], extra: Partial<ComponentNode> = {}): ComponentNode => ({
  id: `r${++n}`,
  type: type as ComponentNode["type"],
  props,
  children,
  ...extra,
});

const ctx = (over: Partial<RenderContext> = {}): RenderContext => ({
  mode: "public",
  reveal: false,
  locale: "ar",
  dir: "rtl",
  store: { name: "S", url: "https://s.test" },
  pages: [],
  catalog: { products: {}, categories: [] },
  Link: ({ href, className, children }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
  imageUrl: (src) => (src ? `https://cdn/${src}` : null),
  formatPrice: (v) => `${v}`,
  ...over,
});

function draw(count: number, columns: { desktop: number; tablet?: number }, mode: RenderContext["mode"] = "public") {
  const card = node("linkBlock", { href: "/p", bind: "href" }, [node("text", { bind: "title", text: "T" })]);
  const list = node("productList", { rail: true, source: "all", limit: 8 }, [card], {
    style: { columns: columns.desktop, gap: 24 },
    ...(columns.tablet !== undefined && { breakpointStyles: { tablet: { columns: columns.tablet, gap: 16 } } }),
  });
  const instance: SectionInstance = { id: "c1", sectionId: "custom-section", version: 1, props: {}, componentTree: [node("section", {}, [list])] };
  const records = Array.from({ length: count }, (_, i) => ({ id: `p${i + 1}`, title: `P${i + 1}`, href: `/p/${i + 1}`, image: `https://cdn.test/p${i + 1}.jpg`, price: 1 }));
  const products = Object.fromEntries(Object.keys(collectCatalogQueries([instance], storeSectionRegistry)).map((key) => [key, records]));
  return renderToStaticMarkup(<SectionRenderer instance={instance} registry={storeSectionRegistry} ctx={ctx({ mode, catalog: { products, categories: [] } })} defaultLocale="ar" />);
}

/** The custom properties on the rail itself. */
function railVars(html: string): Record<string, string> {
  const tag = /<div[^>]*data-node-type="productList"[^>]*>/.exec(html)?.[0] ?? "";
  const style = /style="([^"]*)"/.exec(tag)?.[1] ?? "";
  return Object.fromEntries(style.split(";").filter(Boolean).map((decl) => decl.split(":").map((s) => s.trim()) as [string, string]));
}

describe("product rail columns", () => {
  it("sizes the cards by the list's own desktop and tablet columns", () => {
    expect(railVars(draw(8, { desktop: 5, tablet: 3 }))).toEqual({ "--rail-cols": "5", "--rail-cols-t": "3" });
    expect(railVars(draw(8, { desktop: 3, tablet: 2 }))).toEqual({ "--rail-cols": "3", "--rail-cols-t": "2" });
  });

  it("keeps the tablet fallback of a list that sets no tablet columns (3 for four or more)", () => {
    expect(railVars(draw(8, { desktop: 4 }))).toEqual({ "--rail-cols": "4", "--rail-cols-t": "3" });
  });

  it("grows a short row: three products in a row of four take a third each", () => {
    expect(railVars(draw(3, { desktop: 4, tablet: 3 }))).toEqual({ "--rail-cols": "3", "--rail-cols-t": "3" });
    expect(railVars(draw(2, { desktop: 4, tablet: 3 }))).toEqual({ "--rail-cols": "2", "--rail-cols-t": "2" });
  });

  it("caps a desktop card at 20rem, or a card four across when wider", () => {
    for (const count of [2, 3, 8]) expect(draw(count, { desktop: 3 })).toContain("lg:*:max-w-[max(20rem,calc((100%-3*var(--rail-gap,24px))/4))]");
  });

  it("reads the columns through the rail's class, with the old four and three as fallbacks", () => {
    const html = draw(3, { desktop: 4, tablet: 3 });
    expect(html).toContain("lg:*:basis-[calc((100%-(var(--rail-cols,4)-1)*var(--rail-gap,24px))/var(--rail-cols,4))]");
    expect(html).toContain("md:max-lg:*:basis-[calc((100%-(var(--rail-cols-t,3)-1)*var(--rail-gap-t,16px))/var(--rail-cols-t,3))]");
    expect(html).not.toContain("/4)]");
  });

  it("hides the arrows on the screens where every card is already in view", () => {
    const arrows = (html: string) => [...html.matchAll(/<button[^>]*data-rail-step[^>]*class="([^"]*)"/g)].map((m) => m[1]!);
    const all = arrows(draw(3, { desktop: 4, tablet: 3 }));
    expect(all).toHaveLength(2);
    for (const cls of all) expect(cls).toContain("md:hidden");
    const some = arrows(draw(4, { desktop: 4, tablet: 3 }));
    for (const cls of some) {
      expect(cls).toContain("lg:hidden");
      expect(cls).not.toMatch(/(^|\s)md:hidden/);
    }
    for (const cls of arrows(draw(8, { desktop: 4, tablet: 3 }))) expect(cls).not.toMatch(/(^|\s)(md|lg):hidden/);
  });

  it("keeps the same columns on the editor canvas", () => {
    expect(railVars(draw(3, { desktop: 4, tablet: 3 }, "edit"))).toEqual({ "--rail-cols": "3", "--rail-cols-t": "3" });
  });
});
