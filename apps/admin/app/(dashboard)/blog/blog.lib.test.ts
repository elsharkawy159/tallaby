import { describe, expect, it } from "vitest";
import { platformBlogPostInputSchema } from "@workspace/lib/platform-blog";
import { EMPTY_BLOG_FORM, filterPosts, formToInput, isEmptyHtml, isPostChanged, isoToLocalInput, localInputToIso, parseTags } from "./blog.lib";

describe("admin blog form", () => {
  it("parses comma separated tags", () => {
    expect(parseTags(" Pricing, cod ,pricing,, ")).toEqual(["pricing", "cod"]);
  });

  it("treats an emptied editor as no body", () => {
    expect(isEmptyHtml("<p></p>")).toBe(true);
    expect(isEmptyHtml("<p>&nbsp;</p>")).toBe(true);
    expect(isEmptyHtml('<p><img src="https://x.supabase.co/a.png"></p>')).toBe(false);
    expect(isEmptyHtml("<p>Hi</p>")).toBe(false);
  });

  it("round-trips datetime-local values", () => {
    const iso = localInputToIso("2026-10-19T14:30");
    expect(iso).not.toBeNull();
    expect(isoToLocalInput(iso)).toBe("2026-10-19T14:30");
    expect(localInputToIso("")).toBeNull();
  });

  it("publishes now when no date is set, and the result validates", () => {
    const now = new Date("2026-10-19T10:00:00.000Z");
    const input = formToInput({ ...EMPTY_BLOG_FORM, slug: "hello", titleEn: "Hello", bodyEn: "<p></p>", readingMinutes: "5", status: "published" }, now);
    expect(input).toMatchObject({ publishedAt: now.toISOString(), bodyEn: "", readingMinutes: 5 });
    expect(platformBlogPostInputSchema.safeParse(input).success).toBe(true);
  });

  it("keeps a draft without a date", () => {
    const input = formToInput({ ...EMPTY_BLOG_FORM, slug: "draft" });
    expect(input.publishedAt).toBeNull();
    expect(platformBlogPostInputSchema.safeParse(input).success).toBe(true);
  });

  it("tells an unsaved change from one that saves the same post", () => {
    const saved = { ...EMPTY_BLOG_FORM, id: "1", titleEn: "Hello", tags: "a, b", status: "published" as const };
    expect(isPostChanged({ ...saved, tags: "a,b ", bodyEn: "<p></p>" }, saved)).toBe(false);
    expect(isPostChanged({ ...saved, titleEn: "Hello!" }, saved)).toBe(true);
    expect(isPostChanged({ ...saved, publishedAt: "2026-10-19T14:30" }, saved)).toBe(true);
  });

  it("finds posts by title, address and status", () => {
    const post = (slug: string, titleAr: string, status: string, publishedAt: string | null) => ({ slug, titleAr, titleEn: "", status, publishedAt });
    const posts = [post("cod", "الدفع عند الاستلام", "published", "2020-01-01T00:00:00Z"), post("pricing", "", "draft", null), post("later", "", "published", "2999-01-01T00:00:00Z")];
    const slugs = (filter: Parameters<typeof filterPosts>[1]) => filterPosts(posts, filter).map((row) => row.slug);
    expect(slugs({})).toEqual(["cod", "pricing", "later"]);
    expect(slugs({ q: "الدفع" })).toEqual(["cod"]);
    expect(slugs({ q: " PRIC " })).toEqual(["pricing"]);
    expect(slugs({ status: "scheduled" })).toEqual(["later"]);
    expect(slugs({ status: "nope" })).toHaveLength(3);
  });
});
