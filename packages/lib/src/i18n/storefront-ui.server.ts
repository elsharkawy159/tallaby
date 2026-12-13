/**
 * Shared storefront UI words of the extra store languages (ROADMAP.md F-144a,
 * `storefront_ui_languages` / `storefront_ui_translations`, 0210). Platform
 * data, not store data: one row per language, shared by every store.
 *
 * A missing table (0210 not applied yet) reads as "nothing requested, nothing
 * ready", so this code ships before the migration.
 *
 * "Ready" means the language's words were filled at least once (`ready_at`
 * set): a ready language whose English source changed is filled again
 * (status `running`) while stores keep showing it, with the words it has.
 */
import { createCachedQuery, storefrontUiTags } from "@workspace/cache";
import { and, asc, db, eq, inArray, isNotNull, or, storefrontUiLanguages, storefrontUiTranslations } from "@workspace/db";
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

/** Words filled at least once (see the file comment). */
const isReady = or(eq(storefrontUiLanguages.status, "ready"), isNotNull(storefrontUiLanguages.readyAt));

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
      .where(and(inArray(storefrontUiLanguages.locale, locales), isReady));
    for (const row of rows) if (isStoreLanguage(row.locale)) out[row.locale] = "ready";
  } catch (error) {
    if (pgErrorCode(error) !== UNDEFINED_TABLE) throw error;
  }
  return out;
}

/**
 * The ready extra languages, sorted, straight from the database (no Data
 * Cache): for proxy.ts, which can't use `unstable_cache` and keeps its own
 * short in-memory copy. `[]` before 0210. Everything else calls
 * `readyStorefrontUiLanguages`.
 */
export async function queryReadyStorefrontUiLanguages(): Promise<StoreLanguage[]> {
  try {
    const rows = await db
      .select({ locale: storefrontUiLanguages.locale })
      .from(storefrontUiLanguages)
      .where(isReady)
      .orderBy(asc(storefrontUiLanguages.locale));
    return extraLanguages(rows.map((row) => row.locale));
  } catch (error) {
    if (pgErrorCode(error) === UNDEFINED_TABLE) return [];
    throw error;
  }
}

const cachedReadyLanguages = createCachedQuery<[], StoreLanguage[]>({
  name: "storefront-ui:ready",
  ttl: 300,
  tags: () => [storefrontUiTags.ready()],
  query: () => queryReadyStorefrontUiLanguages(),
});

/**
 * The extra languages whose shared UI words are ready, sorted (the storefront
 * routing gate, T6). Cached 5 minutes, purged when a language becomes ready.
 */
export function readyStorefrontUiLanguages(): Promise<StoreLanguage[]> {
  return cachedReadyLanguages();
}

const cachedWords = createCachedQuery<[StoreLanguage], Record<string, string>>({
  name: "storefront-ui:words",
  ttl: 3600,
  tags: (locale) => [storefrontUiTags.locale(locale)],
  query: async (locale) => {
    try {
      const [language] = await db
        .select({ locale: storefrontUiLanguages.locale })
        .from(storefrontUiLanguages)
        .where(and(eq(storefrontUiLanguages.locale, locale), isReady))
        .limit(1);
      if (!language) return {};
      const rows = await db
        .select({ key: storefrontUiTranslations.key, value: storefrontUiTranslations.value })
        .from(storefrontUiTranslations)
        .where(eq(storefrontUiTranslations.locale, locale));
      const out: Record<string, string> = {};
      for (const row of rows) out[row.key] = row.value;
      return out;
    } catch (error) {
      if (pgErrorCode(error) === UNDEFINED_TABLE) return {};
      throw error;
    }
  },
});

/**
 * One extra language's shared UI words, flat key → text (`msg.*`, `section.*`,
 * `liquid.*`). Empty for ar/en (Tallaby's own messages), for a code outside
 * the registry, for a language that isn't ready and before 0210: the caller
 * then shows English. Cached an hour, purged when the language is (re)filled.
 */
export async function loadStorefrontUiWords(locale: string): Promise<Record<string, string>> {
  const [code] = extraLanguages([locale]);
  if (!code) return {};
  return cachedWords(code);
}
