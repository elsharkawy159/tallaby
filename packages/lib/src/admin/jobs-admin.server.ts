/**
 * Admin › System: the follow-up work of orders (`job_outbox`, 0219;
 * docs/ops/jobs-runbook.md). Reads work on a database without 0219 and say so.
 * Both writes re-check the admin and are logged in admin_audit_log.
 */
import { and, db, desc, eq, jobOutbox, orders, platformSwitches, sql, stores } from "@workspace/db";
import { JOB_OUTBOX_SWITCH, isMissingOutboxTable, readOutboxHealth, retryFailedOutbox, type OutboxHealth } from "@workspace/db/outbox";
import { AdminActorError, assertAdminActor, writeAdminAudit, type Queryable } from "./guard.server";

export const FAILED_JOBS_SHOWN = 100;

export type FailedJob = {
  id: string;
  kind: string;
  orderId: string;
  orderNumber: string | null;
  storeName: string | null;
  attempts: number;
  error: string | null;
  failedAt: string | null;
};

export type JobsOverview = { health: OutboxHealth; failed: FailedJob[] };

export async function getJobsOverview(actorId: string, q: Queryable = db): Promise<JobsOverview> {
  await assertAdminActor(q, actorId);
  const health = await readOutboxHealth(q);
  if (!health.available) return { health, failed: [] };
  const failed = await q
    .select({
      id: jobOutbox.id,
      kind: jobOutbox.kind,
      orderId: jobOutbox.refId,
      orderNumber: orders.orderNumber,
      storeName: stores.name,
      attempts: jobOutbox.attempts,
      error: jobOutbox.lastError,
      failedAt: jobOutbox.finishedAt,
    })
    .from(jobOutbox)
    .leftJoin(orders, eq(orders.id, jobOutbox.refId))
    .leftJoin(stores, eq(stores.id, orders.storeId))
    .where(eq(jobOutbox.status, "failed"))
    .orderBy(desc(jobOutbox.finishedAt))
    .limit(FAILED_JOBS_SHOWN);
  return { health, failed };
}

export type JobsAdminError = "not_admin" | "not_failed" | "not_ready";
type Result = { success: true } | { success: false; error: JobsAdminError };

/** Gives failed work a fresh set of tries. Safe to press twice: every job checks what was already sent. */
export async function retryFailedJob(actorId: string, id: string, q: Queryable = db): Promise<Result> {
  try {
    return await q.transaction(async (tx) => {
      await assertAdminActor(tx, actorId);
      const [before] = await tx
        .select({ attempts: jobOutbox.attempts, error: jobOutbox.lastError })
        .from(jobOutbox)
        .where(and(eq(jobOutbox.id, id), eq(jobOutbox.status, "failed")));
      const row = before ? await retryFailedOutbox(tx, id) : null;
      if (!before || !row) return { success: false, error: "not_failed" } as const;
      await writeAdminAudit(tx, {
        actorId,
        sellerId: null,
        targetType: "job_outbox",
        targetId: id,
        action: "retry_job",
        before: { status: "failed", kind: row.kind, orderId: row.refId, ...before },
        after: { status: "pending" },
        reason: "Admin retry",
      });
      return { success: true } as const;
    });
  } catch (error) {
    if (error instanceof AdminActorError) return { success: false, error: "not_admin" };
    throw error;
  }
}

/**
 * Turns saving follow-up work with orders on or off. Off sends it the old way,
 * right after each order; what was saved already is still done.
 */
export async function setJobOutboxSwitch(actorId: string, on: boolean, q: Queryable = db): Promise<Result> {
  try {
    return await q.transaction(async (tx) => {
      await assertAdminActor(tx, actorId);
      if (on) {
        const [table] = [...((await tx.execute(sql`SELECT to_regclass('public.job_outbox') IS NOT NULL AS ready`)) as Iterable<{ ready: boolean }>)];
        if (!table?.ready) return { success: false, error: "not_ready" } as const;
      }
      const [before] = await tx.select({ enabled: platformSwitches.enabled }).from(platformSwitches).where(eq(platformSwitches.key, JOB_OUTBOX_SWITCH));
      const values = { enabled: on, changedAt: new Date().toISOString(), changedBy: actorId };
      await tx
        .insert(platformSwitches)
        .values({ key: JOB_OUTBOX_SWITCH, ...values })
        .onConflictDoUpdate({ target: platformSwitches.key, set: values });
      await writeAdminAudit(tx, {
        actorId,
        sellerId: null,
        targetType: "platform_switch",
        targetId: JOB_OUTBOX_SWITCH,
        action: "set_job_outbox",
        before: { enabled: before?.enabled ?? false },
        after: { enabled: on },
        reason: on ? "Turned on in Admin" : "Turned off in Admin",
      });
      return { success: true } as const;
    });
  } catch (error) {
    if (error instanceof AdminActorError) return { success: false, error: "not_admin" };
    if (isMissingOutboxTable(error)) return { success: false, error: "not_ready" };
    throw error;
  }
}
