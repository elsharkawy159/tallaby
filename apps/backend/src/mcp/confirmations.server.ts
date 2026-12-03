import { ACTION_ID_RE, dbPendingStore, newActionId, PENDING_TTL_MS } from "@workspace/agent/skills";
import { agentRateWindows, db, sql } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import { rateWindowStart, type AgentActor } from "@workspace/lib/agents";
import { ToolDenied } from "./errors";

/**
 * Big changes wait for `confirm_action` (ROADMAP.md F-29e; spec
 * 2026-12-03-public-api-design.md, "Assistants (MCP)"). The input is kept on
 * the server in agent_pending_actions (0158), so confirming can only run what
 * was previewed: once, within 10 minutes, for the same seller, store and
 * connection. Never cached.
 */

/** More items than this in one call always wait for a confirmation. */
export const CONFIRM_OVER_ITEMS = 10;

/** Items a connection may change in small calls per 10 minutes before those wait too. */
export const UNCONFIRMED_ITEMS = 30;
const UNCONFIRMED_WINDOW_SECONDS = 600;

/** The dashboard's own confirm can't run these: no skill tool has such a name. */
const PREFIX = "mcp.";

export type PendingChange = { tool: string; args: Record<string, unknown>; guard: Record<string, unknown> };

/** Counts items about to change without a confirmation; false when this call must wait for one. */
export async function withinUnconfirmedLimit(grantId: string, items: number, now = new Date()): Promise<boolean> {
  const windowStart = rateWindowStart(now, UNCONFIRMED_WINDOW_SECONDS).toISOString();
  const [row] = await db
    .insert(agentRateWindows)
    .values({ grantId, bucket: "unconfirmed_items", windowStart, count: items })
    .onConflictDoUpdate({
      target: [agentRateWindows.grantId, agentRateWindows.bucket, agentRateWindows.windowStart],
      set: { count: sql`${agentRateWindows.count} + ${items}` },
    })
    .returning({ count: agentRateWindows.count });
  return (row?.count ?? items) <= UNCONFIRMED_ITEMS;
}

export async function proposeChange(actor: AgentActor, storeId: string, change: PendingChange, now = Date.now()) {
  const id = newActionId();
  const expiresAt = now + PENDING_TTL_MS;
  await dbPendingStore.put({
    id,
    sellerId: actor.sellerId,
    storeId,
    userId: actor.userId,
    source: "mcp",
    tool: `${PREFIX}${change.tool}`,
    // The table has no grant column: the connection is part of the stored input.
    input: { grantId: actor.grantId, args: change.args, guard: change.guard },
    card: { title: `${PREFIX}${change.tool}`, lines: [], risk: "high" },
    credits: 0,
    createdAt: now,
    expiresAt,
    status: "pending",
  });
  return { confirmationId: id, expiresAt: new Date(expiresAt).toISOString() };
}

const unknownId = () =>
  new ToolDenied("confirmation_not_found", "No such change is waiting in this store for this assistant. Call the tool again for a new preview.");
const usedId = () =>
  new ToolDenied("confirmation_used", "This confirmationId was already used. It works once, so nothing ran again. Read the items to see how they are now.");
const expiredId = () => new ToolDenied("confirmation_expired", "This preview is older than 10 minutes. Call the tool again for a new one.");

/** The change behind an id, still waiting. Another seller's, store's or connection's looks like a missing one. */
export async function readChange(actor: AgentActor, storeId: string, id: string, now = Date.now()): Promise<PendingChange> {
  const action = ACTION_ID_RE.test(id) ? await dbPendingStore.get(id) : null;
  const input = (action?.input ?? {}) as { grantId?: string; args?: Record<string, unknown>; guard?: Record<string, unknown> };
  if (
    !action ||
    action.source !== "mcp" ||
    !action.tool.startsWith(PREFIX) ||
    action.sellerId !== actor.sellerId ||
    action.storeId !== storeId ||
    input.grantId !== actor.grantId
  ) {
    throw unknownId();
  }
  if (action.status === "expired") throw expiredId();
  if (action.status !== "pending") throw usedId();
  if (action.expiresAt <= now) {
    await dbPendingStore.finish(id, { status: "expired" });
    throw expiredId();
  }
  return { tool: action.tool.slice(PREFIX.length), args: input.args ?? {}, guard: input.guard ?? {} };
}

/** Takes the change for this call only (of two at once, one runs), runs it and closes the row. */
export async function runChangeOnce<T extends { resultRef?: Record<string, unknown> }>(id: string, run: () => Promise<T>): Promise<T> {
  if (!(await dbPendingStore.claim(id))) throw usedId();
  let outcome: T;
  try {
    outcome = await run();
  } catch (error) {
    const code = (error as { code?: unknown } | null)?.code;
    await dbPendingStore.finish(id, { status: "failed", errorCode: typeof code === "string" ? code : "internal_error" }).catch(() => undefined);
    throw error;
  }
  // The change is made. A row that can't be closed stays "running", so it can't run again either.
  await dbPendingStore
    .finish(id, { status: "done", result: outcome.resultRef ?? null })
    .catch((error: unknown) => logServerError("integration", "mcp confirmation not closed", {}, error));
  return outcome;
}
