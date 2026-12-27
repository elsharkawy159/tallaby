/**
 * The bundles, product finder and payment kit sections of the Liquid library
 * (F-146f): every `select` option draws its own class, an empty section draws
 * nothing, products and prices are the store's own (a bundle's saving comes
 * from its product's old price, never typed), finder answers are plain links,
 * comparison rows read product data, and payment methods are the checkout's.
 */
import { describe, expect, it } from "vitest";
import { MAX_CODE_CSS_BYTES } from "../../../code/code-node";
import { drawCode, storeContext } from "../../../code/from-tree/store.test-lib";
import { splitSectionFile } from "../../../code/section-file";
import { composeSection, kitSections, type KitBlock, type KitSection } from "../index";
import { bundle } from "./bundle";
import { bundleSets } from "./bundle-sets";
import { compare } from "./compare";
import { finder } from "./finder";
import { paymentInfo } from "./payment-info";
import { paymentMethods } from "./payment-methods";

const place = kitSections("t");

function draw(section: KitSection, locale: "ar" | "en", settings: Record<string, unknown> = {}, blocks: KitBlock[] = [], empty = false, store: "full" | "bare" = "bare") {
  const node = place("x", section, settings, blocks).componentTree![0]!.children[0]!;
  return drawCode(node.props as never, storeContext(locale, store), empty);
}

const optionsOf = (section: KitSection, id: string): string[] => {
  const def = (section.schema.settings as { id?: string; type: string; options?: { value: string }[] }[]).find((d) => d.id === id)!;
  expect(def.type, id).toBe("select");
  return def.options!.map((o) => o.value);
};

const PIECES = { source: "newest", limit: 3 };
const BD_HEAD = { eyebrow: "Bundle", heading: "Get them together", line: "A line.", items: PIECES, link_text: "Shop the pieces", link: "/products" };

const SETS: KitBlock[] = [
  { type: "set", settings: { title: "Starter set", line: "Three pieces.", items: PIECES, link: "/products" } },
  { type: "set", settings: { title: "Gift set", items: { source: "newest", limit: 2, offset: 3 } } },
];
const BS_HEAD = { eyebrow: "Bundles", heading: "Ready bundles", line: "A line.", button_all: "All products", link: "/products", card_heading: "Your set", card_line: "Add a piece from each group." };

const ANSWERS: KitBlock[] = [
  { type: "question", settings: { title: "What are you looking for?" } },
  { type: "answer", settings: { title: "New in", line: "Latest", link: "/products?sort=newest", icon: "sparkle", image: "https://cdn.example.com/a.jpg", image_alt: "New" } },
  { type: "answer", settings: { title: "Lowest price", link: "/products?sort=price-low", icon: "nope" } },
  { type: "answer", settings: { title: "", line: "No title", link: "/products" } },
];
const FD_HEAD = { eyebrow: "Help me choose", heading: "Where to start?", line: "A line.", or_label: "or", items: { source: "best-sellers", limit: 4 }, items_heading: "Popular" };

const ROWS: KitBlock[] = [
  { type: "row", settings: { kind: "price", label: "Price" } },
  { type: "row", settings: { kind: "brand", label: "Brand" } },
  { type: "row", settings: { kind: "stock", label: "Availability" } },
  { type: "row", settings: { kind: "custom", label: "Warranty", v1: "Two years", v3: "One year" } },
];
const CP_HEAD = { eyebrow: "Compare", heading: "Compare products", line: "A line.", button: "All products", link: "/products", items: { source: "newest", limit: 3 }, vs_label: "vs", pick_label: "Our pick", in_stock: "In stock", sold: "Sold out" };

const NOTES: KitBlock[] = [
  { type: "note", settings: { method: "cash_on_delivery", line: "Pay when it arrives." } },
  { type: "note", settings: { method: "vodafone_cash", line: "Not offered by this store." } },
];
const PM_HEAD = { eyebrow: "Payment", heading: "Ways to pay", line: "A line." };

const ITEMS: KitBlock[] = [
  { type: "item", settings: { title: "Order", value: "1", line: "Choose cash on delivery." } },
  { type: "item", settings: { title: "Pay", line: "When it arrives." } },
];
const PI_HEAD = { eyebrow: "Payment", heading: "Pay on delivery", line: "A line.", note: "Your note.", button: "Contact us", link: "/contact" };

const SELECTS: [string, () => KitSection, string, string, Record<string, unknown>, KitBlock[]][] = [
  ["bundle", bundle, "layout", "bd--", BD_HEAD, []],
  ["bundle", bundle, "tone", "bd--tone-", BD_HEAD, []],
  ["bundle-sets", bundleSets, "layout", "bs--", BS_HEAD, SETS],
  ["bundle-sets", bundleSets, "tone", "bs--tone-", BS_HEAD, SETS],
  ["finder", finder, "layout", "fd--", FD_HEAD, ANSWERS],
  ["finder", finder, "tone", "fd--tone-", FD_HEAD, ANSWERS],
  ["finder", finder, "align", "fd--align-", FD_HEAD, ANSWERS],
  ["compare", compare, "layout", "cp--", CP_HEAD, ROWS],
  ["compare", compare, "tone", "cp--tone-", CP_HEAD, ROWS],
  ["payment-methods", paymentMethods, "layout", "pm--", PM_HEAD, NOTES],
  ["payment-methods", paymentMethods, "align", "pm--align-", PM_HEAD, NOTES],
  ["payment-info", paymentInfo, "layout", "pi--", PI_HEAD, ITEMS],
  ["payment-info", paymentInfo, "tone", "pi--tone-", PI_HEAD, ITEMS],
];

describe.each(SELECTS)("%s %s", (_name, make, id, prefix, settings, blocks) => {
  it.each(["ar", "en"] as const)("draws a class for every option in %s", (locale) => {
    for (const value of optionsOf(make(), id)) {
      const { html, cssIssues } = draw(make(), locale, { ...settings, [id]: value }, blocks, false, "full");
      expect(html, `${id}=${value}`).toContain(`${prefix}${value}`);
      expect(html, `${id}=${value}`).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
      expect(cssIssues, `${id}=${value}`).toEqual([]);
      expect(html).not.toMatch(/<script/i);
      expect(html).not.toMatch(/<img[^>]*src=""/);
      expect(html).not.toMatch(/<a [^>]*href=""/);
      expect(html).not.toMatch(/<h[123][^>]*>\s*<\/h[123]>/);
      // A captured string would print as escaped markup.
      expect(html).not.toMatch(/&lt;(span|s|svg)\b/);
    }
  });
});

const ALL: [string, () => KitSection][] = [
  ["bundle", bundle], ["bundle-sets", bundleSets], ["finder", finder], ["compare", compare], ["payment-methods", paymentMethods], ["payment-info", paymentInfo],
];

const cleared = (section: KitSection): Record<string, unknown> =>
  Object.fromEntries(
    (section.schema.settings as { id?: string; type: string }[])
      .filter((d) => d.id && ["text", "textarea", "url", "image_picker", "form"].includes(d.type))
      .map((d) => [d.id!, ""]),
  );

describe.each(ALL)("%s", (_name, make) => {
  it("composes within the limits", () => {
    // The section's own code: the shared style settings (section-style.ts) are capped once in section-style.test.ts.
    const file = composeSection(make(), { sectionStyle: false });
    expect(Buffer.byteLength(file, "utf8") / 1024).toBeLessThan(40);
    expect(Buffer.byteLength(splitSectionFile(file).css, "utf8")).toBeLessThan(MAX_CODE_CSS_BYTES * 0.75);
  });

  it.each(["ar", "en"] as const)("draws nothing with every setting cleared, no blocks and an empty store, in %s", (locale) => {
    expect(draw(make(), locale, cleared(make()), [], true).html.trim()).toBe("");
  });

  it("uses logical properties only, and no capitals or letter-spacing", () => {
    const css = make().css;
    expect(css).not.toMatch(/(?<![\w-])(margin|padding)-(left|right)|(?<![\w-])(left|right):|text-align:\s*(left|right)|(?<![\w-])float:|(?<![\w-])width:|(?<![\w-])height:/);
    expect(css.replace(/^[\s\S]*?\.(bd|bs|fd|cp|pm|pi) \{/, "")).not.toMatch(/text-transform|letter-spacing/);
  });

  it("honours reduced motion or has none", () => {
    const css = make().css.replace(/^[\s\S]*?\.(bd|bs|fd|cp|pm|pi) \{/, "");
    if (/transition|transform|animation/.test(css)) expect(css).toContain("prefers-reduced-motion");
  });
});

describe("bundle", () => {
  it("without a bundle product: each piece has its own add-to-cart, and the card shows the pieces' total", () => {
    const html = draw(bundle(), "en", { ...BD_HEAD, total_label: "The pieces add up to" }).html;
    expect(html.match(/class="bd__piece"/g)).toHaveLength(3);
    expect(html.match(/data-tl-action="add-to-cart"/g)!.length).toBeGreaterThan(0);
    expect(html).toContain('data-setting="total_label"');
    expect(html).not.toContain("bd__save");
  });

  it("with a bundle product: its own price and old price, the saving worked out from them, one add-to-cart for it", () => {
    // item-1 is on sale: 75 instead of 100.
    const html = draw(bundle(), "en", { ...BD_HEAD, bundle: "item-1", bundle_label: "The full bundle", save_label: "You save", button: "Add the bundle" }).html;
    expect(html).toMatch(/class="bd__deal-price">75 EGP ?<s>100 EGP<\/s>/);
    expect(html).toMatch(/data-setting="save_label">You save<\/span> <span>25 EGP<\/span>/);
    expect(html.match(/data-tl-action="add-to-cart"/g)).toHaveLength(1);
    expect(html).toContain('data-tl-product="item-1" data-setting="button"');
    // A bundle product with no old price shows no saving.
    expect(draw(bundle(), "en", { ...BD_HEAD, bundle: "item-2", save_label: "You save" }).html).not.toContain("bd__save");
  });

  it.each(optionsOf(bundle(), "layout"))("stops the keyboard once a piece, on its name and not on its photo (%s)", (layout) => {
    const links = draw(bundle(), "en", { ...BD_HEAD, layout }).html.match(/<a\b[^>]*>/g) ?? [];
    const photos = links.filter((link) => link.includes('class="bd__photo"'));
    // The dark band names its pieces and shows no photo.
    expect(photos.length > 0).toBe(layout !== "band");
    for (const link of links) expect(link.includes(' tabindex="-1"'), link).toBe(photos.includes(link));
  });

  it("types no price, saving or offer of its own", () => {
    expect(bundle().markup).not.toMatch(/\d+\s*%|EGP|ج\.م/);
    expect(bundleSets().markup).not.toMatch(/\d+\s*%|EGP|ج\.م/);
  });

  it("draws nothing for a store with no products, even with a heading", () => {
    expect(draw(bundle(), "en", BD_HEAD, [], true).html.trim()).toBe("");
    expect(draw(bundleSets(), "en", BS_HEAD, SETS, true).html.trim()).toBe("");
  });
});

describe("bundle sets", () => {
  it("counts each set's pieces and marks its texts with the block id", () => {
    const html = draw(bundleSets(), "en", { ...BS_HEAD, pieces: "Pieces:" }, SETS).html;
    expect(html.match(/class="bs__item bs__row"/g)).toHaveLength(2);
    expect(html).toContain('data-setting="set-1.title"');
    expect(html).toContain('data-setting="set-1.line"');
    expect(html).toMatch(/data-setting="pieces">Pieces:<\/span> 3/);
  });

  it("links the tabs to each set's pane, and gives the groups' pieces their own buttons", () => {
    const tabs = draw(bundleSets(), "en", { ...BS_HEAD, layout: "tabs" }, SETS).html;
    expect(tabs).toMatch(/class="bs__tab" href="#bs-set-1"/);
    expect(tabs.match(/class="bs__pane"/g)).toHaveLength(2);
    const groups = draw(bundleSets(), "en", { ...BS_HEAD, layout: "groups" }, SETS).html;
    expect(groups).toContain("data-tl-action=\"add-to-cart\"");
    expect(groups).toContain('data-setting="card_line"');
  });
});

describe("finder", () => {
  it("draws only answers with a title, grouped under their question", () => {
    const html = draw(finder(), "en", { ...FD_HEAD, layout: "quiz" }, ANSWERS).html;
    expect(html.match(/class="fd__answer"/g)).toHaveLength(2);
    expect(html).toContain('href="/en/products?sort=newest"');
    expect(html).toContain('data-setting="question-1.title"');
    expect(html).not.toContain("No title");
    expect(finder().markup).not.toMatch(/data-tl-action/);
  });

  it("draws the store's products under the answers, and nothing without an answer", () => {
    expect(draw(finder(), "en", FD_HEAD, ANSWERS).html).toContain('class="fd__product"');
    expect(draw(finder(), "en", FD_HEAD, ANSWERS.slice(3)).html.trim()).toBe("");
  });

  it("puts the word between the two photo choices", () => {
    const html = draw(finder(), "en", { ...FD_HEAD, layout: "pair" }, ANSWERS).html;
    expect(html).toContain('data-setting="or_label"');
    expect(html).toContain('data-setting="answer-1.image"');
  });
});

describe("compare", () => {
  it("reads each row from the products, and shows typed values only where written", () => {
    const html = draw(compare(), "en", CP_HEAD, ROWS).html;
    // The sample products have no brand: that row is left out.
    expect(html.match(/<th class="cp__label"/g)).toHaveLength(3);
    expect(html).not.toContain(">Brand<");
    expect(html).toContain('data-setting="row-4.v1">Two years');
    expect(html).toContain('data-setting="row-4.v3">One year');
    expect(html).toContain('data-setting="in_stock"');
    expect(html.match(/data-tl-action="add-to-cart"/g)!.length).toBeGreaterThan(0);
  });

  it("leaves out a row no product has a value for", () => {
    const html = draw(compare(), "en", CP_HEAD, [{ type: "row", settings: { kind: "custom", label: "Empty" } }, ...ROWS]).html;
    expect(html).not.toContain("Empty");
  });

  it("needs two products to compare, one for our pick", () => {
    expect(draw(compare(), "en", { ...CP_HEAD, items: { source: "newest", limit: 1 } }, ROWS).html.trim()).toBe("");
    const pick = draw(compare(), "en", { ...CP_HEAD, layout: "pick", items: { source: "newest", limit: 1 } }, ROWS).html;
    expect(pick).toContain('data-setting="pick_label"');
    expect(pick).toContain("cp__reasons");
  });
});

describe("payment methods", () => {
  it("shows only the checkout's methods, and a note only for a method the store offers", () => {
    const html = draw(paymentMethods(), "en", PM_HEAD, NOTES, false, "full").html;
    expect(html.match(/class="pm__item"/g)).toHaveLength(5);
    expect(html).toContain("Cash on delivery");
    expect(html).toContain('data-setting="note-1.line">Pay when it arrives.');
    expect(html).not.toContain("Not offered by this store.");
    expect(draw(paymentMethods(), "en", PM_HEAD, NOTES).html.trim()).toBe("");
  });
});

describe("payment info", () => {
  it("with require cod, draws only while the checkout offers cash on delivery", () => {
    expect(draw(paymentInfo(), "en", { ...PI_HEAD, require: "cod" }, ITEMS, false, "full").html).toContain("pi--steps");
    expect(draw(paymentInfo(), "en", { ...PI_HEAD, require: "cod" }, ITEMS).html.trim()).toBe("");
    expect(draw(paymentInfo(), "en", PI_HEAD, ITEMS).html).toContain('data-setting="item-1.value"');
  });
});
