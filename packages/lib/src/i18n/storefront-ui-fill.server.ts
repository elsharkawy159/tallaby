/**
 * The job that fills the shared storefront UI words of the extra store
 * languages (ROADMAP.md F-144a, 0210). Platform text paid by Tallaby: it never
 * claims a seller's AI points, and `checkDailySpend` leaves it out
 * (PLATFORM_AI_FEATURES in @workspace/ai), though every call is still logged in
 * ai_usage_logs under the seller who asked for the language.
 *
 * One run claims one language row (exclusively, FOR UPDATE SKIP LOCKED), sends
 * only the strings that are missing or whose English changed, in batches of
 * ~6k characters, checks every answer (placeholders, ICU, tags, brand names),
 * retries a failed batch once, and stores what passed. A string that still
 * fails is skipped: the storefront shows its English text. When every string
 * was answered or skipped, the language is `ready` and its cache is purged.
 *
 * Out of time (`budgetMs`) between batches, the row goes back to `pending`
 * (its attempt given back, since stored strings are kept and the next run
 * starts where this one stopped): the next cron run, up to 10 minutes later,
 * continues it at once instead of waiting for a stale claim. A run killed
 * mid-batch leaves the row `running`; the claim takes it again after 15
 * minutes. Errors set `failed` with a short `last_error`, retried up to 6
 * attempts in all.
 *
 * Model calls are injected (`generate`, `generateStructured` of @workspace/ai
 * in the apps): this package doesn't depend on @workspace/ai, and tests use a
 * fake model. Cost rules: docs/ai.md.
 */
import type { z } from "zod";
import { db, sql, storefrontUiTranslations } from "@workspace/db";
import { STOREFRONT_UI_SOURCE } from "@workspace/store-sections/storefront-ui-source";
import { isStoreLanguage, languageName, type StoreLanguage } from "./store-languages";
import storefrontUiMessages from "./storefront-ui-messages.generated.json";
import {
  isUsableUiTranslation,
  planUiBatches,
  STOREFRONT_UI_FEATURE,
  UI_TRANSLATE_SYSTEM_RULES,
  uiBatchMaxOutputTokens,
  uiBatchRequest,
  uiBatchSchema,
  uiFillErrorText,
  uiRefId,
  uiSourceHash,
  uiSourceSetHash,
  type UiBatchItem,
} from "./storefront-ui-fill.lib";

type Queryable = typeof db;

/** Postgres `undefined_table` (0210 not applied). */
const UNDEFINED_TABLE = "42P01";
/** A run that held a language this long without finishing is taken over. */
export const UI_FILL_STALE_MINUTES = 15;
/** Attempts before a language stops being retried (the claim's `attempts < 6`). */
export const UI_FILL_MAX_ATTEMPTS = 6;
/** Time one model call may take (generateStructured's own default). */
const CALL_BUDGET_MS = 50_000;
/** Not worth starting a batch with less time than this left. */
const MIN_BATCH_MS = 20_000;
/** Not worth starting a model call (a retry) with less time than this left. */
const MIN_CALL_MS = 8_000;

function isMissingTable(error: unknown): boolean {
  let e: unknown = error;
  for (let i = 0; e && i < 4; i++) {
    if ((e as { code?: unknown }).code === UNDEFINED_TABLE) return true;
    e = (e as { cause?: unknown }).cause;
  }
  return false;
}

/** Everything the job translates: the store-host en.json strings plus the section and Liquid words. */
export function storefrontUiSource(): Readonly<Record<string, string>> {
  return { ...(storefrontUiMessages as Record<string, string>), ...STOREFRONT_UI_SOURCE };
}

/** The model call: `generateStructured` of @workspace/ai fits it. */
export type UiTranslateGenerate = (options: {
  feature: string;
  sellerId: string;
  refId: string;
  tier: "fast";
  thinkingLevel: "minimal";
  schema: z.ZodType;
  system: string;
  content: { type: "text"; text: string }[];
  maxOutputTokens: number;
  budgetMs: number;
}) => Promise<{ object: unknown }>;

export type ClaimedUiLanguage = { locale: string; requestedBySellerId: string | null };

/** The job's database access (tests pass an in-memory one). */
export type UiFillRepo = {
  /** Claims one language exclusively, or null when none needs work. `locale` limits it to that one. */
  claim(sourceSetHash: string, locale?: string): Promise<ClaimedUiLanguage | null>;
  /** A seller with an active store using the language, for a request whose seller was deleted. */
  fallbackSeller(locale: string): Promise<string | null>;
  /** Stored strings: key → source hash and origin. */
  existing(locale: string): Promise<Map<string, { sourceHash: string; origin: string }>>;
  /** Upserts AI strings; an Admin-edited one is never overwritten. */
  upsert(locale: string, rows: readonly { key: string; value: string; sourceHash: string }[]): Promise<void>;
  markReady(locale: string, keyCount: number, sourceSetHash: string): Promise<void>;
  /** Out of time: back to `pending`, the attempt given back. */
  release(locale: string): Promise<void>;
  markFailed(locale: string, lastError: string): Promise<void>;
};

export function createUiFillRepo(q: Queryable = db): UiFillRepo {
  return {
    async claim(sourceSetHash, locale) {
      const onlyLocale = locale ? sql`AND locale = ${locale}` : sql``;
      const rows = await q.execute<{ locale: string; requested_by_seller_id: string | null }>(sql`
        UPDATE public.storefront_ui_languages l
        SET status = 'running', attempts = l.attempts + 1, claimed_at = now(), updated_at = now()
        WHERE l.locale = (
          SELECT locale FROM public.storefront_ui_languages
          WHERE attempts < ${UI_FILL_MAX_ATTEMPTS}
            AND (
              status IN ('pending', 'failed')
              OR (status = 'running' AND claimed_at < now() - make_interval(mins => ${UI_FILL_STALE_MINUTES}))
              OR (status = 'ready' AND source_set_hash IS DISTINCT FROM ${sourceSetHash})
            )
            ${onlyLocale}
          ORDER BY (status = 'ready'), created_at
          LIMIT 1
          FOR UPDATE SKIP LOCKED
        )
        AND l.attempts < ${UI_FILL_MAX_ATTEMPTS}
        RETURNING l.locale, l.requested_by_seller_id
      `);
      const row = [...rows][0];
      return row ? { locale: row.locale, requestedBySellerId: row.requested_by_seller_id } : null;
    },
    async fallbackSeller(locale) {
      const rows = await q.execute<{ seller_id: string }>(sql`
        SELECT seller_id FROM public.stores
        WHERE ${locale} = ANY(supported_locales) AND status = 'active'
        ORDER BY created_at
        LIMIT 1
      `);
      return [...rows][0]?.seller_id ?? null;
    },
    async existing(locale) {
      const rows = await q.execute<{ key: string; source_hash: string; origin: string }>(sql`
        SELECT key, source_hash, origin FROM public.storefront_ui_translations WHERE locale = ${locale}
      `);
      return new Map([...rows].map((row) => [row.key, { sourceHash: row.source_hash, origin: row.origin }]));
    },
    async upsert(locale, rows) {
      if (rows.length === 0) return;
      const t = storefrontUiTranslations;
      await q
        .insert(t)
        .values(rows.map((row) => ({ locale, key: row.key, value: row.value, sourceHash: row.sourceHash, origin: "ai" })))
        .onConflictDoUpdate({
          target: [t.locale, t.key],
          set: { value: sql`excluded.value`, sourceHash: sql`excluded.source_hash`, updatedAt: sql`now()` },
          setWhere: sql`${t.origin} = 'ai'`,
        });
    },
    async markReady(locale, keyCount, sourceSetHash) {
      await q.execute(sql`
        UPDATE public.storefront_ui_languages
        SET status = 'ready', ready_at = now(), key_count = ${keyCount}, source_set_hash = ${sourceSetHash},
            attempts = 0, claimed_at = NULL, last_error = NULL, updated_at = now()
        WHERE locale = ${locale}
      `);
    },
    async release(locale) {
      await q.execute(sql`
        UPDATE public.storefront_ui_languages
        SET status = 'pending', attempts = greatest(attempts - 1, 0), claimed_at = NULL, updated_at = now()
        WHERE locale = ${locale} AND status = 'running'
      `);
    },
    async markFailed(locale, lastError) {
      await q.execute(sql`
        UPDATE public.storefront_ui_languages
        SET status = 'failed', claimed_at = NULL, last_error = ${lastError.slice(0, 500)}, updated_at = now()
        WHERE locale = ${locale}
      `);
    },
  };
}

export type UiFillSummary = {
  status: "idle" | "ready" | "paused" | "failed" | "migration_missing";
  locale?: string;
  /** Strings sent to the model (retries included). */
  sent: number;
  /** Strings stored. */
  written: number;
  /** Strings that failed the check twice and stay English. */
  skipped: number;
  /** Model calls. */
  calls: number;
};

export type RunStorefrontUiFillOptions = {
  /** Stop starting batches once this much time has passed. */
  budgetMs: number;
  generate: UiTranslateGenerate;
  /** Purges the language's cache once it is ready (the apps pass applyInvalidation). */
  invalidate?: (locale: string) => Promise<void>;
  repo?: UiFillRepo;
  /** Test seam: the source strings. */
  source?: Readonly<Record<string, string>>;
  /** Only this language (Admin re-run, tests). */
  locale?: string;
  now?: () => number;
};

/** Claims one language and fills what it is missing. Never throws: errors end as `failed` in the summary. */
export async function runStorefrontUiFill(options: RunStorefrontUiFillOptions): Promise<UiFillSummary> {
  const now = options.now ?? Date.now;
  const started = now();
  const repo = options.repo ?? createUiFillRepo();
  const source = options.source ?? storefrontUiSource();
  const setHash = uiSourceSetHash(source);
  const summary: UiFillSummary = { status: "idle", sent: 0, written: 0, skipped: 0, calls: 0 };

  let claimed: ClaimedUiLanguage | null;
  try {
    claimed = await repo.claim(setHash, options.locale);
  } catch (error) {
    if (isMissingTable(error)) return { ...summary, status: "migration_missing" };
    console.error("[storefront-ui] claim failed", error instanceof Error ? error.name : "unknown");
    return { ...summary, status: "failed" };
  }
  if (!claimed) return summary;
  const locale = claimed.locale;
  summary.locale = locale;

  try {
    if (!isStoreLanguage(locale)) throw new Error(`not a registry language: ${locale}`);
    const sellerId = claimed.requestedBySellerId ?? (await repo.fallbackSeller(locale));
    // ai_usage_logs needs a seller; no store uses the language any more, so nothing needs its words.
    if (!sellerId) throw new Error("no seller uses this language");

    const existing = await repo.existing(locale);
    const hashes = new Map(Object.entries(source).map(([key, text]) => [key, uiSourceHash(text)]));
    const done = new Set<string>();
    const todo: UiBatchItem[] = [];
    for (const [key, text] of Object.entries(source)) {
      const row = existing.get(key);
      // An Admin-edited string is Admin's to keep, whatever its hash.
      if (row && (row.origin !== "ai" || row.sourceHash === hashes.get(key))) done.add(key);
      else todo.push({ key, text });
    }

    const deadline = started + options.budgetMs;
    const ctx: BatchContext = { locale, sellerId, generate: options.generate, summary, deadline, now };
    for (const batch of planUiBatches(todo)) {
      if (deadline - now() < MIN_BATCH_MS) {
        await repo.release(locale);
        return { ...summary, status: "paused" };
      }
      const { rows, skipped } = await translateBatch(ctx, batch);
      await repo.upsert(
        locale,
        rows.map((row) => ({ ...row, sourceHash: hashes.get(row.key)! })),
      );
      for (const row of rows) done.add(row.key);
      summary.written += rows.length;
      summary.skipped += skipped.length;
    }

    await repo.markReady(locale, done.size, setHash);
    try {
      await options.invalidate?.(locale);
    } catch (error) {
      // Bounded by the cache TTLs; the language is ready either way.
      console.error("[storefront-ui] cache purge failed", error instanceof Error ? error.name : "unknown");
    }
    return { ...summary, status: "ready" };
  } catch (error) {
    console.error(`[storefront-ui] fill of ${locale} failed`, error instanceof Error ? error.name : "unknown");
    try {
      await repo.markFailed(locale, uiFillErrorText(error));
    } catch {
      // The claim goes stale and is taken again after UI_FILL_STALE_MINUTES.
    }
    return { ...summary, status: "failed" };
  }
}

type BatchContext = {
  locale: StoreLanguage;
  sellerId: string;
  generate: UiTranslateGenerate;
  summary: UiFillSummary;
  /** No model call runs past it, retries included. */
  deadline: number;
  now: () => number;
};

class OutOfTime extends Error {}

/** One model call for these strings: the usable answers, and the keys whose answer failed the check. */
async function callModel(ctx: BatchContext, batch: readonly UiBatchItem[]) {
  const budgetMs = Math.min(CALL_BUDGET_MS, ctx.deadline - ctx.now());
  if (budgetMs < MIN_CALL_MS) throw new OutOfTime();
  ctx.summary.sent += batch.length;
  ctx.summary.calls += 1;
  const { object } = await ctx.generate({
    feature: STOREFRONT_UI_FEATURE,
    sellerId: ctx.sellerId,
    refId: uiRefId(ctx.locale),
    tier: "fast",
    thinkingLevel: "minimal",
    schema: uiBatchSchema(batch.length),
    system: UI_TRANSLATE_SYSTEM_RULES,
    content: [{ type: "text", text: uiBatchRequest(languageName(ctx.locale, "en"), ctx.locale, batch) }],
    maxOutputTokens: uiBatchMaxOutputTokens(batch),
    budgetMs,
  });
  const answers = (object ?? {}) as Record<string, unknown>;
  const rows: { key: string; value: string }[] = [];
  const bad: UiBatchItem[] = [];
  batch.forEach((item, index) => {
    const value = answers[`k${index + 1}`];
    if (isUsableUiTranslation(item.text, value)) rows.push({ key: item.key, value: value.trim() });
    else bad.push(item);
  });
  return { rows, bad };
}

/**
 * A batch with one retry: a failed call is sent again once (a second failure
 * fails the run); strings whose answer failed the check are sent once more on
 * their own, and those still failing are skipped (English on the storefront).
 */
async function translateBatch(ctx: BatchContext, batch: readonly UiBatchItem[]) {
  let first: Awaited<ReturnType<typeof callModel>>;
  try {
    first = await callModel(ctx, batch);
  } catch (error) {
    // No time left for the retry: the first error ends the run.
    try {
      first = await callModel(ctx, batch);
    } catch (retryError) {
      throw retryError instanceof OutOfTime ? error : retryError;
    }
    return { rows: first.rows, skipped: first.bad.map((item) => item.key) };
  }
  if (first.bad.length === 0) return { rows: first.rows, skipped: [] as string[] };
  try {
    const second = await callModel(ctx, first.bad);
    return { rows: [...first.rows, ...second.rows], skipped: second.bad.map((item) => item.key) };
  } catch {
    // The batch's good answers are kept; the rest stay English this run.
    return { rows: first.rows, skipped: first.bad.map((item) => item.key) };
  }
}
