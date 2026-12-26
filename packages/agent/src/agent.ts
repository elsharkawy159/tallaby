import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateText, stepCountIs, tool, type LanguageModel, type StepResult, type Tool, type ToolSet } from "ai";
import { z } from "zod";
import { aiConfigured, checkDailyCap, costMicroUsd, logAiUsage, modelChainForTier } from "@workspace/ai";
import { AGENT_LIMITS, agentUserText, sanitizeSellerText, STORE_AGENT_RULES } from "./prompt.lib";
import type { AgentRuntime, DoneAction, ProposedAction } from "./runtime";
import { AgentError, type AgentContext, type AnyAgentTool, type Skill, type SkillId } from "./types";

/**
 * The Tallaby store agent (ROADMAP.md F-159b): the ONE agent every surface
 * runs (Mate, the home, page buttons, the editor), so a skill is written once
 * and works everywhere. Design:
 * docs/superpowers/specs/2026-12-26-central-store-agent-design.md.
 *
 * One loop, not a chatbot and not many small agents:
 * - It starts with one tool, `load_skill`, and a one-line list of skills. A
 *   skill's tools and rules join only when it needs them, so the agent can know
 *   every part of the dashboard without paying for it on each call.
 * - A change runs at once with Undo, or waits on a card. Code decides which
 *   (`runtime.autonomyOf`); the model can't ask for more freedom.
 * - Every result goes back to the model, so it can check its work, fix a
 *   refused input and carry on with the rest of the request.
 * - What was done and what waits comes from code (`done`, `proposals`), never
 *   from the model's words.
 *
 * Limits: steps, changes, cards and dollars per turn, a daily cap, and no
 * second model once anything was changed (a retry could do it twice).
 */

export const STORE_AGENT_FEATURE = "store_agent";

export const STORE_AGENT_LIMITS = {
  maxSteps: 12,
  /** Changes made without asking, per turn. */
  maxDone: 10,
  /** Stops a turn at $0.04. */
  stopMicroUsd: 40_000,
  dailyTurns: 150,
  maxOutputTokens: 1500,
  budgetMs: 55_000,
  /** One tool result, in characters of JSON. */
  toolResultChars: 12_000,
} as const;

export type StoreAgentEvent =
  | { type: "skill"; skill: SkillId }
  | { type: "reading"; tool: string; skill: SkillId }
  | { type: "done"; action: DoneAction }
  | { type: "proposal"; proposal: ProposedAction };

export type StoreAgentInput = {
  message: string;
  /** The store's state and the last lines of the chat, short. */
  stateSummary?: string | null;
  /** Skills code is already sure about (the page, clear words): loaded from the start, saving a step. */
  startSkills?: readonly SkillId[];
  /** What this person may use (staff roles). Left out: every skill. */
  allowedSkills?: readonly SkillId[];
};

export type StoreAgentOptions = {
  /** Test seam: replaces the Gemini model. */
  model?: (modelId: string) => LanguageModel;
  onEvent?: (event: StoreAgentEvent) => void;
  abortSignal?: AbortSignal;
  skipDailyCap?: boolean;
  dailyTurns?: number;
  maxSteps?: number;
  stopMicroUsd?: number;
};

export type StoreAgentResult = {
  text: string;
  /** Changes made, in order. */
  done: DoneAction[];
  /** Cards waiting for the seller. */
  proposals: ProposedAction[];
  rejected: Array<{ tool: string; code: string }>;
  skills: SkillId[];
  steps: number;
  costMicroUsd: number;
  modelId: string;
  /** "error": the model failed after something was already done; what was done stands. */
  stoppedBy: "done" | "max_steps" | "spend_cap" | "error";
};

let provider: ReturnType<typeof createGoogleGenerativeAI> | null = null;
const gemini = (modelId: string): LanguageModel => {
  provider ??= createGoogleGenerativeAI({ apiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim() || "" });
  return provider(modelId);
};

const thinkingConfig = (modelId: string) => (/^gemini-2\./.test(modelId) ? { thinkingBudget: 0 } : { thinkingLevel: "low" });

const abortError = (signal: AbortSignal) =>
  signal.reason instanceof Error && signal.reason.name === "AbortError" ? signal.reason : new DOMException("The operation was aborted.", "AbortError");

function usageOf(usage: unknown) {
  const u = (usage ?? {}) as Record<string, unknown>;
  const num = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : undefined);
  const details = (u.inputTokenDetails ?? {}) as Record<string, unknown>;
  return { inputTokens: num(u.inputTokens), cachedInputTokens: num(details.cacheReadTokens) ?? num(u.cachedInputTokens), outputTokens: num(u.outputTokens) };
}

/** A refusal the model can act on: the code, what is wrong and where. */
const failure = (error: unknown) =>
  error instanceof AgentError
    ? { ok: false as const, error: error.code, message: error.message, ...(error.details && { details: error.details }) }
    : { ok: false as const, error: "failed", message: "It didn't work. Don't say it was done." };

/** A big result is cut, and the model is told, so it asks for less instead of guessing the rest. */
function capped(value: unknown): unknown {
  const text = JSON.stringify(value) ?? "null";
  return text.length <= STORE_AGENT_LIMITS.toolResultChars ? value : { cut: true, note: "Too long: only the start is here. Ask for less.", start: text.slice(0, STORE_AGENT_LIMITS.toolResultChars) };
}

const skillList = (skills: readonly Skill[]) => skills.map((skill) => `- ${skill.id}: ${skill.summary}`).join("\n");

export async function runStoreAgent(runtime: AgentRuntime, ctx: AgentContext, input: StoreAgentInput, options: StoreAgentOptions = {}): Promise<StoreAgentResult> {
  if (!options.model && !aiConfigured()) throw new AgentError("ai_unavailable", "AI is off.");
  if (!options.skipDailyCap) {
    const cap = await checkDailyCap(ctx.sellerId, STORE_AGENT_FEATURE, options.dailyTurns ?? STORE_AGENT_LIMITS.dailyTurns);
    if (!cap.allowed) throw new AgentError("turn_cap", "Daily assistant limit reached.");
  }

  const allowed = new Set<SkillId>(input.allowedSkills ?? runtime.registry.skills.keys());
  const skills = [...runtime.registry.skills.values()].filter((skill) => allowed.has(skill.id));
  if (!skills.length) throw new AgentError("not_found", "No skill is available to this person.");

  const signal = options.abortSignal;
  const maxSteps = Math.min(options.maxSteps ?? STORE_AGENT_LIMITS.maxSteps, STORE_AGENT_LIMITS.maxSteps);
  const stopMicroUsd = options.stopMicroUsd ?? STORE_AGENT_LIMITS.stopMicroUsd;
  const deadline = Date.now() + STORE_AGENT_LIMITS.budgetMs;
  const emit = options.onEvent ?? (() => undefined);

  const done: DoneAction[] = [];
  const proposals: ProposedAction[] = [];
  const rejected: StoreAgentResult["rejected"] = [];
  const loaded = new Set<SkillId>((input.startSkills ?? []).filter((id) => allowed.has(id)));
  /** A shopper's words were read: nothing runs without the seller from here on. */
  let tainted = false;
  /** The same write asked twice in a turn runs once. */
  const written = new Map<string, unknown>();

  // One at a time: two changes in one step would read the same version and lose one.
  let queue: Promise<unknown> = Promise.resolve();
  const inOrder = <T>(run: () => Promise<T>): Promise<T> => {
    const next = queue.then(run, run);
    queue = next.catch(() => undefined);
    return next;
  };

  async function read(t: AnyAgentTool, args: unknown) {
    emit({ type: "reading", tool: t.name, skill: t.skill });
    // Set before the read: a write of the same step must not slip through first.
    if (t.untrusted) tainted = true;
    try {
      return capped(await runtime.runRead(ctx, t.name, args));
    } catch (error) {
      return failure(error);
    }
  }

  async function write(t: AnyAgentTool, args: unknown) {
    const key = `${t.name}:${JSON.stringify(args)}`;
    if (written.has(key)) return written.get(key);
    if (signal?.aborted) return { ok: false, error: "stopped", message: "The seller stopped this." };
    let answer: unknown;
    try {
      if (!tainted && done.length < STORE_AGENT_LIMITS.maxDone && runtime.autonomyOf(ctx, t.name, args) === "auto") {
        const action = await runtime.runAction(ctx, t.name, args);
        done.push(action);
        emit({ type: "done", action });
        answer = capped({ ok: true, status: "done", canUndo: action.undoable, result: action.result });
      } else {
        if (proposals.length >= AGENT_LIMITS.proposalsPerTurn) return { ok: false, error: "too_many_cards", message: "Enough cards for now. Stop and let the seller answer them." };
        const proposal = await runtime.proposeAction(ctx, t.name, args);
        proposals.push(proposal);
        emit({ type: "proposal", proposal });
        answer = { ok: true, status: "waiting_for_seller", message: "A card is on the seller's screen. It is NOT done yet. Don't do anything that depends on it." };
      }
      written.set(key, answer);
      return answer;
    } catch (error) {
      rejected.push({ tool: t.name, code: error instanceof AgentError ? error.code : "failed" });
      return failure(error);
    }
  }

  const tools: ToolSet = {};
  for (const skill of skills) {
    for (const t of skill.tools) {
      if (t.kind === "money") continue;
      tools[t.name] = tool({
        description: t.description,
        inputSchema: t.input,
        execute: async (args: unknown) => {
          if (!loaded.has(skill.id)) return { ok: false, error: "skill_not_loaded", message: `Load the "${skill.id}" skill first.` };
          return t.kind === "read" ? read(t, args) : inOrder(() => write(t, args));
        },
      }) as Tool;
    }
  }
  const ids = skills.map((skill) => skill.id) as [SkillId, ...SkillId[]];
  tools.load_skill = tool({
    description: "Get the tools and rules of one or more skills. Call it before working on that part of the store.",
    inputSchema: z.object({ skills: z.array(z.enum(ids)).min(1).max(3) }).strict(),
    execute: async ({ skills: wanted }: { skills: SkillId[] }) => {
      const fresh = wanted.filter((id) => !loaded.has(id));
      for (const id of fresh) {
        loaded.add(id);
        emit({ type: "skill", skill: id });
      }
      return { ok: true, rules: wanted.map((id) => runtime.registry.skill(id).rules) };
    },
  }) as Tool;
  const activeTools = () => ["load_skill", ...skills.filter((skill) => loaded.has(skill.id)).flatMap((skill) => skill.tools.filter((t) => t.kind !== "money").map((t) => t.name))];

  const startRules = [...loaded].map((id) => runtime.registry.skill(id).rules).join("\n\n");
  const instructions = `${STORE_AGENT_RULES}\n\nSkills:\n${skillList(skills)}`;
  const userText = `${startRules ? `Already loaded:\n${startRules}\n\n` : ""}${agentUserText({ message: input.message, stateSummary: input.stateSummary, locale: ctx.locale })}`;

  let spent = 0;
  let steps = 0;
  let lastError: unknown;
  let lastModel = "";
  const finish = (text: string, stoppedBy: StoreAgentResult["stoppedBy"]): StoreAgentResult => ({
    text: sanitizeSellerText(text, 2000),
    done,
    proposals,
    rejected,
    skills: [...loaded],
    steps,
    costMicroUsd: spent,
    modelId: lastModel,
    stoppedBy,
  });

  for (const modelId of modelChainForTier("fast")) {
    if (signal?.aborted) throw abortError(signal);
    if (spent >= stopMicroUsd || Date.now() > deadline - 8_000) break;
    lastModel = modelId;
    let stepStarted = Date.now();
    const logStep = async (step: StepResult<ToolSet>) => {
      const usage = usageOf(step.usage);
      const cost = costMicroUsd(modelId, usage);
      spent += cost;
      steps++;
      await logAiUsage({ sellerId: ctx.sellerId, feature: STORE_AGENT_FEATURE, refId: ctx.refId ?? null, model: modelId, status: "ok", ...usage, costMicroUsd: cost, latencyMs: Date.now() - stepStarted });
      stepStarted = Date.now();
    };
    try {
      const result = await generateText({
        model: options.model ? options.model(modelId) : gemini(modelId),
        instructions,
        messages: [{ role: "user", content: [{ type: "text", text: userText }] }],
        tools,
        // Fixed order, so the provider can reuse the start of the request.
        toolOrder: ["load_skill"],
        prepareStep: () => ({ activeTools: activeTools() }),
        stopWhen: [stepCountIs(maxSteps), () => spent >= stopMicroUsd, () => Boolean(signal?.aborted)],
        onStepFinish: logStep,
        maxOutputTokens: STORE_AGENT_LIMITS.maxOutputTokens,
        temperature: 0.2,
        maxRetries: 0,
        timeout: Math.max(5_000, deadline - Date.now()),
        providerOptions: { google: { thinkingConfig: thinkingConfig(modelId) } },
        ...(signal && { abortSignal: signal }),
      });
      const unfinished = result.finishReason === "tool-calls";
      return finish(result.text, unfinished ? (spent >= stopMicroUsd ? "spend_cap" : "max_steps") : "done");
    } catch (error) {
      const aborted = Boolean(signal?.aborted);
      await logAiUsage({
        sellerId: ctx.sellerId,
        feature: STORE_AGENT_FEATURE,
        refId: ctx.refId ?? null,
        model: modelId,
        status: "error",
        latencyMs: Date.now() - stepStarted,
        errorCode: aborted ? "AbortError" : (error instanceof Error ? error.name : "unknown").replace(/^AI_/, "").slice(0, 60),
      });
      // Let a change that is still being saved finish, so it is reported.
      await queue;
      // Something was changed or shown: report it, never start over (it would be done twice).
      if (done.length || proposals.length) return finish("", "error");
      if (aborted) throw abortError(signal!);
      lastError = error;
      console.warn(`[agent] ${STORE_AGENT_FEATURE} on ${modelId} failed`);
    }
  }
  if (spent >= stopMicroUsd) throw new AgentError("spend_cap", "This request hit its cost limit.");
  throw lastError instanceof Error ? lastError : new AgentError("ai_unavailable", "The assistant is busy; try again.");
}
