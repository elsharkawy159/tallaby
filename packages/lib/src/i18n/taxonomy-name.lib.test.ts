import { describe, expect, it } from "vitest";
import { taxonomyName } from "./taxonomy-name.lib";

/** Today's storefront expressions (catalog.server.ts, product-detail.lib.ts), for the ar/en equality check. */
const today = (c: { name: string | null; nameAr: string | null }, locale: string) => (locale === "ar" ? c.nameAr || c.name : c.name || c.nameAr);

describe("taxonomyName", () => {
  const cases: Array<{ name: string | null; nameAr: string | null }> = [
    { name: "Shoes", nameAr: "أحذية" },
    { name: "Shoes", nameAr: null },
    { name: null, nameAr: "أحذية" },
    { name: "", nameAr: "أحذية" },
    { name: "Shoes", nameAr: "" },
    { name: "", nameAr: "" },
    { name: null, nameAr: null },
  ];

  it("Arabic and English return exactly today's value, translations ignored", () => {
    for (const c of cases) {
      for (const locale of ["ar", "en"]) {
        expect(taxonomyName({ ...c, translations: { fr: "Chaussures", ar: "x", en: "y" } }, locale, "ar")).toBe(today(c, locale));
        expect(taxonomyName(c, locale, "en")).toBe(today(c, locale));
      }
    }
  });

  it("another language reads its own name first", () => {
    expect(taxonomyName({ name: "Shoes", nameAr: "أحذية", translations: { fr: "Chaussures" } }, "fr", "ar")).toBe("Chaussures");
  });

  it("then the store's default, English and Arabic", () => {
    const names = { name: "Shoes", nameAr: "أحذية", translations: { de: "Schuhe", fr: "  " } };
    expect(taxonomyName(names, "fr", "ar")).toBe("أحذية");
    expect(taxonomyName(names, "fr", "en")).toBe("Shoes");
    expect(taxonomyName({ name: "", nameAr: "أحذية" }, "fr", "en")).toBe("أحذية");
    expect(taxonomyName({ name: "Shoes", nameAr: null, translations: null }, "fr")).toBe("Shoes");
    expect(taxonomyName({ name: null, nameAr: null, translations: { de: "Schuhe" } }, "fr", "ar")).toBeNull();
  });
});
