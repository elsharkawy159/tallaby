import { aiConfigured, generateStructured } from "@workspace/ai";
import { applyInvalidation, invalidateStorefrontUiLanguage } from "@workspace/cache";
import { runStorefrontUiFill as runFill, type UiFillSummary } from "@workspace/lib/i18n/storefront-ui-fill/server";

export type StorefrontUiFillResult = UiFillSummary | { status: "ai_off"; sent: 0; written: 0; skipped: 0; calls: 0 };

/**
 * The shared storefront UI words fill (ROADMAP.md F-144a) as the dashboard runs
 * it: from the cron `/api/cron/storefront-ui-languages` and right after a store
 * settings save that queued a new language. Binds the real model
 * (`generateStructured`) and purges the language's cache on every app once it
 * is ready. Nothing is claimed while AI is off, so the language stays
 * `pending` for a later run.
 */
export async function runStorefrontUiFill({ budgetMs }: { budgetMs: number }): Promise<StorefrontUiFillResult> {
  if (!aiConfigured()) return { status: "ai_off", sent: 0, written: 0, skipped: 0, calls: 0 };
  return runFill({
    budgetMs,
    generate: generateStructured,
    // "route": revalidateTag works in a route handler and in after(); updateTag only in a Server Action itself.
    invalidate: (locale) => applyInvalidation(invalidateStorefrontUiLanguage(locale), { from: "dashboard", mode: "route" }),
  });
}
