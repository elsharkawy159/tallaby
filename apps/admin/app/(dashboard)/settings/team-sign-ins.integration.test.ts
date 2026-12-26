import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * The SQL behind the admin team's "Last sign-in", on a real Postgres
 * (docs/ops/test-database.md). Only the session is stubbed. Skipped
 * without TEST_DATABASE_URL; deletes its own rows.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
if (TEST_DATABASE_URL) process.env.DATABASE_URL = TEST_DATABASE_URL;

vi.mock("@/lib/auth/admin-auth", () => ({ getCurrentAdminUser: async () => ({ id: "admin" }) }));

describe.skipIf(!TEST_DATABASE_URL)("settings reads (integration)", { timeout: 60_000 }, () => {
  const [known, never, customer] = [randomUUID(), randomUUID(), randomUUID()];
  let d: typeof import("@workspace/db");

  beforeAll(async () => {
    d = await import("@workspace/db");
    const { db, sql } = d;
    // Supabase has this column; the local stand-in may not.
    await db.execute(sql`ALTER TABLE auth.users ADD COLUMN IF NOT EXISTS last_sign_in_at timestamptz`);
    for (const id of [known, never, customer]) {
      await db.execute(sql`INSERT INTO auth.users (id, email) VALUES (${id}, ${`qa-${id.slice(0, 8)}@example.test`})`);
      await db.execute(sql`
        INSERT INTO users (id, is_guest, role) VALUES (${id}, false, ${id === customer ? "customer" : "admin"})
        ON CONFLICT (id) DO UPDATE SET is_guest = false, role = excluded.role
      `);
    }
    await db.execute(sql`UPDATE auth.users SET last_sign_in_at = '2026-12-01T10:00:00Z' WHERE id IN (${known}, ${customer})`);
  });

  afterAll(async () => {
    const { db, sql } = d;
    for (const id of [known, never, customer]) await db.execute(sql`DELETE FROM auth.users WHERE id = ${id}`);
  });

  it("reads each admin's last sign-in from Supabase Auth", async () => {
    const { getTeamSignIns } = await import("./team-sign-ins.server");
    const signIns = await getTeamSignIns();
    expect(signIns.get(known)).toEqual({ state: "known", at: "2026-12-01T10:00:00.000Z" });
    expect(signIns.get(never)).toEqual({ state: "never" });
    expect(signIns.has(customer)).toBe(false);
  });

  it("still lists the team without the column nothing writes", async () => {
    const { getPlatformSettingsForAdmin } = await import("@workspace/lib/admin/server");
    const { team } = await getPlatformSettingsForAdmin();
    expect(team.map((admin) => admin.id)).toEqual(expect.arrayContaining([known, never]));
  });
});
