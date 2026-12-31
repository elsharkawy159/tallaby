import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import postgres from "postgres";
import { afterAll, describe, expect, it } from "vitest";

/**
 * First payments in the database (0249, F-202d). Every test runs in a transaction that
 * rolls back. Skipped when TEST_DATABASE_URL is unset.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const MIGRATION = readFileSync(path.resolve(__dirname, "../../../db/migrations/0249_first_payments.sql"), "utf8");
const TABLES = ["merchant_first_payments", "sales_payment_minimums", "sales_settings"];

type Tx = postgres.TransactionSql;

describe.skipIf(!TEST_DATABASE_URL)("the first payments migration (integration)", { timeout: 60_000 }, () => {
  const client = postgres(TEST_DATABASE_URL ?? "postgres://unused", { prepare: false, max: 1, onnotice: () => {} });
  afterAll(() => client.end());

  async function rolledBack(run: (tx: Tx) => Promise<void>) {
    const done = new Error("roll back");
    await client
      .begin(async (tx) => {
        await run(tx);
        throw done;
      })
      .catch((error) => {
        if (error !== done) throw error;
      });
  }

  const shape = async (tx: Tx) => {
    const tables = [...TABLES, "sales_credits"];
    return {
      columns: [...(await tx`SELECT table_name, column_name, data_type, is_nullable, column_default FROM information_schema.columns WHERE table_schema = 'public' AND table_name = ANY(${tables}) ORDER BY 1, 2`)],
      constraints: [...(await tx`SELECT conrelid::regclass::text AS on_table, conname, pg_get_constraintdef(oid) AS def FROM pg_constraint WHERE conrelid::regclass::text = ANY(${tables}) AND contype <> 'n' ORDER BY 1, 2`)],
      indexes: [...(await tx`SELECT indexname, indexdef FROM pg_indexes WHERE schemaname = 'public' AND tablename = ANY(${tables}) ORDER BY 1`)],
    };
  };
  const dropAll = (tx: Tx) => tx.unsafe(`DROP TABLE ${TABLES.join(", ")}; DROP INDEX sales_credits_pending_idx; ALTER TABLE sales_credits DROP COLUMN flag;`);

  async function merchant(tx: Tx, email?: string) {
    const id = randomUUID();
    const slug = `fp-${id.slice(0, 13)}`;
    const address = email ?? `${slug}@example.test`;
    await tx`INSERT INTO auth.users (id) VALUES (${id}) ON CONFLICT DO NOTHING`;
    await tx`INSERT INTO users (id, email, is_guest, role) VALUES (${id}, ${address}, false, 'seller') ON CONFLICT (id) DO UPDATE SET email = ${address}`;
    await tx`INSERT INTO sellers (id, business_name, display_name, slug, subdomain, support_email) VALUES (${id}, ${slug}, ${slug}, ${slug}, ${slug}, 's@example.test')`;
    return id;
  }
  async function paid(tx: Tx, seller: string, amount: string, at: string, { status = "succeeded", plan = false } = {}) {
    const id = randomUUID();
    const [entry] = await tx`INSERT INTO wallet_transactions (seller_id, type, amount, reference_type, reference_id, created_at) VALUES (${seller}, 'top_up', ${amount}, 'top_up', ${id}, ${at}) RETURNING id`;
    await tx`INSERT INTO seller_wallet_top_ups (id, seller_id, amount, status, transaction_id, metadata, created_at)
      VALUES (${id}, ${seller}, ${amount}, ${status}, ${entry!.id}, ${plan ? tx.json({ plan: { plan: "pro", interval: "monthly" } }) : null}, ${at})`;
    return id;
  }
  const saved = async (tx: Tx, id: string) => (await tx`SELECT amount, kind, top_up_id, rewardable FROM merchant_first_payments WHERE merchant_account_id = ${id}`)[0];

  it("builds from nothing what schema.ts says", () =>
    rolledBack(async (tx) => {
      const mirrored = await shape(tx);
      await dropAll(tx);
      await tx.unsafe(MIGRATION);
      expect(await shape(tx)).toEqual(mirrored);
      expect([...(await tx`SELECT first_payment_min, validation_days, first_payments_since = now() AS now FROM sales_settings`)]).toEqual([{ first_payment_min: "300.00", validation_days: 14, now: true }]);
      expect([...(await tx`SELECT starts_at::text, amount, set_by FROM sales_payment_minimums`)]).toEqual([{ starts_at: "-infinity", amount: "300.00", set_by: null }]);
    }));

  it("fills one row for everybody who paid before: the first of at least EGP 300, else the first", () =>
    rolledBack(async (tx) => {
      const [both, small, plan, never, other, own, test] = [
        await merchant(tx), await merchant(tx), await merchant(tx), await merchant(tx), await merchant(tx), await merchant(tx, "Seller@tallaby.com"), await merchant(tx, "try@example.test"),
      ];
      await paid(tx, both, "299.99", "2025-01-01T10:00:00Z");
      const reached = await paid(tx, both, "300.00", "2025-02-01T10:00:00Z");
      await paid(tx, both, "900.00", "2025-03-01T10:00:00Z");
      const first = await paid(tx, small, "150.00", "2025-01-01T10:00:00Z");
      await paid(tx, small, "250.00", "2025-02-01T10:00:00Z");
      const bought = await paid(tx, plan, "499.00", "2025-01-01T10:00:00Z", { plan: true });
      await paid(tx, never, "400.00", "2025-01-01T10:00:00Z", { status: "failed" });
      // An admin's gift: a wallet entry and no top-up.
      await tx`INSERT INTO wallet_transactions (seller_id, type, amount) VALUES (${other}, 'adjustment', 500)`;
      await paid(tx, own, "400.00", "2025-01-01T10:00:00Z");
      await paid(tx, test, "400.00", "2025-01-01T10:00:00Z");

      await dropAll(tx);
      await tx`SELECT set_config('tallaby.top_up_test_accounts', 'x@example.test, TRY@example.test', true)`;
      await tx.unsafe(MIGRATION);
      expect(await saved(tx, both)).toEqual({ amount: "300.00", kind: "top_up", top_up_id: reached, rewardable: false });
      expect(await saved(tx, small)).toEqual({ amount: "150.00", kind: "top_up", top_up_id: first, rewardable: false });
      expect(await saved(tx, plan)).toEqual({ amount: "499.00", kind: "subscription", top_up_id: bought, rewardable: false });
      for (const id of [never, other, own, test]) expect(await saved(tx, id)).toBeUndefined();
      expect([...(await tx`SELECT 1 FROM merchant_first_payments WHERE rewardable`)]).toEqual([]);
    }));

  it("dates a top-up without its wallet entry by the day it was made, so an old customer stays old", () =>
    rolledBack(async (tx) => {
      const seller = await merchant(tx);
      const id = await paid(tx, seller, "400.00", "2025-01-01T10:00:00Z");
      await tx`UPDATE seller_wallet_top_ups SET transaction_id = NULL, updated_at = now() + interval '1 day' WHERE id = ${id}`;
      await dropAll(tx);
      await tx.unsafe(MIGRATION);
      expect(await saved(tx, seller)).toEqual({ amount: "400.00", kind: "top_up", top_up_id: id, rewardable: false });
    }));

  it("a second run keeps the start, the settings and the rows, and never takes a new payment for an old one", () =>
    rolledBack(async (tx) => {
      const [old, fresh] = [await merchant(tx), await merchant(tx)];
      await paid(tx, old, "300.00", "2025-01-01T10:00:00Z");
      await dropAll(tx);
      await tx.unsafe(MIGRATION);
      await tx`UPDATE sales_settings SET first_payments_since = '2026-01-02 03:04:05+00', first_payment_min = 500, validation_days = 7`;
      await tx`INSERT INTO sales_payment_minimums (starts_at, amount) VALUES ('2026-01-02 04:00:00+00', 500)`;
      await paid(tx, fresh, "600.00", "2026-01-03T10:00:00Z");
      const rows = async () => [[...(await tx`SELECT * FROM sales_payment_minimums ORDER BY 1`)], [...(await tx`SELECT * FROM sales_settings`)], [...(await tx`SELECT * FROM merchant_first_payments ORDER BY 1`)]];
      const before = { shape: await shape(tx), rows: await rows() };
      await tx.unsafe(MIGRATION);
      expect({ shape: await shape(tx), rows: await rows() }).toEqual(before);
      expect(await saved(tx, fresh)).toBeUndefined();
    }));

  it("judges an old payment by the 300 of its time, whatever the setting is now", () =>
    rolledBack(async (tx) => {
      const seller = await merchant(tx);
      await paid(tx, seller, "250.00", "2025-01-01T10:00:00Z");
      const reached = await paid(tx, seller, "300.00", "2025-02-01T10:00:00Z");
      await paid(tx, seller, "600.00", "2025-03-01T10:00:00Z");
      await dropAll(tx);
      await tx.unsafe(MIGRATION);
      await tx`UPDATE sales_settings SET first_payment_min = 500`;
      await tx`INSERT INTO sales_payment_minimums (starts_at, amount) VALUES (now(), 500)`;
      await tx`DELETE FROM merchant_first_payments`;
      await tx.unsafe(MIGRATION);
      expect(await saved(tx, seller)).toMatchObject({ top_up_id: reached, amount: "300.00" });
    }));

  it("keeps the tables to the server, and links to nobody's row", () =>
    rolledBack(async (tx) => {
      await dropAll(tx);
      await tx.unsafe(MIGRATION);
      for (const table of TABLES) {
        const [row] = await tx`
          SELECT relrowsecurity AS rls,
                 (SELECT count(*)::int FROM pg_policies WHERE schemaname = 'public' AND tablename = ${table}) AS policies,
                 (SELECT count(*)::int FROM pg_constraint WHERE contype = 'f' AND conrelid = ${table}::regclass) AS links,
                 EXISTS (SELECT 1 FROM unnest(ARRAY['anon', 'authenticated']) r, unnest(ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER']) p
                          WHERE has_table_privilege(r, ${table}, p)) AS open
            FROM pg_class WHERE oid = ${table}::regclass`;
        expect(row, table).toEqual({ rls: true, policies: 0, links: 0, open: false });
      }
    }));

  it("flags only a credit that waits", () =>
    rolledBack(async (tx) => {
      const credit = (state: string, flag: string | null, outside = false) =>
        tx.savepoint((inner) => inner`INSERT INTO sales_credits (member_id, kind, merchant_account_id, event_at, month, state, flag, reason, approved_at, outside_days) VALUES (${randomUUID()}, 'paying', ${randomUUID()}, now(), '2026-12', ${state}, ${flag}, 'Why', ${state === "approved" ? "2026-12-01" : null}, ${outside})`);
      await credit("approved", null);
      await credit("pending", "account_deletion");
      await credit("pending", "reopened");
      // Out only until the working days are right again.
      await credit("rejected", "reopened", true);
      await expect(credit("rejected", "reopened")).rejects.toThrow("sales_credits_flag_check");
      await expect(credit("approved", "reopened")).rejects.toThrow("sales_credits_flag_check");
      await expect(credit("pending", "other")).rejects.toThrow("sales_credits_flag_check");
    }));
});
