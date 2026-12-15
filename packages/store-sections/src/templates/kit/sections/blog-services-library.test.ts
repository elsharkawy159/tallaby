/**
 * The blog, services and loyalty kit sections of the Liquid library
 * (F-146f): every `select` option draws its own class, an empty section draws
 * nothing, the blog shows only the store's own posts, contact links come only
 * from the store's own details, and rewards reads no programme data.
 */
import { describe, expect, it } from "vitest";
import { MAX_CODE_CSS_BYTES } from "../../../code/code-node";
import { drawCode, storeContext } from "../../../code/from-tree/store.test-lib";
import { splitSectionFile } from "../../../code/section-file";
import { composeSection, kitSections, type KitBlock, type KitSection } from "../index";
import { blogPosts } from "./blog-posts";
import { rewards } from "./rewards";
import { serviceRequest } from "./service-request";
import { services } from "./services";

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

const BLOG_HEAD = { eyebrow: "Journal", heading: "From the blog", line: "A line.", button: "All articles", link: "/blog", read: "Read", panel_heading: "Guides", posts: { source: "newest", limit: 4 } };
const TOPICS: KitBlock[] = [{ type: "link", settings: { label: "Guides", url: "/blog?tag=guides" } }];

const SV_HEAD = { eyebrow: "Services", heading: "Our services", line: "A line.", button: "Contact us", link: "/contact", item_button: "Choose" };
const ITEMS: KitBlock[] = [
  { type: "group", settings: { title: "Repair" } },
  { type: "item", settings: { icon: "tool", title: "Repair", line: "Tell us.\nOne more.", value: "Ask for the price", link: "/contact", highlight: true, badge: "Popular" } },
  { type: "item", settings: { icon: "home", title: "Installation", line: "Ask us.", value: "Soon", contact: "whatsapp" } },
  { type: "item", settings: { icon: "nope", title: "Advice", line: "We help.", contact: "phone" } },
  { type: "item", settings: { icon: "mail", title: "Email", line: "Write.", contact: "email" } },
];

const SR_HEAD = { eyebrow: "Repair", heading: "Tell us", line: "A line.", list_title: "Windows", note: "Saturday to Thursday", figure_label: "Up to", figure: "60", figure_caption: "minutes", button: "Book", link: "/contact" };
const LINES: KitBlock[] = [{ type: "item", settings: { title: "Like new", value: "100%" } }, { type: "item", settings: { title: "Good", value: "80%" } }];

const RW_HEAD = { card_label: "Ideas", card_big: "Gifts", card_line: "For every occasion", eyebrow: "Gifts", heading: "Find a gift", line: "Browse.", button: "Browse products", link: "/products" };
const CHIPS: KitBlock[] = [{ type: "link", settings: { label: "For her", url: "/products" } }];

const SELECTS: [string, () => KitSection, string, string, Record<string, unknown>, KitBlock[]][] = [
  ["blog", blogPosts, "layout", "bp--", BLOG_HEAD, TOPICS],
  ["blog", blogPosts, "tone", "bp--tone-", BLOG_HEAD, TOPICS],
  ["blog", blogPosts, "align", "bp--align-", BLOG_HEAD, TOPICS],
  ["services", services, "layout", "sv--", SV_HEAD, ITEMS],
  ["services", services, "tone", "sv--tone-", SV_HEAD, ITEMS],
  ["services", services, "align", "sv--align-", SV_HEAD, ITEMS],
  ["service-request", serviceRequest, "layout", "sr--", SR_HEAD, LINES],
  ["rewards", rewards, "layout", "rw--", RW_HEAD, CHIPS],
  ["rewards", rewards, "tone", "rw--tone-", RW_HEAD, CHIPS],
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
  ["blog", blogPosts, TOPICS],
  ["services", services, ITEMS],
  ["service-request", serviceRequest, LINES],
  ["rewards", rewards, CHIPS],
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
    expect(draw(make(), locale, cleared(make()), [], true).html.trim()).toBe("");
  });

  it("uses logical properties only, and no capitals or letter-spacing", () => {
    const css = make().css;
    expect(css).not.toMatch(/(?<![\w-])(margin|padding)-(left|right)|(?<![\w-])(left|right):|text-align:\s*(left|right)|(?<![\w-])float:|(?<![\w-])width:|(?<![\w-])height:/);
    expect(css.replace(/^[\s\S]*?\.(bp|sv|sr|rw) \{/, "")).not.toMatch(/text-transform|letter-spacing/);
  });

  it("honours reduced motion or has none", () => {
    const css = make().css.replace(/^[\s\S]*?\.(bp|sv|sr|rw) \{/, "");
    if (/transition|transform|animation/.test(css)) expect(css).toContain("prefers-reduced-motion");
  });
});

describe("blog posts", () => {
  it.each(["ar", "en"] as const)("draws nothing for a store with no posts, even with a heading, in %s", (locale) => {
    expect(draw(blogPosts(), locale, BLOG_HEAD, TOPICS, true).html.trim()).toBe("");
  });

  it("links every post to its own page and draws no empty cover", () => {
    const html = draw(blogPosts(), "en", BLOG_HEAD).html;
    expect(html.match(/class="bp__item"/g)).toHaveLength(4);
    expect(html).toContain('href="/en/blog/post-1"');
    expect(html).toContain('src="https://cdn.example.com/post-1.jpg"');
    // Post 2 has no cover: its first letter in a tinted frame.
    expect(html).toContain('class="bp__letter"');
    expect(html).toContain("<time");
  });

  it("shows only the newest post in feature and headline, with the read label marked", () => {
    for (const layout of ["feature", "headline"]) {
      const html = draw(blogPosts(), "en", { ...BLOG_HEAD, layout }).html;
      expect(html.match(/class="bp__link"/g), layout).toHaveLength(1);
      expect(html).toContain('data-setting="read"');
    }
    expect(draw(blogPosts(), "en", { ...BLOG_HEAD, layout: "feature" }).html).toMatch(/class="bp__badge" data-setting="eyebrow"/);
  });

  it("puts the first post large in lead and the rest as rows; bento shows three and the brand tile", () => {
    const lead = draw(blogPosts(), "en", { ...BLOG_HEAD, layout: "lead" }).html;
    expect(lead.match(/bp__item--lead/g)).toHaveLength(1);
    expect(lead.match(/bp__item--row/g)).toHaveLength(3);
    expect(lead).toContain("--bp-rest: 3");
    const bento = draw(blogPosts(), "en", { ...BLOG_HEAD, layout: "bento" }).html;
    expect(bento.match(/class="bp__link"/g)).toHaveLength(3);
    expect(bento).toMatch(/<li class="bp__panel">[\s\S]*Guides[\s\S]*All articles/);
    expect(bento).not.toContain('class="bp__all"');
  });

  it("hides dates and summaries when asked", () => {
    const html = draw(blogPosts(), "en", { ...BLOG_HEAD, show_date: false, show_excerpt: false }).html;
    expect(html).not.toContain("<time");
    expect(html).not.toContain("bp__excerpt");
  });

  it("marks topic links with their block id", () => {
    expect(draw(blogPosts(), "en", BLOG_HEAD, TOPICS).html).toContain('data-setting="link-1.label"');
  });
});

describe("services", () => {
  it("links to the store's own contact details and skips what the store has not set", () => {
    const full = draw(services(), "en", { ...SV_HEAD, layout: "channels" }, ITEMS, false, "full").html;
    expect(full).toMatch(/href="https:\/\/wa\.me\//);
    expect(full).toMatch(/href="tel:/);
    expect(full).toMatch(/href="mailto:/);
    expect(full).toContain("01012345670");
    // A bare store has no WhatsApp, phone or email: only the typed link is left.
    const bare = draw(services(), "en", { ...SV_HEAD, layout: "channels" }, ITEMS).html;
    expect(bare.match(/class="sv__item sv__channel"/g)).toHaveLength(1);
    expect(bare).not.toMatch(/wa\.me|tel:|mailto:/);
    expect(draw(services(), "en", { ...SV_HEAD, layout: "channels" }, ITEMS.slice(2)).html.trim()).toBe("");
  });

  it("draws the price menu in groups and skips groups elsewhere", () => {
    const menu = draw(services(), "en", { ...SV_HEAD, layout: "menu" }, ITEMS).html;
    expect(menu).toContain('class="sv__group-title" data-setting="group-1.title"');
    expect(menu.match(/class="sv__row"/g)).toHaveLength(4);
    expect(menu.match(/<div class="sv__group">/g)).toHaveLength(1);
    expect(draw(services(), "en", SV_HEAD, ITEMS).html).not.toContain("sv__group");
  });

  it("splits a plan's description into ticked lines, and lifts the highlighted plan", () => {
    const html = draw(services(), "en", { ...SV_HEAD, layout: "plans" }, ITEMS).html;
    expect(html).toContain("sv__plan--on");
    expect(html).toMatch(/<ul class="sv__perks"[^>]*>[\s\S]*Tell us\.[\s\S]*One more\./);
    expect(html).toContain('data-setting="item-1.badge"');
  });

  it("says each area's status in words", () => {
    const html = draw(services(), "en", { ...SV_HEAD, layout: "areas" }, ITEMS).html;
    expect(html).toContain('data-setting="item-2.value">Soon');
    expect(html).toContain("sv__area--on");
  });
});

describe("service request", () => {
  it("draws the store's form only when one is set, and the button only with a link", () => {
    const withForm = draw(serviceRequest(), "en", { ...SR_HEAD, form: "form-1" }, LINES).html;
    expect(withForm).toContain("sr--has-form");
    // A typed-link button is the form's fallback; the store's WhatsApp stays beside the form.
    expect(withForm).not.toContain("sr__btn");
    expect(draw(serviceRequest(), "en", { ...SR_HEAD, form: "form-1", contact: "whatsapp" }, LINES, false, "full").html).toContain("sr__btn");
    const noForm = draw(serviceRequest(), "en", SR_HEAD, LINES).html;
    expect(noForm).not.toContain("sr__form");
    expect(draw(serviceRequest(), "en", { ...SR_HEAD, contact: "whatsapp" }, LINES).html).not.toContain("sr__btn");
    expect(draw(serviceRequest(), "en", { ...SR_HEAD, contact: "whatsapp" }, LINES, false, "full").html).toMatch(/class="button sr__btn" href="https:\/\/wa\.me\//);
  });

  it("marks every line with its block id", () => {
    const html = draw(serviceRequest(), "en", { ...SR_HEAD, layout: "trade" }, LINES).html;
    expect(html).toContain('data-setting="item-2.value"');
    expect(html).toContain('data-setting="figure"');
  });
});

describe("rewards", () => {
  it("shows the button, or the form instead of it", () => {
    expect(draw(rewards(), "en", RW_HEAD, CHIPS).html).toContain('class="button rw__btn"');
    const form = draw(rewards(), "en", { ...RW_HEAD, form: "form-1" }, CHIPS).html;
    expect(form).toContain("rw__form");
    expect(form).not.toContain("rw__btn");
  });

  it("draws the card only with card text, and reads no points or balance", () => {
    expect(draw(rewards(), "en", { ...RW_HEAD, card_label: "", card_big: "", card_line: "" }).html).not.toContain("rw__card");
    expect(rewards().markup).not.toMatch(/points|balance|customer\./);
  });
});
