/**
 * Shared storefront UI words of the extra store languages (ROADMAP.md F-144a,
 * `storefront_ui_languages` / `storefront_ui_translations`, 0210). Platform
 * data, not store data: one row per language, shared by every store.
 *
 * A missing table (0210 not applied yet) reads as "nothing requested, nothing
 * ready", so this code ships before the migration.
 */
import { and, db, eq, inArray, storefrontUiLanguages } from "@workspace/db";
import { DEFAULT_CAPABLE_LANGUAGES, isStoreLanguage, type StoreLanguage } from "./store-languages";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Queryable = Tx | typeof db;

/** Postgres `undefined_table`. */
const UNDEFINED_TABLE = "42P01";

function pgErrorCode(error: unknown): string | undefined {
  const e = error as { code?: string; cause?: { code?: string } };
  return e?.cause?.code ?? e?.code;
}

/** Registry codes that need shared UI words: never ar/en (Tallaby's own messages cover them), deduped. */
function extraLanguages(codes: readonly string[]): StoreLanguage[] {
  const appLanguages: readonly string[] = DEFAULT_CAPABLE_LANGUAGES;
  return [...new Set(codes)].filter((code): code is StoreLanguage => isStoreLanguage(code) && !appLanguages.includes(code));
}

/**
 * Asks for the shared UI words of these languages: one `pending` row per new
 * language (the unique claim; an existing row is left as it is). Runs in a
 * savepoint, so a missing table doesn't abort the caller's transaction.
 */
export async function requestStorefrontUiLanguages(q: Queryable, codes: readonly string[], sellerId: string): Promise<void> {
  const locales = extraLanguages(codes);
  if (locales.length === 0) return;
  try {
    await q.transaction(async (sp) => {
      await sp
        .insert(storefrontUiLanguages)
        .values(locales.map((locale) => ({ locale, requestedBySellerId: sellerId })))
        .onConflictDoNothing({ target: storefrontUiLanguages.locale });
    });
  } catch (error) {
    if (pgErrorCode(error) === UNDEFINED_TABLE) return;
    throw error;
  }
}

export type StorefrontUiStatus = "preparing" | "ready";

/**
 * Whether each language's shared UI words are ready (for the Languages card).
 * Anything not `ready` (no row, pending, running, failed, or no table yet)
 * is "preparing".
 */
export async function getStorefrontUiStatus(
  codes: readonly string[],
  q: Queryable = db,
): Promise<Partial<Record<StoreLanguage, StorefrontUiStatus>>> {
  const locales = extraLanguages(codes);
  const out: Partial<Record<StoreLanguage, StorefrontUiStatus>> = {};
  if (locales.length === 0) return out;
  for (const locale of locales) out[locale] = "preparing";
  try {
    const rows = await q
      .select({ locale: storefrontUiLanguages.locale })
      .from(storefrontUiLanguages)
      .where(and(inArray(storefrontUiLanguages.locale, locales), eq(storefrontUiLanguages.status, "ready")));
    for (const row of rows) if (isStoreLanguage(row.locale)) out[row.locale] = "ready";
  } catch (error) {
    if (pgErrorCode(error) !== UNDEFINED_TABLE) throw error;
  }
  return out;
}
