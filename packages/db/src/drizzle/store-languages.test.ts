import { readFileSync } from "node:fs";
import { getTableConfig } from "drizzle-orm/pg-core";
import postgres from "postgres";
import { describe, expect, it } from "vitest";
import {
  productTranslations,
  sellerProductBrands,
  sellerProductCategories,
  storefrontUiLanguages,
  storefrontUiTranslations,
  stores,
} from "./schema";

const SQL = readFileSync(new URL("../../migrations/0210_store_languages.sql", import.meta.url), "utf8");
const FORMAT = "^[a-z]{2,3}(-[A-Z]{2})?$";

function checkSql(table: Parameters<typeof getTableConfig>[0], name: string): string {
  const check = getTableConfig(table).checks.find((c) => c.name === name);
  expect(check, name).toBeDefined();
  return check!.value.queryChunks.map((c) => (typeof c === "object" && c && "value" in c ? (c.value as string[]).join("") : "")).join("");
}

describe("0210 store languages", () => {
  it("is additive, guarded and transactional", () => {
    expect(SQL).not.toMatch(/^\s*(DROP TABLE|DROP COLUMN|DELETE FROM|TRUNCATE|UPDATE )/im);
    expect(SQL).toMatch(/^BEGIN;$/m);
    expect(SQL).toMatch(/^COMMIT;$/m);
    // Each CHECK swap runs only while the live definition isn't the new one.
    expect(SQL.match(/pg_get_constraintdef\(oid\) LIKE '%\^\[a-z\]\{2,3\}\(-\[A-Z\]\{2\}\)\?\$%'/g)).toHaveLength(2);
    for (const t of ["seller_product_categories", "seller_product_brands"])
      expect(SQL).toMatch(new RegExp(`ALTER TABLE public\\.${t}\\s+ADD COLUMN IF NOT EXISTS translations jsonb NOT NULL DEFAULT '\\{\\}'::jsonb`));
    expect(SQL).toMatch(/CREATE TABLE IF NOT EXISTS public\.storefront_ui_translations/);
    expect(SQL).toMatch(/CREATE TABLE IF NOT EXISTS public\.storefront_ui_languages/);
    expect(SQL).toMatch(/ALTER TABLE public\.storefront_ui_translations ENABLE ROW LEVEL SECURITY/);
    expect(SQL).toMatch(/ALTER TABLE public\.storefront_ui_languages ENABLE ROW LEVEL SECURITY/);
    expect(SQL).not.toMatch(/CREATE POLICY/i);
    expect(SQL).toMatch(/REFERENCES public\.sellers\(id\) ON DELETE SET NULL/);
  });

  it("mirrors the schema", () => {
    expect(checkSql(stores, "stores_default_locale_check")).toContain(FORMAT);
    expect(checkSql(productTranslations, "product_translations_locale_check")).toContain(FORMAT);
    for (const table of [sellerProductCategories, sellerProductBrands]) {
      expect(table.translations.name).toBe("translations");
      expect(table.translations.notNull).toBe(true);
      expect(table.translations.default).toEqual({});
    }
    checkSql(sellerProductCategories, "seller_product_categories_translations_check");
    checkSql(sellerProductBrands, "seller_product_brands_translations_check");
    expect(getTableConfig(storefrontUiTranslations).primaryKeys[0]!.columns.map((c) => c.name)).toEqual(["locale", "key"]);
    expect(storefrontUiTranslations.origin.default).toBe("ai");
    expect(storefrontUiLanguages.locale.primary).toBe(true);
    expect(storefrontUiLanguages.status.default).toBe("pending");
    const fk = getTableConfig(storefrontUiLanguages).foreignKeys[0]!;
    expect(fk.onDelete).toBe("set null");
    expect(fk.reference().columns.map((c) => c.name)).toEqual(["requested_by_seller_id"]);
  });
});

/**
 * Runs the migration body twice inside one transaction against a scratch
 * database, checks it, and rolls everything back. Skipped without
 * TEST_DATABASE_URL; never point it at staging or production.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

describe.skipIf(!TEST_DATABASE_URL)("0210 store languages (integration)", () => {
  it("is idempotent and enforces the new checks", async () => {
    const client = postgres(TEST_DATABASE_URL ?? "postgres://unused", { prepare: false, max: 1 });
    const body = SQL.replace(/^BEGIN;$/m, "").replace(/^COMMIT;$/m, "");
    const rejects = async (statement: string) => {
      await client.unsafe("SAVEPOINT s");
      const failed = await client.unsafe(statement).then(() => false, () => true);
      await client.unsafe("ROLLBACK TO SAVEPOINT s");
      return failed;
    };
    try {
      await client.unsafe("BEGIN");
      await client.unsafe(body);
      await client.unsafe(body);
      const defs = await client.unsafe<{ def: string }[]>(
        `SELECT pg_get_constraintdef(oid) AS def FROM pg_constraint
         WHERE conname IN ('stores_default_locale_check', 'product_translations_locale_check')`,
      );
      expect(defs).toHaveLength(2);
      for (const { def } of defs) expect(def).toContain(FORMAT);
      expect(await rejects(`INSERT INTO public.storefront_ui_translations (locale, key, value, source_hash) VALUES ('ar', 'k', 'v', 'h')`)).toBe(true);
      expect(await rejects(`INSERT INTO public.storefront_ui_translations (locale, key, value, source_hash) VALUES ('en', 'k', 'v', 'h')`)).toBe(true);
      expect(await rejects(`INSERT INTO public.storefront_ui_translations (locale, key, value, source_hash) VALUES ('fr', 'k', 'v', 'h')`)).toBe(false);
      expect(await rejects(`INSERT INTO public.storefront_ui_languages (locale) VALUES ('fr-FR')`)).toBe(true);
      expect(await rejects(`INSERT INTO public.storefront_ui_languages (locale) VALUES ('fr')`)).toBe(false);
      const [product] = await client.unsafe<{ id: string }[]>(`SELECT id FROM public.products LIMIT 1`);
      if (product) {
        expect(await rejects(`DELETE FROM public.product_translations WHERE product_id = '${product.id}' AND locale = 'fr';
          INSERT INTO public.product_translations (product_id, locale, title) VALUES ('${product.id}', 'fr', 'Titre')`)).toBe(false);
        expect(await rejects(`INSERT INTO public.product_translations (product_id, locale, title) VALUES ('${product.id}', 'FR', 'x')`)).toBe(true);
      }
    } finally {
      await client.unsafe("ROLLBACK").catch(() => undefined);
      await client.end();
    }
  });
});
