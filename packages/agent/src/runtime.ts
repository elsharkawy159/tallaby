import type { CacheInvalidation } from "@workspace/cache/invalidate";
import { requireOwnedStore } from "./guards.server";
import { ACTION_ID_RE, newActionId, PENDING_TTL_MS, UNDO_TTL_MS, type PendingAction, type PendingStore } from "./pending";
import { dbPendingStore } from "./pending.server";
import type { AgentRegistry } from "./registry";
import {
  aiCreditGateway,
  dbReadCap,
  dbToolCallLogger,
  type CreditGateway,
  type ReadCap,
  type ToolCallLogger,
} from "./services.server";
import { AgentError, type AgentContext, type AnyAgentTool, type Autonomy, type ConfirmCard } from "./types";

/**
 * Plan, then confirm (spec §14.2.5). A write is never run from model output:
 * `proposeAction` validates the input, checks the store, builds the confirm
 * card in code and keeps the action pending; only `confirmAction`, called when
 * the seller presses Confirm, runs it. Reads run directly (`runRead`), free
 * and capped per day. Credits (D11): 1 per confirmed write, claimed before the
 * run and refunded when it fails; reads and questions are free. A runtime made
 * with `chargeWrites: false` (the in-app "Edit with AI" chat, which charges per
 * message instead, F-136) proposes and confirms every write at 0 credits.
 *
 * Direct actions (F-159a, owner 2026-12-26): `runAction` runs a write without
 * a card only when the tool's own `autonomy` says "auto" for this input. It
 * goes through the same pending row, checks, log and cache refresh as a
 * confirmed one, and `undoAction` takes it back within a day.
 */

/** Direct reads per seller per Cairo day (model calls have their own cap). */
export const AGENT_READS_PER_DAY = 300;

export type CreditPolicy = "charge" | "free";

export type AgentRuntimeOptions = {
  registry: AgentRegistry;
  /** Defaults to the DB (agent_pending_actions, 0158); tests pass an InMemoryPendingStore. */
  pending?: PendingStore;
  credits?: CreditGateway;
  /** Defaults to agent_tool_calls with the context's source. */
  logger?: ToolCallLogger;
  /** Defaults to the DB (agent_read_counts, 0158); tests pass an InMemoryReadCap. */
  readCap?: ReadCap;
  readsPerDay?: number;
  /**
   * False: confirmed writes cost nothing and proposals say 0 credits (F-136: the
   * in-app chat charges per message instead). Defaults to true (1 credit per write).
   */
  chargeWrites?: boolean;
  /** Applies a tool's cache invalidation (the app picks the mode: action, route or backend broadcast). */
  applyInvalidation?: (invalidation: CacheInvalidation) => Promise<void>;
  ttlMs?: number;
  now?: () => number;
};

export type ProposedAction = {
  actionId: string;
  tool: string;
  skill: string;
  card: ConfirmCard;
  credits: number;
  expiresAt: string;
};

export type ConfirmedAction = {
  actionId: string;
  tool: string;
  result: unknown;
  creditsCharged: number;
  /** True when this was a repeat of an action that already ran. */
  replayed: boolean;
  /** The seller may take it back (`undoAction`). */
  undoable: boolean;
};

/** A change the agent made by itself. The card says what changed, in the same words a confirm card uses. */
export type DoneAction = ConfirmedAction & { skill: string; card: ConfirmCard };

export type AgentRuntime = {
  proposeAction(ctx: AgentContext, toolName: string, input: unknown): Promise<ProposedAction>;
  confirmAction(ctx: AgentContext, actionId: string, options?: { creditPolicy?: CreditPolicy }): Promise<ConfirmedAction>;
  cancelAction(ctx: AgentContext, actionId: string): Promise<void>;
  /** Code's answer to "may this run without asking?". Bad input asks; it is refused when proposed. */
  autonomyOf(ctx: AgentContext, toolName: string, input: unknown): Autonomy;
  /** Runs an "auto" write at once. Throws `needs_confirmation` for any other. */
  runAction(ctx: AgentContext, toolName: string, input: unknown): Promise<DoneAction>;
  /** Takes back a change of this seller and store, once. */
  undoAction(ctx: AgentContext, actionId: string): Promise<{ actionId: string; tool: string }>;
  runRead(ctx: AgentContext, toolName: string, input: unknown): Promise<unknown>;
  readonly registry: AgentRegistry;
};

const errorCodeOf = (error: unknown) =>
  error instanceof AgentError ? error.code : ((error as { code?: unknown })?.code && typeof (error as { code: unknown }).code === "string" ? String((error as { code: string }).code) : "tool_failed");

export function parseToolInput(tool: AnyAgentTool, input: unknown): unknown {
  const parsed = tool.input.safeParse(input ?? {});
  if (!parsed.success) {
    throw new AgentError("invalid_input", `Input for ${tool.name} is not valid.`, {
      issues: parsed.error.issues.slice(0, 10).map((issue) => ({ path: issue.path.join("."), message: issue.message })),
    });
  }
  return parsed.data;
}

export function createAgentRuntime(options: AgentRuntimeOptions): AgentRuntime {
  const { registry } = options;
  const pending = options.pending ?? dbPendingStore;
  const credits = options.credits ?? aiCreditGateway;
  const logger = options.logger ?? dbToolCallLogger;
  const readCap = options.readCap ?? dbReadCap;
  const readsPerDay = options.readsPerDay ?? AGENT_READS_PER_DAY;
  const ttlMs = options.ttlMs ?? PENDING_TTL_MS;
  const now = options.now ?? Date.now;
  const chargeWrites = options.chargeWrites ?? true;

  const log = (ctx: AgentContext, tool: AnyAgentTool, entry: Omit<Parameters<ToolCallLogger["record"]>[1], "tool" | "skill" | "kind">) =>
    logger.record(ctx, { tool: tool.name, skill: tool.skill, kind: tool.kind === "read" ? "read" : "write", ...entry }).catch(() => undefined);

  const invalidate = async (invalidation: CacheInvalidation | undefined) => {
    if (!invalidation || !options.applyInvalidation) return;
    try {
      await options.applyInvalidation(invalidation);
    } catch (error) {
      console.error("[agent] cache invalidation failed", error instanceof Error ? error.message : error);
    }
  };

  async function ownAction(ctx: AgentContext, actionId: string): Promise<PendingAction> {
    if (typeof actionId !== "string" || !ACTION_ID_RE.test(actionId)) throw new AgentError("not_found", "Action not found.");
    const action = await pending.get(actionId);
    // Another seller's or another store's action looks exactly like a missing one.
    if (!action || action.sellerId !== ctx.sellerId || action.storeId !== ctx.storeId) throw new AgentError("not_found", "Action not found.");
    return action;
  }

  const replay = (action: PendingAction): ConfirmedAction => ({
    actionId: action.id,
    tool: action.tool,
    result: action.result,
    creditsCharged: 0,
    replayed: true,
    undoable: Boolean(action.undo) && !action.undone,
  });

  const autonomyOf = (ctx: AgentContext, toolName: string, input: unknown): Autonomy => {
    const tool = registry.tool(toolName);
    if (tool.kind !== "write" || !tool.autonomy || !tool.undo) return "ask";
    const parsed = tool.input.safeParse(input ?? {});
    return parsed.success ? tool.autonomy(ctx, parsed.data) : "ask";
  };

  const runtime: AgentRuntime = {
    registry,
    autonomyOf,

    async runAction(ctx, toolName, input) {
      if (autonomyOf(ctx, toolName, input) !== "auto") throw new AgentError("needs_confirmation", `${toolName} needs the seller's confirmation.`);
      const proposal = await runtime.proposeAction(ctx, toolName, input);
      const done = await runtime.confirmAction(ctx, proposal.actionId);
      return { ...done, skill: proposal.skill, card: proposal.card };
    },

    async undoAction(ctx, actionId) {
      const found = await ownAction(ctx, actionId);
      const tool = registry.tool(found.tool);
      if (found.status !== "done" || !found.undo || !tool.undo) throw new AgentError("not_found", "This change can't be undone.");
      if (found.createdAt + UNDO_TTL_MS <= now()) throw new AgentError("expired", "This change is too old to undo here.");
      await requireOwnedStore(ctx, { forWrite: true });
      const action = await pending.claimUndo(actionId);
      if (!action?.undo) throw new AgentError("already_running", "This change was already undone.");
      const started = now();
      try {
        const outcome = await tool.undo(ctx, action.undo);
        await invalidate(outcome.invalidation);
        await log(ctx, tool, { status: "ok", resultRef: { undo: true, ...(outcome.resultRef ?? {}) }, credits: 0, durationMs: now() - started });
        return { actionId, tool: tool.name };
      } catch (error) {
        await pending.releaseUndo(actionId);
        await log(ctx, tool, { status: "error", errorCode: errorCodeOf(error), resultRef: { undo: true }, durationMs: now() - started });
        throw error instanceof AgentError ? error : new AgentError("tool_failed", "The undo failed.", { reason: errorCodeOf(error) });
      }
    },

    async proposeAction(ctx, toolName, input) {
      const tool = registry.tool(toolName);
      if (tool.kind !== "write" || !tool.preview) throw new AgentError("invalid_input", `${toolName} is not a write tool.`);
      const parsed = parseToolInput(tool, input);
      await requireOwnedStore(ctx, { forWrite: true });
      const card = await tool.preview(ctx, parsed);
      const created = now();
      // The price on the card is the price charged on confirm.
      const price = chargeWrites ? tool.credits : 0;
      const action: PendingAction = {
        id: newActionId(),
        sellerId: ctx.sellerId,
        storeId: ctx.storeId,
        userId: ctx.userId ?? ctx.sellerId,
        source: ctx.source,
        tool: tool.name,
        input: parsed,
        card,
        credits: price,
        createdAt: created,
        expiresAt: created + ttlMs,
        status: "pending",
      };
      await pending.put(action);
      return {
        actionId: action.id,
        tool: tool.name,
        skill: tool.skill,
        card,
        credits: price,
        expiresAt: new Date(action.expiresAt).toISOString(),
      };
    },

    async confirmAction(ctx, actionId, confirmOptions = {}) {
      const found = await ownAction(ctx, actionId);
      if (found.status === "done") return replay(found);
      if (found.status === "running") throw new AgentError("already_running", "This change is already running.");
      if (found.status === "failed") throw new AgentError("tool_failed", "This change failed; ask again.", { reason: found.errorCode });
      if (found.status === "cancelled") throw new AgentError("tool_failed", "This change was cancelled; ask again.", { reason: "cancelled" });
      if (found.status === "expired") throw new AgentError("expired", "This proposal expired; ask again.");
      if (found.expiresAt <= now()) {
        await pending.finish(actionId, { status: "expired" });
        throw new AgentError("expired", "This proposal expired; ask again.");
      }

      const action = await pending.claim(actionId);
      if (!action) {
        // Lost a race with a second click: answer like the winner did.
        const again = await ownAction(ctx, actionId);
        if (again.status === "done") return replay(again);
        throw new AgentError("already_running", "This change is already running.");
      }

      const tool = registry.tool(action.tool);
      const started = now();
      // Free for the store builder's free build and on a runtime that doesn't charge writes; everyone else pays per write.
      const charge = chargeWrites && !(confirmOptions.creditPolicy === "free" && ctx.source === "builder") && action.credits > 0;
      const claimed: string[] = [];
      try {
        await requireOwnedStore(ctx, { forWrite: true });
        if (charge) {
          for (let i = 0; i < action.credits; i++) {
            const claim = await credits.claim(ctx.sellerId, `agent_${tool.name}`);
            if (!claim.ok) throw new AgentError("no_credits", "No AI credits left.");
            claimed.push(claim.reference);
          }
        }
      } catch (error) {
        await Promise.all(claimed.map((reference) => credits.refund(ctx.sellerId, reference).catch(() => undefined)));
        // Not run: keep it confirmable (e.g. after buying credits) unless the store is gone.
        if (error instanceof AgentError && error.code === "no_credits") await pending.release(actionId);
        else await pending.finish(actionId, { status: "failed", errorCode: errorCodeOf(error), creditClaimId: claimed.join(",") || null });
        await log(ctx, tool, { status: "denied", errorCode: errorCodeOf(error), durationMs: now() - started });
        throw error;
      }

      try {
        const outcome = await tool.run(ctx, action.input);
        const undo = tool.undo ? outcome.undo : undefined;
        await pending.finish(actionId, { status: "done", result: outcome.data, ...(undo && { undo }), creditClaimId: claimed.join(",") || null });
        await invalidate(outcome.invalidation);
        await log(ctx, tool, { status: "ok", resultRef: outcome.resultRef ?? null, credits: claimed.length, durationMs: now() - started });
        return { actionId, tool: tool.name, result: outcome.data, creditsCharged: claimed.length, replayed: false, undoable: Boolean(undo) };
      } catch (error) {
        await Promise.all(claimed.map((reference) => credits.refund(ctx.sellerId, reference).catch(() => undefined)));
        await pending.finish(actionId, { status: "failed", errorCode: errorCodeOf(error), creditClaimId: claimed.join(",") || null });
        await log(ctx, tool, { status: "error", errorCode: errorCodeOf(error), durationMs: now() - started });
        throw error instanceof AgentError ? error : new AgentError("tool_failed", "The change failed.", { reason: errorCodeOf(error) });
      }
    },

    async cancelAction(ctx, actionId) {
      const action = await ownAction(ctx, actionId);
      if (action.status === "pending") await pending.finish(actionId, { status: "cancelled" });
    },

    async runRead(ctx, toolName, input) {
      const tool = registry.tool(toolName);
      if (tool.kind !== "read") throw new AgentError("invalid_input", `${toolName} changes data; propose it instead.`);
      const parsed = parseToolInput(tool, input);
      if (!(await readCap.hit(ctx.sellerId, readsPerDay))) throw new AgentError("read_cap", "Daily limit for assistant reads reached.");
      const started = now();
      try {
        const outcome = await tool.run(ctx, parsed);
        await log(ctx, tool, { status: "ok", durationMs: now() - started });
        return outcome.data;
      } catch (error) {
        await log(ctx, tool, { status: "error", errorCode: errorCodeOf(error), durationMs: now() - started });
        throw error;
      }
    },
  };
  return runtime;
}
