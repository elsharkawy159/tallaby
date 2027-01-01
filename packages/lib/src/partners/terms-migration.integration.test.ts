import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import postgres from "postgres";
import { afterAll, describe, expect, it } from "vitest";

/**
 * Partners' own terms in the database (0264, F-202d). Every test runs in a transaction that
 * rolls back. Skipped when TEST_DATABASE_URL is unset.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const MIGRATION = readFileSync(path.resolve(__dirname, "../../../db/migrations/0264_partner_terms.sql"), "utf8");

type Tx = postgres.TransactionSql;

describe.skipIf(!TEST_DATABASE_URL)("the partner terms migration (integration)", { timeout: 60_000 }, () => {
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
  /** The name of the rule or the message that refused it. The transaction goes on. */
  const refusal = async (tx: Tx, run: (sp: Tx) => Promise<unknown>) =>
    tx.savepoint(async (sp) => void (await run(sp))).then(
      () => null,
      (error: { constraint_name?: string; message: string }) => error.constraint_name ?? error.message,
    );

  const shape = async (tx: Tx) => ({
    columns: [...(await tx`SELECT column_name, data_type, is_nullable, column_default FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'partner_terms' ORDER BY 1`)],
    constraints: [...(await tx`SELECT conname, pg_get_constraintdef(oid) AS def FROM pg_constraint WHERE conrelid = 'partner_terms'::regclass AND contype <> 'n' ORDER BY 1`)],
    indexes: [...(await tx`SELECT indexname, indexdef FROM pg_indexes WHERE schemaname = 'public' AND tablename = 'partner_terms' ORDER BY 1`)],
    bells: [...(await tx`SELECT pg_get_constraintdef(oid) AS def FROM pg_constraint WHERE conname = 'partner_notifications_type_check'`)],
  });

  async function partner(tx: Tx) {
    const id = randomUUID();
    const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const code = Array.from({ length: 7 }, () => letters[Math.floor(Math.random() * letters.length)]).join("");
    await tx`INSERT INTO partners (id, name, referral_code) VALUES (${id}, 'Omar', ${code})`;
    return id;
  }
  type Row = { percent?: number; months?: number; applies_to?: string; note?: string; effective_from?: string };
  const add = (tx: Tx, partnerId: string, row: Row = {}) =>
    tx`INSERT INTO partner_terms ${tx({ partner_id: partnerId, percent: 25, months: 12, applies_to: "new", admin_id: randomUUID(), note: "Agreed", ...row })} RETURNING id`;

  it("builds from nothing what schema.ts says, and adds no terms", () =>
    rolledBack(async (tx) => {
      const mirrored = await shape(tx);
      await tx.unsafe("DROP TABLE partner_terms; DROP FUNCTION partner_terms_guard();");
      await tx.unsafe(MIGRATION);
      expect(await shape(tx)).toEqual(mirrored);
      expect(mirrored.bells[0]!.def).toContain("'terms_changed'");
      expect([...(await tx`SELECT id FROM partner_terms`)]).toEqual([]);
    }));

  it("keeps every row, and a bell type added later, when it runs again", () =>
    rolledBack(async (tx) => {
      const id = await partner(tx);
      await add(tx, id);
      await tx.unsafe("ALTER TABLE partner_notifications DROP CONSTRAINT partner_notifications_type_check, ADD CONSTRAINT partner_notifications_type_check CHECK (type IN ('terms_changed', 'later_type'))");
      const before = await shape(tx);
      await tx.unsafe(MIGRATION);
      expect(await shape(tx)).toEqual(before);
      expect(await tx`SELECT id FROM partner_terms WHERE partner_id = ${id}`).toHaveLength(1);
    }));

  it("takes whole numbers in their range only", () =>
    rolledBack(async (tx) => {
      const id = await partner(tx);
      for (const row of [{ percent: 1, months: 1 }, { percent: 100, months: 120, applies_to: "all" }]) expect(await refusal(tx, (sp) => add(sp, id, row))).toBeNull();
      for (const percent of [0, 101, -5]) expect(await refusal(tx, (sp) => add(sp, id, { percent }))).toBe("partner_terms_percent_check");
      for (const months of [0, 121]) expect(await refusal(tx, (sp) => add(sp, id, { months }))).toBe("partner_terms_months_check");
      expect(await refusal(tx, (sp) => add(sp, id, { applies_to: "some" }))).toBe("partner_terms_applies_to_check");
      for (const note of ["ab", "a".repeat(501)]) expect(await refusal(tx, (sp) => add(sp, id, { note }))).toBe("partner_terms_note_check");
      expect(await refusal(tx, (sp) => add(sp, randomUUID()))).toBe("partner_terms_partner_id_fkey");
      const at = "2026-12-01T10:00:00Z";
      await add(tx, id, { effective_from: at });
      expect(await refusal(tx, (sp) => add(sp, id, { effective_from: at }))).toBe("partner_terms_partner_from_idx");
    }));

  it("is never edited or deleted, except with its partner", () =>
    rolledBack(async (tx) => {
      const id = await partner(tx);
      await add(tx, id);
      expect(await refusal(tx, (sp) => sp`UPDATE partner_terms SET percent = 50 WHERE partner_id = ${id}`)).toContain("append-only");
      expect(await refusal(tx, (sp) => sp`DELETE FROM partner_terms WHERE partner_id = ${id}`)).toContain("append-only");
      await tx`DELETE FROM partners WHERE id = ${id}`;
      expect(await tx`SELECT id FROM partner_terms WHERE partner_id = ${id}`).toHaveLength(0);
    }));

  it("is closed to the browser's roles", () =>
    rolledBack(async (tx) => {
      const [row] = await tx`SELECT relrowsecurity AS rls,
        (SELECT count(*)::int FROM pg_policies WHERE tablename = 'partner_terms') AS policies,
        has_table_privilege('anon', 'partner_terms', 'SELECT') OR has_table_privilege('authenticated', 'partner_terms', 'SELECT') AS readable
        FROM pg_class WHERE oid = 'partner_terms'::regclass`;
      expect(row).toEqual({ rls: true, policies: 0, readable: false });
    }));
});
