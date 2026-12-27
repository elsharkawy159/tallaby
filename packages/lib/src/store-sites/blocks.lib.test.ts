import { describe, expect, it } from "vitest";
import { drawChrome, MAX_PAGE_CODE_BYTES, validatePageContent, type ComponentNode, type PageContent, type SectionInstance } from "@workspace/store-sections";
import { productCatalogSection } from "@workspace/store-sections/render";
import { CODE_TEMPLATES } from "@workspace/store-sections/templates";
import { CODE_SERVER_CHECKS } from "@workspace/store-sections/code-server";
import { CODE_PART_PROP, chromeCodeNode, isCodePart, rebaseSectionLocale } from "@workspace/store-sections/config";
import {
  MAX_BLOCK_NAME_LENGTH,
  blockKind,
  cardVersion,
  chromeFromOriginal,
  chromeWithCode,
  cleanBlockName,
  codeBytes,
  codeSection,
  fallbackCard,
  findCodeCard,
  instanceFromBlock,
  productLists,
  replaceCards,
  restoreCards,
} from "./blocks.lib";

const ids = () => {
  let n = 0;
  return () => `new-${++n}`;
};
const code = (source = "<p>{{ product.title }}</p>") => ({ source, schema: { name: "Card", settings: [], blocks: [] }, settings: {}, blocks: [] });
const n = (id: string, type: ComponentNode["type"], children: ComponentNode[] = [], props: Record<string, unknown> = {}): ComponentNode => ({ id, type, props, children });
const section = (id: string, children: ComponentNode[], props: Record<string, unknown> = {}): SectionInstance => ({
  id,
  sectionId: "custom-section",
  version: 1,
  props,
  componentTree: [n(`${id}-root`, "section", children)],
});
const allIds = (instance: SectionInstance) => {
  const out = [instance.id];
  const walk = (nodes: ComponentNode[]) => nodes.forEach((node) => (out.push(node.id), walk(node.children)));
  walk(instance.componentTree ?? []);
  return out;
};
const withoutIds = (value: unknown) => JSON.parse(JSON.stringify(value, (key, v) => (key === "id" ? undefined : v)));
const templates = ["tallaby-classic", "kasr", "techhub", "sizzle", "karat"].map((key) => CODE_TEMPLATES.find((t) => t.key === key)!);

describe("My Blocks", () => {
  it("copies a block with new ids for the section and every element, and leaves the block alone", () => {
    const instance = templates[0]!.config().pages[0]!.content.sections[0]!;
    const before = structuredClone(instance);
    const copy = instanceFromBlock({ instance }, ids());
    expect(new Set([...allIds(copy), ...allIds(instance)]).size).toBe(allIds(instance).length * 2);
    expect(withoutIds(copy)).toEqual(withoutIds(instance));
    (copy.componentTree![0]!.props as Record<string, unknown>).changed = true;
    expect(instance).toEqual(before);
  });

  it("tells a code section from a Drag & Drop one", () => {
    expect(blockKind(codeSection(code(), ids()))).toBe("code");
    expect(blockKind(section("s", [n("c", "code"), n("t", "text")]))).toBe("tree");
  });

  it("cleans names: one line, at most 80 characters", () => {
    expect(cleanBlockName("  عرض\n الصيف ")).toBe("عرض الصيف");
    expect(cleanBlockName("x".repeat(MAX_BLOCK_NAME_LENGTH))).toHaveLength(MAX_BLOCK_NAME_LENGTH);
    for (const bad of ["", "  \n", "x".repeat(MAX_BLOCK_NAME_LENGTH + 1), 5, null, undefined]) expect(cleanBlockName(bad)).toBeNull();
  });
});

describe("header and footer", () => {
  const topBar = n("top", "div", [n("top-text", "text")], { pageSection: { id: "s-top" } });
  const header = section("h", [topBar, n("bar", "hFlex", [n("logo", "linkBlock", [], { role: "logo" })])], { bottomNav: false, mobileMenu: { order: ["x"] } });

  it("puts code in place of the design, keeps the id, the options and rows moved above the header", () => {
    const next = chromeWithCode("header", header, code(), ids());
    expect(next).toMatchObject({ id: "h", props: { ...header.props, [CODE_PART_PROP]: true } });
    expect(next.componentTree![0]!.children[0]).toEqual(topBar);
    expect(chromeCodeNode(next)?.props.source).toBe(code().source);
    expect(validatePageContent({ sections: [next] }, { serverChecks: CODE_SERVER_CHECKS }).success).toBe(true);
  });

  it("marks it as the seller's own code, through a save, a language change and a design beside it, until the original is back", () => {
    for (const part of ["header", "footer"] as const) {
      const next = chromeWithCode(part, header, code(), ids());
      expect(isCodePart(next)).toBe(true);
      const saved = validatePageContent({ sections: [JSON.parse(JSON.stringify(next))] }, { serverChecks: CODE_SERVER_CHECKS });
      expect(saved.success && isCodePart(saved.data.sections[0])).toBe(true);
      expect(isCodePart(rebaseSectionLocale(next, "ar", "en"))).toBe(true);
      expect(isCodePart(chromeWithCode(part, next, code("b"), ids()))).toBe(true);
      expect(CODE_PART_PROP in chromeFromOriginal(part, next, header).props).toBe(false);
      // The original can have been saved with the mark: an element was added beside the code first.
      const original = { ...header, props: { ...header.props, [CODE_PART_PROP]: true }, sectionId: "other" };
      expect(chromeFromOriginal(part, next, original).props).toEqual(header.props);
    }
    // A header that was all code before F-119 gets the mark only when the seller replaces it.
    const old = section("h", [n("c", "code", [], code())]);
    expect(isCodePart(old)).toBe(false);
    expect(isCodePart(chromeWithCode("header", old, code("b"), ids()))).toBe(true);
  });

  it("keeps the section's own settings when the code is its own design, and goes back to it", () => {
    const styled = { ...header, componentTree: [{ ...header.componentTree![0]!, style: { background: "black", color: "white", paddingTop: 80 } }], style: { shell: { width: "wide" } }, customCss: "a{color:red}", source: "template" } as unknown as SectionInstance;
    const next = chromeWithCode("footer", styled, code(), ids(), true);
    expect(next).toMatchObject({ id: "h", style: { shell: { width: "wide" } }, props: { ...header.props, [CODE_PART_PROP]: true } });
    expect("customCss" in next || "source" in next).toBe(false);
    // The credit is drawn under the code, on the footer's own colours.
    expect(next.componentTree![0]!.style).toEqual({ background: "black", color: "white", paddingTop: 0, paddingBottom: 24 });
    expect(chromeWithCode("footer", styled, code(), ids()).style).toBeUndefined();
    expect(chromeFromOriginal("footer", next, styled)).toEqual(styled);
  });

  it("changes code that is already there in the same element", () => {
    const first = chromeWithCode("footer", null, code("a"), ids());
    const second = chromeWithCode("footer", first, code("b"), ids());
    expect(allIds(second)).toEqual(allIds(first));
    expect(chromeCodeNode(second)?.props.source).toBe("b");
  });

  it("goes back to the original with today's options and rows above the header", () => {
    const replaced = chromeWithCode("header", header, code(), ids());
    expect(chromeFromOriginal("header", replaced, header)).toEqual(header);
    const later = { ...replaced, props: { bottomNav: true }, componentTree: [{ ...replaced.componentTree![0]!, children: [chromeCodeNode(replaced)!] }] };
    const back = chromeFromOriginal("header", later, header);
    expect(back.props).toEqual({ bottomNav: true });
    expect(back.componentTree![0]!.children.map((c) => c.id)).toEqual(["bar"]);
  });

  it("goes back to a Liquid theme's own header and footer, still drawn alone (its design is code too)", () => {
    const liquid = CODE_TEMPLATES.map((t) => t.config()).filter((config) => isCodePart(config.header) && isCodePart(config.footer));
    expect(liquid.length).toBeGreaterThan(0);
    for (const config of liquid) {
      for (const part of ["header", "footer"] as const) {
        const back = chromeFromOriginal(part, chromeWithCode(part, config[part]!, code(), ids()), config[part]!);
        expect(back).toEqual(config[part]);
        expect(isCodePart(back)).toBe(true);
      }
    }
  });

  it.each(templates.map((t) => [t.key, t] as const))("%s: a code header draws nothing around it, a code footer still shows the platform credit", (_key, template) => {
    const config = template.config();
    const opts = { translated: true, hasLogo: true, locale: "en", appInstall: true };
    const codeHeader = chromeWithCode("header", config.header!, code(), ids());
    expect(drawChrome(codeHeader, "header", opts)).toBe(codeHeader);
    const drawn = JSON.stringify(drawChrome(chromeWithCode("footer", config.footer!, code(), ids()), "footer", opts));
    expect(drawn).toContain("-powered-by");
    expect(drawn).toContain('"type":"code"');
  });
});

describe("product card", () => {
  it.each(CODE_TEMPLATES.map((t) => [t.key, t] as const))("%s: replaced in every list, then exactly the original again", (_key, template) => {
    const pages = template.config().pages;
    const makeId = ids();
    const originals = {};
    const replaced = pages.map((page) => {
      const out = replaceCards(page.content, code(), makeId);
      Object.assign(originals, out.originals);
      return { ...page, content: out.content };
    });
    const lists = replaced.flatMap((page) => productLists(page.content));
    expect(lists.every((list) => list.children.length === 1 && list.children[0]!.type === "code")).toBe(true);
    expect(new Set(lists.map((list) => list.children[0]!.id)).size).toBe(lists.length);
    expect(Object.keys(originals)).toHaveLength(lists.length);
    // The /products page draws the same card.
    if (lists.length) expect(productCatalogSection(replaced)?.componentTree?.[0]?.children[0]?.children[0]?.type).toBe("code");
    const back = replaced.map((page) => ({ ...page, content: restoreCards(page.content, originals, null, makeId).content }));
    expect(back).toEqual(pages);
  });

  const page = (...lists: ComponentNode[]): PageContent => ({ sections: [section("s", lists)] });
  const list = (id: string, ...children: ComponentNode[]) => n(id, "productList", children);

  it("leaves pages with no product list, and empty lists, as they are", () => {
    const plain = page(n("t", "text"), list("empty"));
    expect(replaceCards(plain, code(), ids()).originals).toEqual({});
    expect(replaceCards(plain, code(), ids()).content).toBe(plain);
  });

  it("never keeps a code card as an original when it runs again", () => {
    const first = replaceCards(page(list("a", n("card-a", "card"))), code("1"), ids());
    const withNew: PageContent = { sections: [...first.content.sections, section("s2", [list("b", n("card-b", "card"))])] };
    const again = replaceCards(withNew, code("2"), ids());
    expect(Object.keys(again.originals)).toEqual(["b"]);
    expect(productLists(again.content).map((l) => l.children[0]!.props.source)).toEqual(["2", "2"]);
    expect(productLists(again.content)[0]!.children[0]!.id).toBe(productLists(first.content)[0]!.children[0]!.id);
  });

  it("gives a list without an original another list's, with new ids, and ignores lists that are gone", () => {
    const { content, originals } = replaceCards(page(list("a", n("card-a", "card", [n("title", "text")])), list("later", n("x", "code"))), code(), ids());
    const saved = { gone: [n("card-gone", "card")], ...originals };
    const fallback = fallbackCard([{ content }], saved);
    expect(fallback?.[0]?.id).toBe("card-a");
    const { content: back, missing } = restoreCards(content, saved, fallback, ids());
    expect(missing).toBe(0);
    expect(productLists(back).map((l) => l.children[0]!.id)).toEqual(["card-a", "new-1"]);
    expect(withoutIds(productLists(back)[1]!.children)).toEqual(withoutIds(productLists(back)[0]!.children));
  });

  it("says when a list has no original at all", () => {
    const content = page(list("a", n("c", "code")));
    expect(fallbackCard([{ content }], {})).toBeNull();
    expect(restoreCards(content, {}, null, ids())).toEqual({ content, missing: 1 });
  });

  it("finds the home page's code card first", () => {
    const other = { isHome: false, content: page(list("a", n("c1", "code"))) };
    const home = { isHome: true, content: page(list("b", n("c2", "code")), list("c", n("card", "card"))) };
    expect(findCodeCard([other, home])).toMatchObject({ node: { id: "c2" }, lists: 3 });
    expect(findCodeCard([{ content: page(list("a", n("card", "card"))) }])).toEqual({ node: null, lists: 1 });
  });

  it("versions the card by its code, whatever order the keys come in", () => {
    expect(cardVersion({ source: "a", css: "b" })).toBe(cardVersion({ css: "b", source: "a", name: undefined }));
    expect(cardVersion({ source: "a" })).not.toBe(cardVersion({ source: "b" }));
  });

  it("counts code as the validator does", () => {
    const big = "x".repeat(60 * 1024);
    const sections = Array.from({ length: 7 }, (_, i) => ({ ...codeSection(code(big), ids()), id: `s${i}` }));
    expect(codeBytes(sections)).toBeGreaterThan(MAX_PAGE_CODE_BYTES);
    const result = validatePageContent({ sections });
    expect(!result.success && result.issues.map((i) => i.code)).toEqual(["code_too_large"]);
    expect(codeBytes([null, { ...section("s", [{ ...n("t", "text"), customCss: "a{}" }]), customCss: "é" }])).toBe(5);
  });
});
