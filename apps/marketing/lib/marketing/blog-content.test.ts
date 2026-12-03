import { describe, expect, it } from "vitest";
import ar from "../../messages/marketing/blog.ar.json";
import en from "../../messages/marketing/blog.en.json";
import { MARKETING_CLIENT_NAMESPACES, pickMessages } from "../../i18n/client-messages.lib";
import { BLOG_POSTS } from "./blog.data";

describe("local marketing articles", () => {
  it("lists every article with bilingual copy", () => {
    const slugs = BLOG_POSTS.map((post) => post.id).sort();
    expect(slugs).toEqual(Object.keys(ar.blog.posts).sort());
    expect(slugs).toEqual(Object.keys(en.blog.posts).sort());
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
});
