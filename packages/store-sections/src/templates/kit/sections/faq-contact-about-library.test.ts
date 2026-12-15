/**
 * The FAQ, contact and about kit sections of the Liquid library (F-146f):
 * every `select` option draws its own class in both directions, an empty
 * section draws nothing, the FAQ opens with no script, contact details come
 * only from the store, and the about section shows no person.
 */
import { describe, expect, it } from "vitest";
import { MAX_CODE_CSS_BYTES } from "../../../code/code-node";
import { drawCode, storeContext } from "../../../code/from-tree/store.test-lib";
import { splitSectionFile } from "../../../code/section-file";
import { composeSection, kitSections, type KitBlock, type KitSection } from "../index";
import { about } from "./about";
import { contact } from "./contact";
import { faq } from "./faq";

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

const FAQ_HEAD = { eyebrow: "FAQ", heading: "Questions", line: "A line.", button: "Contact us", link: "/contact", whatsapp_label: "WhatsApp", phone_label: "Call", help_heading: "Still asking?", help_line: "Write to us.", search_label: "Search", image: "https://cdn.example.com/a.jpg", image_alt: "A photo" };
const QUESTIONS: KitBlock[] = [
  { type: "group", settings: { title: "Orders" } },
  { type: "question", settings: { question: "How do I order?", answer: "Add it to the cart.\nThen check out." } },
  { type: "question", settings: { question: "No answer", answer: "" } },
  { type: "group", settings: { title: "Delivery" } },
  { type: "question", settings: { question: "How much?", answer: "Shown at checkout." } },
];

const CN_HEAD = { eyebrow: "Contact", heading: "Write to us", line: "A line.", button: "WhatsApp us", button_2: "Call us", address: "1 Main St", map_link: "https://maps.example.com/x", hours: "Daily", image: "https://cdn.example.com/a.jpg", image_alt: "Store" };
const ITEMS: KitBlock[] = [
  { type: "item", settings: { title: "A product question", line: "Ask us.", contact: "whatsapp" } },
  { type: "item", settings: { title: "Call", line: "Talk.", contact: "phone" } },
  { type: "item", settings: { title: "Other", line: "Write.", contact: "link", link: "/contact" } },
];

const AU_HEAD = { eyebrow: "Our story", heading: "We started small", text: "First.\nSecond.", quote: "Thank you.", signature: "", button: "Shop", link: "/products", image: "https://cdn.example.com/a.jpg", image_alt: "Store" };
const AU_BLOCKS: KitBlock[] = [
  { type: "item", settings: { title: "Chosen", text: "With care." } },
  { type: "item", settings: { title: "Clear", text: "Prices." } },
  { type: "photo", settings: { image: "https://cdn.example.com/b.jpg", alt: "Packing" } },
];

const SELECTS: [string, () => KitSection, string, string, Record<string, unknown>, KitBlock[]][] = [
  ["faq", faq, "layout", "fa--", FAQ_HEAD, QUESTIONS],
  ["contact", contact, "layout", "cn--", CN_HEAD, ITEMS],
  ["about", about, "layout", "au--", AU_HEAD, AU_BLOCKS],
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

const ALL: [string, () => KitSection, KitBlock[]][] = [
  ["faq", faq, QUESTIONS],
  ["contact", contact, ITEMS],
  ["about", about, AU_BLOCKS],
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

  it.each(["ar", "en"] as const)("draws nothing with every setting cleared and no blocks, in %s", (locale) => {
    for (const layout of optionsOf(make(), "layout")) {
      expect(draw(make(), locale, { ...cleared(make()), layout }, [], true).html.trim(), layout).toBe("");
    }
  });

  it("uses logical properties only, and no capitals or letter-spacing", () => {
    const css = make().css;
    expect(css).not.toMatch(/(?<![\w-])(margin|padding)-(left|right)|(?<![\w-])(left|right):|text-align:\s*(left|right)|(?<![\w-])float:|(?<![\w-])width:|(?<![\w-])height:/);
    expect(css.replace(/^[\s\S]*?\.(fa|cn|au) \{/, "")).not.toMatch(/text-transform|letter-spacing/);
  });

  it("honours reduced motion or has none", () => {
    const css = make().css.replace(/^[\s\S]*?\.(fa|cn|au) \{/, "");
    if (/transition|transform|animation/.test(css)) expect(css).toContain("prefers-reduced-motion");
  });
});

describe("faq", () => {
  it("opens with native details, skips a question with no answer and opens only the first", () => {
    const html = draw(faq(), "en", FAQ_HEAD, QUESTIONS).html;
    expect(html.match(/<details/g)).toHaveLength(2);
    expect(html.match(/<details[^>]*\sopen/g)).toHaveLength(1);
    expect(html).not.toContain("No answer");
    expect(html).toContain('data-setting="question-1.question"');
    expect(html).toMatch(/<p>Add it to the cart\.<\/p><p>Then check out\.<\/p>/);
    expect(draw(faq(), "en", { ...FAQ_HEAD, open_first: false }, QUESTIONS).html).not.toMatch(/<details[^>]*\sopen/);
  });

  it("draws nothing with a heading but no answered question", () => {
    expect(draw(faq(), "en", FAQ_HEAD, [QUESTIONS[0]!, QUESTIONS[2]!], true).html.trim()).toBe("");
  });

  it("groups questions under their group titles, with a side list in grouped", () => {
    const html = draw(faq(), "en", { ...FAQ_HEAD, layout: "grouped" }, QUESTIONS).html;
    expect(html.match(/class="fa__group"/g)).toHaveLength(2);
    expect(html).toContain('data-setting="group-1.title"');
    expect(html).toMatch(/<nav class="fa__nav"[\s\S]*Orders[\s\S]*Delivery/);
    expect(draw(faq(), "en", { ...FAQ_HEAD, layout: "list" }, QUESTIONS).html).not.toContain("fa__group");
  });

  it("shows answers as cards and chat bubbles with no accordion", () => {
    for (const layout of ["cards", "chat"]) {
      const html = draw(faq(), "en", { ...FAQ_HEAD, layout }, QUESTIONS).html;
      expect(html, layout).not.toContain("<details");
      expect(html, layout).toContain("Shown at checkout.");
    }
  });

  it("links help buttons only to the store's own WhatsApp and phone", () => {
    const full = draw(faq(), "en", { ...FAQ_HEAD, layout: "panel" }, QUESTIONS, false, "full").html;
    expect(full).toMatch(/href="https:\/\/wa\.me\//);
    expect(full).toMatch(/href="tel:/);
    const bare = draw(faq(), "en", { ...FAQ_HEAD, layout: "panel" }, QUESTIONS).html;
    expect(bare).not.toMatch(/wa\.me|tel:/);
    expect(faq().markup).not.toMatch(/wa\.me|tel:\+?\d/);
  });

  it("leads the help centre search to the store's search route", () => {
    expect(draw(faq(), "en", { ...FAQ_HEAD, layout: "help" }, QUESTIONS).html).toMatch(/class="fa__search" href="\/[^"]+"/);
  });
});

describe("contact", () => {
  it("shows the store's own details and skips what the store has not set", () => {
    const full = draw(contact(), "en", CN_HEAD, ITEMS, false, "full").html;
    expect(full).toMatch(/href="https:\/\/wa\.me\//);
    expect(full).toMatch(/href="tel:/);
    expect(full).toMatch(/href="mailto:/);
    expect(full).toContain('href="https://maps.example.com/x"');
    expect(full).toContain('data-setting="address"');
    const bare = draw(contact(), "en", CN_HEAD, ITEMS).html;
    expect(bare).not.toMatch(/wa\.me|tel:|mailto:/);
    expect(bare.match(/class="cn__ch /g)).toHaveLength(2);
    expect(contact().markup).not.toMatch(/wa\.me|tel:\+?\d|mailto:\w/);
  });

  it("draws the store's form only when set, and the details instead of a missing form", () => {
    const withForm = draw(contact(), "en", { ...CN_HEAD, layout: "form", form: "form-1" }, ITEMS).html;
    expect(withForm).toContain("cn--has-form");
    expect(withForm).not.toContain("cn__channels");
    const noForm = draw(contact(), "en", { ...CN_HEAD, layout: "form" }, ITEMS).html;
    expect(noForm).not.toContain("cn__form");
    expect(noForm).toContain("cn__channels");
    expect(draw(contact(), "en", { ...CN_HEAD, layout: "strip", form: "form-1" }, ITEMS).html).not.toContain("cn__form");
  });

  it("routes options to the store's contacts and skips those with nowhere to go", () => {
    const full = draw(contact(), "en", { ...CN_HEAD, layout: "router" }, ITEMS, false, "full").html;
    expect(full.match(/class="cn__option"/g)).toHaveLength(3);
    expect(full).toContain('data-setting="item-1.title"');
    const bare = draw(contact(), "en", { ...CN_HEAD, layout: "router" }, ITEMS).html;
    expect(bare.match(/class="cn__option"/g)).toHaveLength(1);
    expect(draw(contact(), "en", { ...CN_HEAD, layout: "router" }, ITEMS.slice(0, 2), true).html.trim()).toBe("");
  });

  it("shows the WhatsApp button only when the store has WhatsApp", () => {
    expect(draw(contact(), "en", { ...CN_HEAD, layout: "whatsapp" }, [], false, "full").html).toMatch(/class="button cn__btn cn__btn--wa" href="https:\/\/wa\.me\//);
    expect(draw(contact(), "en", { ...CN_HEAD, layout: "whatsapp" }).html).not.toContain("cn__btn--wa");
  });
});

describe("about", () => {
  it("draws values numbered and cards with a first letter, never a portrait", () => {
    const values = draw(about(), "en", { ...AU_HEAD, layout: "values" }, AU_BLOCKS).html;
    expect(values.match(/class="au__value"/g)).toHaveLength(2);
    expect(values).toContain('data-setting="item-2.text"');
    const cards = draw(about(), "en", { ...AU_HEAD, layout: "cards" }, AU_BLOCKS).html;
    expect(cards).toMatch(/class="au__initial" aria-hidden="true">C</);
    expect(cards).not.toContain("<img");
  });

  it("signs the note with the store name when the signature is empty", () => {
    const html = draw(about(), "en", { ...AU_HEAD, layout: "quote" }, [], false, "full").html;
    expect(html).toContain('<span class="au__sign">Glow');
    expect(draw(about(), "en", { ...AU_HEAD, layout: "quote", signature: "The team" }).html).toContain('data-setting="signature">The team');
  });

  it("draws the scene photos from photo blocks", () => {
    const html = draw(about(), "en", { ...AU_HEAD, layout: "scenes" }, AU_BLOCKS).html;
    expect(html).toContain('data-setting="photo-1.image"');
    expect(html.match(/<img/g)).toHaveLength(2);
  });
});
