import { readFileSync } from "node:fs";
import path from "node:path";
import postgres from "postgres";
import { afterAll, describe, expect, it } from "vitest";

/**
 * Visits, source names and the contact permission, in the database (0254, F-202d). Every
 * test runs in a transaction that rolls back. Skipped when TEST_DATABASE_URL is unset.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const MIGRATION = readFileSync(path.resolve(__dirname, "../../../db/migrations/0254_partner_clicks_and_contact.sql"), "utf8");
/** It adds a bell type of its own to the list `schema.ts` mirrors. */
const PARTNER_TERMS = readFileSync(path.resolve(__dirname, "../../../db/migrations/0264_partner_terms.sql"), "utf8");
const TABLES = ["partner_link_clicks", "sales_link_clicks"];
const COLUMNS = ["referral_source", "partner_contact_consent_at"];

type Tx = postgres.TransactionSql;

describe.skipIf(!TEST_DATABASE_URL)("the clicks and contact migration (integration)", { timeout: 60_000 }, () => {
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
         WHERE table_schema = 'public' AND (table_name = ANY(${TABLES}) OR (table_name = 'sellers' AND column_name = ANY(${COLUMNS}))) ORDER BY 1, 2`),
    ],
    constraints: [
      ...(await tx`SELECT conrelid::regclass::text AS on_table, conname, pg_get_constraintdef(oid) AS def FROM pg_constraint
         WHERE (conrelid::regclass::text = ANY(${TABLES}) OR conname = 'partner_notifications_type_check') AND contype <> 'n' ORDER BY 1, 2`),
    ],
  });
  const before0254 = (tx: Tx) =>
    tx.unsafe(`DROP TABLE ${TABLES.join(", ")};
      ALTER TABLE sellers ${COLUMNS.map((column) => `DROP COLUMN ${column}`).join(", ")};
      DELETE FROM partner_notifications WHERE type = 'trial_ending';
      ALTER TABLE partner_notifications DROP CONSTRAINT partner_notifications_type_check;
      ALTER TABLE partner_notifications ADD CONSTRAINT partner_notifications_type_check CHECK (type IN (
        'merchant_signed_up', 'first_payment', 'commission_earned', 'identity_verified', 'identity_rejected', 'payout_paid', 'payout_rejected'));`);

  it("builds from 0253 what schema.ts says, without rewriting sellers", () =>
    rolledBack(async (tx) => {
      const mirrored = await shape(tx);
      expect(mirrored.columns.filter(({ table_name }) => table_name === "sellers")).toHaveLength(2);
      const file = async () => (await tx`SELECT pg_relation_filenode('sellers') AS file`)[0]!.file;
      const before = await file();
      await before0254(tx);
      await tx.unsafe(MIGRATION);
      await tx.unsafe(PARTNER_TERMS);
      expect(await shape(tx)).toEqual(mirrored);
      expect(await file()).toBe(before);
      expect(mirrored.columns.filter(({ table_name }) => table_name === "sellers").every((column) => column.is_nullable === "YES" && column.column_default === null)).toBe(true);
    }));

  it("a second run changes nothing, and keeps a bell type added later", () =>
    rolledBack(async (tx) => {
      await tx.unsafe(`ALTER TABLE partner_notifications DROP CONSTRAINT partner_notifications_type_check;
        ALTER TABLE partner_notifications ADD CONSTRAINT partner_notifications_type_check CHECK (type IN (
          'merchant_signed_up', 'first_payment', 'commission_earned', 'identity_verified', 'identity_rejected', 'payout_paid', 'payout_rejected', 'trial_ending', 'later'));`);
      const before = await shape(tx);
      await tx.unsafe(MIGRATION);
      expect(await shape(tx)).toEqual(before);
    }));

  it("locks the busy tables last, all in one try, and never queues for them", () => {
    const statements = MIGRATION.replace(/--.*$/gm, "");
    const lock = statements.indexOf("LOCK TABLE public.sellers, public.partner_notifications IN ACCESS EXCLUSIVE MODE NOWAIT");
    expect(lock).toBeGreaterThan(0);
    // The weakest lock that the foreign key takes by itself.
    expect(statements.slice(lock)).toMatch(/^LOCK TABLE public\.sellers[^;]+;\s+LOCK TABLE public\.partners IN SHARE ROW EXCLUSIVE MODE NOWAIT;\s+EXIT;/);
    expect(statements.slice(0, lock)).not.toMatch(/REFERENCES|ALTER TABLE public\.(sellers|partner_notifications|partners)\b|UPDATE |public\.(sellers|partners)\b/);
  });

  it("a writer of partners doesn't wait while the migration waits for sellers", async () => {
    const [migration, busy, writer] = [0, 1, 2].map(() => postgres(TEST_DATABASE_URL!, { prepare: false, max: 1, onnotice: () => {} }));
    try {
      let release = () => {};
      const released = new Promise<void>((resolve) => (release = resolve));
      let holding = () => {};
      const held = new Promise<void>((resolve) => (holding = resolve));
      const selling = busy!.begin(async (tx) => {
        await tx`LOCK TABLE sellers IN ROW EXCLUSIVE MODE`;
        holding();
        await released;
      });
      await held;
      let finished = false;
      const undone = new Error("roll back");
      const running = migration!
        .begin(async (tx) => {
          await tx.unsafe(MIGRATION);
          finished = true;
          throw undone;
        })
        .catch((error) => {
          if (error !== undone) throw error;
        });
      await new Promise((resolve) => setTimeout(resolve, 600));
      const waits: number[] = [];
      for (let i = 0; i < 10; i++) {
        const from = performance.now();
        await writer!.begin(async (tx) => {
          await tx`SET LOCAL lock_timeout = '1s'`;
          await tx`UPDATE partners SET name = name WHERE false`;
        });
        waits.push(performance.now() - from);
      }
      expect(finished, "still waiting for sellers").toBe(false);
      expect(Math.max(...waits)).toBeLessThan(500);
      release();
      await selling;
      await running;
      expect(finished).toBe(true);
    } finally {
      await Promise.all([migration, busy, writer].map((c) => c!.end()));
    }
  });

  it("keeps both tables to the server: RLS on, no policies, nothing for anon or authenticated", () =>
    rolledBack(async (tx) => {
      await before0254(tx);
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

  it("saves a number, never a visitor", async () => {
    const columns = await client`SELECT DISTINCT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = ANY(${TABLES}) ORDER BY 1`;
    expect(columns.map(({ column_name }) => column_name)).toEqual(["clicks", "day", "member_id", "partner_id", "source"]);
  });
});
