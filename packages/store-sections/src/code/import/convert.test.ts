import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { codeNodeFromFile } from "../code-node.server";
import { collect } from "./content";
import { convertHtmlPage, IMPORT_NOTE_CODES, type ConvertHtmlOptions, type ImportedSection, type ImportNote } from "./convert.server";
import { elements, isBlank, parsePage, remove, textNodes, hints } from "./dom";
import { readHtmlInput } from "./input";
import { drawSection } from "./render-import.test-lib";

const fixture = (name: string) => readFileSync(join(__dirname, "__fixtures__", name), "utf8");

async function convert(html: string, options?: ConvertHtmlOptions) {
  const result = await convertHtmlPage(html, options);
  if (!result.ok) throw new Error(`refused: ${result.code}`);
  return result;
}
const page = (body: string, head = "") => `<!doctype html><html><head>${head}</head><body>${body}</body></html>`;

/** What a visitor reads, as single-spaced text, without symbols (icons are drawings now). */
const normal = (text: string) => text.replace(/[^\p{L}\p{N}%$]+/gu, " ").trim();

function visibleTexts(raw: string, skip: RegExp): string[] {
  const input = readHtmlInput(raw);
  if (!input.ok) throw new Error(input.code);
  const { root } = parsePage(input.html);
  collect(root);
  for (const el of elements(root)) {
    if (/^(?:form|input|select|textarea|option|iframe)$/.test(el.tag) || skip.test(`${hints(el)} `)) remove(el);
  }
  return textNodes(root).map((t) => t.text).filter((t) => !isBlank(t)).map(normal).filter(Boolean);
}

const htmlText = (html: string) => {
  const { root } = parsePage(html);
  return normal(textNodes(root).map((t) => t.text).join(" "));
};

const draw = (sections: readonly ImportedSection[], locale: "ar" | "en") => sections.map((s) => drawSection(s, locale));
const codes = (notes: readonly ImportNote[]) => notes.map((n) => n.code);
const allCodes = (sections: readonly ImportedSection[]) => [...new Set(sections.flatMap((s) => codes(s.notes)))];
const noteOf = (notes: readonly ImportNote[], code: string) => notes.find((n) => n.code === code)?.params;

type Case = {
  file: string;
  locale: "ar" | "en";
  title: string;
  kinds: string;
  /** Page notes, exactly. */
  notes: string[];
  /** Section notes, exactly, in any order. */
  sectionNotes: string[];
  /** Class or id of content that goes away on purpose. */
  skip?: RegExp;
  links: string[];
};

const CASES: Case[] = [
  { file: "tailwind-landing.html", locale: "en", title: "Verdana Skin – Clean Skincare", kinds: "header section section section section section footer", notes: ["fonts_removed", "scripts_removed"], sectionNotes: ["menu_converted", "buttons_need_link", "buy_buttons_need_product", "faq_converted"], links: ["Buy now", "Learn more", "See the benefits"] },
  { file: "plain-product.html", locale: "en", title: "AquaPure Bottle", kinds: "header section section section section footer", notes: ["popups_removed", "scripts_removed"], sectionNotes: ["menu_converted", "buy_buttons_need_product", "animations_shown", "faq_converted", "form_removed"], skip: /modal/, links: ["Add to Cart"] },
  { file: "arabic-rtl.html", locale: "ar", title: "زيت الأرجان المغربي الأصلي", kinds: "section header section section section section footer", notes: ["scripts_removed"], sectionNotes: ["buy_buttons_need_product", "form_removed"], links: ["اطلب الآن", "تأكيد الطلب"] },
  { file: "shop-grid.html", locale: "en", title: "Linea — Everyday Essentials", kinds: "header section section footer", notes: ["popups_removed", "scripts_removed"], sectionNotes: ["buttons_need_link", "product_cards_found"], skip: /cart-sidebar/, links: ["Shop now", "View all", "Add to cart"] },
  { file: "sliders.html", locale: "en", title: "Maison Noor", kinds: "section section section section", notes: ["scripts_removed"], sectionNotes: ["slider_converted", "hidden_content_shown", "buttons_need_link"], links: [] },
  { file: "dark-glass.html", locale: "en", title: "NOVA — Wireless Earbuds", kinds: "section section section", notes: ["scripts_removed"], sectionNotes: ["buttons_need_link", "buy_buttons_need_product", "animations_shown"], links: ["Pre-order now"] },
  { file: "chat-answer.md", locale: "en", title: "Dusk Candles", kinds: "section section", notes: ["stylesheets_not_loaded", "scripts_removed", "images_missing"], sectionNotes: ["images_missing"], links: ["Shop the collection"] },
  { file: "fragment.html", locale: "en", title: "Roasted this morning", kinds: "section", notes: [], sectionNotes: ["buy_buttons_need_product"], links: ["Order now"] },
  { file: "bootstrap.html", locale: "en", title: "Pet Corner", kinds: "header section section", notes: ["stylesheets_not_loaded", "scripts_removed"], sectionNotes: ["buttons_need_link", "embeds_removed"], links: ["Browse food"] },
  { file: "coming-soon.html", locale: "ar", title: "قريبًا", kinds: "section", notes: ["scripts_removed"], sectionNotes: ["form_removed"], links: [] },
];

describe("pages as AI tools write them", () => {
  for (const c of CASES) {
    it(`${c.file}: sections, notes, and nothing lost`, async () => {
      const raw = fixture(c.file);
      const result = await convert(raw);
      expect(result.title).toBe(c.title);
      expect(result.locale).toBe(c.locale);
      expect(result.sections.map((s) => s.kind).join(" ")).toBe(c.kinds);
      expect(codes(result.notes).sort()).toEqual([...c.notes].sort());
      expect(allCodes(result.sections).sort()).toEqual([...c.sectionNotes].sort());
      for (const note of [...result.notes, ...result.sections.flatMap((s) => s.notes)]) expect(IMPORT_NOTE_CODES).toContain(note.code);

      for (const section of result.sections) {
        expect(section.issues).toEqual([]);
        // The file alone is the same section (the Code tab round trip).
        const again = codeNodeFromFile(section.file, { name: section.name, settings: section.props.settings, blocks: section.props.blocks });
        expect(again).toEqual({ props: section.props, issues: [] });
      }

      const drawn = draw(result.sections, result.locale);
      for (const d of drawn) {
        expect(d.html).not.toBe("");
        expect(d.cssIssues).toBe(0);
        // One page writes "{{ no tricks }}" in its words.
        expect(d.html.replace("{{ no tricks }}", "")).not.toContain("{{");
        expect(d.html).not.toContain("{%");
      }
      const html = drawn.map((d) => d.html).join("\n");
      const text = htmlText(html);
      for (const words of visibleTexts(raw, c.skip ?? /^$/)) expect(text).toContain(words);
      for (const label of c.links) {
        const link = elements(parsePage(html).root).find((el) => el.tag === "a" && normal(textNodes(el).map((t) => t.text).join("")) === normal(label));
        expect(link?.attrs.get("href"), label).toMatch(/^(?:\/|#.)/);
      }
      // The other language shows the same words until the seller translates them.
      expect(htmlText(draw(result.sections, result.locale === "ar" ? "en" : "ar").map((d) => d.html).join("\n"))).toBe(text);
    });
  }

  it("refuses React with its own code", async () => {
    expect(await convertHtmlPage(fixture("react.txt"))).toEqual({ ok: false, code: "react_code" });
    expect(await convertHtmlPage(page('<div id="root"></div><script src="https://unpkg.com/react@18/umd/react.js"></script><script>ReactDOM.createRoot(x)</script>'))).toEqual({ ok: false, code: "react_code" });
    // `className` in a script of a plain page is not React.
    expect((await convertHtmlPage(page("<h1>Hi there</h1><script>el.className = 'x'</script>"))).ok).toBe(true);
  });

  it("gives the same result every time", async () => {
    for (const c of CASES.slice(0, 5)) expect(await convertHtmlPage(fixture(c.file))).toEqual(await convertHtmlPage(fixture(c.file)));
  });
});

describe("store products and buy buttons", () => {
  const options = { productIds: ["prod-1", "prod-2", "prod-3", "prod-4", "prod-5"], buyProductId: "prod-1" };

  it("turns a product grid into the store's products", async () => {
    const { sections } = await convert(fixture("shop-grid.html"), options);
    const grid = sections[2]!;
    expect(grid.uses).toEqual({ storeProducts: true, buyProduct: false });
    expect(grid.props.settings.products).toEqual(["prod-1", "prod-2", "prod-3", "prod-4"]);
    expect(noteOf(grid.notes, "store_products_used")).toEqual({ count: 4 });
    const { html } = drawSection(grid);
    expect(html.match(/data-tl-action="add-to-cart"/g)).toHaveLength(4);
    expect(html).toContain('data-tl-product="prod-1"');
    expect(html).toContain('href="/en/products/store-product-2"');
    expect(html).toContain("Store product 3");
    // Products 1 and 3 have an old price; nothing of the demo products is left.
    expect(html.match(/line-through/g)).toHaveLength(2);
    expect(html).toContain("-33%");
    expect(html).not.toMatch(/Classic White Tee|★|128|EGP 320/);
    expect(html).toContain("View all");
  });

  it("leaves the cards alone when told to, with buttons that don't all sell one product", async () => {
    const { sections } = await convert(fixture("shop-grid.html"), { ...options, useStoreProducts: false });
    const grid = sections[2]!;
    expect(grid.uses).toEqual({ storeProducts: false, buyProduct: false });
    expect(noteOf(grid.notes, "product_cards_found")).toEqual({ count: 4 });
    const { html } = drawSection(grid);
    expect(html).toContain("Classic White Tee");
    expect(html).not.toContain("data-tl-product");
  });

  it("sells the picked product, and links to the products page without one", async () => {
    const withProduct = (await convert(fixture("plain-product.html"), options)).sections[1]!;
    expect(withProduct.uses.buyProduct).toBe(true);
    expect(withProduct.props.settings.product).toBe("prod-1");
    expect(codes(withProduct.notes)).not.toContain("buy_buttons_need_product");
    expect(drawSection(withProduct).html).toMatch(/href="\/en\/products\/store-product-1" data-tl-action="add-to-cart" data-tl-product="prod-1"/);
    const without = (await convert(fixture("plain-product.html"))).sections[1]!;
    const { html } = drawSection(without);
    expect(html).toContain('href="/en/products"');
    expect(html).not.toContain("data-tl-action");
  });

  it("understands emoji pictures, split prices and Arabic cards", async () => {
    const card = (name: string, price: string) => `<div class="card"><div class="pic">🧴</div><h3>${name}</h3><div class="price"><span>${price}</span> <small>جنيه</small></div><button>أضف للسلة</button></div>`;
    const { sections } = await convert(page(`<section><h2>منتجاتنا المميزة لهذا الشهر</h2><div class="grid">${card("كريم مرطب", "٢٥٠")}${card("سيروم", "٣٠٠")}${card("غسول", "١٢٠")}</div></section>`), options);
    const { html } = drawSection(sections[0]!);
    expect(sections[0]!.uses.storeProducts).toBe(true);
    expect(html.match(/<img /g)).toHaveLength(3);
    expect(html.match(/data-tl-action="add-to-cart"/g)).toHaveLength(3);
    expect(html).toContain("100 EGP");
    expect(html).not.toMatch(/كريم مرطب|٢٥٠|🧴/);
  });

  it("keeps a real outside order link and opens the cart from a cart icon", async () => {
    const { sections } = await convert(page('<section><h2>Order by phone or chat today</h2><a class="btn" href="https://wa.me/20100">Order now</a><button aria-label="Cart" onclick="x()"><span class="cart-count">0</span></button></section>'));
    const { html } = drawSection(sections[0]!);
    expect(html).toContain('href="https://wa.me/20100"');
    expect(html).toContain('href="/en/cart"');
    expect(html).toContain("data-tl-cart-count");
  });
});

describe("what scripts did", () => {
  it("opens questions with details, keeping the page's open state", async () => {
    const { sections } = await convert(fixture("plain-product.html"));
    const faq = sections[3]!;
    const { html } = drawSection(faq);
    expect(html.match(/<details /g)).toHaveLength(3);
    expect(html.match(/<summary /g)).toHaveLength(3);
    expect(faq.props.css).toContain(".faq-item[open] .faq-question span");
    expect(faq.props.blocks).toHaveLength(3);
  });

  it("opens flat question pairs and keeps the one that starts open", async () => {
    const css = "<style>.acc{width:100%}.panel{display:none}.panel.show{display:block}.item{border:1px solid}.item .body{max-height:0;overflow:hidden}.item.active .body{max-height:200px}</style>";
    const flat = await convert(page('<section><h2>Good questions people ask</h2><button class="acc">One?</button><div class="panel"><p>First</p></div><button class="acc">Two?</button><div class="panel"><p>Second</p></div></section><script>document.querySelectorAll(".acc").forEach(b=>b.addEventListener("click",()=>b.nextElementSibling.classList.toggle("show")))</script>', css));
    expect(drawSection(flat.sections[0]!).html.match(/<details/g)).toHaveLength(2);
    const open = await convert(page('<section><h2>Good questions people ask</h2><div><div class="item active"><div class="question">A?</div><div class="body">1</div></div><div class="item"><div class="question">B?</div><div class="body">2</div></div></div></section>', css));
    const { html } = drawSection(open.sections[0]!);
    expect(html.match(/<details[^>]* open/g)).toHaveLength(1);
    expect(html.indexOf("open")).toBeLessThan(html.indexOf("B?"));
  });

  it("makes a menu button a toggle of its panel", async () => {
    for (const file of ["tailwind-landing.html", "plain-product.html"]) {
      const { html } = drawSection((await convert(fixture(file))).sections[0]!);
      const target = /data-tl-action="toggle" data-tl-target="([^"]+)"/.exec(html)?.[1];
      expect(target).toBeTruthy();
      expect(html).toContain(`id="${target}"`);
    }
  });

  it("keeps what a hidden checkbox opened", async () => {
    const css = "<style>.box{display:none}.links{display:none}.box:checked ~ .links{display:flex}@media(min-width:800px){.links{display:flex}}.more{display:none}#q:checked ~ .more{display:block}</style>";
    const { sections } = await convert(
      page('<header><input type="checkbox" class="box" id="t"><label for="t"><span></span><span></span></label><nav class="links"><a href="/a">Alpha</a><a href="/b">Beta</a></nav></header><section><h2>Read all about this thing</h2><input type="checkbox" class="box" id="q"><label for="q">Read more</label><div class="more">The rest of it</div></section>', css),
    );
    const header = drawSection(sections[0]!).html;
    expect(header).toContain('data-tl-action="toggle"');
    expect(header).toMatch(/<nav [^>]*id="c-n_s1-menu"/);
    expect(allCodes(sections)).toContain("menu_converted");
    expect(allCodes(sections).some((c) => c === "hidden_content_shown" || c === "faq_converted")).toBe(true);
  });

  it("shows what waited for a scroll, and keeps CSS-only hovers hidden", async () => {
    const dark = await convert(fixture("dark-glass.html"));
    const cards = drawSection(dark.sections[1]!).html;
    expect(cards).not.toMatch(/opacity-0|translate-y-10/);
    const { sections } = await convert(page('<section><h2>Look at our new photos</h2><div class="card"><div class="over">Quick look</div></div></section>', "<style>.over{opacity:0}.card:hover .over{opacity:1}</style>"));
    expect(codes(sections[0]!.notes)).not.toContain("animations_shown");
  });

  it("turns sliders into rows with every slide", async () => {
    const { sections } = await convert(fixture("sliders.html"));
    const [hero, looks, stories] = sections.map((s) => drawSection(s));
    expect(hero!.html.match(/tl-slide/g)).toHaveLength(3);
    expect(hero!.html).not.toContain("dot");
    expect(looks!.css).toContain("scroll-snap-type");
    expect(looks!.html).toContain("calc((100% - 40px) / 3)");
    expect(stories!.html).not.toMatch(/❮|❯/);
  });

  it("says which boxes a script filled, and fills counters and the year", async () => {
    const { sections } = await convert(
      page('<section><h2>Our numbers speak for us</h2><span class="n" data-target="5000">0</span><div id="grid"></div><p>© <span id="year"></span></p></section><script>document.getElementById("grid").innerHTML = items.join("");document.getElementById("year").textContent = new Date().getFullYear();</script>'),
    );
    expect(noteOf(sections[0]!.notes, "script_content_missing")).toEqual({ count: 1 });
    const { html } = drawSection(sections[0]!);
    expect(html).toContain("5,000");
    expect(html).toContain(String(new Date().getFullYear()));
  });
});

describe("fields", () => {
  it("makes settings with names, both languages' labels and the page's words", async () => {
    const hero = (await convert(fixture("tailwind-landing.html"))).sections[1]!;
    const { schema, settings } = hero.props;
    const ids = schema.settings.map((d) => d.id).filter(Boolean);
    expect(ids).toEqual(expect.arrayContaining(["product", "heading", "heading_2", "heading_3", "text", "button_label", "button_label_2", "button_link_2", "image"]));
    expect(settings.heading).toEqual({ ar: "", en: "Skin that feels" });
    expect(settings.image).toBe("https://images.unsplash.com/photo-1556228578-0d85b1a4d571?w=900");
    for (const def of schema.settings) expect(def.type === "header" || def.type === "paragraph" ? def.content : def.label).toEqual({ ar: expect.stringMatching(/[؀-ۿ]/), en: expect.stringMatching(/[A-Za-z]/) });
  });

  it("makes blocks of rows with the same markup only", async () => {
    const { sections } = await convert(fixture("tailwind-landing.html"));
    expect(sections[3]!.props.blocks.map((b) => [b.id, b.type])).toEqual([["review-1", "review"], ["review-2", "review"], ["review-3", "review"]]);
    // The icons differ, so a loop would lose them.
    expect(sections[2]!.props.blocks).toEqual([]);
    expect(drawSection(sections[2]!).html.match(/<svg/g)).toHaveLength(3);
    // Menu links to parts of the page keep their own targets.
    const header = drawSection(sections[0]!).html;
    for (const target of ["#benefits", "#reviews", "#faq"]) expect(header).toContain(`href="${target}"`);
  });

  it("makes blocks of rows that are one picture or one link", async () => {
    const strip = (items: string[]) => page(`<section><h2>Trusted by them all</h2><div class="logos">${items.join(" ")}</div></section>`);
    const one = async (items: string[]) => {
      const { sections } = await convert(strip(items));
      expect(sections.map((s) => s.issues)).toEqual([[]]);
      return { section: sections[0]!, ...drawSection(sections[0]!) };
    };
    const img = (i: number) => `<img class="logo" src="https://a.co/${i}.png" alt="Brand ${i}">`;

    // A strip of logos: every picture is a block with its own description, and any of them can be taken away.
    const logos = await one([1, 2, 3, 4].map(img));
    expect(logos.section.props.blocks).toHaveLength(4);
    expect(logos.section.props.blocks[1]).toEqual({ id: "image-2", type: "image", settings: { logo: "https://a.co/2.png", image_alt: { ar: "", en: "Brand 2" } } });
    expect(logos.html.match(/<img [^>]*>/g)).toEqual([1, 2, 3, 4].map((i) => `<img class="logo" src="https://a.co/${i}.png" alt="Brand ${i}" data-block-id="image-${i}" />`));
    // Without a usable link the row is there too, as a drawing to fill.
    const empty = await one([1, 2, 3].map((i) => `<img src="logo-${i}.png" alt="Brand ${i}">`));
    expect(empty.section.props.blocks).toHaveLength(3);
    expect(empty.html.match(/<svg/g)).toHaveLength(3);

    const linked = await one([1, 2, 3].map((i) => `<a href="https://b.co/${i}">${img(i)}</a>`));
    expect(linked.section.props.blocks).toHaveLength(3);
    for (const i of [1, 2, 3]) expect(linked.html).toContain(`<a href="https://b.co/${i}" data-block-id="link-${i}"><img class="logo" src="https://a.co/${i}.png" alt="Brand ${i}" /></a>`);

    const links = await one([1, 2, 3].map((i) => `<a href="https://b.co/${i}">Place ${i}</a>`));
    expect(links.section.props.blocks).toHaveLength(3);
    for (const i of [1, 2, 3]) expect(links.html).toContain(`<a href="https://b.co/${i}" data-block-id="link-${i}">Place ${i}</a>`);

    // Drawings hold nothing a field could: they stay as they are, the same ones too.
    for (const path of [(i: number) => `M${i} 0h9`, () => "M0 0h9"]) {
      const drawings = await one([1, 2, 3].map((i) => `<svg viewBox="0 0 9 9"><path d="${path(i)}"></path></svg>`));
      expect(drawings.section.props.blocks).toEqual([]);
      expect(drawings.html.match(/<path/g)).toHaveLength(3);
    }
  });

  it("keeps the rest of a style next to a background picture, whatever it says", async () => {
    const box = (style: string) => `<div class="hero" style='background-image:url(https://a.co/1.jpg);${style}'>Words in the box</div>`;
    for (const [style, kept] of [["javascript:red;color:blue", "color: blue"], ['font-family:"Odd Font", serif;color:blue', "Odd Font"], ["--x:{{ 1 }};--y:%};color:blue", "color: blue"], ["grid-area:online=yes;color:blue", "color: blue"]]) {
      const { sections } = await convert(page(`<section><h2>All about the box</h2>${box(style!)}</section>`));
      expect(sections[0]!.issues, style).toEqual([]);
      const { html } = drawSection(sections[0]!);
      expect(html, style).toContain("https://a.co/1.jpg");
      expect(html, style).toContain(kept);
      expect(html, style).not.toMatch(/javascript:|\{\{/);
    }
  });

  it("keeps to the most fields a section can hold, and says so", async () => {
    const rows = Array.from({ length: 60 }, (_, i) => `<p class="c${i}">Line number ${i}</p>`).join("");
    const { sections } = await convert(page(`<section><h2>One long list of things</h2>${rows}</section>`));
    expect(sections[0]!.props.schema.settings.length).toBeLessThanOrEqual(40);
    expect(sections[0]!.issues).toEqual([]);
    expect(Number(noteOf(sections[0]!.notes, "fields_limited")?.count)).toBeGreaterThan(20);
    expect(drawSection(sections[0]!).html).toContain("Line number 59");
  });
});

describe("CSS", () => {
  it("gives each section only its own rules, with ids, rems and escapes a section can hold", async () => {
    const { sections } = await convert(fixture("plain-product.html"));
    const features = sections[2]!.props.css!;
    expect(features).toContain(".feature-card");
    expect(features).not.toMatch(/\.faq|\.newsletter|--unused-color|print|\\|pulse-ring/);
    expect(features).toContain(".tl-id-features.tl-id-features.tl-id-features");
    expect(features).toContain('content: "✓"');
    expect(sections[1]!.props.css).toContain("@keyframes pulse-ring");
    expect(sections[1]!.props.css).toContain("var(--font-sf-poppins, 'Poppins')");
    expect((await convert(fixture("coming-soon.html"))).sections[0]!.props.css).toContain("font-size: 3.5rem");
  });

  it("flattens nesting, layers and container queries, and leaves out what can't be kept", async () => {
    const css = `<style>@layer base, parts; .a { color: red; &:hover { color: blue } .b & { color: green } @media (min-width: 500px) { color: pink } }
      @layer parts { .a { margin: 0 } } @layer base { .a { margin: 9px } } @container box (min-width: 400px) { .a { gap: 1px } } .a:has(img) { top: 0 } @font-face { font-family: "Odd"; src: url(x.woff) } .a { padding: 3px`;
    const result = await convert(page('<div class="b"><h1 class="a">Nested rules still apply</h1></div>', `${css}</style>`));
    const out = result.sections[0]!.props.css!;
    expect(out).toContain(".a:hover");
    expect(out).toContain(".b .a");
    expect(out).toMatch(/@media \(min-width: 500px\) \{\s+\.a \{\s+color: pink/);
    expect(out.indexOf("margin: 9px")).toBeLessThan(out.indexOf("margin: 0;"));
    expect(out).toContain("@media (min-width: 400px)");
    expect(out).toContain("padding: 3px");
    expect(out).not.toMatch(/&|@layer|@container|@font-face/);
    expect(noteOf(result.notes, "fonts_removed")).toEqual({ count: 1, names: "Odd" });
    expect(result.sections[0]!.issues).toEqual([]);
  });

  it("survives broken CSS and says so", async () => {
    const result = await convert(page("<h1 class='a'>Still here after all</h1>", "<style>.a { color: red } .b { : } } ] .c {{{ color: blue }</style>"));
    expect(result.sections[0]!.props.css).toContain("color: red");
    expect(result.sections[0]!.issues).toEqual([]);
  });
});

describe("hostile and odd input", () => {
  it("prints braces, handlers and script words as text, and never runs them", async () => {
    const evil = [
      "{{ shop.name }}", "{% endraw %}{{ 7 | times: 6 }}", "{%- schema -%}{}{% endschema %}", "}} {% stylesheet %}", "online = yes", "read javascript: the basics", "</script><img src=x onerror=alert(1)>",
    ];
    const rows = evil.map((t, i) => `<div class="r${i}"><pre>${t.replace(/</g, "&lt;")}</pre><h3>${t.replace(/</g, "&lt;")}</h3><img alt="${t.replace(/</g, "&lt;").replace(/"/g, "")}" src="https://a.com/${i}.jpg"></div>`).join("");
    const result = await convert(page(`<section><h2 title="{{ x }}" onclick="alert(1)">Evil page</h2>${rows}<a href="javascript:alert(1)">Click me please</a></section>`, '<style>.x::before{content:"{% endstylesheet %}{{ 1 }}"}</style>'));
    const section = result.sections[0]!;
    expect(section.issues).toEqual([]);
    const { html } = drawSection(section);
    const text = textNodes(parsePage(html).root).map((t) => t.text).join("\n");
    for (const t of evil) expect(text.split(t).length - 1, t).toBe(2);
    expect(html).not.toMatch(/onerror=alert\(1\)"|<script|onclick|href="javascript/);
    expect(html).not.toContain("42");
  });

  it("drops the page's own data-tl-* so the picked product wins", async () => {
    const result = await convertHtmlPage('<section><h1>Serum</h1><button data-tl-product="other" data-tl-action="add-to-cart">Buy now</button></section>', { buyProductId: "p1" });
    if (!result.ok) throw new Error(result.code);
    const { source } = result.sections[0]!.props;
    expect(source).not.toContain("other");
    expect(source.match(/data-tl-product=/g)).toHaveLength(1);
  });

  it("refuses with a code, never an exception", async () => {
    expect(await convertHtmlPage("")).toEqual({ ok: false, code: "empty" });
    expect(await convertHtmlPage("  \n ")).toEqual({ ok: false, code: "empty" });
    expect(await convertHtmlPage("Just write me a nice page")).toEqual({ ok: false, code: "not_html" });
    expect(await convertHtmlPage(page("<script>draw()</script>"))).toEqual({ ok: false, code: "no_content" });
    expect(await convertHtmlPage("<p>x</p>".repeat(70_000))).toEqual({ ok: false, code: "too_large", params: { kb: 512 } });
    expect(await convertHtmlPage("<p>x</p>".repeat(60_000))).toEqual({ ok: false, code: "too_many_elements", params: { max: 5000 } });
    expect(await convertHtmlPage("<div>".repeat(4000))).toEqual({ ok: false, code: "too_deep", params: { max: 100 } });
    expect(await convertHtmlPage(page(Array.from({ length: 25 }, (_, i) => `<section><h2>Part number ${i}</h2></section>`).join("")))).toEqual({ ok: false, code: "too_many_sections", params: { max: 20 } });
    expect(await convertHtmlPage(page("<h1>Hello there</h1>", `<style>${".a{color:red}".repeat(30_000)}</style>`))).toEqual({ ok: false, code: "too_complex" });
  });

  it("cuts a section in two when its CSS is too big", async () => {
    const rule = (i: number) => `.p${i} { background: linear-gradient(90deg, rgb(${i % 255} 0 0), rgb(0 ${i % 255} 0)); padding: ${i}px; border: 1px solid #${(i + 4096).toString(16).slice(-3)}; }`;
    const rows = Array.from({ length: 400 }, (_, i) => `<p class="p${i}">Row ${i}</p>`).join("");
    const result = await convert(page(`<section>${rows}</section>`, `<style>${Array.from({ length: 400 }, (_, i) => rule(i)).join("\n")}</style>`));
    expect(result.sections.length).toBeGreaterThan(1);
    expect(result.sections.flatMap((s) => s.issues)).toEqual([]);
    expect(htmlText(draw(result.sections, "en").map((d) => d.html).join(""))).toContain("Row 399");
  });

  const big = (unit: (i: number) => string, size = 505_000) => {
    let out = "";
    for (let i = 0; out.length < size; i++) out += unit(i);
    return out;
  };
  const HOSTILE: Record<string, string> = {
    "a real page with 500 KB of words": page(Array.from({ length: 15 }, (_, i) => `<section class="py-${i} bg-gray-${i}00"><h2 class="text-xl">Part ${i}</h2>${`<p class="mt-4 text-gray-600 md:w-1/2">${"words and more words ".repeat(50)}</p>`.repeat(30)}</section>`).join(""), '<script src="https://cdn.tailwindcss.com"></script>'),
    "5,000 elements and 4,000 utilities": page(`<section>${big((i) => `<p class="p-[${i}px] hover:bg-[#${(i + 4096).toString(16).slice(-3)}] md:w-[${i}%]">t${i}</p>`, 270_000).split("</p>").slice(0, 4000).join("</p>")}</p></section>`, '<script src="https://cdn.tailwindcss.com"></script>'),
    "11,000 rules over 4,000 elements": page(`<section>${"<p class='a b c'>x</p>".repeat(4000)}</section>`, `<style>${big((i) => `.a .b${i % 9}, .c{opacity:0}`, 280_000).slice(0, 279_000)}</style>`),
    "unclosed url( and brackets": page("<h1 class='a' style='background:url(url(url('>Hi everyone here</h1>", `<style>.a{background:${"url(".repeat(120_000)}}</style>`),
    "selector towers": page("<h1 class='a'>Hi everyone here</h1>", `<style>${big(() => ":not(".repeat(60) + ".a{color:red}")}</style>`),
    "nested parents that multiply": page("<h1 class='a'>Hi everyone here</h1>", `<style>${".a,.b{& &,& + &{".repeat(18)}color:red${"}}".repeat(18)}</style>`),
    "braces 100,000 deep": page("<h1>Hi everyone here</h1>", `<style>${"a{".repeat(200_000)}</style>`),
    "one 500 KB word in a script": page("<h1>Hi everyone here</h1>", `<script>${"a".repeat(250_000)} ${"x.classList.".repeat(20_000)}</script>`),
    "click handlers without end": page("<button id='b'>Go somewhere</button><h1>Hi everyone here</h1>", `<script>${big(() => "b.addEventListener('click',()=>{", 400_000)}</script>`),
    "a config of 100,000 brackets": page("<h1 class='p-4'>Hi everyone here</h1>", `<script src="https://cdn.tailwindcss.com"></script><script>tailwind.config = {a:${"[".repeat(400_000)}</script>`),
    "variant towers": page(`<h1 class="${big((i) => `[&_&]:[&_&]:[&_&]:[&_&]:[&_&]:p-${i} `, 400_000)}">Hi everyone here</h1>`, '<script src="https://cdn.tailwindcss.com"></script>'),
    "apply towers": page("<h1 class='u20'>Hi everyone here</h1>", `<style type="text/tailwindcss">@utility u0{@apply p-4 m-4}${Array.from({ length: 25 }, (_, i) => `@utility u${i + 1}{@apply u${i} u${i}}`).join("")}</style>`),
    "spaces": page(`<h1>Hi everyone here</h1><p>${" ".repeat(400_000)}x</p>`),
    "comments never closed": `<!--${"<!--".repeat(120_000)}`,
    "fences": "```\n".repeat(120_000),
    "braces in text": page(`<p>${"{{".repeat(100_000)}</p><h1>Hi everyone here</h1>`),
  };
  for (const [name, html] of Object.entries(HOSTILE)) {
    it(`stays fast on ${name}`, async () => {
      const start = performance.now();
      const result = await convertHtmlPage(html);
      const ms = performance.now() - start;
      if (process.env.IMPORT_TIMINGS) console.log(`${String(Math.round(ms)).padStart(6)} ms  ${Math.round(html.length / 1024)} KB  ${result.ok ? `${result.sections.length} sections, issues ${result.sections.flatMap((s) => s.issues.map((i) => i.code)).join(",") || "none"}` : result.code}  ${name}`);
      // About 1 s at worst on a laptop; the rest is for busy CI machines.
      expect(ms).toBeLessThan(6000);
    }, 30_000);
  }
});
