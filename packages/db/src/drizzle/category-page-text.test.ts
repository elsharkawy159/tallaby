import { readFileSync } from "node:fs";
import { getTableConfig } from "drizzle-orm/pg-core";
import postgres from "postgres";
import { describe, expect, it } from "vitest";
import { sellerProductCategories } from "./schema";

const SQL = readFileSync(new URL("../../migrations/0221_category_page_text.sql", import.meta.url), "utf8");
const CHECK = "seller_product_categories_page_text_check";

describe("0221 category page text", () => {
  it("is additive, guarded and transactional", () => {
    expect(SQL).not.toMatch(/^\s*(DROP|DELETE FROM|TRUNCATE|UPDATE )/im);
    expect(SQL).toMatch(/^BEGIN;$/m);
    expect(SQL).toMatch(/^COMMIT;$/m);
    expect(SQL).toMatch(/ADD COLUMN IF NOT EXISTS page_text jsonb NOT NULL DEFAULT '\{\}'::jsonb/);
  });

  it("mirrors the schema", () => {
    expect(sellerProductCategories.pageText.name).toBe("page_text");
    expect(sellerProductCategories.pageText.notNull).toBe(true);
    expect(sellerProductCategories.pageText.default).toEqual({});
    expect(getTableConfig(sellerProductCategories).checks.map((c) => c.name)).toContain(CHECK);
  });
});

/** Runs the migration body twice in one transaction on a scratch database and rolls back. Skipped without TEST_DATABASE_URL. */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

describe.skipIf(!TEST_DATABASE_URL)("0221 category page text (integration)", () => {
  it("is idempotent, defaults to an empty object and accepts only objects", async () => {
    const client = postgres(TEST_DATABASE_URL ?? "postgres://unused", { prepare: false, max: 1 });
    const body = SQL.replace(/^BEGIN;$/m, "").replace(/^COMMIT;$/m, "");
    try {
      await client.unsafe("BEGIN");
      // As before the migration, whatever the scratch database was built from.
      await client.unsafe("ALTER TABLE public.seller_product_categories DROP COLUMN IF EXISTS page_text");
      await client.unsafe(body);
      await client.unsafe(body);
      const [column] = await client.unsafe<{ is_nullable: string; column_default: string }[]>(
        `SELECT is_nullable, column_default FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'seller_product_categories' AND column_name = 'page_text'`,
      );
      expect(column).toEqual({ is_nullable: "NO", column_default: "'{}'::jsonb" });
      const checks = await client.unsafe<{ def: string }[]>(`SELECT pg_get_constraintdef(oid) AS def FROM pg_constraint WHERE conname = '${CHECK}'`);
      expect(checks).toHaveLength(1);
      expect(checks[0]!.def).toContain("jsonb_typeof(page_text) = 'object'");
    } finally {
      await client.unsafe("ROLLBACK").catch(() => undefined);
      await client.end();
    }
  });
});
