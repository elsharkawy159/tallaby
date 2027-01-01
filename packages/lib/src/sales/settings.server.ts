/** When a first payment counts, and how long its credit waits (ROADMAP.md F-202d, 0249). Server-only. */
import { db, eq, salesPaymentMinimums, salesSettings, sql } from "@workspace/db";
import { z } from "zod";
import { writeAdminAudit } from "../admin/guard.server";
import { fromPiastres, toPiastres } from "../referrals/referrals.lib";
import { parseInput, salesChange, SalesError, type Queryable, type Result } from "./access.server";

const settingsSchema = z.strictObject({
  /** Piastres. */
  firstPaymentMin: z.int().min(1).max(9_999_999_999),
  /** Days from the payment. */
  validationDays: z.int().min(0).max(90),
});
export type SalesSettingsInput = z.input<typeof settingsSchema>;

/** How many days after a payment its credit is approved. No secret: everybody who waits for one hears it. */
export async function creditWaitingDays(q: Queryable = db): Promise<number> {
  const [row] = await q.select({ days: salesSettings.validationDays }).from(salesSettings);
  if (!row) throw new SalesError("not_found");
  return row.days;
}

/**
 * A new waiting time also counts for credits that still wait. A new smallest payment counts
 * only for payments from now on: an earlier one is judged by what was in force when its
 * wallet was credited, also when it is saved later.
 */
export async function saveSalesSettings(actorId: string, input: SalesSettingsInput, q: Queryable = db): Promise<Result<z.output<typeof settingsSchema>>> {
  return salesChange(q, actorId, "sales.manage", async (tx) => {
    const settings = parseInput(settingsSchema, input);
    const [before] = await tx.select().from(salesSettings).for("update");
    if (!before) throw new SalesError("not_found");
    if (toPiastres(before.firstPaymentMin) === settings.firstPaymentMin && before.validationDays === settings.validationDays) throw new SalesError("no_change");
    const after = { firstPaymentMin: fromPiastres(settings.firstPaymentMin), validationDays: settings.validationDays };
    await tx.update(salesSettings).set({ ...after, updatedAt: sql`now()`, updatedBy: actorId }).where(eq(salesSettings.id, true));
    if (toPiastres(before.firstPaymentMin) !== settings.firstPaymentMin) {
      // The clock and not now(): this may have waited for another change since it began.
      await tx.insert(salesPaymentMinimums).values({ startsAt: sql`clock_timestamp()`, amount: after.firstPaymentMin, setBy: actorId });
    }
    await writeAdminAudit(tx, {
      actorId,
      sellerId: null,
      targetType: "sales_settings",
      targetId: "sales_settings",
      action: "sales_settings_saved",
      before: { firstPaymentMin: before.firstPaymentMin, validationDays: before.validationDays },
      after,
      reason: "Settings changed",
    });
    return settings;
  });
}
