import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { JsonLd } from "@/components/seo/json-ld";
import {
  souqAbsolute,
  souqBreadcrumbJsonLd,
  souqItemListJsonLd,
  souqOrganizationJsonLd,
  souqWebsiteJsonLd,
} from "./souq-jsonld.lib";

const ORIGIN = "https://souq.tallaby.com";

/** Every node has a schema.org type, and nothing anywhere is a Product or an Offer (spec §9). */
function types(value: unknown, out: string[] = []): string[] {
  if (Array.isArray(value)) value.forEach((v) => types(v, out));
  else if (value && typeof value === "object") {
    const t = (value as Record<string, unknown>)["@type"];
    if (typeof t === "string") out.push(t);
    Object.values(value).forEach((v) => types(v, out));
  }
  return out;
}

describe("souq JSON-LD", () => {
  it("makes Souq paths absolute and leaves absolute URLs alone", () => {
    expect(souqAbsolute("/en/c/x", ORIGIN)).toBe(`${ORIGIN}/en/c/x`);
    expect(souqAbsolute("https://ward.com/a", ORIGIN)).toBe("https://ward.com/a");
  });

  it("describes the site with its search action in each language", () => {
    const ar = souqWebsiteJsonLd("ar", ORIGIN);
    expect(ar).toMatchObject({
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: "سوق طلبي",
      url: `${ORIGIN}/`,
      inLanguage: "ar",
      potentialAction: {
        "@type": "SearchAction",
        target: { "@type": "EntryPoint", urlTemplate: `${ORIGIN}/search?q={search_term_string}` },
        "query-input": "required name=search_term_string",
      },
    });
    const en = souqWebsiteJsonLd("en", ORIGIN) as { url: string; potentialAction: { target: { urlTemplate: string } } };
    expect(en.url).toBe(`${ORIGIN}/en`);
    expect(en.potentialAction.target.urlTemplate).toBe(`${ORIGIN}/en/search?q={search_term_string}`);
  });

  it("describes Souq as an organization the site points at", () => {
    const org = souqOrganizationJsonLd("en", ORIGIN);
    expect(org).toMatchObject({ "@type": "Organization", "@id": `${ORIGIN}/#organization`, name: "Tallaby Souq", url: `${ORIGIN}/` });
    expect((souqWebsiteJsonLd("en", ORIGIN) as { publisher: unknown }).publisher).toEqual({ "@id": `${ORIGIN}/#organization` });
  });

  it("numbers the breadcrumb and leaves the current page without an item", () => {
    expect(
      souqBreadcrumbJsonLd(
        [
          { label: "الرئيسية", href: "/" },
          { label: "إلكترونيات", href: "/c/electronics" },
          { label: "هواتف", href: null },
        ],
        ORIGIN,
      ),
    ).toEqual({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "الرئيسية", item: `${ORIGIN}/` },
        { "@type": "ListItem", position: 2, name: "إلكترونيات", item: `${ORIGIN}/c/electronics` },
        { "@type": "ListItem", position: 3, name: "هواتف" },
      ],
    });
  });

  it("lists the visible cards as Souq product page URLs only", () => {
    const list = souqItemListJsonLd(["/p/ward/mug", "/en/p/nour/cup"], ORIGIN);
    expect(list).toEqual({
      "@context": "https://schema.org",
      "@type": "ItemList",
      numberOfItems: 2,
      itemListElement: [
        { "@type": "ListItem", position: 1, url: `${ORIGIN}/p/ward/mug` },
        { "@type": "ListItem", position: 2, url: `${ORIGIN}/en/p/nour/cup` },
      ],
    });
  });

  it("never emits Product or Offer", () => {
    const all = [
      souqWebsiteJsonLd("ar", ORIGIN),
      souqOrganizationJsonLd("ar", ORIGIN),
      souqBreadcrumbJsonLd([{ label: "x", href: "/" }], ORIGIN),
      souqItemListJsonLd(["/p/a/b"], ORIGIN),
    ];
    const found = types(all);
    expect(found).not.toContain("Product");
    expect(found).not.toContain("Offer");
  });

  it("renders escaped: a name with </script> cannot close the tag", () => {
    const html = renderToStaticMarkup(
      createElement(JsonLd, { data: souqBreadcrumbJsonLd([{ label: "</script><script>alert(1)</script>", href: null }], ORIGIN) }),
    );
    expect(html.startsWith('<script type="application/ld+json">')).toBe(true);
    expect(html.match(/<\/script>/g)).toHaveLength(1);
    const json = html.replace(/^<script[^>]*>/, "").replace(/<\/script>$/, "");
    expect(JSON.parse(json).itemListElement[0].name).toBe("</script><script>alert(1)</script>");
  });
});
