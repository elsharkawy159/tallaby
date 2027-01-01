import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import postgres from "postgres";
import { afterAll, describe, expect, it } from "vitest";

/** The tables of leads (0258, then 0260, 0262, 0265 and 0266, F-202d). Every test rolls back. Skipped when TEST_DATABASE_URL is unset. */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const [FIRST, SECOND, THIRD, FOURTH, FIFTH] = ["0258_sales_leads.sql", "0260_sales_leads_forgotten.sql", "0262_sales_lead_entry_key.sql", "0265_sales_final_fixes.sql", "0266_lead_activities_by_kind.sql"].map((file) => readFileSync(path.resolve(__dirname, "../../../../db/migrations", file), "utf8")) as [string, string, string, string, string];
const MIGRATION = `${FIRST}\n${SECOND}\n${THIRD}\n${FIFTH}`;
const TABLES = ["sales_lead_activities", "sales_lead_imports", "sales_leads"];

type Tx = postgres.TransactionSql;

describe.skipIf(!TEST_DATABASE_URL)("the leads migration (integration)", { timeout: 60_000 }, () => {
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
      ...(await tx`SELECT table_name, column_name, data_type, is_nullable, column_default, is_identity FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = ANY(${TABLES}) ORDER BY 1, 2`),
    ],
    constraints: [
      ...(await tx`SELECT conrelid::regclass::text AS on_table, conname, contype, pg_get_constraintdef(oid) AS def FROM pg_constraint
         WHERE conrelid::regclass::text = ANY(${TABLES}) AND contype <> 'n' ORDER BY 1, 2`),
    ],
    indexes: [...(await tx`SELECT indexname, indexdef FROM pg_indexes WHERE schemaname = 'public' AND tablename = ANY(${TABLES}) ORDER BY 1`)],
    triggers: [...(await tx`SELECT tgname, pg_get_triggerdef(oid) AS def FROM pg_trigger WHERE tgrelid::regclass::text = ANY(${TABLES}) AND NOT tgisinternal ORDER BY 1`)],
  });
  const dropAll = async (tx: Tx) => {
    await tx.unsafe(`DROP TABLE ${TABLES.join(", ")}; DROP FUNCTION sales_lead_activities_guard()`);
  };
  const add = async (tx: Tx, row: Record<string, unknown>): Promise<string> => {
    const [made] = await tx.savepoint((inner) => inner`INSERT INTO sales_leads ${inner({ business_name: "Shop", email: "a@b.test", email_key: "a@b.test", ...row } as Record<string, string>)} RETURNING id`);
    return made!.id;
  };

  it("builds from nothing what schema.ts says, as one transaction, and a second run changes nothing", () =>
    rolledBack(async (tx) => {
      const mirrored = await shape(tx);
      expect(new Set(mirrored.columns.map((column) => column.table_name))).toEqual(new Set(TABLES));
      await dropAll(tx);
      await tx.unsafe(MIGRATION);
      expect(await shape(tx)).toEqual(mirrored);
      const id = await add(tx, {});
      await tx.unsafe(MIGRATION);
      expect(await shape(tx)).toEqual(mirrored);
      expect(await tx`SELECT 1 FROM sales_leads WHERE id = ${id}`).toHaveLength(1);
    }));

  it("locks no table in use", () =>
    rolledBack(async (tx) => {
      await dropAll(tx);
      await tx.unsafe(MIGRATION);
      const locked = await tx`SELECT DISTINCT c.relname FROM pg_locks l JOIN pg_class c ON c.oid = l.relation JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE l.pid = pg_backend_pid() AND n.nspname = 'public' AND c.relkind = 'r' AND l.mode NOT IN ('AccessShareLock', 'RowShareLock')`;
      expect(locked.map((row) => row.relname).filter((name) => !TABLES.includes(name))).toEqual([]);
    }));

  it("keeps the tables to the server: RLS on, no policies, nothing for anon or authenticated", () =>
    rolledBack(async (tx) => {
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
      const [open] = await tx`SELECT bool_or(has_sequence_privilege(r, 'sales_lead_activities_id_seq', p)) AS sequence, bool_or(has_function_privilege(r, 'sales_lead_activities_guard()', 'EXECUTE')) AS guard
        FROM unnest(ARRAY['anon', 'authenticated']) r, unnest(ARRAY['USAGE', 'SELECT', 'UPDATE']) p`;
      expect(open).toEqual({ sequence: false, guard: false });
    }));

  it("refuses a lead that can't be one", () =>
    rolledBack(async (tx) => {
      const phone = { email: null, email_key: null, phone: "01012345678", phone_key: "201012345678" };
      for (const [row, check] of [
        [{ business_name: null }, "sales_leads_name_check"],
        [{ email: null, email_key: null }, "sales_leads_reachable_check"],
        [{ email_key: null, phone: "010", phone_key: "201012345678" }, "sales_leads_keys_check"],
        [{ ...phone, phone_key: "01012345678" }, "sales_leads_keys_check"],
        [{ score: 101 }, "sales_leads_score_check"],
        [{ status: "won" }, "sales_leads_status_check"],
        [{ website: "javascript:alert(1)" }, "sales_leads_web_check"],
        [{ owner_member_id: randomUUID(), team_manager_id: randomUUID() }, "sales_leads_holder_check"],
        [{ city: "x".repeat(61) }, "sales_leads_text_check"],
      ] as const) await expect(add(tx, row), JSON.stringify(row)).rejects.toThrow(check);
      await add(tx, phone);
      await expect(add(tx, phone)).rejects.toThrow("sales_leads_open_phone_key");
      await add(tx, {});
      await expect(add(tx, { status: "registered" })).rejects.toThrow("sales_leads_open_email_key");
      for (const status of ["not_interested", "paid"]) await add(tx, { status });
    }));

  it("history is only added, and goes with its lead", () =>
    rolledBack(async (tx) => {
      const id = await add(tx, {});
      const note = (row: Record<string, string>) => tx.savepoint((inner) => inner`INSERT INTO sales_lead_activities ${inner({ lead_id: id, ...row })}`);
      await note({ kind: "note", text: "Calls back", actor_kind: "member", actor_id: randomUUID() });
      await expect(note({ kind: "sms" })).rejects.toThrow("sales_lead_activities_kind_check");
      await expect(note({ kind: "note", actor_kind: "member" })).rejects.toThrow("sales_lead_activities_actor_check");
      await expect(tx.savepoint((inner) => inner`UPDATE sales_lead_activities SET text = 'x' WHERE lead_id = ${id}`)).rejects.toThrow("only added");
      await expect(tx.savepoint((inner) => inner`DELETE FROM sales_lead_activities WHERE lead_id = ${id}`)).rejects.toThrow("only added");
      await tx`DELETE FROM sales_leads WHERE id = ${id}`;
      expect(await tx`SELECT 1 FROM sales_lead_activities WHERE lead_id = ${id}`).toHaveLength(0);
    }));

  it("an edit has the names of its fields, and only it has the hash of an email", () =>
    rolledBack(async (tx) => {
      const id = await add(tx, {});
      const row = (values: Record<string, unknown>) => tx.savepoint((inner) => inner`INSERT INTO sales_lead_activities ${inner({ lead_id: id, ...values } as Record<string, string>)}`);
      for (const before of [null, "none", "0f".repeat(32)]) await row({ kind: "edit", changed_fields: ["email", "city"], email_hash_before: before });
      for (const wrong of [{ kind: "edit" }, { kind: "note", changed_fields: ["city"] }, { kind: "note", email_hash_before: "none" }, { kind: "edit", changed_fields: ["email"], email_hash_before: "hoda@example.test" }]) {
        await expect(row(wrong), JSON.stringify(wrong)).rejects.toThrow("sales_lead_activities_edit_check");
      }
    }));

  it("a contact or a note is saved once for its key, on its own lead", () =>
    rolledBack(async (tx) => {
      const [id, other] = [await add(tx, {}), await add(tx, { email: "c@d.test", email_key: "c@d.test" })];
      const key = randomUUID();
      const row = (values: Record<string, string | string[] | null>) => tx.savepoint((inner) => inner`INSERT INTO sales_lead_activities ${inner({ lead_id: id, kind: "call", entry_key: key, ...values } as Record<string, string>)}`);
      await row({});
      await expect(row({ kind: "note" })).rejects.toThrow("sales_lead_activities_entry_key_idx");
      await row({ lead_id: other });
      for (let n = 0; n < 2; n++) await row({ entry_key: null });
      for (const wrong of [{ kind: "status" }, { kind: "edit", changed_fields: ["city"] }]) await expect(row({ ...wrong, entry_key: randomUUID() })).rejects.toThrow("sales_lead_activities_entry_key_check");
    }));

  it("0258 or 0260 alone puts its older trigger function back, and 0265 after them brings the newest one, also run twice", () =>
    rolledBack(async (tx) => {
      const before = await shape(tx);
      const guard = async () => (await tx`SELECT prosrc FROM pg_proc WHERE proname = 'sales_lead_activities_guard'`)[0]!.prosrc as string;
      const newer = await guard();
      await tx.unsafe(FIRST);
      expect(await guard()).not.toContain("forgotten_at");
      await tx.unsafe(SECOND);
      expect(await guard()).not.toContain("'none'");
      for (let n = 0; n < 2; n++) {
        await tx.unsafe(FOURTH);
        expect((await guard()).replace(/\r/g, "")).toBe(newer.replace(/\r/g, ""));
        expect(await shape(tx)).toEqual(before);
      }
    }));

  it("0265 makes the index on the address of a sign-up as schema.ts says, and opens its function to nobody", () =>
    rolledBack(async (tx) => {
      const index = async () => (await tx`SELECT indexdef FROM pg_indexes WHERE indexname = 'sellers_signup_email_idx'`)[0]?.indexdef as string | undefined;
      const mirrored = await index();
      expect(mirrored).toContain("emailHash");
      await tx`DROP INDEX sellers_signup_email_idx`;
      await tx.unsafe(FOURTH);
      expect(await index()).toBe(mirrored);
      const [open] = await tx`SELECT bool_or(has_function_privilege(r, 'sales_lead_activities_guard()', 'EXECUTE')) AS guard FROM unnest(ARRAY['anon', 'authenticated']) r`;
      expect(open).toEqual({ guard: false });
    }));

  it("a forgotten lead needs no name and no contact, and its history can only lose its texts", () =>
    rolledBack(async (tx) => {
      const id = await add(tx, {});
      await tx`INSERT INTO sales_lead_activities (lead_id, kind, text) VALUES (${id}, 'note', 'Hoda calls back')`;
      await tx`INSERT INTO sales_lead_activities (lead_id, kind, changed_fields, email_hash_before) VALUES (${id}, 'edit', '{email}', ${"a".repeat(64)})`;
      const empty = (set: string) => tx.savepoint((inner) => inner.unsafe(`UPDATE sales_lead_activities SET ${set} WHERE lead_id = '${id}'`));
      for (const set of ["text = NULL", "text = NULL, email_hash_before = NULL"]) await expect(empty(set), "not before it is forgotten").rejects.toThrow("only added");
      await tx`UPDATE sales_leads SET business_name = NULL, email = NULL, email_key = NULL, forgotten_at = now() WHERE id = ${id}`;
      for (const set of ["text = 'x'", "text = NULL, kind = 'call'", "text = NULL, created_at = created_at - interval '1 day'", "text = NULL, email_hash_before = NULL, changed_fields = '{city}'"]) await expect(empty(set), set).rejects.toThrow("only added");
      await empty("text = NULL, email_hash_before = NULL");
      expect([...(await tx`SELECT kind, text, changed_fields, email_hash_before FROM sales_lead_activities WHERE lead_id = ${id} ORDER BY id`)]).toEqual([
        { kind: "note", text: null, changed_fields: null, email_hash_before: null },
        { kind: "edit", text: null, changed_fields: ["email"], email_hash_before: null },
      ]);
      await expect(tx.savepoint((inner) => inner`DELETE FROM sales_lead_activities WHERE lead_id = ${id}`)).rejects.toThrow("only added");
    }));
});
