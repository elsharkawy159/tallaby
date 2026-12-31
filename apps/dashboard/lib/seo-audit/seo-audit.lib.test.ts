import { describe, expect, it } from "vitest";
import { SEO_AUDIT_LIST_LIMIT, auditProducts, auditStore, type SeoAuditProduct } from "./seo-audit.lib";

const product = (id: string, over: Partial<SeoAuditProduct> = {}): SeoAuditProduct => ({
  id,
  title: `Cotton shirt ${id}`,
  metaTitle: null,
  descriptionLength: 100,
  hasPhoto: true,
  ...over,
});

describe("auditProducts", () => {
  it("finds nothing in good products", () => {
    expect(auditProducts([product("1"), product("2")])).toEqual({ groups: [], healthy: 2 });
  });

  it("names each problem, most harmful first, and counts a product once as unhealthy", () => {
    const { groups, healthy } = auditProducts([
      product("1", { hasPhoto: false, descriptionLength: 0 }),
      product("2", { descriptionLength: 69 }),
      product("3", { title: "x".repeat(61) }),
      product("4"),
    ]);
    expect(groups.map(({ issue, products }) => [issue, products.map(({ id }) => id)])).toEqual([
      ["noPhoto", ["1"]],
      ["noDescription", ["1"]],
      ["shortDescription", ["2"]],
      ["longTitle", ["3"]],
    ]);
    expect(healthy).toBe(1);
  });

  it("compares the titles shoppers see in search", () => {
    const same = auditProducts([product("1", { title: "Red  Shirt" }), product("2", { title: "red shirt" }), product("3", { title: "red shirt", metaTitle: "Red shirt for men" })]);
    expect(same.groups).toEqual([{ issue: "sameTitle", count: 2, products: [{ id: "1", title: "Red  Shirt" }, { id: "2", title: "red shirt" }] }]);
    // A short own title fixes a long name; products without any name aren't "the same".
    expect(auditProducts([product("1", { title: "x".repeat(80), metaTitle: "Shirt" }), product("2", { title: "" }), product("3", { title: "" })]).groups).toEqual([]);
  });

  it("lists a few and counts all", () => {
    const [group] = auditProducts(Array.from({ length: 50 }, (_, i) => product(String(i), { hasPhoto: false }))).groups;
    expect([group!.count, group!.products.length]).toEqual([50, SEO_AUDIT_LIST_LIMIT]);
  });
});

it("auditStore checks the store's own texts and points to where each is fixed", () => {
  const checks = auditStore("s1", { live: true, billingOffline: false, searchConsoleHref: "/console", indexing: false, hasProducts: true, ownDescription: "short", searchConsole: false });
  expect(checks.filter(({ ok }) => !ok).map(({ check, href }) => [check, href])).toEqual([
    ["indexing", "/stores/s1/settings/seo"],
    ["description", "/stores/s1/settings/seo"],
    ["searchConsole", "/console"],
  ]);
});
