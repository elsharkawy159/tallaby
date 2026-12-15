/**
 * The testimonials kit sections of the Liquid library (F-146f): every
 * `select` option draws its own class, an empty section draws nothing, the
 * rating summary is worked out from the reviews (never a typed number), a
 * review with nothing to show is skipped, and the chat draws customer and
 * store bubbles.
 */
import { describe, expect, it } from "vitest";
import { MAX_CODE_CSS_BYTES } from "../../../code/code-node";
import { drawCode, storeContext } from "../../../code/from-tree/store.test-lib";
import { splitSectionFile } from "../../../code/section-file";
import { composeSection, kitSections, type KitBlock, type KitSection } from "../index";
import { testimonials } from "./testimonials";
import { testimonialsChat } from "./testimonials-chat";

const place = kitSections("t");
const IMG = "https://cdn.example.com/a.jpg";

function draw(section: KitSection, locale: "ar" | "en", settings: Record<string, unknown> = {}, blocks: KitBlock[] = [], empty = false) {
  const node = place("x", section, settings, blocks).componentTree![0]!.children[0]!;
  return drawCode(node.props as never, storeContext(locale, "bare"), empty);
}

const optionsOf = (section: KitSection, id: string): string[] => {
  const def = (section.schema.settings as { id?: string; type: string; options?: { value: string }[] }[]).find((d) => d.id === id)!;
  expect(def.type, id).toBe("select");
  return def.options!.map((o) => o.value);
};

const review = (quote: string, name: string, rating = 5, extra: Record<string, unknown> = {}): KitBlock => ({
  type: "review",
  settings: { quote, name, place: "Cairo", rating, image: IMG, image_alt: "A bag", product_title: "Everyday bag", link: "/products", ...extra },
});
const REVIEWS = [review("Just like the photos.", "Mariam", 5), review("Easy to order.", "Omar", 4), review("Good quality.", "Nour", 4)];
const HEAD = { heading: "What customers say", eyebrow: "Reviews", line: "A line.", button: "All reviews", link: "/products" };
const messages: KitBlock[] = [
  { type: "message", settings: { from: "customer", name: "Mariam", text: "Lovely, thank you.", time: "10:24" } },
  { type: "message", settings: { from: "store", text: "Glad you like it.", time: "10:26" } },
];

const SELECTS: [string, () => KitSection, string, string, Record<string, unknown>, KitBlock[]][] = [
  ["testimonials", testimonials, "layout", "ts--", HEAD, REVIEWS],
  ["testimonials", testimonials, "card", "ts--card-", HEAD, REVIEWS],
  ["testimonials", testimonials, "media", "ts--m-", HEAD, REVIEWS],
  ["testimonials", testimonials, "summary", "ts--s-", HEAD, REVIEWS],
  ["testimonials", testimonials, "tone", "ts--tone-", HEAD, REVIEWS],
  ["testimonials", testimonials, "align", "ts--align-", HEAD, REVIEWS],
  ["testimonials", testimonials, "others", "ts--others-", { ...HEAD, layout: "quote" }, REVIEWS],
  ["testimonials-chat", testimonialsChat, "panel_side", "tc--side-", HEAD, messages],
  ["testimonials-chat", testimonialsChat, "tone", "tc--tone-", HEAD, messages],
];

describe.each(SELECTS)("%s %s", (_name, make, id, prefix, settings, blocks) => {
  it.each(["ar", "en"] as const)("draws a class for every option in %s", (locale) => {
    for (const value of optionsOf(make(), id)) {
      const { html, cssIssues } = draw(make(), locale, { ...settings, [id]: value }, blocks);
      expect(html, `${id}=${value}`).toContain(`${prefix}${value}`);
      expect(cssIssues, `${id}=${value}`).toEqual([]);
      expect(html).not.toMatch(/<script/i);
      expect(html).not.toMatch(/<img[^>]*src=""/);
      expect(html).not.toMatch(/<h[12][^>]*>\s*<\/h[12]>/);
    }
  });
});

const ALL: [string, () => KitSection][] = [
  ["testimonials", testimonials],
  ["testimonials-chat", testimonialsChat],
];

const cleared = (section: KitSection): Record<string, unknown> =>
  Object.fromEntries(
    (section.schema.settings as { id?: string; type: string }[])
      .filter((d) => d.id && ["text", "textarea", "url", "image_picker", "video_url"].includes(d.type))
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
    expect(draw(make(), locale, cleared(make()), [], true).html.trim()).toBe("");
  });

  it.each(["ar", "en"] as const)("draws nothing with a heading but no blocks, in %s", (locale) => {
    expect(draw(make(), locale, HEAD, []).html.trim()).toBe("");
  });

  it("uses logical properties only, and capitals or letter-spacing only for English", () => {
    const css = make().css;
    expect(css).not.toMatch(/(?<![\w-])(margin|padding)-(left|right)|(?<![\w-])(left|right):|text-align:\s*(left|right)|(?<![\w-])float:|(?<![\w-])width:|(?<![\w-])height:/);
    for (const rule of css.match(/[^{}]*\{[^{}]*(text-transform|letter-spacing: 0\.)[^{}]*\}/g) ?? []) expect(rule).toMatch(/\[dir="ltr"\]/);
  });

  it("honours reduced motion", () => {
    expect(make().css).toContain("prefers-reduced-motion");
  });
});

describe("testimonials", () => {
  it("works the average, count and bars out of the reviews, in the page's digits", () => {
    const en = draw(testimonials(), "en", { ...HEAD, summary: "column", count_text: "Reviews: [count]" }, REVIEWS).html;
    expect(en).toContain(">4.3<");
    expect(en).toContain("Reviews: 3");
    expect(en).toContain("inline-size: 33%");
    expect(en).toContain("inline-size: 67%");
    const ar = draw(testimonials(), "ar", { ...HEAD, summary: "inline", count_text: "عدد الآراء: [count]" }, REVIEWS).html;
    expect(ar).toContain("٤٫٣");
    expect(ar).toContain("عدد الآراء: ٣");
  });

  it("shows no summary without a summary option, and no typed numbers anywhere", () => {
    const html = draw(testimonials(), "en", { ...HEAD, summary: "none" }, REVIEWS).html;
    expect(html).not.toContain("ts__avg");
    expect(html).not.toContain("ts__bars");
  });

  it("skips a review with nothing to show and draws one card per review", () => {
    const html = draw(testimonials(), "en", { ...HEAD, media: "none" }, [...REVIEWS, { type: "review", settings: { name: "Empty", quote: "" } }]).html;
    expect(html.match(/class="ts__item"/g)).toHaveLength(3);
    expect(html).not.toContain("Empty");
  });

  it("draws the initial, and the verified line only when the seller writes one", () => {
    const plain = draw(testimonials(), "en", HEAD, REVIEWS).html;
    expect(plain).toMatch(/class="ts__avatar"[^>]*>M</);
    expect(plain).not.toContain("ts__verified");
    expect(draw(testimonials(), "en", { ...HEAD, verified_text: "Bought here" }, REVIEWS).html).toContain("Bought here");
    expect(draw(testimonials(), "en", { ...HEAD, show_initials: false }, REVIEWS).html).not.toContain("ts__avatar");
  });

  it("names the product a review is about, linking it, with no typed price", () => {
    const html = draw(testimonials(), "en", { ...HEAD, media: "product-chip" }, REVIEWS).html;
    expect(html).toMatch(/<a class="ts__prod[^"]*" href="\/en\/products">/);
    expect(html).toContain("Everyday bag");
    expect(html).not.toContain("ts__prod-price");
  });

  it("draws a video player for a clip, and the poster alone without one", () => {
    const clip = draw(testimonials(), "en", { ...HEAD, media: "video" }, [review("", "Mariam", 5, { video: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" })]).html;
    expect(clip).toContain("ts__video");
    expect(clip).not.toContain('class="ts__poster"');
    const poster = draw(testimonials(), "en", { ...HEAD, media: "video" }, [review("", "Mariam")]).html;
    expect(poster).toContain('class="ts__poster"');
  });

  it("puts the first review in the spotlight and the others as initials", () => {
    const html = draw(testimonials(), "en", { ...HEAD, layout: "quote", quote_icon: true, others: "initials" }, REVIEWS).html;
    expect(html.match(/ts__spot"/g)).toHaveLength(1);
    expect(html).toContain("Just like the photos.");
    expect(html).not.toContain("Easy to order.");
    expect(html).toMatch(/ts__others[\s\S]*>O<[\s\S]*>N</);
    expect(draw(testimonials(), "en", { ...HEAD, layout: "quote", others: "hide" }, REVIEWS).html).not.toContain("ts__others");
  });

  it("puts the summary in a brand tile in the bento", () => {
    const html = draw(testimonials(), "en", { ...HEAD, layout: "bento", summary: "tile" }, REVIEWS).html;
    expect(html).toContain("ts__tile");
    expect(html).toContain(">4.3<");
  });
});

describe("testimonials-chat", () => {
  it("draws customer and store bubbles with names and times, skipping empty messages", () => {
    const html = draw(testimonialsChat(), "en", HEAD, [...messages, { type: "message", settings: { from: "customer", name: "Ghost", text: "" } }]).html;
    expect(html).toContain("tc__line--customer");
    expect(html).toContain("tc__line--store");
    expect(html).toContain("Mariam");
    expect(html).toContain("10:26");
    expect(html).not.toContain("Ghost");
  });
});
