/**
 * The order help (tracking) and cart kit sections of the Liquid library
 * (F-146f): every `select` option draws its own class in both directions, an
 * empty section draws nothing, no order or cart data is read, links go only to
 * the store's own WhatsApp, phone and pages, and nothing runs a script.
 */
import { describe, expect, it } from "vitest";
import { MAX_CODE_CSS_BYTES } from "../../../code/code-node";
import { drawCode, storeContext } from "../../../code/from-tree/store.test-lib";
import { splitSectionFile } from "../../../code/section-file";
import { composeSection, kitSections, type KitBlock, type KitSection } from "../index";
import { CART_ENTRIES } from "../library/entries/cart";
import { TRACKING_ENTRIES } from "../library/entries/tracking";
import { cart } from "./cart";
import { orderHelp } from "./order-help";

const place = kitSections("t");

/** Every string value in a preset (keys like `button_2` left out). */
const strings = (value: unknown): string[] =>
  typeof value === "string" ? [value] : value && typeof value === "object" ? Object.values(value).flatMap(strings) : [];

function draw(section: KitSection, locale: "ar" | "en", settings: Record<string, unknown> = {}, blocks: KitBlock[] = [], empty = false, store: "full" | "bare" = "bare") {
  const node = place("x", section, settings, blocks).componentTree![0]!.children[0]!;
  return drawCode(node.props as never, storeContext(locale, store), empty);
}

const optionsOf = (section: KitSection, id: string): string[] => {
  const def = (section.schema.settings as { id?: string; type: string; options?: { value: string }[] }[]).find((d) => d.id === id)!;
  expect(def.type, id).toBe("select");
  return def.options!.map((o) => o.value);
};

const OH_HEAD = { eyebrow: "Help", heading: "Where is my order?", line: "A line.", button: "See my orders", link: "/profile/orders", button_2: "Ask on WhatsApp", message: "Where is my order?", items_title: "Our windows", note: "A note.", form: "returns" };
const OH_ITEMS: KitBlock[] = [
  { type: "item", settings: { icon: "check", title: "Confirmed", text: "We confirm.", message: "Late order" } },
  { type: "item", settings: { icon: "truck", title: "On the way", text: "With the courier." } },
  { type: "item", settings: { icon: "nope", title: "Delivered" } },
];

/** A form id as a bound setting holds it (the test store's form; a kind such as `feedback`, or a form the store lacks, counts as empty). */
const FORM_ID = "form-1";

const CT_HEAD = { eyebrow: "Extras", heading: "Goes well with it", line: "Small extras.", button: "View all", link: "/products", items: { source: "best-sellers", limit: 4 }, categories: { source: "top", limit: 6 } };

const SELECTS: [string, () => KitSection, string, string, Record<string, unknown>, KitBlock[]][] = [
  ["order-help", orderHelp, "layout", "oh--", OH_HEAD, OH_ITEMS],
  ["order-help", orderHelp, "tone", "oh--tone-", OH_HEAD, OH_ITEMS],
  ["cart", cart, "layout", "ct--", CT_HEAD, []],
  ["cart", cart, "tone", "ct--tone-", CT_HEAD, []],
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
    }
  });
});

const cleared = (section: KitSection): Record<string, unknown> =>
  Object.fromEntries(
    (section.schema.settings as { id?: string; type: string }[])
      .filter((d) => d.id && ["text", "textarea", "url", "image_picker", "form"].includes(d.type))
      .map((d) => [d.id!, ""]),
  );

describe.each([["order-help", orderHelp, "oh"], ["cart", cart, "ct"]] as const)("%s", (_name, make, pre) => {
  it("composes within the limits", () => {
    // The section's own code: the shared style settings (section-style.ts) are capped once in section-style.test.ts.
    const file = composeSection(make(), { sectionStyle: false });
    expect(Buffer.byteLength(file, "utf8") / 1024).toBeLessThan(40);
    expect(Buffer.byteLength(splitSectionFile(file).css, "utf8")).toBeLessThan(MAX_CODE_CSS_BYTES * 0.75);
  });

  it.each(["ar", "en"] as const)("draws nothing with every setting cleared, no blocks and an empty store, in %s", (locale) => {
    for (const layout of optionsOf(make(), "layout")) {
      expect(draw(make(), locale, { ...cleared(make()), layout }, [], true).html.trim(), layout).toBe("");
    }
  });

  it("uses logical properties only, and no capitals or letter-spacing", () => {
    const css = make().css;
    expect(css).not.toMatch(/(?<![\w-])(margin|padding)-(left|right)|(?<![\w-])(left|right):|text-align:\s*(left|right)|(?<![\w-])float:|(?<![\w-])width:|(?<![\w-])height:/);
    expect(css.replace(new RegExp(`^[\\s\\S]*?\\.${pre} \\{`), "")).not.toMatch(/text-transform|letter-spacing/);
  });

  it("honours reduced motion or has none", () => {
    const css = make().css.replace(new RegExp(`^[\\s\\S]*?\\.${pre} \\{`), "");
    if (/transition|transform|animation/.test(css)) expect(css).toContain("prefers-reduced-motion");
  });

  it("reads no order or cart and runs no script", () => {
    const { markup } = make();
    expect(markup).not.toMatch(/\b(order|orders|cart|checkout)\.[a-z_]+/);
    expect(markup).not.toMatch(/<script|\son[a-z]+=|javascript:/i);
    expect(markup).not.toMatch(/wa\.me|tel:\+?\d/);
  });
});

describe("order-help", () => {
  it("links to the store's own WhatsApp with the typed message, and its orders page", () => {
    const html = draw(orderHelp(), "en", { ...OH_HEAD, layout: "ask" }, [], false, "full").html;
    expect(html).toMatch(/href="https:\/\/wa\.me\/[^"]*text=Where/);
    expect(html).toMatch(/href="(\/en)?\/profile\/orders"/);
    expect(html).toContain('data-setting="button_2"');
    const bare = draw(orderHelp(), "en", { ...OH_HEAD, layout: "ask" }).html;
    expect(bare).not.toMatch(/wa\.me/);
    expect(bare).toMatch(/href="(\/en)?\/profile\/orders"/);
  });

  it("problem rows open WhatsApp with each row's message, and are skipped with nowhere to go", () => {
    const html = draw(orderHelp(), "en", { ...OH_HEAD, layout: "problems" }, OH_ITEMS, false, "full").html;
    expect(html.match(/class="oh__row"/g)).toHaveLength(3);
    expect(html).toMatch(/text=Late\+order|text=Late%20order/);
    expect(html).toContain('data-setting="item-1.title"');
    expect(draw(orderHelp(), "en", { ...OH_HEAD, layout: "problems" }, OH_ITEMS, true).html.trim()).toBe("");
  });

  it("numbers the stages and returns steps, skips an item with no title, and draws no returns steps with no way to send them", () => {
    const blocks = [...OH_ITEMS, { type: "item", settings: { title: "" } }];
    const stages = draw(orderHelp(), "en", { ...OH_HEAD, layout: "stages" }, blocks).html;
    expect(stages.match(/class="oh__item"/g)).toHaveLength(3);
    expect(stages.match(/class="oh__rule"/g)).toHaveLength(2);
    const returns = draw(orderHelp(), "en", { ...OH_HEAD, layout: "returns" }, blocks, false, "full").html;
    expect(returns).toContain("oh__btn--wa");
    expect(draw(orderHelp(), "en", { ...OH_HEAD, layout: "returns" }, blocks).html.trim()).toBe("");
    expect(returns.match(/class="oh__num"/g)).toHaveLength(3);
  });

  it("rate shows the form, or the WhatsApp button without one", () => {
    const withForm = draw(orderHelp(), "en", { ...OH_HEAD, layout: "rate", form: FORM_ID }, [], false, "full").html;
    expect(withForm).not.toContain("oh__btn--wa");
    const noForm = draw(orderHelp(), "en", { ...OH_HEAD, layout: "rate", form: "" }, [], false, "full").html;
    expect(noForm).toContain("oh__btn--wa");
    expect(draw(orderHelp(), "en", { ...OH_HEAD, layout: "rate", form: "" }, [], true).html.trim()).toBe("");
  });

  it("no tracking preset states a time, a period or a free service", () => {
    for (const entry of TRACKING_ENTRIES) {
      const text = strings([entry.settings, entry.blocks]).join(" ");
      expect(text, entry.id).not.toMatch(/\d|[٠-٩]|free|مجان|ساع|يوم|أيام|hours?|days?/i);
    }
  });
});

describe("cart", () => {
  it("extras draws the store's products with the add-to-cart action and nothing with no products", () => {
    const html = draw(cart(), "en", { ...CT_HEAD, layout: "extras" }).html;
    expect(html).toMatch(/class="ct__card/);
    expect(html).toContain('data-tl-action="add-to-cart"');
    expect(draw(cart(), "en", { ...CT_HEAD, layout: "extras" }, [], true).html.trim()).toBe("");
  });

  it("empty draws the categories as chips and the shop button", () => {
    const html = draw(cart(), "ar", { ...CT_HEAD, layout: "empty" }).html;
    expect(html).toContain('class="ct__chip"');
    expect(html).toContain('data-setting="button"');
    expect(html).not.toContain("ct__card");
  });

  it("no cart preset offers a discount, a code or free delivery", () => {
    for (const entry of CART_ENTRIES) {
      const text = strings(entry.settings).join(" ");
      expect(text, entry.id).not.toMatch(/%|٪|free|مجان|خصم|discount|code|كود|كوبون|coupon/i);
    }
  });
});
