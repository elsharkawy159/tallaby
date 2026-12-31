import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import postgres from "postgres";
import { afterAll, describe, expect, it } from "vitest";
import { FULL_TIME_RULES, PART_TIME_RULES, payRulesSchema } from "./rules.lib";

/**
 * The tables of the sales team (0247, and 0250 for the invitations, F-202d). Every test runs in a transaction that
 * rolls back. Skipped when TEST_DATABASE_URL is unset.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const MIGRATION = ["0247_sales_team.sql", "0250_sales_invitations.sql"].map((file) => readFileSync(path.resolve(__dirname, "../../../db/migrations", file), "utf8")).join("\n");
const TABLES = ["admin_grants", "sales_invitations", "sales_member_periods", "sales_members", "sales_plan_history", "sales_plan_private", "sales_plan_versions", "sales_template_private", "sales_templates"];
const PART_TIME = "5a1e5000-0000-4000-8000-000000000001";
const FULL_TIME = "5a1e5000-0000-4000-8000-000000000002";

type Tx = postgres.TransactionSql;

describe.skipIf(!TEST_DATABASE_URL)("the sales team migration (integration)", { timeout: 60_000 }, () => {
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
      ...(await tx`SELECT table_name, column_name, data_type, numeric_precision, numeric_scale, is_nullable, column_default
         FROM information_schema.columns WHERE table_schema = 'public' AND table_name = ANY(${TABLES}) ORDER BY table_name, column_name`),
    ],
    constraints: [
      ...(await tx`SELECT conrelid::regclass::text AS on_table, conname, pg_get_constraintdef(oid) AS def FROM pg_constraint
         WHERE conrelid::regclass::text = ANY(${TABLES}) AND contype <> 'n' ORDER BY 1, 2`),
    ],
    indexes: [...(await tx`SELECT indexname, indexdef FROM pg_indexes WHERE schemaname = 'public' AND tablename = ANY(${TABLES}) ORDER BY 1`)],
    triggers: [...(await tx`SELECT tgname, pg_get_triggerdef(oid) AS def FROM pg_trigger WHERE tgrelid::regclass::text = ANY(${TABLES}) AND NOT tgisinternal ORDER BY 1`)],
  });
  const rows = async (tx: Tx) => {
    const all: Record<string, unknown[]> = {};
    for (const table of TABLES) all[table] = [...(await tx`SELECT t::text AS row FROM ${tx(table)} t ORDER BY 1`)];
    return all;
  };
  const dropAll = (tx: Tx) => tx.unsafe(`DROP TABLE ${TABLES.join(", ")}; DROP FUNCTION sales_plan_keep_pay(), sales_plan_replaced(), sales_plan_keep_history(uuid, uuid), sales_plan_history_guard();`);

  it("a second run of the migration changes nothing", () =>
    rolledBack(async (tx) => {
      // The team renamed one template, put away the other and changed a salary.
      await tx`UPDATE sales_templates SET name = 'Evenings', rules = jsonb_set(rules, '{maxBonus}', '1') WHERE id = ${PART_TIME}`;
      await tx`UPDATE sales_templates SET archived_at = now() WHERE id = ${FULL_TIME}`;
      await tx`UPDATE sales_template_private SET monthly_salary = 4100.50 WHERE template_id = ${PART_TIME}`;
      const [member] = await tx`
        INSERT INTO sales_members (email, name, role, employment_type, hours_per_day, joined_on, referral_code)
        VALUES (${`${randomUUID()}@example.test`}, 'Mona', 'specialist', 'custom', 6.5, '2026-12-01', 'E100000') RETURNING id`;
      await tx`INSERT INTO sales_plan_versions (member_id, effective_month, rules) VALUES (${member!.id}, '2026-12', '{}')`;
      const before = { shape: await shape(tx), rows: await rows(tx) };
      await tx.unsafe(MIGRATION);
      expect({ shape: await shape(tx), rows: await rows(tx) }).toEqual(before);
    }));

  it("builds from nothing what schema.ts says", () =>
    rolledBack(async (tx) => {
      const mirrored = await shape(tx);
      expect(new Set(mirrored.columns.map((column) => column.table_name))).toEqual(new Set(TABLES));
      await dropAll(tx);
      await tx.unsafe(MIGRATION);
      expect(await shape(tx)).toEqual(mirrored);
    }));

  it("seeds the two templates with 3,500 and 7,000 in the private table only", () =>
    rolledBack(async (tx) => {
      await dropAll(tx);
      await tx.unsafe(MIGRATION);
      const templates = await tx`SELECT * FROM sales_templates ORDER BY id`;
      expect(templates.map((row) => [row.id, row.name, row.role, row.employment_type, row.hours_per_day])).toEqual([
        [PART_TIME, "Part-time", "specialist", "part_time", "4.0"],
        [FULL_TIME, "Full-time", "specialist", "full_time", "8.0"],
      ]);
      expect(templates.map((row) => payRulesSchema.parse(row.rules))).toEqual([PART_TIME_RULES, FULL_TIME_RULES]);
      expect(JSON.stringify(templates)).not.toMatch(/salary|3500|350000|7000|700000/i);
      expect([...(await tx`SELECT template_id, monthly_salary FROM sales_template_private ORDER BY template_id`)]).toEqual([
        { template_id: PART_TIME, monthly_salary: "3500.00" },
        { template_id: FULL_TIME, monthly_salary: "7000.00" },
      ]);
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
      const functions = await tx`SELECT proname, has_function_privilege('anon', oid, 'EXECUTE') OR has_function_privilege('authenticated', oid, 'EXECUTE') AS open
        FROM pg_proc WHERE proname LIKE 'sales_plan_%' ORDER BY 1`;
      expect([...functions]).toEqual(["sales_plan_history_guard", "sales_plan_keep_history", "sales_plan_keep_pay", "sales_plan_replaced"].map((proname) => ({ proname, open: false })));
    }));

  it("gives a new version the pay of the version before it, and never the reason", () =>
    rolledBack(async (tx) => {
      const [member] = await tx`
        INSERT INTO sales_members (email, name, role, employment_type, hours_per_day, joined_on, referral_code)
        VALUES (${`${randomUUID()}@example.test`}, 'Mona', 'specialist', 'part_time', 4, '2026-01-01', 'E100000') RETURNING id`;
      const add = async (month: string) => {
        const [version] = await tx`INSERT INTO sales_plan_versions (member_id, effective_month, rules) VALUES (${member!.id}, ${month}, '{}') RETURNING id`;
        const [pay] = await tx`SELECT monthly_salary, notes, change_reason FROM sales_plan_private WHERE version_id = ${version!.id}`;
        return { id: version!.id as string, pay };
      };
      const first = await add("2026-01");
      expect(first.pay).toEqual({ monthly_salary: null, notes: null, change_reason: null });
      await tx`UPDATE sales_plan_private SET monthly_salary = 98765.43, notes = 'n', change_reason = 'r' WHERE version_id = ${first.id}`;
      const later = await add("2026-06");
      expect(later.pay).toEqual({ monthly_salary: "98765.43", notes: "n", change_reason: null });
      await tx`UPDATE sales_plan_private SET monthly_salary = 1 WHERE version_id = ${later.id}`;
      expect((await add("2026-03")).pay!.monthly_salary).toBe("98765.43");
      expect((await add("2025-12")).pay!.monthly_salary).toBeNull();
    }));

  it("refuses a code a partner could have, and a last day before the first", () =>
    rolledBack(async (tx) => {
      const add = (values: { code?: string; status?: string; ended?: string | null }) =>
        tx.savepoint(
          (inner) => inner`
          INSERT INTO sales_members (email, name, role, employment_type, hours_per_day, joined_on, referral_code, status, ended_on)
          VALUES (${`${randomUUID()}@example.test`}, 'Mona', 'specialist', 'part_time', 4, '2026-01-10', ${values.code ?? "E100000"}, ${values.status ?? "invited"}, ${values.ended ?? null})`,
        );
      await expect(add({ code: "E234567" })).rejects.toThrow("sales_members_referral_code_format");
      await expect(add({ status: "ended", ended: "2026-01-08" })).rejects.toThrow("sales_members_dates_check");
      // The day before the first one: they never started.
      await add({ code: "E100001", status: "ended", ended: "2026-01-09" });
      await expect(add({ status: "ended" })).rejects.toThrow("sales_members_ended_check");
      await expect(add({ ended: "2026-01-20" })).rejects.toThrow("sales_members_ended_check");
      await add({});
    }));

  it("keeps when a record first got its login, also after that login is deleted", () =>
    rolledBack(async (tx) => {
      const add = (linkedAt: string | null) =>
        tx.savepoint(
          (inner) => inner`
          INSERT INTO sales_members (email, name, role, employment_type, hours_per_day, joined_on, referral_code, user_id, linked_at)
          SELECT ${`${randomUUID()}@example.test`}, 'Mona', 'specialist', 'part_time', 4, '2026-01-10', 'E100001', id, ${linkedAt} FROM users LIMIT 1`,
        );
      await expect(add(null)).rejects.toThrow("sales_members_linked_check");
      await add("2026-01-10");
    }));
});
