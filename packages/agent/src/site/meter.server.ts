import { checkDailyCap, checkDailySpend, logAiUsage, modelIdForTier, streamStructured } from "@workspace/ai";
import { db, eq, sellers } from "@workspace/db";
import { isPaidActive } from "@workspace/lib/billing";
import { aiCreditCost } from "@workspace/lib/billing/credit-costs";
import { claimAiCredits, getAiCreditStatus, refundAiCredit } from "@workspace/lib/billing/credits";
import { getBillingState } from "@workspace/lib/billing/server";
import type { ZodType } from "zod";

/**
 * The shared metering of AI site edits (ROADMAP F-142c): billing, plan, daily
 * cap, point claim and refund, and the model wrapper that counts calls and
 * cache hits. One meter per turn. The ids come from the caller's session
 * (`requireStore`), never from the client. Logs and usage rows carry ids and
 * counts only.
 */

export type AiMeterError = "generic" | "aiDailyLimit" | "aiNoCredits";

/** A photo the model looks at: bytes the server read itself (the store's own media), already made small. */
export type AiMeterImage = { data: Uint8Array; mediaType: string };

export type AiMeterDeps = {
  getBillingState: () => Promise<{ billingLive: boolean }>;
  /** An active paid plan (Basic or Pro): the higher abuse guards apply; credits stay the real limit. */
  isPaidSeller: (sellerId: string) => Promise<boolean>;
  checkDailyCap: (sellerId: string, feature: string, limit: number) => Promise<{ allowed: boolean; remaining: number }>;
  /** Dollar cap per seller per Cairo day over all AI features (F-142r). */
  checkDailySpend: (sellerId: string, capMicroUsd: number) => Promise<{ allowed: boolean }>;
  claimAiCredits: (sellerId: string, feature: string, points: number) => Promise<{ ok: true; reference: string } | { ok: false }>;
  refundAiCredit: (sellerId: string, reference: string) => Promise<unknown>;
  getAiCreditStatus: (sellerId: string) => Promise<{ total: number }>;
  logAiUsage: typeof logAiUsage;
  streamStructured: typeof streamStructured;
};

export type AiMeterInit = {
  sellerId: string;
  storeId: string;
  feature: string;
  /** Env var holding the daily model-call limit of this surface. */
  dailyLimitEnv: string;
  defaultDailyLimit?: number;
  proMultiplier?: number;
  /** Aborts the model call (Stop, closed tab); no further model of the chain is tried. */
  abortSignal?: AbortSignal;
};

export type AiMeter = {
  /** Billing, plan and daily cap. Call once, before any model call. */
  open(): Promise<{ ok: true; remaining: number } | { ok: false; error: AiMeterError }>;
  /** Valid after `open()`. */
  readonly billingLive: boolean;
  /** Claims `points` of `feature` (default: the init feature, priced by `aiCreditCost`). No-op before the USD switch or at 0 points. Logs a blocked row on refusal. */
  charge(points?: number, feature?: string): Promise<{ ok: true } | { ok: false; error: AiMeterError }>;
  /** `streamStructured` with the feature, store, seller, tier, thinking and cache filled in; counts calls and cached calls. `onPartial` gets the growing object (not called on a cache hit). */
  model<T>(args: {
    schema: ZodType<T>;
    system: string;
    text: string;
    /** Photos to look at, after the text, at the low media resolution (docs/ai.md). They are part of the result-cache key. */
    images?: readonly AiMeterImage[];
    maxOutputTokens: number;
    feature?: string;
    /** Default `fast`; `smart` only for the priced "Try with the stronger AI" turn (F-142i). */
    tier?: "fast" | "smart";
    onPartial?: (partial: unknown) => void;
  }): Promise<T>;
  readonly calls: number;
  readonly cachedCalls: number;
  /** The model that answered last; null before any answer. */
  readonly modelId: string | null;
  /** Gives every claimed point back, once (idempotent). */
  refund(): Promise<void>;
  /** Refunds when nothing changed or every call came from the cache; returns the points kept. */
  settle(result: { changed: boolean }): Promise<number>;
  /** Null before the USD switch or when the read fails. */
  creditsLeft(): Promise<number | null>;
};

/** A repeat of the same turn within this window is free (`generateStructured` cache). */
const RESULT_CACHE_MS = 600_000;

const defaultDeps: AiMeterDeps = {
  getBillingState: () => getBillingState(),
  isPaidSeller: async (sellerId) => {
    const [row] = await db
      .select({ plan: sellers.plan, planExpiresAt: sellers.planExpiresAt, planGraceUntil: sellers.planGraceUntil })
      .from(sellers)
      .where(eq(sellers.id, sellerId));
    return row ? isPaidActive(row) : false;
  },
  checkDailyCap: (sellerId, feature, limit) => checkDailyCap(sellerId, feature, limit),
  checkDailySpend: (sellerId, capMicroUsd) => checkDailySpend(sellerId, capMicroUsd),
  claimAiCredits: (sellerId, feature, points) => claimAiCredits(sellerId, feature, points),
  refundAiCredit: (sellerId, reference) => refundAiCredit(sellerId, reference),
  getAiCreditStatus: (sellerId) => getAiCreditStatus(sellerId),
  logAiUsage: (...args) => logAiUsage(...args),
  streamStructured: ((...args: Parameters<typeof streamStructured>) => streamStructured(...args)) as typeof streamStructured,
};

const DEFAULT_SPEND_CAP_MICRO_USD = 1_000_000;
const DEFAULT_SPEND_CAP_PRO_MICRO_USD = 5_000_000;

/** Positive integer from the env var, else the default. */
function spendCap(envName: string, fallback: number): number {
  const value = Number(process.env[envName]);
  return Number.isInteger(value) && value > 0 ? value : fallback;
}

const errorMessage = (error: unknown) => (error instanceof Error ? error.message : error);

export function createAiMeter(init: AiMeterInit, overrides: Partial<AiMeterDeps> = {}): AiMeter {
  const deps: AiMeterDeps = { ...defaultDeps, ...overrides };
  const { sellerId, storeId } = init;

  let billingLive = false;
  let calls = 0;
  let cachedCalls = 0;
  let lastModel: string | null = null;
  let kept = 0;
  let references: string[] = [];

  const dailyLimit = () => {
    const value = Number(process.env[init.dailyLimitEnv]);
    return Number.isInteger(value) && value >= 0 ? value : (init.defaultDailyLimit ?? 60);
  };

  const logBlocked = (feature: string, errorCode: string) =>
    deps
      .logAiUsage({ sellerId, feature, model: modelIdForTier("fast"), status: "blocked", errorCode, refId: storeId })
      .catch(() => {});

  const refund = async () => {
    const pending = references;
    references = [];
    kept = 0;
    for (const reference of pending) await deps.refundAiCredit(sellerId, reference).catch(() => {});
  };

  return {
    async open() {
      const billing = await deps.getBillingState().catch(() => null);
      if (!billing) return { ok: false, error: "generic" };
      billingLive = billing.billingLive;
      const isPaid = billingLive ? await deps.isPaidSeller(sellerId).catch(() => false) : false;
      const limit = isPaid ? dailyLimit() * (init.proMultiplier ?? 10) : dailyLimit();
      // Fails closed: without the usage table there is no cap, so no AI.
      const cap = await deps.checkDailyCap(sellerId, init.feature, limit).catch((error: unknown) => {
        console.error("[ai] daily cap check failed", errorMessage(error));
        return null;
      });
      if (!cap) return { ok: false, error: "generic" };
      if (!cap.allowed) {
        await logBlocked(init.feature, "daily_limit");
        return { ok: false, error: "aiDailyLimit" };
      }
      // The dollar cap covers every feature and status; fails closed too.
      const spendCapMicroUsd = isPaid
        ? spendCap("AI_DAILY_SPEND_CAP_PRO_MICRO_USD", DEFAULT_SPEND_CAP_PRO_MICRO_USD)
        : spendCap("AI_DAILY_SPEND_CAP_MICRO_USD", DEFAULT_SPEND_CAP_MICRO_USD);
      const spend = await deps.checkDailySpend(sellerId, spendCapMicroUsd).catch((error: unknown) => {
        console.error("[ai] daily spend check failed", errorMessage(error));
        return null;
      });
      if (!spend) return { ok: false, error: "generic" };
      if (!spend.allowed) {
        await logBlocked(init.feature, "spend_cap");
        return { ok: false, error: "aiDailyLimit" };
      }
      return { ok: true, remaining: cap.remaining };
    },

    get billingLive() {
      return billingLive;
    },

    async charge(points, feature = init.feature) {
      const price = points ?? aiCreditCost(feature);
      if (!billingLive || price <= 0) return { ok: true };
      const claim = await deps.claimAiCredits(sellerId, feature, price).catch((error: unknown) => {
        console.error("[ai] credit claim failed", errorMessage(error));
        return null;
      });
      if (!claim) return { ok: false, error: "generic" };
      if (!claim.ok) {
        await logBlocked(feature, "no_credits");
        return { ok: false, error: "aiNoCredits" };
      }
      references.push(claim.reference);
      kept += price;
      return { ok: true };
    },

    async model({ schema, system, text, images = [], maxOutputTokens, feature, tier = "fast", onPartial }) {
      calls += 1;
      const { object, cached, modelId } = await deps.streamStructured({
        feature: feature ?? init.feature,
        // The surface logs the whole turn (0225): the seller's message and the final reply, not each call.
        messageLog: false,
        refId: storeId,
        sellerId,
        tier,
        schema,
        system,
        content: [{ type: "text", text }, ...images.map(({ data, mediaType }) => ({ type: "image" as const, data, mediaType }))],
        ...(images.length ? { mediaResolution: "low" as const } : {}),
        thinkingLevel: "minimal",
        maxOutputTokens,
        cacheMs: RESULT_CACHE_MS,
        ...(onPartial ? { onPartial } : {}),
        ...(init.abortSignal ? { abortSignal: init.abortSignal } : {}),
      });
      if (cached) cachedCalls += 1;
      lastModel = modelId ?? null;
      return object as never;
    },

    get calls() {
      return calls;
    },
    get cachedCalls() {
      return cachedCalls;
    },
    get modelId() {
      return lastModel;
    },

    refund,

    async settle({ changed }) {
      if (!changed || cachedCalls === calls) await refund();
      return kept;
    },

    async creditsLeft() {
      if (!billingLive) return null;
      return deps
        .getAiCreditStatus(sellerId)
        .then((status) => status.total)
        .catch(() => null);
    },
  };
}
