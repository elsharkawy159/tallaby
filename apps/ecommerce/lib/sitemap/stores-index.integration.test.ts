import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createAuthUsers } from "../../../../packages/db/src/testing/auth-users";

/**
 * Which stores the stores index lists (ROADMAP.md F-185). Runs only when
 * TEST_DATABASE_URL is set, with sellers of its own, removed afterwards.
 * Never point it at production.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
if (TEST_DATABASE_URL) process.env.DATABASE_URL = TEST_DATABASE_URL;

vi.mock("next/cache", () => ({
  unstable_cache: (fn: (...a: unknown[]) => unknown) => fn,
  revalidateTag: () => {},
  revalidatePath: () => {},
  cacheLife: () => {},
  cacheTag: () => {},
}));

type Case = { key: string; listed: boolean; paid?: boolean; site?: string; seo?: object; product?: "active" | "draft" | "trashed"; domain?: boolean; deleted?: boolean };

const CASES: Case[] = [
  { key: "live", listed: true },
  { key: "unpaid", listed: false, paid: false },
  { key: "draft-site", listed: false, site: "draft" },
  { key: "switched-off", listed: false, site: "unpublished" },
  { key: "indexing-off", listed: false, seo: { indexing: false } },
  { key: "no-product", listed: false, product: "draft" },
  { key: "trashed-product", listed: false, product: "trashed" },
  { key: "own-domain", listed: false, domain: true },
  { key: "deleted", listed: false, deleted: true },
];

describe.skipIf(!TEST_DATABASE_URL)("readIndexedStores", { timeout: 60_000 }, () => {
  const run = randomUUID().slice(0, 8);
  const sellers = new Map(CASES.map((c) => [c.key, randomUUID()]));
  const sub = (key: string) => `si-${run}-${key}`;
  let dbm: typeof import("@workspace/db");

  beforeAll(async () => {
    dbm = await import("@workspace/db");
    const { db, sql } = dbm;
    await createAuthUsers(...sellers.values());
    const [category] = (await db.execute(sql`SELECT id FROM categories LIMIT 1`)) as unknown as { id: string }[];
    for (const c of CASES) {
      const seller = sellers.get(c.key)!;
      const slug = sub(c.key);
      await db.execute(sql`INSERT INTO users (id, email, full_name) VALUES (${seller}, ${`${slug}@test.local`}, 'T') ON CONFLICT (id) DO NOTHING`);
      await db.execute(sql`INSERT INTO sellers (id, business_name, display_name, slug, support_email, status) VALUES (${seller}, ${slug}, ${slug}, ${slug}, ${`${slug}@test.local`}, 'approved')`);
      // A trigger made the seller's store.
      const [store] = (await db.execute(sql`UPDATE stores SET subdomain = ${slug}, status = 'active', site_status = ${c.site ?? "published"},
        seo = ${JSON.stringify(c.seo ?? {})}::jsonb, catalog_mode = 'all', deleted_at = ${c.deleted ? new Date().toISOString() : null}
        WHERE seller_id = ${seller} RETURNING id`)) as unknown as { id: string }[];
      await db.execute(sql`INSERT INTO products (id, seller_id, store_id, category_id, status, quantity, price, deleted_at)
        VALUES (${randomUUID()}, ${seller}, ${store!.id}, ${category!.id}, ${c.product === "draft" ? "draft" : "active"}, 5, '{"final": 10}'::jsonb, ${c.product === "trashed" ? new Date().toISOString() : null})`);
      if (c.paid !== false) await db.execute(sql`INSERT INTO seller_wallet (seller_id, balance) VALUES (${seller}, 50) ON CONFLICT (seller_id) DO UPDATE SET balance = 50`);
      if (c.domain) await db.execute(sql`INSERT INTO seller_custom_domains (seller_id, store_id, domain, status) VALUES (${seller}, ${store!.id}, ${`${slug}.com`}, 'active')`);
    }
  });

  afterAll(async () => {
    const { db, sql } = dbm;
    for (const seller of sellers.values()) {
      await db.execute(sql`DELETE FROM products WHERE seller_id = ${seller}`);
      await db.execute(sql`DELETE FROM seller_custom_domains WHERE seller_id = ${seller}`);
      await db.execute(sql`DELETE FROM seller_wallet WHERE seller_id = ${seller}`);
      await db.execute(sql`DELETE FROM stores WHERE seller_id = ${seller}`);
      await db.execute(sql`DELETE FROM sellers WHERE id = ${seller}`);
      await db.execute(sql`DELETE FROM users WHERE id = ${seller}`);
    }
  });

  it.each([false, true])("lists only live, paid, indexable stores on our domain (catalog split: %s)", async (split) => {
    const { readIndexedStores } = await import("./stores-index.server");
    const rows = (await readIndexedStores(split)).filter((r) => r.subdomain.startsWith(`si-${run}-`));
    expect(rows.map((r) => r.subdomain)).toEqual(CASES.filter((c) => c.listed).map((c) => sub(c.key)));
    expect(rows[0]!.lastModified).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/);
  });
});
