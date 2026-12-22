import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";

/**
 * The move back to EGP (migration 0217, docs/plans/egp-pricing.md P3) against
 * the staging database: billing_switch_to_egp and its preview. Each test runs
 * inside one transaction that always rolls back, so the conversion never stays.
 * Runs only when TEST_DATABASE_URL is set (it becomes DATABASE_URL for
 * @workspace/db) and 0217 is applied there; never point it at production.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
if (TEST_DATABASE_URL) process.env.DATABASE_URL = TEST_DATABASE_URL;

class Rollback extends Error {}

const RATE = 50.5;

describe.skipIf(!TEST_DATABASE_URL)("EGP switch (integration)", { timeout: 90_000 }, () => {
  const load = async () => ({
    ...(await import("@workspace/db")),
  });

  /** Runs `fn`, then undoes everything. */
  async function inRollback(fn: (tx: any) => Promise<void>) {
    const { db } = await load();
    await db
      .transaction(async (tx) => {
        await fn(tx);
        throw new Rollback();
      })
      .catch((error: unknown) => {
        if (!(error instanceof Rollback)) throw error;
      });
  }

  /** A seller with a store, its wallet put into USD with these numbers. */
  async function usdSeller(tx: any, balance: string, negativeLimit: string | null) {
    const { sql } = await load();
    const id = randomUUID();
    const sub = `egp-${id.slice(0, 8)}`;
    await tx.execute(sql`INSERT INTO auth.users (id) VALUES (${id})`);
    await tx.execute(sql`UPDATE users SET is_guest = false, role = 'seller' WHERE id = ${id}`);
    await tx.execute(sql`
      INSERT INTO sellers (id, business_name, display_name, slug, subdomain, support_email, support_phone,
                           fee_trial_eligible, welcome_gift_eligible)
      VALUES (${id}, ${sub}, ${sub}, ${sub}, ${sub}, 'e@example.com', '01000000000', false, false)`);
    await tx.execute(sql`
      INSERT INTO seller_wallet (seller_id, balance, currency, negative_limit)
      VALUES (${id}, ${balance}, 'USD', ${negativeLimit})
      ON CONFLICT (seller_id) DO UPDATE SET balance = EXCLUDED.balance, currency = 'USD', negative_limit = EXCLUDED.negative_limit`);
    await tx.execute(sql`UPDATE sellers SET wallet_balance = ${balance} WHERE id = ${id}`);
    const [store] = await tx.execute(sql`SELECT id FROM stores WHERE seller_id = ${id} LIMIT 1`);
    return { id, storeId: store.id as string };
  }

  const convert = async (tx: any, rate = RATE) => {
    const { sql } = await load();
    const [row] = await tx.execute(sql`SELECT * FROM billing_switch_to_egp(${rate})`);
    return row;
  };
  const walletOf = async (tx: any, sellerId: string) => {
    const { sql } = await load();
    const [row] = await tx.execute(sql`SELECT balance, currency, negative_limit FROM seller_wallet WHERE seller_id = ${sellerId}`);
    return row;
  };

  it("converts balance and limit at the rate, rounding to piastres, and keeps the mirror", async () => {
    const { sql } = await load();
    await inRollback(async (tx) => {
      const a = await usdSeller(tx, "12.34", "5.00");
      const b = await usdSeller(tx, "0.01", null);
      const c = await usdSeller(tx, "-3.33", null);
      const zero = await usdSeller(tx, "0.00", null);
      const preview = await tx.execute(
        sql`SELECT * FROM billing_egp_conversion_preview(${RATE}) WHERE seller_id = ${a.id}`,
      );
      expect(Number(preview[0].egp_balance)).toBe(623.17);

      const summary = await convert(tx);
      expect(Number(summary.applied_rate)).toBe(RATE);
      expect(Number(summary.wallets_converted)).toBeGreaterThanOrEqual(4);

      const wa = await walletOf(tx, a.id);
      expect(wa.currency).toBe("EGP");
      expect(Number(wa.balance)).toBe(Math.round(1234 * RATE) / 100);
      expect(Number(wa.negative_limit)).toBe(Math.round(500 * RATE) / 100);
      expect(Number((await walletOf(tx, b.id)).balance)).toBe(0.51); // 0.505 rounds up
      expect(Number((await walletOf(tx, c.id)).balance)).toBe(-168.17); // -168.165 rounds away from zero
      expect((await walletOf(tx, b.id)).negative_limit).toBeNull();
      expect(Number((await walletOf(tx, zero.id)).balance)).toBe(0);

      const [mirror] = await tx.execute(sql`SELECT wallet_balance FROM sellers WHERE id = ${a.id}`);
      expect(Number(mirror.wallet_balance)).toBe(Number(wa.balance));
      const [left] = await tx.execute(sql`SELECT count(*)::int AS n FROM seller_wallet WHERE currency = 'USD'`);
      expect(left.n).toBe(0);
      const [cur] = await tx.execute(sql`SELECT billing_wallet_currency() AS c`);
      expect(cur.c).toBe("EGP");
    });
  });

  it("writes one zero-out USD row and one opening EGP row per funded wallet, none for an empty one", async () => {
    const { sql } = await load();
    await inRollback(async (tx) => {
      const a = await usdSeller(tx, "12.34", null);
      const zero = await usdSeller(tx, "0.00", null);
      await convert(tx);
      const rows = await tx.execute(sql`
        SELECT currency, amount, balance_before, balance_after, reference_id, type FROM wallet_transactions
        WHERE seller_id = ${a.id} AND reference_type = 'egp_conversion' ORDER BY currency`);
      expect(rows.map((r: any) => r.currency)).toEqual(["EGP", "USD"]);
      const [egp, usd] = rows;
      expect(egp.type).toBe("adjustment");
      expect(Number(egp.balance_before)).toBe(0);
      expect(Number(egp.balance_after)).toBe(Number(egp.amount));
      expect(Number(egp.amount)).toBe(623.17);
      expect(Number(usd.amount)).toBe(-12.34);
      expect(Number(usd.balance_before)).toBe(12.34);
      expect(Number(usd.balance_after)).toBe(0);
      expect(new Set(rows.map((r: any) => r.reference_id)).size).toBe(2);
      const none = await tx.execute(sql`
        SELECT 1 FROM wallet_transactions WHERE seller_id = ${zero.id} AND reference_type = 'egp_conversion'`);
      expect(none).toHaveLength(0);
      // The ledger total in the wallet's own currency now equals its balance.
      const [total] = await tx.execute(sql`
        SELECT coalesce(sum(amount), 0) AS t FROM wallet_transactions WHERE seller_id = ${a.id} AND currency = 'EGP'`);
      expect(Number(total.t)).toBe(Number((await walletOf(tx, a.id)).balance));
    });
  });

  it("refuses a second run and a rate that looks wrong", async () => {
    const { sql } = await load();
    await inRollback(async (tx) => {
      await usdSeller(tx, "1.00", null);
      await expect(tx.transaction((sp: any) => sp.execute(sql`SELECT * FROM billing_switch_to_egp(5)`))).rejects.toThrow();
      await expect(tx.transaction((sp: any) => sp.execute(sql`SELECT * FROM billing_switch_to_egp(900)`))).rejects.toThrow();
      await convert(tx);
      await expect(tx.transaction((sp: any) => sp.execute(sql`SELECT * FROM billing_switch_to_egp(50)`))).rejects.toThrow();
      const [row] = await tx.execute(sql`SELECT egp_converted_at, egp_conversion_rate FROM billing_settings`);
      expect(row.egp_converted_at).not.toBeNull();
      expect(Number(row.egp_conversion_rate)).toBe(RATE);
    });
  });

  it("takes the USD credit off pending top-ups and leaves succeeded ones alone", async () => {
    const { sql } = await load();
    await inRollback(async (tx) => {
      const a = await usdSeller(tx, "1.00", null);
      const topUp = async (status: string) => {
        const [row] = await tx.execute(sql`
          INSERT INTO seller_wallet_top_ups (seller_id, amount, credit_amount, credit_currency, exchange_rate, provider, status, provider_reference, created_by)
          VALUES (${a.id}, 510, 10, 'USD', 51, 'vodafone_cash', ${status}, ${randomUUID()}, ${a.id})
          RETURNING id`);
        return row.id as string;
      };
      const pending = await topUp("pending");
      const processing = await topUp("processing");
      const succeeded = await topUp("succeeded");
      const summary = await convert(tx);
      expect(Number(summary.top_ups_normalised)).toBeGreaterThanOrEqual(2);
      const read = async (id: string) => (await tx.execute(sql`
        SELECT amount, credit_amount, credit_currency, exchange_rate FROM seller_wallet_top_ups WHERE id = ${id}`))[0];
      for (const id of [pending, processing]) {
        const row = await read(id);
        expect(row.credit_amount).toBeNull();
        expect(row.credit_currency).toBeNull();
        expect(row.exchange_rate).toBeNull();
        expect(Number(row.amount)).toBe(510);
      }
      const done = await read(succeeded);
      expect(Number(done.credit_amount)).toBe(10);
      expect(done.credit_currency).toBe("USD");
    });
  });

  it("refuses to convert while a pending top-up carries tax", async () => {
    const { sql } = await load();
    await inRollback(async (tx) => {
      const a = await usdSeller(tx, "1.00", null);
      await tx.execute(sql`
        INSERT INTO seller_wallet_top_ups (seller_id, amount, credit_amount, credit_currency, exchange_rate, tax_amount, provider, status, provider_reference, created_by)
        VALUES (${a.id}, 510, 9, 'USD', 51, 62.63, 'vodafone_cash', 'pending', ${randomUUID()}, ${a.id})`);
      await expect(tx.transaction((sp: any) => sp.execute(sql`SELECT * FROM billing_switch_to_egp(${RATE})`))).rejects.toThrow();
    });
  });

  it("prices active paid app installs: known apps fixed, others rounded up to 50 piastres", async () => {
    const { sql } = await load();
    await inRollback(async (tx) => {
      const a = await usdSeller(tx, "1.00", null);
      const install = async (appKey: string, model: string, cents: number, uninstalled = false) => {
        const [row] = await tx.execute(sql`
          INSERT INTO store_app_installs (seller_id, store_id, app_key, pricing_model, price_usd_cents, current_period_start, current_period_end, uninstalled_at)
          VALUES (${a.id}, ${a.storeId}, ${appKey}, ${model}, ${cents},
                  ${model === "monthly" ? sql`now()` : null}, ${model === "monthly" ? sql`now() + interval '30 days'` : null},
                  ${uninstalled ? sql`now()` : null})
          RETURNING id`);
        return row.id as string;
      };
      const branding = await install("remove_branding", "monthly", 100);
      const emails = await install("customer_notifications", "per_order", 1);
      const whatsapp = await install("whatsapp", "per_order", 5);
      const other = await install("qa_other_app", "one_time", 7); // 7 * 50.5 = 353.5 piastres -> 400
      const gone = await install("qa_gone_app", "one_time", 7, true);
      const free = await tx.execute(sql`
        INSERT INTO store_app_installs (seller_id, store_id, app_key, pricing_model, price_usd_cents)
        VALUES (${a.id}, ${a.storeId}, 'qa_free_app', 'free', 0) RETURNING id`);
      const summary = await convert(tx);
      expect(Number(summary.installs_priced)).toBeGreaterThanOrEqual(4);
      const price = async (id: string) =>
        (await tx.execute(sql`SELECT price_piastres FROM store_app_installs WHERE id = ${id}`))[0].price_piastres as number | null;
      expect(await price(branding)).toBe(5000);
      expect(await price(emails)).toBe(50);
      expect(await price(whatsapp)).toBe(400);
      expect(await price(other)).toBe(400);
      expect(await price(gone)).toBeNull();
      expect(await price(free[0].id)).toBeNull();
    });
  });

  it("moves an open welcome gift with its wallet", async () => {
    const { sql } = await load();
    await inRollback(async (tx) => {
      const a = await usdSeller(tx, "2.00", null);
      await tx.execute(sql`
        INSERT INTO seller_welcome_gifts (seller_id, amount, debt_cleared, expires_at)
        VALUES (${a.id}, 2.00, 1.00, now() + interval '10 days')`);
      const summary = await convert(tx);
      expect(Number(summary.gifts_converted)).toBeGreaterThanOrEqual(1);
      const [gift] = await tx.execute(sql`SELECT amount, debt_cleared FROM seller_welcome_gifts WHERE seller_id = ${a.id}`);
      expect(Number(gift.amount)).toBe(101);
      expect(Number(gift.debt_cleared)).toBe(50.5);
    });
  });

  it("the preview totals match what the conversion then returns", async () => {
    const { sql } = await load();
    await inRollback(async (tx) => {
      await usdSeller(tx, "7.77", null);
      const [before] = await tx.execute(sql`SELECT * FROM billing_egp_conversion_totals(${RATE})`);
      const summary = await convert(tx);
      expect(Number(summary.wallets_converted)).toBe(Number(before.usd_wallets));
      expect(Number(summary.usd_total)).toBeCloseTo(Number(before.usd_total), 2);
      expect(Number(summary.egp_total)).toBeCloseTo(Number(before.egp_total), 2);
    });
  });

  it("is still not converted after all of this", async () => {
    const { db, sql } = await load();
    const [row] = await db.execute(sql`SELECT egp_converted_at FROM billing_settings`);
    expect((row as any).egp_converted_at).toBeNull();
  });
});
