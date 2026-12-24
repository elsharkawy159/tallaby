/** Tree sections line up with the Liquid kit sections of the same page (owner, 2026-12-24). */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { ComponentNode, SectionInstance } from "../config/schema";
import type { RenderContext } from "../core/types";
import { SectionRenderer } from "../render/render";
import { storeSectionRegistry } from "../sections";
import { BASE_CSS } from "../templates/kit/styles/base";
import { usesKitGutter } from "./kit-gutter";

const section = (id: string, child: Partial<ComponentNode>): SectionInstance => ({
  id,
  sectionId: "custom-section",
  version: 1,
  props: {},
  componentTree: [{ id: `${id}-root`, type: "section", props: {}, children: [{ id: `${id}-child`, props: {}, children: [], ...child } as ComponentNode] }],
});
const tree = section("tree", { type: "container", children: [{ id: "t", type: "text", props: { text: "Row" }, children: [] }] });
const kit = section("kit", { type: "code", props: { source: "<p>x</p>", css: BASE_CSS } });
const own = section("own", { type: "code", props: { source: "<p>x</p>", css: ".a { padding-inline: 12px; }" } });

const ctx = (over: Partial<RenderContext>): RenderContext => ({
  mode: "public",
  reveal: false,
  locale: "ar",
  dir: "rtl",
  store: { name: "S", url: "https://s.test" },
  pages: [],
  catalog: { products: {}, categories: [] },
  Link: ({ href, children }) => <a href={href}>{children}</a>,
  imageUrl: () => null,
  formatPrice: (v) => `${v}`,
  ...over,
});
const draw = (over: Partial<RenderContext> = {}) => renderToStaticMarkup(<SectionRenderer instance={tree} registry={storeSectionRegistry} ctx={ctx(over)} defaultLocale="ar" />);

describe("kit gutter", () => {
  it("is on for a page with a kit section, off for trees and the seller's own code", () => {
    expect(usesKitGutter([tree, kit])).toBe(true);
    expect(usesKitGutter([tree, own])).toBe(false);
    expect(usesKitGutter([])).toBe(false);
  });

  it("gives tree containers the kit's side padding from 768px, and only then", () => {
    expect(draw({ kitGutter: true })).toContain("px-[clamp(16px,4vw,48px)] md:px-[clamp(20px,4vw,64px)]");
    expect(draw()).not.toContain("64px");
  });
});
