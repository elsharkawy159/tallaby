import { describe, expect, it } from "vitest";
import { normalizeDocsSearch, prepareDocsSearch, searchDocs, type DocsSearchEntry } from "./docs-search.lib";

const entry = (over: Partial<DocsSearchEntry>): DocsSearchEntry => ({
  path: "/sell/x",
  title: "",
  description: "",
  section: "",
  headings: [],
  code: "",
  text: "",
  ...over,
});

describe("normalizeDocsSearch", () => {
  it.each([
    ["أحمد إلى آخر ٱسم", "احمد الي اخر اسم"],
    ["مُدَوَّنَة", "مدونه"],
    ["مدونـــة", "مدونه"],
    ["مستشفى", "مستشفي"],
    ["  Product.Price\n X ", "product.price x"],
    ["٣٠ يومًا", "30 يوما"],
  ])("writes %j as %j", (from, to) => {
    expect(normalizeDocsSearch(from)).toBe(to);
  });
});

describe("searchDocs", () => {
  const index = prepareDocsSearch([
    entry({ path: "/sell/orders", title: "إدارة الطلبات", text: "الشحن بعد التأكيد" }),
    entry({ path: "/sell/shipping", title: "إعداد الشحن", headings: [{ id: "zones", text: "مناطق الشحن" }], description: "أسعار التوصيل" }),
    entry({ path: "/code/product", title: "Product object", headings: [{ id: "price", text: "Price fields" }], code: "product.price product.title" }),
  ]);
  const paths = (query: string) => searchDocs(index, query).map((result) => result.path);

  it("puts a title match above a text match", () => {
    expect(paths("الشحن")).toEqual(["/sell/shipping", "/sell/orders"]);
  });

  it("finds Arabic words however they are typed", () => {
    for (const query of ["اداره", "إدارة", "ادارة الطلبات", "اِدارة", "طلبات"]) expect(paths(query), query).toContain("/sell/orders");
  });

  it("needs every word, and finds field names", () => {
    expect(paths("product.price")).toEqual(["/code/product"]);
    expect(paths("الشحن مناطق")).toEqual(["/sell/shipping"]);
    expect(paths("nothing here")).toEqual([]);
  });

  it("falls back to the pages with most of the words when none has them all", () => {
    expect(paths("product nothing")).toEqual(["/code/product"]);
  });

  it("puts the page with the search in its keywords first, also while typing", () => {
    const pages = prepareDocsSearch([
      entry({ path: "/apps/round", title: "تقريب الأسعار" }),
      entry({ path: "/pay/plans", title: "Plans", keywords: ["الأسعار", "بكام", "what is tallaby"], headings: [{ id: "x", text: "الأسعار بعملتك" }] }),
    ]);
    for (const query of ["الأسعار", "الاسعار؟", "بكام", "طلبي بكام", "بكا", "What is Tallaby?"]) {
      expect(searchDocs(pages, query)[0], query).toMatchObject({ path: "/pay/plans", heading: null });
    }
  });

  it("finds a page by another word for the same thing, but not inside a longer word", () => {
    const pages = prepareDocsSearch([entry({ path: "/a", title: "إشعارات الطلب" }), entry({ path: "/b", title: "الألوان والشعار" })]);
    expect(searchDocs(pages, "لوجو").map(({ path }) => path)).toEqual(["/b"]);
    expect(searchDocs(pages, "اوردر").map(({ path }) => path)).toEqual(["/a"]);
  });

  it("points at the heading that answers, unless the title does", () => {
    expect(searchDocs(index, "مناطق")[0]?.heading?.id).toBe("zones");
    expect(searchDocs(index, "price")[0]?.heading?.id).toBe("price");
    expect(searchDocs(index, "product")[0]?.heading).toBeNull();
  });

  it("gives nothing for an empty search and respects the limit", () => {
    expect(paths("  ")).toEqual([]);
    expect(searchDocs(index, "ا", 1)).toHaveLength(1);
  });
});
