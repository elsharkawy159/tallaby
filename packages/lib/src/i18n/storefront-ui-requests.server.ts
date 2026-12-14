/**
 * The cache-free half of the shared storefront UI words (ROADMAP.md F-144a,
 * 0210): queueing a language and the helpers the readers share. Kept apart
 * from `storefront-ui.server.ts` so writers (store settings, reached by the
 * backend's agent tools) don't pull `@workspace/cache` and `next/cache` into
 * bundles that aren't Next.js apps.
 */
import { db, storefrontUiLanguages } from "@workspace/db";
import { DEFAULT_CAPABLE_LANGUAGES, isStoreLanguage, type StoreLanguage } from "./store-languages";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export type Queryable = Tx | typeof db;

/** Postgres `undefined_table`. */
export const UNDEFINED_TABLE = "42P01";

export function pgErrorCode(error: unknown): string | undefined {
  const e = error as { code?: string; cause?: { code?: string } };
  return e?.cause?.code ?? e?.code;
}

/** Registry codes that need shared UI words: never ar/en (Tallaby's own messages cover them), deduped. */
export function extraLanguages(codes: readonly string[]): StoreLanguage[] {
  const appLanguages: readonly string[] = DEFAULT_CAPABLE_LANGUAGES;
  return [...new Set(codes)].filter((code): code is StoreLanguage => isStoreLanguage(code) && !appLanguages.includes(code));
}

/**
 * Asks for the shared UI words of these languages: one `pending` row per new
 * language (the unique claim; an existing row is left as it is). Runs in a
 * savepoint, so a missing table doesn't abort the caller's transaction.
 * Returns how many languages were newly queued (0 when all were known).
 */
export async function requestStorefrontUiLanguages(q: Queryable, codes: readonly string[], sellerId: string): Promise<number> {
  const locales = extraLanguages(codes);
  if (locales.length === 0) return 0;
  try {
    return await q.transaction(async (sp) => {
      const inserted = await sp
        .insert(storefrontUiLanguages)
        .values(locales.map((locale) => ({ locale, requestedBySellerId: sellerId })))
        .onConflictDoNothing({ target: storefrontUiLanguages.locale })
        .returning({ locale: storefrontUiLanguages.locale });
      return inserted.length;
    });
  } catch (error) {
    if (pgErrorCode(error) === UNDEFINED_TABLE) return 0;
    throw error;
  }
}
