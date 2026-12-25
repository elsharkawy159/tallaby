import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

/** An email whose process died between its claim and its send. Creates and deletes its own rows. */
describe.skipIf(!TEST_DATABASE_URL)("email claims (integration)", () => {
  const referenceId = randomUUID();
  let claim: () => Promise<import("./email-delivery").ClaimResult>;
  let age: (claimedMinutesAgo: number, createdHoursAgo: number, status?: string) => Promise<unknown>;
  let cleanUp: () => Promise<unknown>;

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    const { claimEmailDelivery } = await import("./email-delivery");
    const { db, emailDeliveries, eq, sql } = await import("@workspace/db");
    claim = () => claimEmailDelivery({ emailType: "order_confirmation", referenceId, recipient: "buyer@example.test" });
    age = (minutes, hours, status = "claimed") =>
      db
        .update(emailDeliveries)
        .set({
          status,
          updatedAt: sql`now() - make_interval(mins => ${minutes})` as unknown as string,
          createdAt: sql`now() - make_interval(hours => ${hours})` as unknown as string,
        })
        .where(eq(emailDeliveries.referenceId, referenceId));
    cleanUp = () => db.delete(emailDeliveries).where(eq(emailDeliveries.referenceId, referenceId));
  });
  afterAll(() => cleanUp?.());

  it("gives one caller the claim, and takes a dead one over exactly once", async () => {
    expect((await Promise.all([claim(), claim(), claim()])).filter((result) => result.claimed)).toHaveLength(1);
    await age(11, 0);
    expect((await Promise.all([claim(), claim(), claim()])).filter((result) => result.claimed)).toHaveLength(1);
  });

  it("leaves alone a claim that is young, sent, or older than Resend's memory of its key", async () => {
    await age(5, 0);
    expect(await claim()).toMatchObject({ claimed: false, existing: { status: "claimed" } });
    await age(600, 24);
    expect((await claim()).claimed).toBe(false);
    await age(600, 1, "sent");
    expect((await claim()).claimed).toBe(false);
  });
});
