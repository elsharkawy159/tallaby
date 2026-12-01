import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseSouqQuery, type SouqCategoryNode } from "@workspace/lib/souq";
import {
  souqCanonicalParams,
  souqCollapsedTarget,
  souqLanguageAlternates,
  souqOtherLanguageHref,
  souqPageMetadata,
  souqPublicPath,
  souqRobots,
} from "./souq-seo.lib";

beforeEach(() => vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "tallaby.com"));
afterEach(() => vi.unstubAllEnvs());

const q = (s: string) => parseSouqQuery(new URLSearchParams(s));

describe("souqRobots", () => {
  it("is noindex, follow everywhere while the switch is off", () => {
    for (const kind of ["home", "listing", "search", "product", "missing"] as const) {
      expect(souqRobots({ indexable: false, kind, query: q("") })).toEqual({ index: false, follow: true });
    }
  });

  it("indexes home and clean listings (any page) when the switch is on", () => {
    expect(souqRobots({ indexable: true, kind: "home" }).index).toBe(true);
    expect(souqRobots({ indexable: true, kind: "listing", query: q("") }).index).toBe(true);
    expect(souqRobots({ indexable: true, kind: "listing", query: q("page=3") }).index).toBe(true);
    expect(souqRobots({ indexable: true, kind: "listing", query: q("utm_source=x&page=1") }).index).toBe(true);
  });

  it("keeps filtered, sorted, thin, search and product views out of the index, links followed", () => {
    for (const s of ["sort=newest", "min=10", "store=ward", "sale=1", "stock=1", "rating=4", "q=x", "dept=phones", "sort=newest&page=2"]) {
      expect(souqRobots({ indexable: true, kind: "listing", query: q(s) })).toEqual({ index: false, follow: true });
    }
    expect(souqRobots({ indexable: true, kind: "listing", query: q(""), thin: true }).index).toBe(false);
    for (const kind of ["search", "product", "missing"] as const) {
      expect(souqRobots({ indexable: true, kind })).toEqual({ index: false, follow: true });
    }
  });
});

describe("souqCanonicalParams", () => {
  it("drops utm_*, fbclid, gclid, page=1, filters and sort", () => {
    for (const s of ["utm_source=x&utm_campaign=y", "fbclid=1&gclid=2", "page=1", "sort=newest", "min=1&max=9", "store=ward&page=4"]) {
      expect(souqCanonicalParams(q(s)).toString()).toBe("");
    }
  });

  it("keeps page N (N >= 2) of a clean listing", () => {
    expect(souqCanonicalParams(q("page=2&utm_source=x")).toString()).toBe("page=2");
  });
});

describe("souqPageMetadata", () => {
  it("gives home an absolute self-canonical and ar/en/x-default", () => {
    expect(souqPageMetadata({ indexable: false, kind: "home", locale: "en", path: "/" })).toEqual({
      robots: { index: false, follow: true },
      alternates: {
        canonical: "https://souq.tallaby.com/en",
        languages: { ar: "https://souq.tallaby.com/", en: "https://souq.tallaby.com/en", "x-default": "https://souq.tallaby.com/" },
      },
    });
  });

  it("self-canonicals page 2 with its page in every alternate", () => {
    const meta = souqPageMetadata({ indexable: true, kind: "listing", locale: "ar", path: "/c/shoes", query: q("page=2") });
    expect(meta.robots.index).toBe(true);
    expect(meta.alternates).toEqual({
      canonical: "https://souq.tallaby.com/c/shoes?page=2",
      languages: {
        ar: "https://souq.tallaby.com/c/shoes?page=2",
        en: "https://souq.tallaby.com/en/c/shoes?page=2",
        "x-default": "https://souq.tallaby.com/c/shoes?page=2",
      },
    });
  });

  it("points a filtered view at the clean URL, with no hreflang", () => {
    const meta = souqPageMetadata({ indexable: true, kind: "listing", locale: "en", path: "/deals", query: q("sort=newest&page=3") });
    expect(meta.robots.index).toBe(false);
    expect(meta.alternates).toEqual({ canonical: "https://souq.tallaby.com/en/deals" });
  });

  it("strips utm and page=1 from the canonical", () => {
    const meta = souqPageMetadata({ indexable: true, kind: "listing", locale: "ar", path: "/s/ward", query: q("utm_source=x&page=1") });
    expect(meta.alternates.canonical).toBe("https://souq.tallaby.com/s/ward");
  });
});

describe("souqLanguageAlternates", () => {
  it("maps ar to the unprefixed URL and x-default to Arabic", () => {
    expect(souqLanguageAlternates("/c/x")).toEqual({
      ar: "https://souq.tallaby.com/c/x",
      en: "https://souq.tallaby.com/en/c/x",
      "x-default": "https://souq.tallaby.com/c/x",
    });
  });
});

function node(id: string, directCount: number, children: SouqCategoryNode[] = []): SouqCategoryNode {
  const totalCount = children.reduce((s, c) => s + c.totalCount, directCount);
  return { id, parentId: null, slug: id, name: id, nameAr: id, imageUrl: null, image: null, directCount, totalCount, children };
}

describe("souqCollapsedTarget", () => {
  it("sends an empty single-child wrapper to its child (through several levels)", () => {
    const leaf = node("leaf", 9);
    expect(souqCollapsedTarget(node("top", 0, [node("mid", 0, [leaf])]))?.id).toBe("leaf");
  });

  it("is null for a category with direct products or several children", () => {
    expect(souqCollapsedTarget(node("a", 2, [node("b", 3)]))).toBeNull();
    expect(souqCollapsedTarget(node("a", 0, [node("b", 3), node("c", 1)]))).toBeNull();
    expect(souqCollapsedTarget(node("a", 5))).toBeNull();
  });
});

describe("souqPublicPath and souqOtherLanguageHref", () => {
  it("reads public and internal pathnames alike", () => {
    expect(souqPublicPath("/c/x")).toEqual({ locale: "ar", path: "/c/x" });
    expect(souqPublicPath("/en/c/x")).toEqual({ locale: "en", path: "/c/x" });
    expect(souqPublicPath("/en")).toEqual({ locale: "en", path: "/" });
    expect(souqPublicPath("/")).toEqual({ locale: "ar", path: "/" });
    expect(souqPublicPath("/ar/souq-site/cached/c/x")).toEqual({ locale: "ar", path: "/c/x" });
    expect(souqPublicPath("/en/souq-site")).toEqual({ locale: "en", path: "/" });
    expect(souqPublicPath("/en/souq-site/cached")).toEqual({ locale: "en", path: "/" });
  });

  it("links the same page in the other language with Souq's own query only", () => {
    expect(souqOtherLanguageHref("/c/x", new URLSearchParams("page=2&utm_source=x"))).toEqual({ locale: "en", href: "/en/c/x?page=2" });
    expect(souqOtherLanguageHref("/search", new URLSearchParams("q=shoes&dept=electronics&utm_source=x")).href).toBe(
      "/en/search?q=shoes&dept=electronics",
    );
    expect(souqOtherLanguageHref("/en/search", new URLSearchParams("q=shoes&sort=newest"))).toEqual({
      locale: "ar",
      href: "/search?q=shoes&sort=newest",
    });
    expect(souqOtherLanguageHref("/en", null)).toEqual({ locale: "ar", href: "/" });
    expect(souqOtherLanguageHref("/ar/souq-site/cached/deals", null)).toEqual({ locale: "en", href: "/en/deals" });
  });
});
