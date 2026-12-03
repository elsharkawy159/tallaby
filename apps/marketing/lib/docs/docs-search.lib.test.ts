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
    expect(paths("product nothing")).toEqual([]);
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
