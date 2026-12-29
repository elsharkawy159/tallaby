import { describe, expect, it } from "vitest";
import ar from "../../messages/marketing/blog.ar.json";
import en from "../../messages/marketing/blog.en.json";
import { MARKETING_CLIENT_NAMESPACES, pickMessages } from "../../i18n/client-messages.lib";
import { loadAllMessages } from "../../i18n/messages";
import { BLOG_CATEGORIES, BLOG_POSTS } from "./blog.data";
import { findSolution } from "./solutions.lib";

describe("local marketing articles", () => {
  it("lists every article with bilingual copy", () => {
    const slugs = BLOG_POSTS.map((post) => post.id).sort();
    expect(slugs).toEqual(Object.keys(ar.blog.posts).sort());
    expect(slugs).toEqual(Object.keys(en.blog.posts).sort());
  });

  it.each(["ar", "en"])("has a name for every category (%s)", async (locale) => {
    const { blog } = (await loadAllMessages(locale)) as { blog: { categories: Record<string, string> } };
    for (const category of BLOG_CATEGORIES) expect(blog.categories[category], category).toBeTruthy();
  });

  it("keeps article bodies out of the shared client translations", () => {
    const messages = pickMessages(en as unknown as Parameters<typeof pickMessages>[0], MARKETING_CLIENT_NAMESPACES);
    expect(messages.blog).not.toHaveProperty("posts");
  });

  it("has unique slugs and complete bilingual copy with matching section IDs", () => {
    expect(new Set(BLOG_POSTS.map((post) => post.id)).size).toBe(BLOG_POSTS.length);
    for (const { id } of BLOG_POSTS) {
      const arabic = ar.blog.posts[id as keyof typeof ar.blog.posts];
      const english = en.blog.posts[id as keyof typeof en.blog.posts];
      expect(arabic.title).toMatch(/\p{Script=Arabic}/u);
      for (const copy of [arabic, english]) {
        expect(copy?.title).toBeTruthy();
        expect(copy?.excerpt).toBeTruthy();
        expect(copy.excerpt.length).toBeLessThanOrEqual(160);
      }
      if (id === "pricing-products") continue;
      if (!("sections" in arabic) || !("sections" in english)) throw new Error(id);
      expect(Object.keys(arabic.sections)).toEqual(Object.keys(english.sections));
      expect(Object.keys(arabic.sections).length).toBeGreaterThanOrEqual(4);
      for (const section of [...Object.values(arabic.sections), ...Object.values(english.sections)]) {
        expect(section.heading).toBeTruthy();
        expect(section.paragraphs.length).toBeGreaterThan(0);
      }
    }
  });

  type PostCopy = { title: string; excerpt: string; related?: { text?: string; label?: string }; sections?: Record<string, { heading: string; paragraphs: string[] }> };
  const copyOf = (messages: typeof ar | typeof en, id: string): PostCopy => {
    const copy = (messages.blog.posts as unknown as Record<string, PostCopy | undefined>)[id];
    if (!copy) throw new Error(`missing blog copy for ${id}`);
    return copy;
  };

  // English titles that predate the 62-character rule. Shorten them in a copy task; never add to this list.
  const LONG_EN_TITLES = new Set(["dms-to-store", "shipping-and-returns-costs", "write-product-descriptions"]);

  it("keeps every article title and excerpt inside the SERP limits", () => {
    for (const { id } of BLOG_POSTS) {
      for (const copy of [copyOf(ar, id), copyOf(en, id)]) {
        if (!(copy === copyOf(en, id) && LONG_EN_TITLES.has(id))) {
          expect(`${copy.title} | Tallaby`.length, id).toBeLessThanOrEqual(62);
        }
        expect(copy.excerpt.length, id).toBeGreaterThanOrEqual(50);
        expect(copy.excerpt.length, id).toBeLessThanOrEqual(160);
      }
    }
  });

  it("links related pages to live solutions with bilingual anchor text", () => {
    for (const { id, related } of BLOG_POSTS) {
      if (!related) continue;
      const match = /^\/solutions\/([a-z0-9-]+)$/.exec(related);
      const slug = match?.[1] ?? "";
      expect(slug, related).not.toBe("");
      expect(findSolution(slug), related).toBeDefined();
      for (const copy of [copyOf(ar, id), copyOf(en, id)]) {
        expect(copy.related?.text?.trim(), id).toBeTruthy();
        expect(copy.related?.label?.trim(), id).toBeTruthy();
      }
    }
    expect(BLOG_POSTS.find((post) => post.id === "reduce-refused-deliveries")?.related).toBe("/solutions/cash-on-delivery-store");
  });

  it("targets refused and returned COD orders without promising automation or delivery", () => {
    const arabic = copyOf(ar, "reduce-refused-deliveries");
    const english = copyOf(en, "reduce-refused-deliveries");
    expect(english.title).toMatch(/RTO/);
    expect(english.title).toMatch(/COD/);
    expect(arabic.title).toMatch(/مرتجع/);
    expect(arabic.title).toMatch(/الدفع عند الاستلام/);
    for (const key of ["price", "confirm", "address", "deposit"]) {
      expect(Object.keys(arabic.sections ?? {})).toContain(key);
      expect(Object.keys(english.sections ?? {})).toContain(key);
    }
    const body = (copy: PostCopy) =>
      [copy.title, copy.excerpt, ...Object.values(copy.sections ?? {}).flatMap((s) => [s.heading, ...s.paragraphs])].join(" ");
    expect(body(english)).not.toMatch(/automatic|automatically|Tallaby deliver/i);
    expect(body(arabic)).not.toMatch(/تلقائي/);
  });
});
