import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import postgres from "postgres";
import { afterAll, describe, expect, it } from "vitest";

/**
 * The tables of merchants' invites (0251 to 0253, F-202d). Every test runs in a transaction that
 * rolls back. Skipped when TEST_DATABASE_URL is unset.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const read = (file: string) => readFileSync(path.resolve(__dirname, "../../../../db/migrations", file), "utf8");
const EMAILS = read("0252_merchant_invite_emails.sql");
const DETAILS = read("0253_merchant_invite_details.sql");
const MIGRATION = read("0251_merchant_invites.sql") + EMAILS + DETAILS;
const TABLES = ["merchant_invite_links", "merchant_invite_opt_outs", "merchant_invite_stop_links", "merchant_invites"];
const HASH = "a".repeat(64);

type Tx = postgres.TransactionSql;

describe.skipIf(!TEST_DATABASE_URL)("the merchant invites migration (integration)", { timeout: 60_000 }, () => {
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
         WHERE table_schema = 'public' AND table_name = ANY(${TABLES}) ORDER BY 1, 2`),
    ],
    constraints: [
      ...(await tx`SELECT conrelid::regclass::text AS on_table, conname, contype, pg_get_constraintdef(oid) AS def FROM pg_constraint
         WHERE conrelid::regclass::text = ANY(${TABLES}) AND contype <> 'n' ORDER BY 1, 2`),
    ],
    indexes: [...(await tx`SELECT indexname, indexdef FROM pg_indexes WHERE schemaname = 'public' AND tablename = ANY(${TABLES}) ORDER BY 1`)],
  });
  const dropAll = (tx: Tx) => tx.unsafe(`DROP TABLE ${TABLES.join(", ")}`);

  it("builds from nothing what schema.ts says, and a second run changes nothing", () =>
    rolledBack(async (tx) => {
      const mirrored = await shape(tx);
      expect(new Set(mirrored.columns.map((column) => column.table_name))).toEqual(new Set(TABLES));
      await dropAll(tx);
      await tx.unsafe(MIGRATION);
      expect(await shape(tx)).toEqual(mirrored);
      await tx`INSERT INTO merchant_invite_opt_outs (email_hash) VALUES (${HASH})`;
      await tx.unsafe(MIGRATION);
      expect(await shape(tx)).toEqual(mirrored);
      expect(await tx`SELECT 1 FROM merchant_invite_opt_outs WHERE email_hash = ${HASH}`).toHaveLength(1);
      // 0252 alone, as the runbook runs it again after a stop.
      await tx.unsafe(EMAILS);
      expect(await shape(tx)).toEqual(mirrored);
      await tx.unsafe(DETAILS);
      expect(await shape(tx)).toEqual(mirrored);
      expect(mirrored.constraints.filter((row) => row.contype === "f"), "a sign-up waits for nobody else's row").toEqual([]);
    }));

  it("keeps the tables to the server: RLS on, no policies, nothing for anon or authenticated", () =>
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

  it("the invite's tag in the provider's events has its index", () =>
    rolledBack(async (tx) => {
      await tx`DROP INDEX email_events_invite_idx`;
      await tx.unsafe(EMAILS);
      expect(await tx`SELECT 1 FROM pg_indexes WHERE indexname = 'email_events_invite_idx'`).toHaveLength(1);
    }));

  it("refuses a row that says two things", () =>
    rolledBack(async (tx) => {
      const email = { sender_kind: "partner", sender_id: randomUUID(), channel: "email", email: "A@b.test", email_hash: HASH, state: "queued", expires_at: "2100-01-01" };
      const whatsapp = { sender_kind: "partner", sender_id: randomUUID(), channel: "whatsapp", merchant_name: "Hoda", state: "sent" };
      const add = (row: Record<string, string | null>) => tx.savepoint((inner) => inner`INSERT INTO merchant_invites ${inner(row)}`);
      await add(email);
      await add(whatsapp);
      await add({ ...email, sender_kind: "employee", phone: "010", notes: "Calls back", business_name: "Shop", industry: "fashion", website: "https://shop.test/", social_links: "https://instagram.com/hoda\nhttp://shop.test/a" });
      for (const own of [{ industry: "fashion" }, { website: "https://shop.test/" }, { social_links: "https://instagram.com/hoda" }]) {
        await expect(add({ ...email, ...own }), "a partner knows nothing more").rejects.toThrow("merchant_invites_sender_check");
      }
      const employee = { ...email, sender_kind: "employee" };
      for (const wrong of ["javascript:alert(1)", "shop.test", "https://a.test b", "https://"]) {
        await expect(add({ ...employee, website: wrong }), wrong).rejects.toThrow("merchant_invites_web_check");
        await expect(add({ ...employee, social_links: `https://a.test/\n${wrong}` }), wrong).rejects.toThrow("merchant_invites_web_check");
      }
      await expect(add({ ...employee, social_links: Array(6).fill("https://a.test/").join("\n") })).rejects.toThrow("merchant_invites_web_check");
      await expect(add({ ...employee, website: `https://a.test/${"x".repeat(300)}` })).rejects.toThrow("merchant_invites_text_check");
      await add({ ...email, state: "registered", registered_at: "2026-12-31", merchant_account_id: randomUUID() });
      await add({ ...email, state: "not_delivered", not_delivered_reason: "failed", ended_at: "2026-12-31" });
      await add({ ...email, state: "not_delivered", not_delivered_reason: "not_allowed", ended_at: "2026-12-31" });
      // Everything known of the person can be emptied; the hash stays for the limits and the claims.
      await add({ ...email, email: null });
      await add({ ...email, email: null, sender_kind: "employee", state: "registered", registered_at: "2026-12-31", merchant_account_id: randomUUID() });
      await expect(add({ ...email, email_hash: null })).rejects.toThrow("merchant_invites_channel_check");
      await expect(add({ ...email, email_hash: "a@b.test" }), "an address, not its hash").rejects.toThrow("merchant_invites_email_hash_check");
      const stop = (row: Record<string, string>) => tx.savepoint((inner) => inner`INSERT INTO merchant_invite_stop_links ${inner(row)}`);
      await stop({ token_hash: HASH, email_hash: HASH });
      await expect(stop({ token_hash: "b".repeat(43), email_hash: HASH }), "a token, not its hash").rejects.toThrow("merchant_invite_stop_links_hash_check");
      await expect(stop({ token_hash: "b".repeat(64), email_hash: "a@b.test" }), "an address, not its hash").rejects.toThrow("merchant_invite_stop_links_hash_check");
      await expect(add({ ...whatsapp, phone: "010" }), "a partner's WhatsApp number").rejects.toThrow("merchant_invites_sender_check");
      await expect(add({ ...whatsapp, sender_kind: "employee" })).rejects.toThrow("merchant_invites_sender_check");
      // A partner's own cancel, on whatever became of the email.
      for (const state of [{ state: "cancelled", ended_at: "2026-12-31" }, { state: "not_delivered", not_delivered_reason: "bounced", ended_at: "2026-12-31" }, { state: "registered", registered_at: "2026-12-31", merchant_account_id: randomUUID() }]) {
        await add({ ...email, ...state, cancelled_at: "2026-12-31" });
        await expect(add({ ...email, ...state, cancelled_at: "2026-12-31", sender_kind: "employee" })).rejects.toThrow("merchant_invites_cancelled_check");
      }
      await expect(add({ ...email, cancelled_at: "2026-12-31" }), "still to be emailed").rejects.toThrow("merchant_invites_cancelled_check");
      const noteKey = randomUUID();
      await add({ ...whatsapp, note_key: noteKey });
      await add({ ...whatsapp, note_key: noteKey, sender_id: randomUUID() });
      await expect(add({ ...whatsapp, note_key: noteKey }), "the same note twice").rejects.toThrow("merchant_invites_note_key_idx");
      await expect(add({ ...email, note_key: randomUUID() })).rejects.toThrow("merchant_invites_note_key_check");
      const link = (row: Record<string, string>) => tx.savepoint((inner) => inner`INSERT INTO merchant_invite_links ${inner(row)}`);
      await link({ token_hash: HASH, invite_id: randomUUID() });
      await expect(link({ token_hash: "a".repeat(43), invite_id: randomUUID() }), "a token, not its hash").rejects.toThrow("merchant_invite_links_hash_check");
      await expect(add({ ...email, expires_at: null })).rejects.toThrow("merchant_invites_channel_check");
      await expect(add({ ...email, merchant_name: "x".repeat(61) })).rejects.toThrow("merchant_invites_text_check");
      await expect(add({ ...email, state: "not_delivered", ended_at: "2026-12-31" })).rejects.toThrow("merchant_invites_reason_check");
      await expect(add({ ...email, state: "cancelled" })).rejects.toThrow("merchant_invites_ended_check");
      await expect(add({ ...email, state: "registered", registered_at: "2026-12-31" })).rejects.toThrow("merchant_invites_registered_check");
    }));
});
