import { randomInt, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import postgres from "postgres";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { RESERVED_SUBDOMAINS } from "../storefront";

/**
 * Partner accounts (F-202a): migration A (0242), from the database the old code
 * knows to the one it leaves behind, and migration B (0243), which runs after
 * the deploy. Every test runs in a transaction that rolls back, so it can take
 * out what B adds and nothing stays; the tests of the second group commit, in a
 * copy of the database.
 * Skipped when TEST_DATABASE_URL is unset.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const MIGRATION_A = readFileSync(path.resolve(__dirname, "../../../db/migrations/0242_partners.sql"), "utf8");
const MIGRATION_B = readFileSync(path.resolve(__dirname, "../../../db/migrations/0243_partners_links.sql"), "utf8");
const PARITY = readFileSync(path.resolve(__dirname, "../../../db/scripts/check-partners-parity.sql"), "utf8");
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const DESTINATION = { method: "vodafone_cash", holderName: "Mona Ali", phone: "01012345678" };

type Tx = postgres.TransactionSql;

/**
 * The database before A: referrers and merchants link to `sellers`, nothing
 * fills `partners`, and nothing of B is there. NOT VALID: other suites may have left rows.
 */
async function beforeA(tx: Tx) {
  await tx`ALTER TABLE sellers DROP CONSTRAINT IF EXISTS sellers_referred_by_seller_id_partner_fkey`;
  await tx`ALTER TABLE referral_commissions DROP CONSTRAINT IF EXISTS referral_commissions_referrer_seller_id_partner_fkey`;
  await tx`ALTER TABLE referral_payouts DROP CONSTRAINT IF EXISTS referral_payouts_referrer_seller_id_partner_fkey`;
  await tx`DROP TRIGGER IF EXISTS sellers_mirror_partner ON sellers`;
  await tx`DROP INDEX IF EXISTS partner_notifications_mail_idx`;
  await tx`DELETE FROM platform_switches WHERE key = 'partners_commission_repair'`;
  for (const [table, column, parent] of [
    ["sellers", "referred_by_seller_id", "sellers"],
    ["referral_commissions", "referrer_seller_id", "sellers"],
    ["referral_payouts", "referrer_seller_id", "sellers"],
    ["referral_commissions", "referred_seller_id", "sellers"],
    ["referral_commissions", "top_up_id", "seller_wallet_top_ups"],
  ]) {
    const name = `${table}_${column}_fkey`;
    await tx.unsafe(`ALTER TABLE ${table} DROP CONSTRAINT IF EXISTS ${name}`);
    await tx.unsafe(`ALTER TABLE ${table} ADD CONSTRAINT ${name} FOREIGN KEY (${column}) REFERENCES ${parent}(id) ON DELETE CASCADE NOT VALID`);
  }
}

describe.skipIf(!TEST_DATABASE_URL)("partners migrations (integration)", { timeout: 60_000 }, () => {
  const client = postgres(TEST_DATABASE_URL ?? "postgres://unused", { prepare: false, max: 2, onnotice: () => {} });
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

  /** The database between A and B. */
  const afterA = (run: (tx: Tx) => Promise<void>) =>
    rolledBack(async (tx) => {
      await beforeA(tx);
      await tx.unsafe(MIGRATION_A);
      await run(tx);
    });

  const newCode = () => Array.from({ length: 7 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join("");

  async function makeLogin(tx: Tx) {
    const id = randomUUID();
    await tx`INSERT INTO auth.users (id, email, aud, role) VALUES (${id}, ${`qa-${id}@example.test`}, 'authenticated', 'authenticated')`;
    return id;
  }

  async function makeSeller(tx: Tx, opts: { name?: string; code?: string; referrer?: string } = {}) {
    const id = await makeLogin(tx);
    const sub = `pm-${id.slice(0, 13)}`;
    await tx`
      INSERT INTO sellers (id, business_name, display_name, slug, subdomain, support_email, support_phone, status,
        referral_code, referred_by_seller_id, referred_at)
      VALUES (${id}, ${opts.name ?? sub}, ${opts.name ?? sub}, ${sub}, ${sub}, ${`${sub}@example.test`}, '01012345678', 'approved',
        ${opts.code ?? null}, ${opts.referrer ?? null}, ${opts.referrer ? tx`now()` : null})`;
    return id;
  }

  /** A commission as the old code writes it: no merchant name or id. */
  async function makeCommission(tx: Tx, referrer: string, merchant: string, amount: string) {
    const [topUp] = await tx`
      INSERT INTO seller_wallet_top_ups (seller_id, amount, provider, status) VALUES (${merchant}, 500, 'kashier', 'succeeded') RETURNING id`;
    const [row] = await tx`
      INSERT INTO referral_commissions (referrer_seller_id, referred_seller_id, top_up_id, top_up_amount, amount)
      VALUES (${referrer}, ${merchant}, ${topUp!.id}, 500, ${amount}) RETURNING id`;
    return row!.id as string;
  }

  async function makePayout(tx: Tx, partner: string, status: "requested" | "paid" | "rejected" = "requested") {
    const [row] = await tx`
      INSERT INTO referral_payouts (referrer_seller_id, amount, method, destination, status, reference, rejection_reason, reviewed_at)
      VALUES (${partner}, 500, 'vodafone_cash', ${tx.json(DESTINATION)}, ${status}, ${status === "paid" ? "REF-1" : null},
        ${status === "rejected" ? "Wrong number" : null}, ${status === "requested" ? null : tx`now()`})
      RETURNING id`;
    return row!.id as string;
  }

  const partnerOf = async (tx: Tx, id: string) => (await tx`SELECT * FROM partners WHERE id = ${id}`)[0];
  const deleteLogin = (tx: Tx, id: string) => tx`DELETE FROM auth.users WHERE id = ${id}`;

  /** All that A and B write or change. */
  const state = async (tx: Tx) => ({
    partners: [...(await tx`SELECT * FROM partners ORDER BY id`)],
    sellers: [...(await tx`SELECT id, referral_code, referred_by_seller_id, updated_at FROM sellers ORDER BY id`)],
    commissions: [...(await tx`SELECT * FROM referral_commissions ORDER BY id`)],
    payouts: [...(await tx`SELECT * FROM referral_payouts ORDER BY id`)],
    bells: [...(await tx`SELECT * FROM admin_notifications ORDER BY id`)],
    switches: [...(await tx`SELECT key, enabled, changed_at::text, changed_by FROM platform_switches ORDER BY key`)],
    constraints: [
      ...(await tx`
        SELECT conrelid::regclass::text AS on_table, conname, pg_get_constraintdef(oid) AS def FROM pg_constraint
         WHERE connamespace = 'public'::regnamespace ORDER BY 1, 2`),
    ],
    indexes: [...(await tx`SELECT indexname, indexdef FROM pg_indexes WHERE schemaname = 'public' ORDER BY 1`)],
    triggers: [
      ...(await tx`SELECT tgrelid::regclass::text AS on_table, tgname FROM pg_trigger WHERE NOT tgisinternal ORDER BY 1, 2`),
    ],
  });
  const parity = async (tx: Tx) => [...(await tx.unsafe(PARITY))];

  it("gives every referrer a partner row with their own code", () =>
    rolledBack(async (tx) => {
      await beforeA(tx);
      const code = newCode();
      const withCode = await makeSeller(tx, { name: "Mona Store", code });
      const withoutCode = await makeSeller(tx);
      const merchant = await makeSeller(tx, { referrer: withoutCode });
      expect(await partnerOf(tx, withCode)).toBeUndefined();

      await tx.unsafe(MIGRATION_A);

      expect(await partnerOf(tx, withCode)).toMatchObject({
        referral_code: code,
        name: "Mona Store",
        phone: "01012345678",
        locale: "ar",
        status: "active",
        terms_accepted_at: null,
        forfeited: "0.00",
      });
      const [seller] = await tx`SELECT referral_code FROM sellers WHERE id = ${withoutCode}`;
      expect(seller!.referral_code).toMatch(/^[A-HJ-NP-Z2-9]{7}$/);
      expect((await partnerOf(tx, withoutCode))!.referral_code).toBe(seller!.referral_code);
      expect(await partnerOf(tx, merchant)).toBeUndefined();
    }));

  it("old code that sets a seller's code gets a partner row", () =>
    afterA(async (tx) => {
      const seller = await makeSeller(tx, { name: "Late" });
      expect(await partnerOf(tx, seller)).toBeUndefined();
      const code = newCode();
      await tx`UPDATE sellers SET referral_code = ${code} WHERE id = ${seller}`;
      expect(await partnerOf(tx, seller)).toMatchObject({ referral_code: code, name: "Late", status: "active" });
      const inserted = await makeSeller(tx, { code: newCode() });
      expect(await partnerOf(tx, inserted)).toBeDefined();
    }));

  it("a partner row that can't be made never blocks the seller", () =>
    afterA(async (tx) => {
      const seller = await makeSeller(tx);
      await tx`ALTER TABLE partners ADD CONSTRAINT test_refuses CHECK (id <> ${tx.unsafe(`'${seller}'`)})`;
      await tx`UPDATE sellers SET referral_code = ${newCode()} WHERE id = ${seller}`;
      expect(await partnerOf(tx, seller)).toBeUndefined();
    }));

  it("a second run changes nothing", () =>
    rolledBack(async (tx) => {
      await beforeA(tx);
      const referrer = await makeSeller(tx);
      const merchant = await makeSeller(tx, { referrer });
      await makeCommission(tx, referrer, merchant, "100.00");
      await makePayout(tx, referrer);
      const sumsBefore = await parity(tx);
      await tx.unsafe(MIGRATION_A);
      const first = await state(tx);
      await tx.unsafe(MIGRATION_A);
      expect(await state(tx)).toEqual(first);
      expect(await parity(tx)).toEqual(sumsBefore);
      expect(sumsBefore).toContainEqual({
        referrer_id: referrer,
        referrals: 1,
        earned: "100.00",
        reversed: "0.00",
        paid: "0.00",
        requested: "500.00",
      });
    }));

  it("deleting a partner's login closes the partner and keeps the money", () =>
    afterA(async (tx) => {
      const partner = await makeSeller(tx, { name: "Mona", code: newCode() });
      const merchant = await makeSeller(tx, { referrer: partner });
      const commission = await makeCommission(tx, partner, merchant, "700.00");
      const open = await makePayout(tx, partner);
      const refused = await makePayout(tx, partner, "rejected");
      await tx`UPDATE partners SET terms_accepted_at = now(), status_reason = 'Mona asked twice', payout_destination = ${tx.json(DESTINATION)} WHERE id = ${partner}`;
      await tx`INSERT INTO partner_identities (partner_id, legal_name, id_type, id_number) VALUES (${partner}, 'Mona Ali', 'national_id', '29001010100011')`;
      await tx`INSERT INTO partner_notifications (partner_id, type, dedupe_key) VALUES (${partner}, 'commission_earned', 'x')`;
      await tx`INSERT INTO partner_close_codes (partner_id, code_hash, expires_at) VALUES (${partner}, 'hash', now())`;

      await deleteLogin(tx, partner);

      expect(await tx`SELECT 1 FROM sellers WHERE id = ${partner}`).toHaveLength(0);
      const closed = await partnerOf(tx, partner);
      expect(closed).toMatchObject({
        status: "closed",
        forfeited: "200.00",
        name: "Closed partner",
        phone: null,
        payout_destination: null,
        terms_accepted_at: null,
        status_reason: null,
      });
      expect(closed!.closed_at).not.toBeNull();
      expect(await tx`SELECT 1 FROM referral_commissions WHERE id = ${commission} AND amount = 700`).toHaveLength(1);
      const payouts = await tx`SELECT id, status, destination FROM referral_payouts WHERE referrer_seller_id = ${partner}`;
      expect(payouts.find((p) => p.id === open)).toMatchObject({ status: "requested", destination: DESTINATION });
      expect(payouts.find((p) => p.id === refused)).toMatchObject({ status: "rejected", destination: {} });
      expect(await tx`SELECT 1 FROM partner_identities WHERE partner_id = ${partner}`).toHaveLength(0);
      expect(await tx`SELECT 1 FROM partner_notifications WHERE partner_id = ${partner}`).toHaveLength(0);
      expect(await tx`SELECT 1 FROM partner_close_codes WHERE partner_id = ${partner}`).toHaveLength(0);

      // Closed again: left as it is.
      await tx`SELECT close_partner_account(${partner})`;
      expect(await partnerOf(tx, partner)).toEqual(closed);
    }));

  it("closing a partner who was paid more than they earned gives up nothing", () =>
    afterA(async (tx) => {
      const partner = await makeSeller(tx, { code: newCode() });
      await makePayout(tx, partner, "paid");
      await tx`SELECT close_partner_account(${partner})`;
      expect(await partnerOf(tx, partner)).toMatchObject({ status: "closed", forfeited: "0.00" });
    }));

  /** A partner who never opened a store. */
  async function makePartner(tx: Tx, name: string) {
    const id = await makeLogin(tx);
    await tx`INSERT INTO partners (id, name, referral_code) VALUES (${id}, ${name}, ${newCode()})`;
    return id;
  }
  const bell = async (tx: Tx, dedupePrefix: string) =>
    await tx`SELECT type, seller_id, data FROM admin_notifications WHERE dedupe_key LIKE ${`${dedupePrefix}%`} ORDER BY dedupe_key`;

  it("a withdrawal by a partner with no store rings the Admin bell", () =>
    afterA(async (tx) => {
      const partner = await makePartner(tx, "Mona");
      const payout = await makePayout(tx, partner);
      expect(await bell(tx, `referral_payout_requested:${payout}`)).toEqual([
        {
          type: "referral_payout_requested",
          seller_id: null,
          data: { amount: "500.00", payoutId: payout, partnerId: partner, partnerName: "Mona", storeName: null },
        },
      ]);
    }));

  it("a withdrawal by a seller still names the seller and the store", () =>
    afterA(async (tx) => {
      const seller = await makeSeller(tx, { name: "Noon", code: newCode() });
      const payout = await makePayout(tx, seller);
      const [row] = await bell(tx, `referral_payout_requested:${payout}`);
      expect(row).toMatchObject({ seller_id: seller, data: { storeName: "Noon", partnerName: "Noon" } });
    }));

  it("a sign-up through a partner with no store names the partner", () =>
    afterA(async (tx) => {
      const partner = await makePartner(tx, "Mona");
      const merchant = await makeSeller(tx, { name: "New shop", referrer: partner });
      const [row] = await bell(tx, `referral_signup:${merchant}`);
      expect(row).toMatchObject({ seller_id: merchant, data: { sellerName: "New shop", referrerId: partner, referrerName: "Mona" } });
    }));

  it("an ID sent, then sent again, rings the Admin bell each time, without the ID", () =>
    afterA(async (tx) => {
      const partner = await makePartner(tx, "Mona");
      await tx`INSERT INTO partner_identities (partner_id, legal_name, id_type, id_number) VALUES (${partner}, 'Mona Ali', 'national_id', '29001010100011')`;
      await tx`UPDATE partner_identities SET status = 'rejected', reviewed_at = now() WHERE partner_id = ${partner}`;
      await tx`UPDATE partner_identities SET status = 'submitted', submitted_at = now() + interval '1 minute' WHERE partner_id = ${partner}`;
      const rows = await bell(tx, `partner_identity_submitted:${partner}`);
      expect(rows).toHaveLength(2);
      for (const row of rows) expect(row).toMatchObject({ seller_id: null, data: { partnerId: partner, partnerName: "Mona" } });
      expect(JSON.stringify(rows)).not.toContain("29001010100011");
    }));

  it("closing takes the partner's name out of the Admin bells, and nobody else's", () =>
    afterA(async (tx) => {
      const partner = await makePartner(tx, "Mona");
      const other = await makePartner(tx, "Omar");
      for (const id of [partner, other]) {
        await makePayout(tx, id);
        await makeSeller(tx, { name: "New shop", referrer: id });
        await tx`INSERT INTO partner_identities (partner_id, legal_name, id_type, id_number) VALUES (${id}, 'Legal Name', 'national_id', '29001010100011')`;
      }
      const bells = (id: string) => tx`
        SELECT type, data FROM admin_notifications WHERE data->>'partnerId' = ${id} OR data->>'referrerId' = ${id} ORDER BY type`;
      const others = [...(await bells(other))];

      await tx`SELECT close_partner_account(${partner})`;

      const rows = await bells(partner);
      expect(rows.map((row) => row.type)).toEqual(["partner_identity_submitted", "referral_payout_requested", "referral_signup"]);
      expect(JSON.stringify(rows)).not.toContain("Mona");
      expect(rows[1]!.data).toMatchObject({ partnerId: partner, amount: "500.00" });
      expect(rows[2]!.data).toEqual({ sellerName: "New shop", referrerId: partner });
      expect([...(await bells(other))]).toEqual(others);
      expect(JSON.stringify(others)).toContain("Omar");
    }));

  it("stops when a referrer still links to sellers under another name", () =>
    rolledBack(async (tx) => {
      await beforeA(tx);
      await tx`ALTER TABLE referral_payouts ADD CONSTRAINT old_name FOREIGN KEY (referrer_seller_id) REFERENCES sellers(id) NOT VALID`;
      await expect(tx.savepoint((sp) => sp.unsafe(MIGRATION_A))).rejects.toThrow(/0242: .*old_name/);
    }));

  it("keeps the new tables and functions on the server", () =>
    afterA(async (tx) => {
      const tables = await tx`
        SELECT c.relname, c.relrowsecurity, (SELECT count(*)::int FROM pg_policy p WHERE p.polrelid = c.oid) AS policies
          FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace AND c.relkind = 'r'
           AND c.relname IN ('partners', 'partner_identities', 'partner_notifications', 'partner_close_codes')`;
      expect(tables).toHaveLength(4);
      for (const table of tables) expect(table).toMatchObject({ relrowsecurity: true, policies: 0 });
      const open = await tx`
        SELECT p.proname, r.rolname FROM pg_proc p CROSS JOIN pg_roles r
         WHERE p.pronamespace = 'public'::regnamespace AND p.proname IN
           ('close_partner_account', 'close_partner_of_deleted_user', 'mirror_seller_partner', 'notify_admin_partner_identity_submitted')
           AND r.rolname IN ('anon', 'authenticated') AND has_function_privilege(r.oid, p.oid, 'EXECUTE')`;
      expect([...open]).toEqual([]);
    }));

  it("reserves partner and partners, and the database and the code agree on the list", () =>
    rolledBack(async (tx) => {
      const names = [...RESERVED_SUBDOMAINS];
      expect(names).toEqual(expect.arrayContaining(["partner", "partners"]));
      const [row] = await tx`SELECT prosrc FROM pg_proc WHERE proname = 'is_reserved_subdomain'`;
      const inDatabase = [...(row!.prosrc as string).matchAll(/'([^']+)'/g)].map((match) => match[1]);
      expect(inDatabase.sort()).toEqual(names.sort());
    }));

  it("stops when a store already uses the address", () =>
    rolledBack(async (tx) => {
      await beforeA(tx);
      const seller = await makeSeller(tx);
      // As before A, when the name was free.
      await tx`CREATE OR REPLACE FUNCTION is_reserved_subdomain(sub text) RETURNS boolean LANGUAGE sql IMMUTABLE AS 'SELECT false'`;
      await tx`UPDATE stores SET subdomain = 'partners' WHERE seller_id = ${seller}`;
      await expect(tx.savepoint((sp) => sp.unsafe(MIGRATION_A))).rejects.toThrow(/0242: reserved subdomain already in use/);
    }));

  describe("migration B", () => {
    const REPAIR = "partners_commission_repair";
    const PARTNER_LINKS = [
      ["sellers", "referred_by_seller_id"],
      ["referral_commissions", "referrer_seller_id"],
      ["referral_payouts", "referrer_seller_id"],
    ] as const;
    const refusal = (tx: Tx) =>
      tx.savepoint((sp) => sp.unsafe(MIGRATION_B)).then(
        () => "it ran",
        (error: Error) => error.message,
      );

    it("stops when a referrer has no partner row and none can be made", () =>
      afterA(async (tx) => {
        const merchant = await makeSeller(tx);
        const ghost = randomUUID();
        const writes: [string, () => Promise<unknown>, () => Promise<unknown>][] = [
          ["1 referred sellers, 0 commissions, 0 withdrawals", () => tx`UPDATE sellers SET referred_by_seller_id = ${ghost} WHERE id = ${merchant}`, () => tx`UPDATE sellers SET referred_by_seller_id = NULL WHERE id = ${merchant}`],
          ["0 referred sellers, 1 commissions, 0 withdrawals", () => makeCommission(tx, ghost, merchant, "100.00"), () => tx`DELETE FROM referral_commissions WHERE referrer_seller_id = ${ghost}`],
          ["0 referred sellers, 0 commissions, 1 withdrawals", () => makePayout(tx, ghost), () => tx`DELETE FROM referral_payouts WHERE referrer_seller_id = ${ghost}`],
        ];
        for (const [counts, write, undo] of writes) {
          await write();
          const message = await refusal(tx);
          expect(message).toMatch(/0243: .*no partner/);
          expect(message).toContain(counts);
          expect(message).toContain(ghost);
          await undo();
        }
        expect(await refusal(tx)).toBe("it ran");
      }));

    it("stops when a seller's code isn't their partner's", () =>
      afterA(async (tx) => {
        const code = newCode();
        const seller = await makeSeller(tx, { code });
        await tx`UPDATE partners SET referral_code = ${newCode()} WHERE id = ${seller}`;
        const message = await refusal(tx);
        expect(message).toMatch(/0243: 1 sellers/);
        expect(message).toContain(seller);
        // Another partner has the code, so this seller gets no row.
        await tx`DELETE FROM partners WHERE id = ${seller}`;
        await tx`INSERT INTO partners (id, name, referral_code) VALUES (${randomUUID()}, 'Mona', ${code})`;
        expect(await refusal(tx)).toMatch(/0243: 1 sellers/);
      }));

    it("a partner who opened a store later doesn't stop it, and keeps their code", () =>
      afterA(async (tx) => {
        const seller = await makeSeller(tx);
        const code = newCode();
        await tx`INSERT INTO partners (id, name, referral_code) VALUES (${seller}, 'Mona', ${code})`;
        await makeSeller(tx, { referrer: seller });
        await tx.unsafe(MIGRATION_B);
        expect(await partnerOf(tx, seller)).toMatchObject({ name: "Mona", referral_code: code });
        expect(await tx`SELECT referral_code FROM sellers WHERE id = ${seller}`).toEqual([{ referral_code: null }]);
      }));

    it("adds the partner rows that are missing", () =>
      afterA(async (tx) => {
        const code = newCode();
        const withCode = await makeSeller(tx, { name: "Late", code });
        await tx`DELETE FROM partners WHERE id = ${withCode}`;
        const withoutCode = await makeSeller(tx);
        await makeSeller(tx, { referrer: withoutCode });
        await tx.unsafe(MIGRATION_B);
        expect(await partnerOf(tx, withCode)).toMatchObject({ name: "Late", phone: "01012345678", referral_code: code, terms_accepted_at: null });
        const [seller] = await tx`SELECT referral_code FROM sellers WHERE id = ${withoutCode}`;
        expect(seller!.referral_code).toMatch(/^[A-HJ-NP-Z2-9]{7}$/);
        expect((await partnerOf(tx, withoutCode))!.referral_code).toBe(seller!.referral_code);
      }));

    it("fills the commissions the old code wrote between A and the deploy", () =>
      afterA(async (tx) => {
        const referrer = await makeSeller(tx, { code: newCode() });
        const merchant = await makeSeller(tx, { name: "Noon", referrer });
        const nameless = await makeCommission(tx, referrer, merchant, "100.00");
        const renamed = await makeCommission(tx, referrer, merchant, "100.00");
        await tx`UPDATE referral_commissions SET merchant_name = 'Old name', merchant_account_id = ${merchant} WHERE id = ${renamed}`;
        const orphan = await makeCommission(tx, referrer, merchant, "100.00");
        await tx`UPDATE referral_commissions SET referred_seller_id = NULL, top_up_id = NULL WHERE id = ${orphan}`;

        await tx.unsafe(MIGRATION_B);

        const kept = async (id: string) =>
          (await tx`SELECT merchant_name, merchant_account_id, amount FROM referral_commissions WHERE id = ${id}`)[0];
        expect(await kept(nameless)).toEqual({ merchant_name: "Noon", merchant_account_id: merchant, amount: "100.00" });
        expect(await kept(renamed)).toEqual({ merchant_name: "Old name", merchant_account_id: merchant, amount: "100.00" });
        // Their merchant is gone: nothing to fill it from.
        expect(await kept(orphan)).toEqual({ merchant_name: null, merchant_account_id: null, amount: "100.00" });
      }));

    it("keeps every sum equal", () =>
      rolledBack(async (tx) => {
        await beforeA(tx);
        const referrer = await makeSeller(tx);
        const merchant = await makeSeller(tx, { referrer });
        await makeCommission(tx, referrer, merchant, "700.00");
        const reversed = await makeCommission(tx, referrer, merchant, "60.00");
        await tx`UPDATE referral_commissions SET status = 'reversed', reversed_at = now() WHERE id = ${reversed}`;
        await makePayout(tx, referrer, "paid");
        await makePayout(tx, referrer);
        const before = await parity(tx);
        await tx.unsafe(MIGRATION_A);
        expect(await parity(tx)).toEqual(before);
        await tx.unsafe(MIGRATION_B);
        expect(await parity(tx)).toEqual(before);
        expect(before).toContainEqual({
          referrer_id: referrer, referrals: 1, earned: "700.00", reversed: "60.00", paid: "500.00", requested: "500.00",
        });
      }));

    it("a second run changes nothing, the repair start time included", () =>
      afterA(async (tx) => {
        const referrer = await makeSeller(tx, { code: newCode() });
        await makeCommission(tx, referrer, await makeSeller(tx, { referrer }), "100.00");
        await tx.unsafe(MIGRATION_B);
        expect(await tx`SELECT enabled, changed_at = now() AS starts_now FROM platform_switches WHERE key = ${REPAIR}`).toEqual([
          { enabled: true, starts_now: true },
        ]);
        // now() stands still in a transaction: an older start shows that the second run leaves it.
        await tx`UPDATE platform_switches SET changed_at = now() - interval '3 days' WHERE key = ${REPAIR}`;
        const first = await state(tx);
        await tx.unsafe(MIGRATION_B);
        expect(await state(tx)).toEqual(first);
      }));

    it("a referrer is a partner, and a partner with money can't be deleted", () =>
      afterA(async (tx) => {
        const referrer = await makeSeller(tx, { code: newCode() });
        const merchant = await makeSeller(tx, { referrer });
        await makeCommission(tx, referrer, merchant, "700.00");
        await makePayout(tx, referrer);
        await tx.unsafe(MIGRATION_B);

        const links = await tx`
          SELECT conrelid::regclass::text AS "table", conname AS name, pg_get_constraintdef(oid) AS def FROM pg_constraint
           WHERE contype = 'f' AND confrelid = 'partners'::regclass AND conname LIKE '%\\_partner\\_fkey' ORDER BY 1`;
        expect([...links]).toEqual(
          PARTNER_LINKS.map(([table, column]) => ({
            table, name: `${table}_${column}_partner_fkey`, def: `FOREIGN KEY (${column}) REFERENCES partners(id) ON DELETE RESTRICT`,
          })).sort((a, b) => (a.table < b.table ? -1 : 1)),
        );
        for (const [table, column] of PARTNER_LINKS) {
          const stranger = tx.savepoint((sp) => sp.unsafe(`UPDATE ${table} SET ${column} = gen_random_uuid() WHERE ${column} = '${referrer}'`));
          await expect(stranger).rejects.toThrow(`${table}_${column}_partner_fkey`);
        }
        await expect(tx.savepoint((sp) => sp`DELETE FROM partners WHERE id = ${referrer}`)).rejects.toThrow(/_partner_fkey/);

        // Deleting the login still closes the account and keeps the money.
        await deleteLogin(tx, referrer);
        expect(await partnerOf(tx, referrer)).toMatchObject({ status: "closed", forfeited: "200.00" });
        expect(await tx`SELECT 1 FROM sellers WHERE id = ${merchant} AND referred_by_seller_id = ${referrer}`).toHaveLength(1);
      }));

    it("removes the trigger that copied a seller's code", () =>
      afterA(async (tx) => {
        await tx.unsafe(MIGRATION_B);
        expect(await tx`SELECT 1 FROM pg_trigger WHERE tgname = 'sellers_mirror_partner'`).toHaveLength(0);
        expect(await tx`SELECT 1 FROM pg_proc WHERE proname = 'mirror_seller_partner'`).toHaveLength(0);
        expect(await partnerOf(tx, await makeSeller(tx, { code: newCode() }))).toBeUndefined();
      }));
  });
});

/**
 * What A and B lock, on a copy of the database: here the state before each and a
 * live payment have to be committed.
 */
describe.skipIf(!TEST_DATABASE_URL)("partners migrations beside live traffic (integration)", { timeout: 60_000 }, () => {
  const url = new URL(TEST_DATABASE_URL ?? "postgres://unused/unused");
  const source = url.pathname.slice(1);
  const copy = `${source}_partners_${randomUUID().slice(0, 8)}`;
  const connect = (database: string, max: number) =>
    postgres(Object.assign(new URL(url), { pathname: `/${database}` }).toString(), { prepare: false, max, onnotice: () => {} });
  let client: ReturnType<typeof postgres>;
  const ids = { referrer: randomUUID(), merchant: randomUUID(), topUp: randomUUID() };

  beforeAll(async () => {
    const server = connect("postgres", 1);
    await server.unsafe(`CREATE DATABASE "${copy}" TEMPLATE "${source}"`);
    await server.end();
    client = connect(copy, 3);
  }, 60_000);
  afterAll(async () => {
    await client?.end();
    const server = connect("postgres", 1);
    await server.unsafe(`DROP DATABASE IF EXISTS "${copy}" WITH (FORCE)`);
    await server.end();
  }, 60_000);

  // A never ran: no partner tables, columns or triggers, and a referrer with no code.
  beforeEach(async () => {
    await client.begin(async (tx) => {
      await tx`DELETE FROM referral_payouts`;
      await tx`DELETE FROM referral_commissions`;
      await beforeA(tx);
      await tx`DROP TRIGGER IF EXISTS users_close_partner ON users`;
      // 0268's, which read partners.
      await tx`DROP TRIGGER IF EXISTS sellers_forget_identity ON sellers`;
      await tx`DROP TABLE IF EXISTS partner_close_codes, partner_notifications, partner_identities, partners CASCADE`;
      await tx`ALTER TABLE referral_commissions DROP COLUMN IF EXISTS merchant_name, DROP COLUMN IF EXISTS merchant_account_id,
        ALTER COLUMN referred_seller_id SET NOT NULL, ALTER COLUMN top_up_id SET NOT NULL`;
      const [check] = await tx`SELECT pg_get_constraintdef(oid) AS def FROM pg_constraint WHERE conname = 'admin_notifications_type_check'`;
      await tx`ALTER TABLE admin_notifications DROP CONSTRAINT admin_notifications_type_check`;
      await tx`DELETE FROM admin_notifications`;
      await tx.unsafe(`ALTER TABLE admin_notifications ADD CONSTRAINT admin_notifications_type_check ${
        (check!.def as string).replace(", 'partner_identity_submitted'::text", "")}`);
      await tx`DELETE FROM auth.users WHERE id IN (${ids.referrer}, ${ids.merchant})`;
      for (const id of [ids.referrer, ids.merchant]) {
        const sub = `pl-${id.slice(0, 13)}`;
        await tx`INSERT INTO auth.users (id, email, aud, role) VALUES (${id}, ${`qa-${id}@example.test`}, 'authenticated', 'authenticated')`;
        await tx`
          INSERT INTO sellers (id, business_name, display_name, slug, subdomain, support_email, status, referred_by_seller_id)
          VALUES (${id}, ${sub}, ${sub}, ${sub}, ${sub}, ${`${sub}@example.test`}, 'approved', ${id === ids.merchant ? ids.referrer : null})`;
      }
      await tx`INSERT INTO seller_wallet_top_ups (id, seller_id, amount, provider, status) VALUES (${ids.topUp}, ${ids.merchant}, 500, 'kashier', 'pending')`;
      await tx`INSERT INTO referral_commissions (referrer_seller_id, referred_seller_id, top_up_id, top_up_amount, amount)
        VALUES (${ids.referrer}, ${ids.merchant}, ${ids.topUp}, 500, 100)`;
    });
  });

  /** Runs a file in a transaction of its own. `done` never rejects: it gives the error, or null. */
  function startMigration(file: string) {
    const running = { finished: false, done: Promise.resolve<unknown>(null) };
    running.done = client
      .begin((tx) => tx.unsafe(file))
      .then(() => null, (error: unknown) => error)
      .finally(() => (running.finished = true));
    return running;
  }

  /** Until the file has been running for a while: it has met the payment's lock by then. */
  const waitUntilItWaits = (name: string) =>
    expect
      .poll(
        async () =>
          (await client`
            SELECT 1 FROM pg_stat_activity WHERE datname = current_database() AND pid <> pg_backend_pid()
               AND state = 'active' AND query LIKE ${`-- ${name}%`} AND clock_timestamp() - query_start > interval '1.5 seconds'`).length,
        { timeout: 8_000, interval: 100 },
      )
      .toBe(1);

  it("a payment under way is never cancelled, and the migration runs once it commits", async () => {
    let migration: ReturnType<typeof startMigration> | undefined;
    // The payment webhook's order: its top-up, the seller, the Admin bell, the top-up again.
    const payment = client.begin(async (tx) => {
      await tx`SELECT 1 FROM seller_wallet_top_ups WHERE id = ${ids.topUp} FOR UPDATE`;
      migration = startMigration(MIGRATION_A);
      await waitUntilItWaits("0242_partners.sql");
      await tx`SELECT 1 FROM sellers WHERE id = ${ids.merchant} FOR UPDATE`;
      await tx`INSERT INTO admin_notifications (type, dedupe_key) VALUES ('top_up_requested', ${`qa:${randomUUID()}`})`;
      await tx`UPDATE seller_wallet_top_ups SET status = 'succeeded' WHERE id = ${ids.topUp}`;
      expect(migration.finished).toBe(false);
    });
    const paymentError = await payment.then(() => null, (error: unknown) => error);
    const migrationError = await migration?.done;
    expect({ paymentError, migrationError }).toEqual({ paymentError: null, migrationError: null });
    expect(await client`SELECT 1 FROM seller_wallet_top_ups WHERE id = ${ids.topUp} AND status = 'succeeded'`).toHaveLength(1);
    expect(await client`SELECT 1 FROM partners WHERE id = ${ids.referrer}`).toHaveLength(1);
  }, 20_000);

  /** A has run, and the old code wrote since: a commission without a name, and a referrer with neither code nor partner row. */
  async function betweenAandB() {
    await client.begin((tx) => tx.unsafe(MIGRATION_A));
    await client.begin(async (tx) => {
      await tx`UPDATE referral_commissions SET merchant_name = NULL, merchant_account_id = NULL`;
      await tx`UPDATE sellers SET referral_code = NULL WHERE id = ${ids.referrer}`;
      await tx`DELETE FROM partners WHERE id = ${ids.referrer}`;
    });
  }

  it("a payment that posts a commission is never cancelled by B, and its commission is filled", async () => {
    await betweenAandB();
    let migration: ReturnType<typeof startMigration> | undefined;
    // The old code's order: its top-up, the seller, then the commission.
    const payment = client.begin(async (tx) => {
      const [topUp] = await tx`
        INSERT INTO seller_wallet_top_ups (seller_id, amount, provider, status) VALUES (${ids.merchant}, 500, 'kashier', 'pending') RETURNING id`;
      await tx`SELECT 1 FROM sellers WHERE id = ${ids.merchant} FOR UPDATE`;
      migration = startMigration(MIGRATION_B);
      await waitUntilItWaits("0243_partners_links.sql");
      await tx`UPDATE seller_wallet_top_ups SET status = 'succeeded' WHERE id = ${topUp!.id}`;
      await tx`INSERT INTO referral_commissions (referrer_seller_id, referred_seller_id, top_up_id, top_up_amount, amount)
        VALUES (${ids.referrer}, ${ids.merchant}, ${topUp!.id}, 500, 100)`;
      expect(migration.finished).toBe(false);
    });
    const paymentError = await payment.then(() => null, (error: unknown) => error);
    const migrationError = await migration?.done;
    expect({ paymentError, migrationError }).toEqual({ paymentError: null, migrationError: null });
    expect(await client`SELECT 1 FROM referral_commissions WHERE merchant_account_id = ${ids.merchant} AND merchant_name IS NOT NULL`).toHaveLength(2);
    expect(await client`SELECT 1 FROM partners WHERE id = ${ids.referrer}`).toHaveLength(1);
  }, 20_000);

  // The rows, the migration and the delete each commit, as in production. In one transaction Postgres checks
  // the rows it just wrote again, in an order that changes once the database's OIDs pass 99999.
  it("deleting a merchant keeps the commission", async () => {
    const { referrer, merchant, topUp } = ids;
    const noStore = randomUUID();
    await client.begin(async (tx) => {
      await tx`UPDATE stores SET name = 'Noon' WHERE seller_id = ${merchant}`;
      await tx`INSERT INTO auth.users (id, email, aud, role) VALUES (${noStore}, ${`qa-${noStore}@example.test`}, 'authenticated', 'authenticated')`;
      const sub = `pl-${noStore.slice(0, 13)}`;
      await tx`
        INSERT INTO sellers (id, business_name, display_name, slug, subdomain, support_email, status, referred_by_seller_id)
        VALUES (${noStore}, 'No store', 'No store', ${sub}, ${sub}, ${`${sub}@example.test`}, 'approved', ${referrer})`;
      await tx`UPDATE stores SET deleted_at = now() WHERE seller_id = ${noStore}`;
      await tx`
        WITH paid AS (INSERT INTO seller_wallet_top_ups (seller_id, amount, provider, status) VALUES (${noStore}, 500, 'kashier', 'succeeded') RETURNING id)
        INSERT INTO referral_commissions (referrer_seller_id, referred_seller_id, top_up_id, top_up_amount, amount)
        SELECT ${referrer}, ${noStore}, id, 500, 20 FROM paid`;
    });
    await client.begin((tx) => tx.unsafe(MIGRATION_A));
    const [before] = await client`SELECT * FROM referral_commissions WHERE top_up_id = ${topUp}`;

    await client`DELETE FROM auth.users WHERE id = ${merchant}`;

    expect(await client`SELECT 1 FROM sellers WHERE id = ${merchant}`).toHaveLength(0);
    const [row] = await client`SELECT * FROM referral_commissions WHERE id = ${before!.id}`;
    expect(row).toMatchObject({
      referrer_seller_id: referrer,
      referred_seller_id: null,
      top_up_id: null,
      merchant_name: "Noon",
      merchant_account_id: merchant,
      amount: "100.00",
      status: "earned",
    });
    const [other] = await client`SELECT merchant_name FROM referral_commissions WHERE referred_seller_id = ${noStore}`;
    expect(other!.merchant_name).toBe("No store");
  });

  it("an admin deciding a withdrawal is never cancelled by B", async () => {
    await betweenAandB();
    const [payout] = await client`
      INSERT INTO referral_payouts (referrer_seller_id, amount, method, destination)
      VALUES (${ids.referrer}, 500, 'vodafone_cash', ${client.json(DESTINATION)}) RETURNING id`;
    let migration: ReturnType<typeof startMigration> | undefined;
    // The payout, then the seller: a file that held `sellers` while it waits for the payouts would deadlock.
    const decision = client.begin(async (tx) => {
      await tx`UPDATE referral_payouts SET status = 'paid', reference = 'REF-1', reviewed_at = now() WHERE id = ${payout!.id}`;
      migration = startMigration(MIGRATION_B);
      await waitUntilItWaits("0243_partners_links.sql");
      await tx`SELECT 1 FROM sellers WHERE id = ${ids.referrer} FOR KEY SHARE`;
      expect(migration.finished).toBe(false);
    });
    const decisionError = await decision.then(() => null, (error: unknown) => error);
    const migrationError = await migration?.done;
    expect({ decisionError, migrationError }).toEqual({ decisionError: null, migrationError: null });
    expect(await client`SELECT 1 FROM referral_payouts WHERE id = ${payout!.id} AND status = 'paid'`).toHaveLength(1);
  }, 20_000);

  /** The tables a later statement locks harder than the lock block did, or that it left out. */
  async function raisedLocks(file: string) {
    const lockBlockEnd = file.indexOf("-- ── 1. ");
    expect(lockBlockEnd).toBeGreaterThan(0);
    const strength = [
      "AccessShareLock", "RowShareLock", "RowExclusiveLock", "ShareUpdateExclusiveLock",
      "ShareLock", "ShareRowExclusiveLock", "ExclusiveLock", "AccessExclusiveLock",
    ];
    const undo = new Error("roll back");
    let raised: string[] = [];
    let held = new Map<string, number>();
    await client
      .begin(async (tx) => {
        const existing = new Set((await tx`SELECT oid FROM pg_class WHERE relkind = 'r'`).map((row) => row.oid as number));
        const locks = async () => {
          const rows = await tx`
            SELECT c.oid, c.oid::regclass::text AS name, l.mode FROM pg_locks l JOIN pg_class c ON c.oid = l.relation
             WHERE l.pid = pg_backend_pid() AND l.locktype = 'relation' AND c.relkind = 'r'
               AND c.relnamespace NOT IN ('pg_catalog'::regnamespace, 'pg_toast'::regnamespace)`;
          const strongest = new Map<string, number>();
          for (const row of rows.filter((row) => existing.has(row.oid as number))) {
            strongest.set(row.name, Math.max(strongest.get(row.name) ?? -1, strength.indexOf(row.mode)));
          }
          return strongest;
        };
        await tx.unsafe(file.slice(0, lockBlockEnd));
        held = await locks();
        await tx.unsafe(file.slice(lockBlockEnd));
        raised = [...(await locks())]
          .filter(([name, mode]) => mode > (held.get(name) ?? -1))
          .map(([name, mode]) => `${name}: ${strength[held.get(name) ?? -1] ?? "none"} -> ${strength[mode]}`);
        throw undo;
      })
      .catch((error) => {
        if (error !== undo) throw error;
      });
    expect(held.size).toBeGreaterThan(0);
    return raised.sort();
  }

  /** As plain `psql -f` runs a file: each statement commits by itself, and an error doesn't stop the next. */
  async function statementByStatement(file: string) {
    const session = connect(copy, 1);
    const [first, second, guard, ...rest] = file.replace(/^--.*$/gm, "").split(/;\s*\n(?=\s*(?:SET|DO|CREATE|ALTER|UPDATE|INSERT|DROP|SELECT|REVOKE)\b)/);
    expect(first).toContain("SET LOCAL lock_timeout");
    expect(rest.length).toBeGreaterThan(5);
    await session.unsafe(first!);
    await session.unsafe(second!);
    const error = await session.unsafe(guard!).then(() => null, (e: Error & { code?: string }) => e);
    await session.end({ timeout: 1 });
    return error;
  }

  it("ends the connection when a file isn't run as one transaction, and runs as one query", async () => {
    for (const file of [MIGRATION_A, MIGRATION_B]) expect(await statementByStatement(file)).toMatchObject({ code: "57P01" });
    expect(await client`SELECT to_regclass('public.partners') AS partners`).toEqual([{ partners: null }]);
    // One multi-statement query, with no BEGIN: how a SQL editor sends it.
    for (const file of [MIGRATION_A, MIGRATION_B]) await client.unsafe(file);
    expect(await client`SELECT 1 FROM partners WHERE id = ${ids.referrer}`).toHaveLength(1);
    const timeouts = await Promise.all([1, 2, 3].map(() => client`SELECT current_setting('lock_timeout') AS t`));
    expect(timeouts.flat().map((row) => row.t)).toEqual(["0", "0", "0"]);
  });

  it("no statement after the lock block raises a table lock, on a first run or a second", async () => {
    const firstA = await raisedLocks(MIGRATION_A);
    await client.begin((tx) => tx.unsafe(MIGRATION_A));
    expect({ first: firstA, second: await raisedLocks(MIGRATION_A) }).toEqual({ first: [], second: [] });
    await betweenAandB();
    const firstB = await raisedLocks(MIGRATION_B);
    await client.begin((tx) => tx.unsafe(MIGRATION_B));
    expect({ first: firstB, second: await raisedLocks(MIGRATION_B) }).toEqual({ first: [], second: [] });
  });
});
