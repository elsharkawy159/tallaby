import { PgDialect } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { parseSouqQuery } from "./souq-query.lib";
import {
  souqActivatedSellerSql,
  souqContentFlagSql,
  souqCategoryStatsSql,
  souqFacetsSql,
  souqListingSql,
  souqNormalizedSql,
  souqProductRefSql,
  souqStoreCategoryPhotosSql,
  souqStoreShowcaseSql,
  souqStoresSql,
} from "./souq-sql.server";
import type { SouqQuery } from "./souq.types";

const dialect = new PgDialect();
const render = (q: ReturnType<typeof sql>) => dialect.sqlToQuery(q);

function query(overrides: Partial<SouqQuery> = {}): SouqQuery {
  return { ...parseSouqQuery({}), ...overrides };
}

describe("souqActivatedSellerSql", () => {
  it("mirrors loadActivationFacts and isPaidActive (Growth and Pro)", () => {
    const { sql: text } = render(souqActivatedSellerSql(sql.raw("s.id")));
    expect(text).toContain("seller_wallet_top_ups");
    expect(text).toContain("'succeeded'");
    expect(text).toContain("'top_up'");
    expect(text).toContain("balance_after");
    expect(text).toContain("'USD'");
    expect(text).toContain("seller_wallet");
    expect(text).toContain("plan_grace_until");
    expect(text).toContain("plan_expires_at");
    expect(text).toContain("act_p.plan IN ('growth', 'pro')");
  });
});

describe("souqNormalizedSql", () => {
  it("lowercases, unifies alef, teh marbuta and alef maksura, strips marks", () => {
    const { sql: text } = render(souqNormalizedSql(sql.raw("x")));
    expect(text).toContain("lower(x)");
    expect(text).toContain("translate(");
    expect(text).toContain("'أإآٱةى'");
    expect(text).toContain("'ااااهي'");
    expect(text).toContain("regexp_replace(");
  });
});

describe("souqListingSql", () => {
  const base = { scope: {}, locale: "ar" as const, exclusions: false, limit: 24, offset: 0 };

  it("binds an escaped LIKE pattern, never inlined", () => {
    const { sql: text, params } = render(souqListingSql({ ...base, query: query({ q: "50%" }) }));
    expect(params).toContain("%50\\%%");
    expect(text).not.toContain("50\\%");
    expect(text).toContain("ESCAPE");
  });

  it("does not mention souq_product_exclusions until the table exists", () => {
    const { sql: text } = render(souqListingSql({ ...base, query: query() }));
    expect(text).not.toContain("souq_product_exclusions");
    const { sql: withTable } = render(souqListingSql({ ...base, exclusions: true, query: query() }));
    expect(withTable).toContain("souq_product_exclusions");
  });

  it("binds every filter value", () => {
    const { sql: text, params } = render(
      souqListingSql({
        ...base,
        scope: { categoryIds: ["c1", "c2"], storeId: "s1", dealsOnly: true },
        query: query({ stores: ["shop-a"], priceMin: 10, priceMax: 90, minRating: 4, onSale: true, inStock: true }),
      }),
    );
    for (const value of ["c1", "c2", "s1", "shop-a", 10, 90, 4]) expect(params).toContain(value);
    expect(text).not.toContain("shop-a");
    expect(params).toContain(24);
    expect(params).toContain(0);
  });

  it("puts in-stock rows first and ends every sort with the product id", () => {
    for (const sort of ["relevance", "newest", "price_asc", "price_desc", "best_selling", "top_rated"] as const) {
      const { sql: text } = render(souqListingSql({ ...base, query: query({ sort }) }));
      const orderBy = text.slice(text.lastIndexOf("ORDER BY"));
      expect(orderBy).toMatch(/^ORDER BY c\.in_stock DESC/);
      expect(orderBy).toMatch(/c\.id ASC\s+LIMIT/);
    }
  });

  it("takes one translation per locale", () => {
    const { sql: text } = render(souqListingSql({ ...base, query: query() }));
    expect(text).not.toMatch(/LEFT JOIN product_translations/);
    expect(text.match(/LEFT JOIN LATERAL \(\s+SELECT t\.title, t\.slug FROM product_translations t[\s\S]*?LIMIT 1\s+\) (ar|en) ON TRUE/g)).toHaveLength(2);
  });

  it("returns whether a card's add button can hand off with nothing to choose (F-118e)", () => {
    const { sql: text } = render(souqListingSql({ ...base, query: query() }));
    expect(text).toContain("AS quick_add");
    expect(text).toContain("c.quick_add");
    expect(text).toContain("p.customer_fields");
    expect(text).toContain("qa_v.is_default = true");
    expect(text).toContain("r.track_stock = false OR qa_v.stock > 0");
    expect(text).toContain("jsonb_array_length(r.customer_fields) = 0");
  });

  it("returns each card's 30-day order count for every sort", () => {
    for (const sort of ["relevance", "newest", "price_asc", "price_desc", "best_selling", "top_rated"] as const) {
      const { sql: text } = render(souqListingSql({ ...base, query: query({ sort }) }));
      expect(text).toContain("interval '30 days'");
      expect(text).toContain("COALESCE(sl.sales, 0) AS order_count_30d");
      expect(text).toContain("LEFT JOIN souq_sales sl ON sl.product_id = c.id");
      expect(text).toContain("o.is_test = false");
      expect(text).toContain("o.status NOT IN ('cancelled', 'payment_processing')");
    }
  });

  it("orders by sales only for the sorts that use them", () => {
    const orderBy = (sort: SouqQuery["sort"]) => {
      const { sql: text } = render(souqListingSql({ ...base, query: query({ sort }) }));
      return text.slice(text.lastIndexOf("ORDER BY"));
    };
    expect(orderBy("relevance")).toContain("sl.sales");
    expect(orderBy("best_selling")).toContain("sl.sales");
    expect(orderBy("newest")).not.toContain("sl.sales");
    expect(orderBy("price_asc")).not.toContain("sl.sales");
  });
});

describe("content filter (F-118j)", () => {
  const base = { query: query(), scope: {}, locale: "ar" as const, exclusions: true, limit: 24, offset: 0 };

  it("flags products by every title and the adult category, with constant regexes", () => {
    const { sql: text, params } = render(souqContentFlagSql({ id: sql.raw("p.id"), categoryId: sql.raw("p.category_id") }));
    expect(text).toContain("string_agg(cf_t.title, ' ')");
    expect(text).toContain("cf_t.product_id = p.id");
    expect(text).toContain("cf_c.slug IN ('sexual-wellness')");
    expect(text).toContain("للمتزوج");
    expect(text).toContain("(^|[^a-z])(sex|");
    expect(text).toContain("THEN 'adult'");
    expect(text).toContain("THEN 'restricted'");
    expect(params).toEqual([]);
  });

  it("never lists a flagged product and hides adult-heavy stores, for every catalog read", () => {
    const reads = [
      souqListingSql(base),
      souqFacetsSql(base),
      souqStoresSql({ exclusions: true }),
      souqStoreShowcaseSql({ exclusions: false }),
      souqCategoryStatsSql({ exclusions: false }),
      souqStoreCategoryPhotosSql({ exclusions: false, storeId: "s" }),
      souqProductRefSql({ exclusions: false, subdomain: "s", slug: "x", locale: "ar" }),
    ];
    for (const q of reads) {
      const text = render(q).sql;
      expect(text.startsWith("WITH souq_eligible AS (")).toBe(true);
      expect(text.match(/\bWITH\b/g)).toHaveLength(1);
      expect(text).toContain("souq_flagged AS (");
      expect(text).toContain("JOIN souq_eligible fe ON fe.id = fp.store_id");
      expect(text).toContain("WHERE fp.status = 'active' AND fp.deleted_at IS NULL");
      expect(text).toContain("SELECT e.* FROM souq_eligible e");
      expect(text).toContain("ff.store_id = e.id AND ff.adult");
      expect(text).toContain("fa.adult >= 5 AND fa.adult * 100 >= 20 * (SELECT count(*) FROM products fa_p");
      expect(text).toContain("AND NOT EXISTS (SELECT 1 FROM souq_flagged fx WHERE fx.id = p.id)");
      for (const cte of ["souq_eligible", "souq_flagged", "souq_stores", "souq_ranked"]) {
        expect(text.split(`${cte} AS (`)).toHaveLength(2);
      }
    }
  });
});

describe("souqFacetsSql", () => {
  it("ignores the store, price, rating, sale and stock filters", () => {
    const { params } = render(
      souqFacetsSql({
        scope: { categoryIds: ["c1"] },
        query: query({ q: "shoes", stores: ["shop-a"], priceMin: 10, priceMax: 90, minRating: 4, onSale: true, inStock: true }),
        exclusions: false,
      }),
    );
    expect(params).toContain("c1");
    expect(params).toContain("%shoes%");
    for (const value of ["shop-a", 10, 90]) expect(params).not.toContain(value);
  });
});

describe("souqStoresSql", () => {
  it("selects the store's default language and binds the subdomain", () => {
    const { sql: text, params } = render(souqStoresSql({ exclusions: false, subdomain: "shop-a" }));
    expect(text).toContain("ss.default_locale");
    expect(text).not.toContain("shop-a");
    expect(params).toContain("shop-a");
  });

  it("selects the store's created_at (on Tallaby since)", () => {
    expect(render(souqStoresSql({ exclusions: false })).sql).toContain("ss.created_at");
  });
});

describe("souqStoreShowcaseSql", () => {
  const text = render(souqStoreShowcaseSql({ exclusions: false })).sql;

  it("reads every store's thumbs and categories in one query over the listed, deduped set", () => {
    expect(text.match(/\bWITH\b/g)).toHaveLength(1);
    expect(text).toContain("souq_ranked");
    expect(text).toContain("PARTITION BY x.store_id ORDER BY x.created_at DESC NULLS LAST, x.id ASC");
    expect(text).toContain("WHERE n <= 3");
    expect(text).toContain("json_agg(DISTINCT category_id::text)");
    expect(text).not.toMatch(/WHERE ss\.subdomain/);
  });

  it("skips photo values that cannot be a photo", () => {
    expect(text).toContain(String.raw`~* '^(https?:)?//[^/]+\.[^/]+/.'`);
    expect(text).toContain(String.raw`~* '\.[a-z0-9]{2,5}$'`);
  });

  it("reads exclusions only once the table exists", () => {
    expect(text).not.toContain("souq_product_exclusions");
    expect(render(souqStoreShowcaseSql({ exclusions: true })).sql).toContain("souq_product_exclusions");
  });
});

describe("souqProductRefSql", () => {
  it("binds the subdomain and slug and reads the listed, deduped set", () => {
    const { sql: text, params } = render(
      souqProductRefSql({ exclusions: false, subdomain: "shop-a", slug: "red-shoe'; --", locale: "ar" }),
    );
    expect(text).toContain("souq_ranked");
    expect(text).not.toContain("shop-a");
    expect(text).not.toContain("red-shoe");
    expect(params).toContain("shop-a");
    expect(params).toContain("red-shoe'; --");
    expect(text).toMatch(/LIMIT 1\s*$/);
  });

  it("reads exclusions only once the table exists", () => {
    const off = render(souqProductRefSql({ exclusions: false, subdomain: "s", slug: "x", locale: "ar" })).sql;
    const on = render(souqProductRefSql({ exclusions: true, subdomain: "s", slug: "x", locale: "ar" })).sql;
    expect(off).not.toContain("souq_product_exclusions");
    expect(on).toContain("souq_product_exclusions");
  });

  it("looks the page locale's slug up first", () => {
    const { params } = render(souqProductRefSql({ exclusions: false, subdomain: "s", slug: "x", locale: "en" }));
    expect(params.indexOf("en")).toBeLessThan(params.indexOf("ar"));
  });
});

describe("souqCategoryStatsSql", () => {
  const text = render(souqCategoryStatsSql({ exclusions: false })).sql;

  it("counts and picks each category's first photo in one query over the listed, deduped set", () => {
    expect(text).toContain("souq_ranked");
    expect(text).toContain("GROUP BY category_id");
    expect(text).toContain("DISTINCT ON (x.category_id)");
    expect(text).toContain("ORDER BY x.category_id, x.created_at ASC NULLS LAST, x.id ASC");
    expect(text).toContain("first_image_key");
    expect(text).toContain("first_created_ms");
    expect(text).toContain("first_product_id");
    expect(text.match(/\bWITH\b/g)).toHaveLength(1);
  });

  it("skips photo values that cannot be a photo", () => {
    expect(text).toContain(String.raw`~* '^(https?:)?//[^/]+\.[^/]+/.'`);
    expect(text).toContain(String.raw`~* '\.[a-z0-9]{2,5}$'`);
  });

  it("reads exclusions only once the table exists", () => {
    expect(text).not.toContain("souq_product_exclusions");
    expect(render(souqCategoryStatsSql({ exclusions: true })).sql).toContain("souq_product_exclusions");
  });
});

describe("souqStoreCategoryPhotosSql", () => {
  const storeId = "00000000-0000-4000-8000-000000000001";
  const built = render(souqStoreCategoryPhotosSql({ exclusions: false, storeId }));

  it("is one query for all the store's categories, oldest listed product first, store bound as a parameter", () => {
    expect(built.sql).toContain("DISTINCT ON (x.category_id)");
    expect(built.sql).toContain("ORDER BY x.category_id, x.created_at ASC NULLS LAST, x.id ASC");
    expect(built.sql).toContain("r.store_id = $");
    expect(built.sql).not.toContain(storeId);
    expect(built.params).toContain(storeId);
    expect(built.sql.match(/\bWITH\b/g)).toHaveLength(1);
    expect(built.sql).toContain("souq_ranked");
  });

  it("skips unusable photo values", () => {
    expect(built.sql).toContain(String.raw`~* '\.[a-z0-9]{2,5}$'`);
  });
});

describe("migration 0195 exclusions", () => {
  const base = { query: query(), scope: {}, locale: "ar" as const, limit: 24, offset: 0 };

  it("hides admin-hidden stores only once souq_store_exclusions exists", () => {
    const off = render(souqListingSql({ ...base, exclusions: { products: true, stores: false } })).sql;
    expect(off).toContain("souq_product_exclusions");
    expect(off).not.toContain("souq_store_exclusions");
    const on = render(souqListingSql({ ...base, exclusions: { products: false, stores: true } })).sql;
    expect(on).toContain("souq_store_exclusions sx WHERE sx.store_id = stores.id");
    expect(on).not.toContain("souq_product_exclusions");
  });

  it("reads both tables with `true` and neither with `false`", () => {
    const both = render(souqStoresSql({ exclusions: true })).sql;
    expect(both).toContain("souq_product_exclusions");
    expect(both).toContain("souq_store_exclusions");
    const none = render(souqStoresSql({ exclusions: false })).sql;
    expect(none).not.toContain("souq_product_exclusions");
    expect(none).not.toContain("souq_store_exclusions");
  });

  it("hides any product row, whoever hid it", () => {
    const text = render(souqCategoryStatsSql({ exclusions: { products: true, stores: true } })).sql;
    expect(text).toContain("NOT EXISTS (SELECT 1 FROM souq_product_exclusions x WHERE x.product_id = p.id)");
    expect(text).not.toContain("hidden_by");
  });
});
