import { getTranslations } from "next-intl/server";
import { aiConfigured, aiErrorKind, checkDailyCap, generateStructured, logAiUsage, modelIdForTier } from "@workspace/ai";
import { and, db, eq, isNull, sellers, stores } from "@workspace/db";
import { isPaidActive } from "@workspace/lib/billing";
import { claimAiCredit, getAiCreditStatus, refundAiCredit } from "@workspace/lib/billing/credits";
import { getBillingState } from "@workspace/lib/billing/server";
import { DOCS_BUNDLE_VERSION, docsPageByPath, findDocsForQuestion } from "@workspace/lib/docs/docs-knowledge/server";
import { normalizeDocsSearch } from "@workspace/lib/docs/docs-search";
import type { StoreHealth } from "@workspace/lib/stores/health";
import { getStoreHealth } from "@workspace/lib/stores/health/server";
import { isAccessError, requireStore } from "@/lib/auth/require-seller.server";
import { isSwitchOn } from "@/lib/stores/platform-switches.server";
import { sanitizeMateAnswer } from "./mate-answer.lib";
import { classifyMateMessage, isOffTopic } from "./mate-intent.lib";
import { buildMateLinks, mateDashboardRoute, pickDocPaths } from "./mate-links.lib";
import { logMateQuestion } from "./mate-log.server";
import { buildMatePrompt, MATE_SYSTEM_RULES, mentionsPlans } from "./mate-prompt.lib";
import { MATE_FEATURE, mateOutputSchema, type MateErrorCode, type MateIntent, type MateLink, type MateLocale, type MateRequest, type MateResponse } from "./mate.dto";

/**
 * Tallaby Mate, one question (ROADMAP.md F-135c, docs/plans/tallaby-mate.md §4).
 * Called by the route after the session and the burst limit. In order: the
 * `mate_enabled` switch; the store, only when the session seller owns it (read
 * access is enough); sorting in code (greeting, thanks and off-topic answers
 * are written replies, free); the daily cap (fails closed); 1 AI point, only
 * while billing is live, claimed before the one AI call and given back
 * when it fails, comes from the result cache or says nothing; the answer
 * cleaned and its links built in code; the question logged (best effort).
 *
 * Cost (docs/ai.md): one `fast` call, thinking `minimal`, at most 3 docs pages,
 * plan facts only when asked about, a 7-day result cache for help questions
 * with no history. Logs ids and error codes only, never the question.
 */

export type MateSeller = { sellerId: string; userId: string };

const PRO_DAILY_MULTIPLIER = 10;
/** Help answers come from our docs, which change only with a deploy (the bundle version is in the prompt). */
const HELP_CACHE_MS = 7 * 24 * 60 * 60_000;
/** ~1,200 characters of Arabic plus the JSON around it. */
const MAX_OUTPUT_TOKENS = 900;
const DOCS_PER_QUESTION = 3;

/** AI answers a day per seller (`MATE_DAILY_LIMIT`, default 60); ×10 on Pro, like the other AI routes. */
const dailyLimit = () => {
  const value = Number(process.env.MATE_DAILY_LIMIT);
  return Number.isInteger(value) && value >= 0 ? value : 60;
};

const UUID_IN_PATH = /^\/(?:(?:ar|en)\/)?stores\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?=[/?#]|$)/i;

/** The store id the page path names, else the one the body sends. Never trusted: see verifiedStoreId. */
export function candidateStoreId(pagePath: string, bodyStoreId?: string): string | null {
  return pagePath.match(UUID_IN_PATH)?.[1]?.toLowerCase() ?? bodyStoreId ?? null;
}

/** The store, only if the session seller owns it (requireStore, read access). A foreign or unknown id counts as none. */
export async function verifiedStoreId(storeId: string | null): Promise<string | null> {
  if (!storeId) return null;
  try {
    return (await requireStore(storeId)).store.id;
  } catch (error) {
    if (isAccessError(error)) return null;
    throw error;
  }
}

/** The seller's only store, when there is exactly one (health questions asked outside a store). */
async function onlyStoreOf(sellerId: string): Promise<string | null> {
  const rows = await db
    .select({ id: stores.id })
    .from(stores)
    .where(and(eq(stores.sellerId, sellerId), isNull(stores.deletedAt)))
    .limit(2);
  return rows.length === 1 ? rows[0]!.id : null;
}

/** Mate's on/off switch. A failed read is off. */
export async function mateEnabled(): Promise<boolean> {
  return isSwitchOn("mate_enabled").catch(() => false);
}

type Reply = {
  intent: MateIntent;
  answer: string;
  links?: MateLink[];
  needsHuman?: boolean;
  /** The seller asked to reach our team: the panel shows the WhatsApp button. */
  showWhatsApp?: boolean;
  health?: StoreHealth;
  docPaths?: readonly string[];
  charged?: boolean;
  cached?: boolean;
  creditsRemaining?: number;
};

const fail = (error: MateErrorCode): MateResponse => ({ ok: false, error });

export async function askMate(seller: MateSeller, request: MateRequest): Promise<MateResponse> {
  if (!(await mateEnabled())) return fail("disabled");

  const { message, history, pagePath, locale } = request;
  const t = await getTranslations({ locale, namespace: "mate" });
  const storeId = await verifiedStoreId(candidateStoreId(pagePath, request.storeId));

  const reply = async (result: Reply): Promise<MateResponse> => {
    const questionId = await logMateQuestion({
      sellerId: seller.sellerId,
      storeId,
      userId: seller.userId,
      locale,
      pagePath,
      intent: result.intent,
      question: message,
      answer: result.answer,
      docPaths: result.docPaths ?? [],
      charged: result.charged ?? false,
      cached: result.cached ?? false,
    });
    return {
      ok: true,
      questionId,
      intent: result.intent,
      answer: result.answer,
      links: result.links ?? [],
      needsHuman: result.needsHuman ?? false,
      ...(result.showWhatsApp && { showWhatsApp: true }),
      ...(result.health && { health: result.health }),
      ...(result.creditsRemaining !== undefined && { creditsRemaining: result.creditsRemaining }),
    };
  };

  // Sorted in code, no AI (§4 step 3).
  const kind = classifyMateMessage(message);
  if (kind === "greeting") return reply({ intent: "canned", answer: t("greeting") });
  if (kind === "thanks") return reply({ intent: "canned", answer: t("thanks") });
  // Asked for our team: a written reply and the WhatsApp button, free (logged as canned; 0204's CHECK has no other intent).
  if (kind === "contact") return reply({ intent: "canned", answer: t("contact"), showWhatsApp: true });

  let health: StoreHealth | null = null;
  let docs: ReturnType<typeof findDocsForQuestion> = [];
  if (kind === "health") {
    const healthStoreId = storeId ?? (await onlyStoreOf(seller.sellerId));
    health = healthStoreId ? await getStoreHealth({ sellerId: seller.sellerId, storeId: healthStoreId }) : null;
    if (!health) return reply({ intent: "health", answer: t("needStore") });
  } else {
    docs = findDocsForQuestion({ question: message, locale, pagePath, limit: DOCS_PER_QUESTION });
    if (isOffTopic(message, docs.length)) return reply({ intent: "off_topic", answer: t("offTopic"), needsHuman: true });
    // On topic but no page answers it, and no plan facts to give: the AI could only say so. Free, and logged
    // as a help question with no docs, so the team sees which page to write.
    if (!docs.length && !mentionsPlans(message)) return reply({ intent: "help", answer: t("noAnswer"), needsHuman: true });
  }

  // One AI call from here on.
  if (!aiConfigured()) return fail("disabled");
  const ai = await answerWithAi(seller.sellerId, { message, history, pagePath, locale, docs, health });
  if (!ai.ok) return fail(ai.error);

  const docPaths = pickDocPaths(ai.docPaths, docs.map((page) => page.path));
  const answer = ai.answer || t("noAnswer");
  return reply({
    intent: kind === "health" ? "health" : "help",
    answer,
    links: buildMateLinks({ docPaths, locale, pagePath, storeId, titleFor: (path) => docsPageByPath(locale, path)?.title }),
    needsHuman: ai.needsHuman || !ai.answer,
    ...(health && { health }),
    docPaths,
    charged: ai.charged,
    cached: ai.cached,
    ...(ai.creditsRemaining !== undefined && { creditsRemaining: ai.creditsRemaining }),
  });
}

type AiResult =
  | { ok: true; answer: string; docPaths: string[]; needsHuman: boolean; charged: boolean; cached: boolean; creditsRemaining?: number }
  | { ok: false; error: MateErrorCode };

async function answerWithAi(
  sellerId: string,
  input: {
    message: string;
    history: MateRequest["history"];
    pagePath: string;
    locale: MateLocale;
    docs: ReturnType<typeof findDocsForQuestion>;
    health: StoreHealth | null;
  },
): Promise<AiResult> {
  const billing = await getBillingState().catch(() => null);
  if (!billing) return { ok: false, error: "failed" };
  const planRow = billing.billingLive
    ? (await db.select({ plan: sellers.plan, planExpiresAt: sellers.planExpiresAt, planGraceUntil: sellers.planGraceUntil }).from(sellers).where(eq(sellers.id, sellerId)))[0]
    : null;
  const limit = planRow && isPaidActive(planRow) ? dailyLimit() * PRO_DAILY_MULTIPLIER : dailyLimit();
  // Fails closed: without the usage table (0110) there is no cap, so no AI.
  const cap = await checkDailyCap(sellerId, MATE_FEATURE, limit).catch((error: unknown) => {
    console.error("[mate] daily cap check failed", error instanceof Error ? error.message : error);
    return null;
  });
  if (!cap) return { ok: false, error: "failed" };
  if (!cap.allowed) {
    await logAiUsage({ sellerId, feature: MATE_FEATURE, model: modelIdForTier("fast"), status: "blocked", errorCode: "daily_limit" });
    return { ok: false, error: "dailyLimit" };
  }

  // Credits (F-57): one before the call, given back if it fails, was cached or said nothing.
  let creditReference: string | null = null;
  if (billing.billingLive) {
    const claim = await claimAiCredit(sellerId, MATE_FEATURE).catch((error: unknown) => {
      console.error("[mate] credit claim failed", error instanceof Error ? error.message : error);
      return null;
    });
    if (!claim) return { ok: false, error: "failed" };
    if (!claim.ok) {
      await logAiUsage({ sellerId, feature: MATE_FEATURE, model: modelIdForTier("fast"), status: "blocked", errorCode: "no_credits" });
      return { ok: false, error: "noCredits" };
    }
    creditReference = claim.reference;
  }
  const giveBack = async () => {
    if (creditReference) await refundAiCredit(sellerId, creditReference).catch(() => {});
  };

  const isHealth = Boolean(input.health);
  // Only a help question with no history is cached: the key is the whole prompt (normalized question, docs
  // pages, dashboard route with [storeId], language, docs version) and the seller, never the store id or history.
  const cacheable = !isHealth && input.history.length === 0;
  const question = normalizeDocsSearch(input.message);

  let object;
  let cached = false;
  try {
    const result = await generateStructured({
      feature: MATE_FEATURE,
      // Mate has its own log (0204 mate_questions).
      messageLog: false,
      sellerId,
      tier: "fast",
      schema: mateOutputSchema,
      system: MATE_SYSTEM_RULES,
      content: [
        {
          type: "text",
          text: buildMatePrompt({
            question,
            history: cacheable ? [] : input.history,
            docs: input.docs,
            route: mateDashboardRoute(input.pagePath),
            locale: input.locale,
            docsVersion: DOCS_BUNDLE_VERSION,
            health: input.health,
          }),
        },
      ],
      thinkingLevel: "minimal",
      maxOutputTokens: MAX_OUTPUT_TOKENS,
      cacheMs: cacheable ? HELP_CACHE_MS : 0,
    });
    object = result.object;
    cached = Boolean(result.cached);
  } catch (error) {
    await giveBack();
    // The usage rows (with the error codes) are written by generateStructured.
    console.error("[mate] answer failed", error instanceof Error ? error.name : "unknown");
    return { ok: false, error: aiErrorKind(error) };
  }

  const answer = sanitizeMateAnswer(object.answer);
  // A cached answer made no model call; an empty one gave the seller nothing.
  const charged = Boolean(creditReference) && !cached && answer.length > 0;
  if (creditReference && !charged) await giveBack();
  const credits = billing.billingLive ? await getAiCreditStatus(sellerId).catch(() => null) : null;
  return {
    ok: true,
    answer,
    docPaths: object.docPaths,
    needsHuman: object.needsHuman,
    charged,
    cached,
    ...(credits && { creditsRemaining: credits.total }),
  };
}

/** The free health card ("What is my store health?" ready question): no AI, no point. */
export async function mateHealthCard(seller: MateSeller, { storeId: rawStoreId, locale }: { storeId: string; locale: MateLocale }): Promise<MateResponse> {
  if (!(await mateEnabled())) return fail("disabled");
  const storeId = await verifiedStoreId(rawStoreId);
  if (!storeId) return fail("notFound");
  const health = await getStoreHealth({ sellerId: seller.sellerId, storeId });
  if (!health) return fail("notFound");
  const t = await getTranslations({ locale, namespace: "mate" });
  const answer = t("healthSummary", { score: health.score });
  const questionId = await logMateQuestion({
    sellerId: seller.sellerId,
    storeId,
    userId: seller.userId,
    locale,
    pagePath: null,
    intent: "health",
    question: "[health card]",
    answer,
    docPaths: [],
    charged: false,
    cached: false,
  });
  return { ok: true, questionId, intent: "health", answer, links: [], needsHuman: false, health };
}
