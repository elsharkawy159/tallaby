import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import postgres from "postgres";
import { afterAll, describe, expect, it } from "vitest";

/**
 * Where merchants come from, in the database (0248, F-202d). Every test runs in a
 * transaction that rolls back. Skipped when TEST_DATABASE_URL is unset.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const MIGRATION = readFileSync(path.resolve(__dirname, "../../../db/migrations/0248_merchant_origin.sql"), "utf8");
/** Adds a column to `sales_credits`, so schema.ts is what both build. */
const NEXT_MIGRATION = readFileSync(path.resolve(__dirname, "../../../db/migrations/0249_first_payments.sql"), "utf8");
const TABLES = ["merchant_acquisition_events", "merchant_acquisitions", "sales_credits"];

type Tx = postgres.TransactionSql;

describe.skipIf(!TEST_DATABASE_URL)("the merchant origin migration (integration)", { timeout: 60_000 }, () => {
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

  const shape = async (tx: Tx) => ({
    columns: [
      ...(await tx`SELECT table_name, column_name, data_type, is_nullable, column_default FROM information_schema.columns
         WHERE table_schema = 'public' AND (table_name = ANY(${TABLES}) OR (table_name = 'sellers' AND column_name = 'signup_origin')) ORDER BY 1, 2`),
    ],
    constraints: [
      ...(await tx`SELECT conrelid::regclass::text AS on_table, conname, pg_get_constraintdef(oid) AS def FROM pg_constraint
         WHERE conrelid::regclass::text = ANY(${TABLES}) AND contype <> 'n' ORDER BY 1, 2`),
    ],
    indexes: [...(await tx`SELECT indexname, indexdef FROM pg_indexes WHERE schemaname = 'public' AND tablename = ANY(${TABLES}) ORDER BY 1`)],
  });
  const startedAt = async (tx: Tx) => (await tx`SELECT changed_at::text AS at FROM platform_switches WHERE key = 'sales_origin_repair'`)[0]?.at;
  const dropAll = (tx: Tx) =>
    tx.unsafe(`DROP TABLE ${TABLES.join(", ")}; ALTER TABLE sellers DROP COLUMN signup_origin; DELETE FROM platform_switches WHERE key = 'sales_origin_repair';`);

  it("builds from nothing what schema.ts says, without rewriting sellers", () =>
    rolledBack(async (tx) => {
      const mirrored = await shape(tx);
      expect(new Set(mirrored.columns.map((column) => column.table_name))).toEqual(new Set([...TABLES, "sellers"]));
      const file = async () => (await tx`SELECT pg_relation_filenode('sellers') AS file`)[0]!.file;
      const before = await file();
      await dropAll(tx);
      await tx.unsafe(MIGRATION);
      await tx.unsafe(NEXT_MIGRATION);
      expect(await shape(tx)).toEqual(mirrored);
      expect(await file()).toBe(before);
      expect(mirrored.columns.find((column) => column.table_name === "sellers")).toMatchObject({ is_nullable: "YES", column_default: null });
    }));

  it("locks sellers last, only for its column", () => {
    const statements = MIGRATION.replace(/--.*$/gm, "");
    const afterLock = statements.slice(statements.indexOf("LOCK TABLE public.sellers"));
    expect(afterLock.match(/\b(?:CREATE|ALTER|REVOKE|INSERT|UPDATE)\b[^;]*/g)).toEqual(["ALTER TABLE public.sellers ADD COLUMN IF NOT EXISTS signup_origin jsonb"]);
    expect(statements.slice(0, -afterLock.length)).not.toMatch(/public\.sellers\b/);
    expect(afterLock).toMatch(/^[^;]*ACCESS EXCLUSIVE MODE NOWAIT;/);
  });

  it("a second run changes nothing, and never moves the day it starts", () =>
    rolledBack(async (tx) => {
      await tx`UPDATE platform_switches SET changed_at = '2026-01-02 03:04:05+00' WHERE key = 'sales_origin_repair'`;
      const before = { shape: await shape(tx), at: await startedAt(tx) };
      expect(before.at).toBeTruthy();
      await tx.unsafe(MIGRATION);
      expect({ shape: await shape(tx), at: await startedAt(tx) }).toEqual(before);
    }));

  it("keeps every table to the server: RLS on, no policies, nothing for anon or authenticated", () =>
    rolledBack(async (tx) => {
      // Also when the database gives new tables to both roles by default, as Supabase does.
      await dropAll(tx);
      await tx.unsafe(MIGRATION);
      for (const table of TABLES) {
        const [row] = await tx`
          SELECT relrowsecurity AS rls,
                 (SELECT count(*)::int FROM pg_policies WHERE schemaname = 'public' AND tablename = ${table}) AS policies,
                 EXISTS (SELECT 1 FROM unnest(ARRAY['anon', 'authenticated']) r, unnest(ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER']) p
                          WHERE has_table_privilege(r, ${table}, p)) AS open
            FROM pg_class WHERE oid = ${table}::regclass`;
        expect(row, table).toEqual({ rls: true, policies: 0, open: false });
      }
    }));

  it("links to nobody else's row, so a sign-up never waits for one", () =>
    rolledBack(async (tx) => {
      expect([...(await tx`SELECT conname FROM pg_constraint WHERE contype = 'f' AND conrelid::regclass::text = ANY(${TABLES})`)]).toEqual([]);
    }));

  it("credits a merchant once per kind, beside what was rejected, and has exactly one owner", () =>
    rolledBack(async (tx) => {
      const merchant = randomUUID();
      const credit = (kind: string, state = "approved", { approved = state === "approved", outside = false } = {}) =>
        tx.savepoint(
          (inner) => inner`INSERT INTO sales_credits (member_id, kind, merchant_account_id, event_at, month, state, reason, approved_at, outside_days)
            VALUES (${randomUUID()}, ${kind}, ${merchant}, now(), '2026-12', ${state}, 'Why', ${approved ? "2026-12-01" : null}, ${outside})`,
        );
      await credit("registered");
      await credit("paying");
      await expect(credit("registered")).rejects.toThrow("sales_credits_live_key");
      await expect(credit("registered", "pending")).rejects.toThrow("sales_credits_live_key");
      await credit("registered", "rejected");
      await credit("registered", "rejected", { outside: true });
      await expect(credit("registered", "approved", { approved: false })).rejects.toThrow("sales_credits_approved_check");
      await expect(credit("registered", "rejected", { approved: true })).rejects.toThrow("sales_credits_approved_check");
      await expect(credit("registered", "pending", { outside: true })).rejects.toThrow("sales_credits_outside_days_check");

      const owned = (kind: string, partner: string | null, member: string | null) =>
        tx.savepoint(
          (inner) => inner`INSERT INTO merchant_acquisitions (merchant_account_id, merchant_name, registered_at, source, owner_kind, owner_partner_id, owner_member_id)
            VALUES (${randomUUID()}, 'Shop', now(), 'direct', ${kind}, ${partner}, ${member})`,
        );
      await owned("none", null, null);
      await owned("partner", randomUUID(), null);
      await owned("employee", null, randomUUID());
      await expect(owned("employee", randomUUID(), randomUUID())).rejects.toThrow("merchant_acquisitions_owner_check");
      await expect(owned("partner", null, null)).rejects.toThrow("merchant_acquisitions_owner_check");
    }));

  it("an admin's move names the admin, one the system makes names nobody, and both have the clock's time", () =>
    rolledBack(async (tx) => {
      const move = (madeBy: string, actor: string | null) =>
        tx.savepoint(
          (inner) => inner`INSERT INTO merchant_acquisition_events (merchant_account_id, from_kind, to_kind, made_by, actor_id, reason)
            VALUES (${randomUUID()}, 'none', 'none', ${madeBy}, ${actor}, 'Why') RETURNING created_at > now() AS clock`,
        );
      expect([...(await move("admin", randomUUID()))]).toEqual([{ clock: true }]);
      await move("system", null);
      for (const [madeBy, actor] of [["admin", null], ["system", randomUUID()], ["other", null]] as const) await expect(move(madeBy, actor)).rejects.toThrow("merchant_acquisition_events_actor_check");
    }));

  it("a decided conflict says who decided it and why", () =>
    rolledBack(async (tx) => {
      const conflict = (at: string | null, by: string | null, reason: string | null) =>
        tx.savepoint(
          (inner) => inner`INSERT INTO merchant_acquisitions (merchant_account_id, merchant_name, registered_at, source, conflict_member_id, conflict_source, conflict_decided_at, conflict_decided_by, conflict_decision_reason)
            VALUES (${randomUUID()}, 'Shop', now(), 'direct', ${randomUUID()}, 'employee_link', ${at}, ${by}, ${reason})`,
        );
      await conflict(null, null, null);
      await conflict("2026-12-01", randomUUID(), "The partner brought them");
      for (const [by, reason] of [[null, "Why"], [randomUUID(), null]] as const) await expect(conflict("2026-12-01", by, reason)).rejects.toThrow("merchant_acquisitions_conflict_check");
    }));
});
