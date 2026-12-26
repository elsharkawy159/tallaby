import { agentPendingActions, and, db, eq, inArray, sql } from "@workspace/db";
import type { PendingAction, PendingOutcome, PendingStatus, PendingStore } from "./pending";
import type { AgentSource, ConfirmCard } from "./types";

/**
 * The DB-backed pending store (agent_pending_actions, 0158), shared by every
 * serverless instance. `claim` is one `UPDATE … WHERE status = 'pending'
 * RETURNING`, so of two confirms at once exactly one gets the row and runs
 * the tool; the other sees `running` or the stored result. A finished row is
 * never overwritten. Server-only; never cached (CLAUDE.md rule 8).
 */

type Row = typeof agentPendingActions.$inferSelect;

/**
 * The `result` column of an action that can be undone: the tool's result plus
 * what its undo needs (F-159a), so no migration is needed. Any other action
 * keeps its plain result.
 */
type UndoEnvelope = { __undoable: true; data: unknown; undo: Record<string, unknown>; undone?: boolean };
const isEnvelope = (value: unknown): value is UndoEnvelope => typeof value === "object" && value !== null && (value as { __undoable?: unknown }).__undoable === true;

const readResult = (value: unknown): Pick<PendingAction, "result" | "undo" | "undone"> =>
  isEnvelope(value) ? { result: value.data, undo: value.undo, undone: value.undone === true } : value != null ? { result: value } : {};

const toMs = (value: string) => new Date(value).getTime();

function fromRow(row: Row): PendingAction {
  return {
    id: row.id,
    sellerId: row.sellerId,
    storeId: row.storeId,
    userId: row.userId ?? undefined,
    source: row.source as AgentSource,
    tool: row.tool,
    input: row.input,
    card: row.card as ConfirmCard,
    credits: row.credits,
    createdAt: toMs(row.createdAt),
    expiresAt: toMs(row.expiresAt),
    status: row.status as PendingStatus,
    ...readResult(row.result),
    ...(row.errorCode ? { errorCode: row.errorCode } : {}),
  };
}

const OPEN: PendingStatus[] = ["pending", "running"];

export const dbPendingStore: PendingStore = {
  async put(action) {
    await db.insert(agentPendingActions).values({
      id: action.id,
      sellerId: action.sellerId,
      storeId: action.storeId,
      userId: action.userId ?? null,
      source: action.source,
      tool: action.tool,
      input: (action.input ?? {}) as Record<string, unknown>,
      card: action.card,
      credits: action.credits,
      status: action.status,
      expiresAt: new Date(action.expiresAt).toISOString(),
      createdAt: new Date(action.createdAt).toISOString(),
    });
  },

  async get(id) {
    const [row] = await db.select().from(agentPendingActions).where(eq(agentPendingActions.id, id)).limit(1);
    return row ? fromRow(row) : null;
  },

  async claim(id) {
    const [row] = await db
      .update(agentPendingActions)
      .set({ status: "running", updatedAt: sql`now()` })
      .where(and(eq(agentPendingActions.id, id), eq(agentPendingActions.status, "pending")))
      .returning();
    return row ? fromRow(row) : null;
  },

  async release(id) {
    await db
      .update(agentPendingActions)
      .set({ status: "pending", updatedAt: sql`now()` })
      .where(and(eq(agentPendingActions.id, id), eq(agentPendingActions.status, "running")))
      .returning({ id: agentPendingActions.id });
  },

  async finish(id, outcome: PendingOutcome) {
    await db
      .update(agentPendingActions)
      .set({
        status: outcome.status,
        result:
          outcome.status !== "done"
            ? null
            : outcome.undo
              ? ({ __undoable: true, data: outcome.result ?? null, undo: outcome.undo } satisfies UndoEnvelope)
              : ((outcome.result ?? null) as Record<string, unknown> | null),
        errorCode: outcome.status === "failed" ? outcome.errorCode.slice(0, 100) : null,
        ...(outcome.creditClaimId ? { creditClaimId: outcome.creditClaimId.slice(0, 2000) } : {}),
        updatedAt: sql`now()`,
      })
      .where(and(eq(agentPendingActions.id, id), inArray(agentPendingActions.status, OPEN)))
      .returning({ id: agentPendingActions.id });
  },

  // One UPDATE, so two clicks on Undo run it once.
  async claimUndo(id) {
    const [row] = await db
      .update(agentPendingActions)
      .set({ result: sql`jsonb_set(${agentPendingActions.result}, '{undone}', 'true'::jsonb)`, updatedAt: sql`now()` })
      .where(
        and(
          eq(agentPendingActions.id, id),
          eq(agentPendingActions.status, "done"),
          sql`${agentPendingActions.result} ->> '__undoable' = 'true'`,
          sql`coalesce(${agentPendingActions.result} ->> 'undone', 'false') <> 'true'`,
        ),
      )
      .returning();
    return row ? fromRow(row) : null;
  },

  async releaseUndo(id) {
    await db
      .update(agentPendingActions)
      .set({ result: sql`${agentPendingActions.result} - 'undone'`, updatedAt: sql`now()` })
      .where(and(eq(agentPendingActions.id, id), eq(agentPendingActions.status, "done"), sql`${agentPendingActions.result} ->> '__undoable' = 'true'`))
      .returning({ id: agentPendingActions.id });
  },
};
