import { describe, expect, it } from "vitest";
import { codeNodeFromFile } from "@workspace/store-sections/code-server";
import { prepareCodePreview, renderPreparedCardPreview, renderPreparedCodePreview, type CodePreviewEnv } from "@workspace/store-sections/code-preview";
import { LIQUID_FILTER_NAMES, STORE_ELEMENT_TYPES, LIQUID_OBJECT_FIELDS } from "@workspace/store-sections/code-vocabulary";
import { pageFileId, siteFiles } from "@workspace/lib/store-sites/site-files";
import { applyTemplate, ideFiles, templateFileId } from "./ide-paths.lib";
import { liquidSuggestions } from "./completion.lib";
import { ABOUT, BLOCK, HOME, templateDraft } from "./fake-host.test-utils";
import { MAX_SEARCH_MATCHES, quickOpen, replaceInText, searchFiles } from "./find.lib";
import { openBuffer } from "./ide-sync.lib";
import { previewTarget } from "./preview-target.lib";
import { fileActions, findRow, nameCut, siteTree } from "./site-tree.lib";
import { PART_STARTERS, starterPart } from "./starters.lib";
import { closeTab, openTab, restoreTabs, serializeTabs } from "./tabs.lib";
import { replaceCards, chromeWithCode } from "@workspace/lib/store-sites/blocks";

const PROMO = pageFileId(HOME, "s-promo");
const draft = templateDraft();
const files = ideFiles(draft);
const ids = () => `n-${Math.random().toString(36).slice(2)}`;

describe("tabs", () => {
  it("opens beside the active tab and goes to an open one", () => {
    const tabs = openTab({ open: ["a", "b"], active: "a" }, "c");
    expect(tabs).toEqual({ open: ["a", "c", "b"], active: "c" });
    expect(openTab(tabs, "b")).toEqual({ open: ["a", "c", "b"], active: "b" });
  });
  it("closes to the next tab, else the one before, and leaves another active", () => {
    const tabs = { open: ["a", "b", "c"], active: "b" };
    expect(closeTab(tabs, "b").active).toBe("c");
    expect(closeTab({ ...tabs, active: "c" }, "c").active).toBe("b");
    expect(closeTab(tabs, "a")).toEqual({ open: ["b", "c"], active: "b" });
    expect(closeTab({ open: ["a"], active: "a" }, "a")).toEqual({ open: [], active: null });
  });
  it("restores only files that still exist, and survives anything stored", () => {
    const known = new Set(["a", "b"]);
    expect(restoreTabs(serializeTabs({ open: ["a", "gone", "b"], active: "b" }), known)).toEqual({ open: ["a", "b"], active: "b" });
    expect(restoreTabs(serializeTabs({ open: ["a", "gone"], active: "gone" }), known).active).toBe("a");
    for (const bad of [null, "", "{", "null", "[]", '{"open":3}', '{"open":[1,{}]}']) expect(restoreTabs(bad, known).open).toEqual([]);
  });
});

describe("the file list", () => {
  const tree = siteTree(draft, files);
  const rowsIn = (path: string) => tree.find((f) => f.path === path)!.rows;
  it("has a theme's folders, each file in its own", () => {
    expect(tree.map((f) => f.path)).toEqual(["blocks", "config", "sections", "snippets", "templates"]);
    expect(rowsIn("config").map((r) => r.name)).toEqual(["theme.json"]);
    expect(rowsIn("snippets").map((r) => [r.name, r.part!.state, r.file])).toEqual([["product-card.liquid", "original", null]]);
    expect(rowsIn("templates").map((r) => [r.name, r.page!.id])).toEqual([["index.json", HOME], ["page.about.json", ABOUT]]);
    const names = rowsIn("sections").map((r) => r.name);
    expect(names).toEqual(expect.arrayContaining(["header.json", "footer.json", "summer-offer.liquid"]));
    expect(names).toHaveLength(draft.pages[0]!.content.sections.length + 2);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, "en", { numeric: true })));
    expect(siteTree({ ...draft, blocks: [] }, files).some((f) => f.path === "blocks")).toBe(false);
  });
  it("gives every section one name of its own, which moving it doesn't change", () => {
    const [home, about] = draft.pages as [(typeof draft.pages)[0], (typeof draft.pages)[0]];
    const promo = home.content.sections.at(-1)!;
    const twice = { ...draft, pages: [{ ...home, content: { sections: [promo, { ...promo, id: "s-promo-b" }] } }, { ...about, content: { sections: [{ ...promo, id: "s-header" }] } }] };
    const paths = (d: typeof draft) => Object.fromEntries(ideFiles(d).filter((f) => f.id.startsWith("page:")).map((f) => [f.id, f.path]));
    expect(Object.values(paths(twice))).toEqual(["sections/summer-offer.liquid", "sections/summer-offer-2.liquid", "sections/summer-offer-3.liquid"]);
    const moved = { ...twice, pages: [{ ...twice.pages[0]!, content: { sections: [...twice.pages[0]!.content.sections].reverse() } }, twice.pages[1]!] };
    expect(paths(moved)).toEqual(paths(twice));
  });
  it("reorders and hides a page's sections from its list, and refuses a list that loses one", () => {
    const text = files.find((f) => f.id === templateFileId(HOME))!.text;
    const list = (JSON.parse(text) as { sections: { file: string; hidden?: boolean }[] }).sections;
    const saved = draft.pages[0]!.content.sections;
    const apply = (sections: unknown) => applyTemplate(draft, HOME, JSON.stringify({ sections }))!;
    expect(applyTemplate(draft, HOME, text)).toEqual({ content: draft.pages[0]!.content });
    const turned = apply([...list].reverse());
    expect("content" in turned && turned.content.sections.map((s) => s.id)).toEqual(saved.map((s) => s.id).reverse());
    const hidden = apply(list.map((item, i) => (i === 0 ? { ...item, hidden: true } : item)));
    expect("content" in hidden && ideFiles({ ...draft, pages: [{ ...draft.pages[0]!, content: hidden.content }] }).find((f) => f.id === pageFileId(HOME, saved[0]!.id))!.hidden).toBe(true);
    for (const bad of [list.slice(1), [...list, list[0]], [...list.slice(1), { file: "nope.liquid" }], [...list.slice(1), { ...list[0], x: 1 }], [null], "x"]) {
      expect(apply(bad)).toMatchObject({ issues: [{ code: "template_sections" }] });
    }
    expect(applyTemplate(draft, HOME, "{")).toMatchObject({ issues: [{ code: "json_invalid" }] });
    expect(applyTemplate(draft, "gone", text)).toBeNull();
  });
  it("cuts a long name at a word, so its end always shows", () => {
    const end = (name: string) => name.slice(nameCut(name));
    expect(end("hero.json")).toBe("");
    expect(end("tallaby-classic-hero-carousel.json")).toBe("hero-carousel.json");
    expect(end("averyveryverylongsinglewordname.liquid")).toHaveLength(14);
  });
  it("offers each file's actions in one order", () => {
    const actions = (id: string) => fileActions(findRow(tree, id)!);
    const first = pageFileId(HOME, draft.pages[0]!.content.sections[0]!.id);
    expect(actions("theme")).toEqual([]);
    expect(actions("header")).toEqual(["convertToCode", "replaceWithCode"]);
    expect(actions("footer")).toEqual(["convertToCode", "replaceWithCode"]);
    expect(actions("card")).toEqual(["replaceWithCode"]);
    expect(actions(first)).toEqual(["convertToCode", "replaceWithCode", "newBelow", "duplicate", "rename", "moveDown", "hide", "delete"]);
    expect(actions(templateFileId(HOME))).toEqual(["newSection"]);
    expect(actions(PROMO)).toEqual(["newBelow", "duplicate", "rename", "moveUp", "hide", "delete"]);
    expect(fileActions({ ...findRow(tree, PROMO)!, hidden: true })).toContain("show");
    expect(actions(`block:${BLOCK}`)).toEqual(["rename", "delete"]);
    const coded = { ...draft, header: chromeWithCode("header", draft.header, starterPart("header"), ids) };
    expect(fileActions(findRow(siteTree(coded, ideFiles(coded)), "header")!)).toEqual(["backToOriginal"]);
  });
});

describe("the preview of a page's list", () => {
  const list = files.find((f) => f.id === templateFileId(HOME))!;
  it("draws the page in the list's order, and the saved page while the list is wrong", () => {
    const text = JSON.stringify({ sections: [...(JSON.parse(list.text) as { sections: unknown[] }).sections].reverse() });
    const ids = (t: string) => previewTarget(draft, openBuffer({ ...list, text: t })).sections.map((s) => s.id);
    expect(ids(text)).toEqual([...ids(list.text)].reverse());
    expect(previewTarget(draft, openBuffer({ ...list, text: "{}" }))).toMatchObject({ stale: true, issues: [{ code: "template_sections" }] });
  });
});

describe("finding", () => {
  it("goes to a file by name, by the section's name in either language and by loose letters", () => {
    const list = [
      { id: "1", path: "pages/home/hero.json", title: { ar: "واجهة المتجر", en: "Store front" } },
      { id: "2", path: "parts/header.json", title: null },
    ];
    expect(quickOpen(list, "").map((f) => f.id)).toEqual(["1", "2"]);
    expect(quickOpen(list, "HEAD").map((f) => f.id)).toEqual(["2"]);
    expect(quickOpen(list, "واجهة").map((f) => f.id)).toEqual(["1"]);
    expect(quickOpen(list, "pghero").map((f) => f.id)).toEqual(["1"]);
    expect(quickOpen(list, "zzz")).toEqual([]);
  });
  it("searches as plain text, with lines, and stops at the cap", () => {
    const text = "a.b\nA.B axb\n  x a.b";
    expect(searchFiles([{ id: "1", path: "p", text }], "a.b").files[0]!.matches.map((m) => [m.line, m.column])).toEqual([[1, 1], [2, 1], [3, 5]]);
    expect(searchFiles([{ id: "1", path: "p", text }], "a.b", true).total).toBe(2);
    expect(searchFiles([{ id: "1", path: "p", text }], "")).toEqual({ files: [], total: 0, capped: false });
    const many = searchFiles([{ id: "1", path: "p", text: "x".repeat(MAX_SEARCH_MATCHES + 10) }, { id: "2", path: "q", text: "x" }], "x");
    expect(many).toMatchObject({ total: MAX_SEARCH_MATCHES, capped: true });
    expect(many.files).toHaveLength(1);
  });
  it("replaces plain text with plain text", () => {
    expect(replaceInText("a.b axb", "a.b", "$&$1")).toEqual({ text: "$&$1 axb", count: 1 });
    expect(replaceInText("A a", "a", "b", true)).toEqual({ text: "A b", count: 1 });
    expect(replaceInText("a", "", "b")).toEqual({ text: "a", count: 0 });
  });
});

describe("suggestions", () => {
  const schema = `{% schema %}${JSON.stringify({
    name: "x",
    settings: [{ type: "header", content: "h" }, { type: "text", id: "title" }, { type: "image_picker", id: "photo" }, { type: "product_list", id: "picks" }],
    blocks: [{ type: "item", name: "Item", settings: [{ type: "text", id: "label" }] }],
  })}{% endschema %}`;
  const at = (before: string) => liquidSuggestions(before, `${before}\n${schema}`);
  const labels = (before: string) => at(before)?.options.map((o) => o.label) ?? null;

  it("offers the store elements, their arguments and the values of a fixed list", () => {
    expect(labels("{% store_el")).toContain("store_element");
    expect(labels("{% store_element 'vi")).toEqual([...STORE_ELEMENT_TYPES]);
    expect(labels("{% store_element 'form', ")).toEqual(["form", "layout", "class", "reveal"]);
    expect(labels("{% store_element 'form', form: section.settings.x, la")).toEqual(["layout", "class", "reveal"]);
    expect(at("{% store_element 'form', layout: 'in")).toEqual({ length: 2, options: ["stacked", "inline"].map((label) => ({ label, type: "constant" })) });
    expect(labels("{% store_element 'video', url: section.")).toEqual(["id", "settings", "blocks"]);
    expect(labels("{% store_element 'nope', x")).not.toContain("layout");
  });

  it("offers the engine's filters after a pipe, and only those", () => {
    expect(labels("{{ product.price | mon")).toEqual([...LIQUID_FILTER_NAMES]);
    expect(at("{{ product.price | mon")!.length).toBe(3);
  });
  it("offers tags, and the end of the open block first", () => {
    expect(labels("{% ")).toContain("assign");
    expect(labels("{% if x %}a{% ")!.slice(0, 2)).toEqual(["endif", "elsif"]);
    expect(labels("{% if x %}{% endif %}{% for a in b %}{% e")![0]).toBe("endfor");
  });
  it("offers the fields of every object, and the file's own settings", () => {
    expect(labels("{{ product.")).toEqual([...LIQUID_OBJECT_FIELDS.product]);
    expect(labels("{{ product.featured_image.")).toEqual([...LIQUID_OBJECT_FIELDS.image]);
    expect(labels("{{ section.settings.")).toEqual(["title", "photo", "picks"]);
    expect(labels("{{ section.settings.photo.")).toEqual([...LIQUID_OBJECT_FIELDS.image]);
    expect(labels("{{ section.settings.title.")).toBeNull();
    expect(labels("{{ nothing.")).toBeNull();
  });
  it("follows loops and assigned names", () => {
    expect(labels("{% for link in menu.links %}{{ link.")).toEqual([...LIQUID_OBJECT_FIELDS["menu.links[]"]]);
    expect(labels("{% for p in section.settings.picks %}{{ p.")).toEqual([...LIQUID_OBJECT_FIELDS.product]);
    expect(labels("{% for b in section.blocks %}{{ b.settings.")).toEqual(["label"]);
    expect(labels("{% assign logo = shop.logo %}{{ logo.")).toEqual([...LIQUID_OBJECT_FIELDS.image]);
    expect(labels("{% assign a = a %}{{ a.")).toBeNull();
    expect(labels("{% for link in menu.links %}{{ li")).toEqual(expect.arrayContaining(["link", "product", "shop", "forloop"]));
  });
  it("offers our attributes in markup and setting types in the schema, and nothing in text", () => {
    expect(labels('<button data-tl-')).toContain("data-tl-action");
    expect(labels('<button data-tl-action="')).toEqual(["add-to-cart", "buy-now", "wishlist", "toggle"]);
    expect(labels('{% schema %}{ "settings": [{ "type": "pro')).toContain("product_list");
    for (const before of ["", "<p>hello ", "{{ 'abc de", "{{ x }} product."]) expect(labels(before), before).toBeNull();
    expect(labels("{{ 'add")).toContain("add_to_cart");
  });
});

describe("the examples", () => {
  const env: CodePreviewEnv = {
    locale: "en",
    pageType: "page",
    storeId: "s",
    store: {
      name: "Noor <Shop>",
      url: "https://x",
      logoUrl: null,
      description: "Handmade",
      contact: { phone: "+20 100 200", email: "a@b.co", whatsapp: "+20 100 200" },
      social: [{ platform: "instagram", url: "https://instagram.com/x" }],
    },
    pages: [{ name: "Home", href: "/", isHome: true }, { name: "About", href: "/about", isHome: false }],
    currency: "EGP",
    catalog: { products: {}, categories: [] },
    imageUrl: (path) => path,
  };
  const draw = (part: keyof typeof PART_STARTERS, over: Partial<CodePreviewEnv> = {}, settings = {}) => {
    const file = PART_STARTERS[part];
    return renderPreparedCodePreview(prepareCodePreview({ nodeId: "n1", file, settings, blocks: [] }), file, { ...env, ...over });
  };

  it("pass the server's checks as they are", () => {
    for (const file of Object.values(PART_STARTERS)) expect(codeNodeFromFile(file).issues).toEqual([]);
    expect(starterPart("header")).toMatchObject({ apiVersion: 1, schema: { name: { en: "Header" } } });
  });
  it("header: the store's pages, a phone menu, and the cart count, in the page's language", () => {
    const { html, issues, css } = draw("header");
    expect(issues).toEqual([]);
    expect(html).toContain("Noor &lt;Shop&gt;");
    expect(html).toContain('<a href="/en/about">About</a>');
    expect(html).toContain('data-tl-action="toggle" data-tl-target="c-n1-phone-menu" aria-label="Menu"');
    expect(html).toContain('id="c-n1-phone-menu"');
    expect(html).toContain('href="/en/cart" aria-label="Cart"');
    expect(html).toContain("data-tl-cart-count");
    expect(html).not.toContain("العربية");
    expect(css).toContain("@media (max-width: 800px)");
    expect(draw("header", { locale: "ar" }).html).toContain('aria-label="القائمة"');
    expect(draw("header", { store: { ...env.store, name: "Noor", logoUrl: "https://cdn/x.png" } }).html).toContain('src="https://cdn/x.png" alt="Noor"');
  });
  it("header: the other language's link goes to its address from both languages", () => {
    const link = (over: Partial<CodePreviewEnv>) => /class="top__language" href="([^"]+)"/.exec(draw("header", over, { language_link: true }).html)?.[1];
    expect(link({ locale: "ar" })).toBe("/en");
    expect(link({ locale: "en" })).toBe("/");
    expect(link({ locale: "en", defaultLocale: "en" })).toBe("/ar");
    expect(link({ locale: "ar", defaultLocale: "en" })).toBe("/");
  });
  it("footer: contact and social accounts, only those the store has", () => {
    const { html, issues } = draw("footer");
    expect(issues).toEqual([]);
    expect(html).toContain('href="tel:+20100200"');
    expect(html).toContain('href="https://wa.me/20100200"');
    expect(html).toContain("Instagram");
    const bare = draw("footer", { store: { name: "S", url: "u" } }).html;
    for (const gone of ["tel:", "wa.me", "mailto:", "Contact us", "Follow us"]) expect(bare).not.toContain(gone);
  });
  it("card: photo, name, prices and the cart button of each product", () => {
    const file = PART_STARTERS.card;
    const product = (id: string, over = {}) => ({ id, title: `P ${id}`, href: `/products/${id}`, image: "https://cdn/p.jpg", price: 75, compareAtPrice: 100, inStock: true, ...over });
    const { cards, issues } = renderPreparedCardPreview(prepareCodePreview({ nodeId: "n1", file, settings: {}, blocks: [] }), file, env, [
      product("a"),
      product("b", { image: null, compareAtPrice: null, inStock: false }),
    ]);
    expect(issues).toEqual([]);
    expect(cards.a).toContain("-25%");
    expect(cards.a).toContain('data-tl-action="add-to-cart" data-tl-product="a"');
    expect(cards.a).toContain("<s>100 EGP</s>");
    expect(cards.b).toContain("<svg");
    expect(cards.b).toContain("Sold out");
    expect(cards.b).not.toContain("data-tl-action");
  });
});

describe("what the preview draws", () => {
  const buffer = (id: string, from = draft) => openBuffer(siteFiles(from).find((f) => f.id === id)!);

  it("draws the home page with nothing open", () => {
    expect(previewTarget(draft, null)).toMatchObject({ page: { id: HOME }, header: draft.header, live: null, stale: false });
  });
  it("draws a code section on its own, from the unsaved text", () => {
    const target = previewTarget(draft, { ...buffer(PROMO), text: "<b>new</b>" });
    expect(target.sections.map((s) => s.id)).toEqual(["s-promo"]);
    expect(target.header).toBeNull();
    expect(target.live).toMatchObject({ kind: "node", file: "<b>new</b>", settings: { title: { en: "Summer sale" } } });
  });
  it("draws the product card in the store's own product list", () => {
    const coded = { ...draft, pages: draft.pages.map((p) => ({ ...p, content: replaceCards(p.content, starterPart("card"), ids).content })) };
    const target = previewTarget(coded, buffer("card", coded));
    expect(target.live?.kind).toBe("card");
    expect(JSON.stringify(target.sections)).toContain(target.live!.nodeId);
  });
  it("puts a valid unsaved JSON section in its page, cleaned as a save cleans it", () => {
    const row = findRow(siteTree(draft, files), pageFileId(HOME, draft.pages[0]!.content.sections[0]!.id))!;
    const open = buffer(row.id);
    const json = JSON.parse(open.text);
    json.componentTree[0].children.unshift({ id: "evil", type: "text", props: { text: "<img src=x onerror=alert(1)>hi", href: "javascript:alert(1)" }, children: [] });
    const target = previewTarget(draft, { ...open, text: JSON.stringify(json) });
    expect(target.stale).toBe(false);
    expect(target.focusSectionId).toBe(row.place!.sectionId);
    expect(target.sections).toHaveLength(draft.pages[0]!.content.sections.length);
    expect(JSON.stringify(target.sections[0])).not.toMatch(/onerror|javascript:/);
  });
  it("keeps the saved page and says what is wrong while the JSON isn't valid", () => {
    const row = findRow(siteTree(draft, files), pageFileId(HOME, draft.pages[0]!.content.sections[0]!.id))!;
    const open = buffer(row.id);
    const broken = previewTarget(draft, { ...open, text: "{\n  oops" });
    expect(broken).toMatchObject({ stale: true, issues: [{ code: "json_invalid", line: 2 }] });
    expect(broken.sections).toEqual(draft.pages[0]!.content.sections);
    const unknown = previewTarget(draft, { ...open, text: open.text.replace('"sectionId": "custom-section"', '"sectionId": "nope"') });
    expect(unknown.issues[0]).toMatchObject({ code: "unknown_section", line: 2 });
  });
  it("follows the theme and an empty page, and ignores a file that is another kind now", () => {
    const theme = buffer("theme");
    const rounder = previewTarget(draft, { ...theme, text: JSON.stringify({ ...JSON.parse(theme.text), spacing: { borderRadius: 3 } }) });
    expect(rounder).toMatchObject({ stale: false, designSystem: { spacing: { borderRadius: 3 } } });
    expect(previewTarget(draft, { ...theme, text: '{ "colors": 5 }' })).toMatchObject({ stale: true, designSystem: draft.designSystem });
    expect(previewTarget(draft, { ...buffer(PROMO), id: `page:${ABOUT}:gone` }).page!.id).toBe(ABOUT);
  });
});
