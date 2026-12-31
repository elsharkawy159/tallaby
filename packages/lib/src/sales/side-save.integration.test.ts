import { sql } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";

/** The limits of work inside somebody else's transaction (F-202d). Skipped when TEST_DATABASE_URL is unset. */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

describe.skipIf(!TEST_DATABASE_URL)("sideSave (integration)", { timeout: 60_000 }, () => {
  let d: typeof import("@workspace/db");
  let sideSave: typeof import("./side-save.server").sideSave;
  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    d = await import("@workspace/db");
    ({ sideSave } = await import("./side-save.server"));
  }, 120_000);

  const LIMITS = sql`SELECT current_setting('lock_timeout') AS lock, current_setting('statement_timeout') AS statement`;
  const codeOf = (error: unknown) => (error as { code?: string; cause?: { code?: string } }).code ?? (error as { cause?: { code?: string } }).cause?.code;

  /** Runs `work` inside a transaction with its own limits, and says how it ended. The transaction must live on. */
  async function around(work: Parameters<typeof sideSave>[1]) {
    return d.db.transaction(async (tx) => {
      await tx.execute(sql`SELECT set_config('lock_timeout', '7s', true), set_config('statement_timeout', '9s', true)`);
      const start = Date.now();
      const code = await sideSave(tx, work).then(() => "done", codeOf);
      const took = Date.now() - start;
      expect((await tx.execute(LIMITS))[0], "the transaction's own limits are back").toEqual({ lock: "7s", statement: "9s" });
      return { code, took };
    });
  }

  it("stops slow queries that each stay under their own limit, whoever builds them", async () => {
    let done = 0;
    const { code, took } = await around(async (sp) => {
      for (;;) {
        if (done % 2) await sp.select({ slept: sql`pg_sleep(0.9)` }).from(d.salesSettings);
        else await sp.execute(sql`SELECT pg_sleep(0.9)`);
        done++;
      }
    });
    expect({ code, done }).toEqual({ code: "57014", done: 3 });
    expect(took).toBeGreaterThan(2700);
    expect(took).toBeLessThan(3500);
  });

  it("starts no query when the time went by between two", async () => {
    let ran = false;
    const { code } = await around(async (sp) => {
      await new Promise((resolve) => setTimeout(resolve, 3100));
      await sp.execute(sql`SELECT 1`);
      ran = true;
    });
    expect({ code, ran }).toEqual({ code: "57014", ran: false });
  });

  it("keeps work that ends in time, and one query still gets 2 seconds at most", async () => {
    expect(await around((sp) => sp.execute(sql`SELECT pg_sleep(1.2)`).then(() => sp.execute(sql`SELECT pg_sleep(1.2)`)))).toMatchObject({ code: "done" });
    const { code, took } = await around((sp) => sp.execute(sql`SELECT pg_sleep(30)`));
    expect(code).toBe("57014");
    expect(took).toBeLessThan(2500);
  });
});
