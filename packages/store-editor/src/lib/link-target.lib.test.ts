import { describe, expect, it } from "vitest";
import { buildLinkUrl, emptyLinkTarget, LINK_KINDS, LIQUID_LINK_KINDS, parseLinkTarget, type LinkTarget } from "./link-target.lib";

describe("buildLinkUrl", () => {
  it("writes the storefront's own paths", () => {
    expect(buildLinkUrl({ kind: "home" })).toBe("/");
    expect(buildLinkUrl({ kind: "shop" })).toBe("/products");
    expect(buildLinkUrl({ kind: "product", slug: "blue-shirt" })).toBe("/products/blue-shirt");
    expect(buildLinkUrl({ kind: "category", categoryId: "c-1" })).toBe("/products?category=c-1");
    expect(buildLinkUrl({ kind: "page", slug: "about" })).toBe("/about");
  });

  it("writes WhatsApp, phone and email links", () => {
    expect(buildLinkUrl({ kind: "whatsapp", phone: "01012345678" })).toBe("https://wa.me/201012345678");
    expect(buildLinkUrl({ kind: "whatsapp", phone: "+966 50 123 4567" })).toBe("https://wa.me/966501234567");
    expect(buildLinkUrl({ kind: "phone", phone: "+20 100-123-4567" })).toBe("tel:+201001234567");
    expect(buildLinkUrl({ kind: "phone", phone: "01001234567" })).toBe("tel:01001234567");
    expect(buildLinkUrl({ kind: "email", email: " hi@store.com " })).toBe("mailto:hi@store.com");
  });

  it("keeps a safe web address as typed", () => {
    expect(buildLinkUrl({ kind: "web", url: "https://example.com/a?b=1" })).toBe("https://example.com/a?b=1");
    expect(buildLinkUrl({ kind: "web", url: "/products?sort=new" })).toBe("/products?sort=new");
    expect(buildLinkUrl({ kind: "web", url: "#faq" })).toBe("#faq");
  });

  it("keeps a Liquid setting's web address to http(s) and store paths", () => {
    expect(buildLinkUrl({ kind: "web", url: "https://example.com" }, { httpOnly: true })).toBe("https://example.com");
    expect(buildLinkUrl({ kind: "web", url: "/faq" }, { httpOnly: true })).toBe("/faq");
    for (const url of ["#faq", "mailto:a@b.c", "tel:0100"]) expect(buildLinkUrl({ kind: "web", url }, { httpOnly: true })).toBeNull();
  });

  it("gives nothing for an incomplete or unsafe choice", () => {
    for (const target of [
      { kind: "product", slug: " " },
      { kind: "category", categoryId: "" },
      { kind: "page", slug: "" },
      { kind: "page", slug: "cart" },
      { kind: "whatsapp", phone: "12" },
      { kind: "phone", phone: "ab" },
      { kind: "email", email: "not-an-email" },
      { kind: "web", url: "" },
      { kind: "web", url: "javascript:alert(1)" },
      { kind: "web", url: "java\tscript:alert(1)" },
      { kind: "web", url: "data:text/html,x" },
      { kind: "web", url: "vbscript:x" },
      { kind: "web", url: "//evil.com" },
      { kind: "web", url: `https://x.com/${"a".repeat(2050)}` },
    ] as LinkTarget[]) {
      expect(buildLinkUrl(target), JSON.stringify(target).slice(0, 80)).toBeNull();
    }
  });
});

describe("parseLinkTarget", () => {
  it("reads every kind back (round trip)", () => {
    const targets: LinkTarget[] = [
      { kind: "home" },
      { kind: "shop" },
      { kind: "product", slug: "blue-shirt" },
      { kind: "product", slug: "قميص-أزرق" },
      { kind: "category", categoryId: "3f1c2a7e-0000-4000-8000-000000000001" },
      { kind: "page", slug: "about" },
      { kind: "whatsapp", phone: "+201012345678" },
      { kind: "phone", phone: "+201001234567" },
      { kind: "email", email: "hi@store.com" },
      { kind: "web", url: "https://example.com/x" },
    ];
    for (const target of targets) {
      const url = buildLinkUrl(target);
      expect(url, target.kind).not.toBeNull();
      expect(parseLinkTarget(url)).toEqual(target);
    }
  });

  it("reads links typed before the picker existed", () => {
    expect(parseLinkTarget("/products/")).toEqual({ kind: "shop" });
    expect(parseLinkTarget(" /faq ")).toEqual({ kind: "page", slug: "faq" });
    expect(parseLinkTarget("/contact/")).toEqual({ kind: "page", slug: "contact" });
    expect(parseLinkTarget("https://www.wa.me/201012345678")).toEqual({ kind: "whatsapp", phone: "+201012345678" });
    expect(parseLinkTarget("tel:0100 123 4567")).toEqual({ kind: "phone", phone: "01001234567" });
    // Paths it can't name stay web addresses, exactly as stored.
    for (const url of ["/products?sort=new", "/products?category=c1&sort=new", "/cart", "/blog", "/collections/all", "/a/b", "#faq", "https://wa.me/201012345678?text=hi", "mailto:a@b.c?subject=x"]) {
      expect(parseLinkTarget(url)).toEqual({ kind: "web", url });
    }
  });

  it("knows a page only when the store has it, when the list is given", () => {
    const pageSlugs = new Set(["about"]);
    expect(parseLinkTarget("/about", { pageSlugs })).toEqual({ kind: "page", slug: "about" });
    expect(parseLinkTarget("/old-page", { pageSlugs })).toEqual({ kind: "web", url: "/old-page" });
  });

  it("treats empty, non-text and unsafe values as a web address", () => {
    expect(parseLinkTarget("")).toEqual({ kind: "web", url: "" });
    expect(parseLinkTarget(undefined)).toEqual({ kind: "web", url: "" });
    expect(parseLinkTarget(42)).toEqual({ kind: "web", url: "" });
    expect(parseLinkTarget("javascript:alert(1)")).toEqual({ kind: "web", url: "javascript:alert(1)" });
    expect(buildLinkUrl(parseLinkTarget("javascript:alert(1)"))).toBeNull();
    expect(parseLinkTarget("/products/%E0%A4%A")).toEqual({ kind: "web", url: "/products/%E0%A4%A" });
  });
});

describe("link kinds", () => {
  it("has an empty choice per kind", () => {
    for (const kind of LINK_KINDS) expect(emptyLinkTarget(kind).kind).toBe(kind);
  });

  it("offers Liquid settings no phone or email (their schema keeps only http and store paths)", () => {
    expect(LIQUID_LINK_KINDS).not.toContain("phone");
    expect(LIQUID_LINK_KINDS).not.toContain("email");
    expect(LIQUID_LINK_KINDS).toContain("whatsapp");
  });
});
