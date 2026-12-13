# F-144a implementation plan — languages foundation

Spec: `docs/superpowers/specs/2026-12-13-store-translations-design.md` (owner decisions §9). ROADMAP.md F-144a. Written 2026-12-13 from the code; line numbers checked that day.

## 1. Overview

F-144a builds what lets a store serve any ISO 639-1 language without changing a single Arabic/English store: language registry, migration 0210, widened validation (separate from the Tallaby app UI language), the Free 2 / Pro unlimited limit, N-language storefront routing/dir/hreflang/sitemap/fallback, and the shared AI-filled storefront UI words. Sellers can't reach it yet: adding a non-ar/en language sits behind a new platform switch `store_languages_any`, off until F-144b ships the Translations page (otherwise a store would show French buttons around Arabic content, the mixed page the spec forbids). No seller-visible change ⇒ no docs page and no changelog in F-144a (rules 22 and 24 apply at F-144b/c).

### Decisions that sharpen the spec

1. **Registry location.** `@workspace/store-sections` has no workspace deps, `@workspace/lib` imports store-sections, and builder zod needs the codes ⇒ pure registry in `packages/store-sections/src/config/store-languages.ts`; `packages/lib/src/i18n/store-languages.ts` re-exports it and adds server helpers.
2. **Default language stays ar/en in F-144a**; only extra languages can be anything. `rebaseStoreDraftsLocale` (`packages/lib/src/store-sites/site-locale.server.ts:83`) coerces via `asLocale()`, the editor's "other language" logic (`store-sections/src/agent/serialize.ts:53`) and `storeBaseLocale` (`packages/lib/src/storefront/index.ts:203`) are binary. 0210 still widens the DB CHECK; the gate is one code constant `DEFAULT_CAPABLE_LANGUAGES = ["ar","en"]`, removed in F-144b.
3. **Only two locale CHECKs widen**: `stores_default_locale_check` (schema.ts:2775) and `product_translations_locale_check` (schema.ts:1864). Message-language columns are already coerced to ar/en before insert (`alertLocale` stock-alerts.server.ts:107, `campaignLocale` email-campaigns.server.ts:155, `resolveWhatsAppLocale` order-message.lib.ts:24); they widen in F-144d with emails/WhatsApp. App-UI-language columns stay ar/en: `newsletter_subscribers` (3674), `seller_push_subscriptions` (4118), `store_build_intakes` (4626), `mate_questions` (5450), `whatsapp_templates.language`.
4. **Categories/brands keep `name` + `name_ar` as the ar/en source**; new `translations` jsonb holds only other languages (no double writes, no drift).

### Two types

- `AppLocale = "ar" | "en"`: the language of Tallaby's own apps (dashboard, admin, marketing, emails, WhatsApp templates, push, Mate, signup, `users.preferred_language`). Unchanged; covers almost all ~213 unions.
- `StoreLanguage`: a store's content language (registry codes). Only the storefront content path changes (store settings schema, builder overlays, ChromeText, code-section value shape, page names, storefront reads, SEO, routing).

### Routing decision: option B

Keep next-intl `routing.locales = ["en","ar"]`; other store languages flow through the same `[locale]` root segment, with locale and messages resolved in `i18n/request.ts`.

- **A would explode the build.** `app/[locale]/layout.tsx:29-31` enumerates locales in `generateStaticParams` on the root param; with `cacheComponents: true` every static route is prerendered per root-param value, including Souq routes whose `generateStaticParams` hit the DB. 2 → 184 locales ≈ ×92 build time and DB reads (build already needs `staticGenerationRetryCount: 4`).
- **Next serves unlisted root params.** `docs/app/api-reference/functions/next-root-params.md:52-54` (only "at least one value" required); `guides/incremental-static-regeneration-cache-components.md:20,26` (unreturned params render on demand and are stored). Storefront layouts are already per request (`storefront/[subdomain]/layout.tsx:22`, `instant = false`).
- **next-intl accepts it.** `getRequestConfig` may return any BCP-47 locale (`validateLocale.js` only checks `new Intl.Locale`); `applyPathnamePrefix` (`navigation/shared/utils.js:140`) prefixes any non-default locale under `as-needed`, so `arabicFirst`/`englishFirst` navigation (`i18n/store-navigation.client.tsx:17-18`) yields `/fr/...` unchanged.
- **The middleware never sees store languages.** `createMiddleware(routing)` (proxy.ts:31) runs only for platform hosts and pass-through pages on Arabic-default store hosts; store hosts route in `lib/storefront-routing.ts`.

**Cache:** storefront data keeps seller-scoped tags (rule 8). UI words are platform data under new tags `storefrontUiTags.locale(code)` / `storefrontUiTags.ready()`. Every cached storefront read taking a language passes the code as an argument (`createCachedQuery` keys on args, `packages/cache/src/cached.ts:49`).

## 2. Migration 0210 outline

`packages/db/migrations/0210_store_languages.sql`: hand-written, `BEGIN … COMMIT`, idempotent, additive, no row changes.

```sql
-- 1. Two content CHECKs become a format check (the code allow-list is the real gate).
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='stores_default_locale_check'
                 AND conrelid='public.stores'::regclass
                 AND pg_get_constraintdef(oid) LIKE '%[a-z]{2,3}%') THEN
    ALTER TABLE public.stores DROP CONSTRAINT IF EXISTS stores_default_locale_check;
    ALTER TABLE public.stores ADD CONSTRAINT stores_default_locale_check
      CHECK (default_locale ~ '^[a-z]{2,3}(-[A-Z]{2})?$');
  END IF; END $$;
-- same block for product_translations_locale_check on product_translations.locale

-- 2. Category and brand names in other languages
ALTER TABLE public.seller_product_categories ADD COLUMN IF NOT EXISTS translations jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.seller_product_brands     ADD COLUMN IF NOT EXISTS translations jsonb NOT NULL DEFAULT '{}'::jsonb;
-- guarded: ADD CONSTRAINT …_translations_check CHECK (jsonb_typeof(translations) = 'object') when missing

-- 3. Shared storefront UI words (server-only)
CREATE TABLE IF NOT EXISTS public.storefront_ui_translations (
  locale text NOT NULL CHECK (locale ~ '^[a-z]{2,3}(-[A-Z]{2})?$' AND locale NOT IN ('ar','en')),
  key text NOT NULL CHECK (char_length(key) BETWEEN 1 AND 200),
  value text NOT NULL CHECK (char_length(value) <= 4000),
  source_hash text NOT NULL,
  origin text NOT NULL DEFAULT 'ai' CHECK (origin IN ('ai','admin')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (locale, key));
CREATE TABLE IF NOT EXISTS public.storefront_ui_languages (
  locale text PRIMARY KEY CHECK (locale ~ '^[a-z]{2,3}$' AND locale NOT IN ('ar','en')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','running','ready','failed')),
  source_set_hash text, key_count int NOT NULL DEFAULT 0,
  attempts int NOT NULL DEFAULT 0, claimed_at timestamptz, ready_at timestamptz,
  requested_by_seller_id uuid REFERENCES public.sellers(id) ON DELETE SET NULL,
  last_error text CHECK (char_length(last_error) <= 500),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
ALTER TABLE public.storefront_ui_translations ENABLE ROW LEVEL SECURITY;  -- no policies
ALTER TABLE public.storefront_ui_languages    ENABLE ROW LEVEL SECURITY;  -- no policies
```

`storefront_ui_languages` is the readiness gate and the unique claim. **Apply** on staging, then production with owner approval, **before** deploying (Drizzle selects every `seller_product_categories`/`seller_product_brands` column). Code treats missing UI tables (42P01) as "no extra language ready". **Rollback** (while no extra language exists): restore the two `IN ('ar','en')` checks, drop both tables and both columns. Mirror in `schema.ts`/`relations.ts`; CLAUDE.md rule 6 next free → 0211.

## 3. Tasks

Every task ends with `pnpm --filter <pkg> lint typecheck test` for each touched package (rule 15). The lead reviews, updates ROADMAP §6/§7 and commits by path (rules 19, 21, 23).

### T0 Freeze today's ar/en behaviour (first; green after every task)
Create `apps/ecommerce/lib/storefront-routing.regression.test.ts`, `apps/ecommerce/lib/store-seo/store-seo.regression.test.ts`, `apps/ecommerce/lib/sitemap/store-sitemap.regression.test.ts`, `packages/store-sections/src/render/locale.regression.test.tsx`. Snapshot: the full `storeLocaleDecision` table (storefront-routing.ts:129-150) for 4 store kinds × `/`, `/x`, `/ar/x`, `/en/x`, `/cart/checkout`; `routeStorefrontRequest` targets and `X-NEXT-INTL-LOCALE`; `storeAlternates`/`storeIndexLocales` (store-seo.lib.ts:98-130); `buildStoreSitemapEntries` ar/en; `sectionText`, `resolveSectionForLocale` (plus existing `defaults.snapshot.test.tsx` ar/en); `localText` (render-code.server.tsx:111) and `codeLocalePrefix`; `formatPricePlain` ar/en (formatPrice.ts:93-100); `pickTranslationFromArray` (product-translations.ts:27; `en` returns null with no English row, keep it); `normalizeSettingValue` text (section-schema.ts:224-233). Accept: pass on today's code.

### T1 Language registry
Create `packages/store-sections/src/config/store-languages.ts` (+ test), `packages/lib/src/i18n/store-languages.ts`; package exports `./store-languages` and `./i18n/store-languages`.
```ts
export const STORE_LANGUAGE_CODES = ["aa","ab",…,"zu"] as const; // 183 ISO 639-1
export type StoreLanguage = (typeof STORE_LANGUAGE_CODES)[number];
export type AppLocale = "ar" | "en";
const RTL = new Set(["ar","fa","he","ur","ps","sd","ug","yi","dv","ks"]);
export const DEFAULT_CAPABLE_LANGUAGES = ["ar","en"] as const;
isStoreLanguage, normalizeLanguage ("FR","fr-CA"→"fr"), languageDir, languageIntlTag ("ar"→"ar-EG","en"→"en-EG"),
languageName(code, inLocale) via Intl.DisplayNames, fallbackChain(target, default) = [target, default, "en", "ar"] deduped,
appLocaleFor ("ar"→"ar" else "en"), pickLocalized(value, chain) (skips empty strings)
```
Tests: unique lowercase 2-letter codes; dir for ar/he/fa/ur; chain order; empty skip. Only `Intl` (edge-safe).

### T2 Migration + Drizzle (∥ T4)
`0210_store_languages.sql` (§2), `schema.ts` (checks at 1864/2775, `translations` on tables at 1454/1502, two new tables), `relations.ts`. Optional DB test with `TEST_DATABASE_URL`: run twice; `fr` product translation accepted; ar/en rejected in `storefront_ui_translations`.

### T3 Store settings, plan limit, switch (after T1, T2)
- `packages/lib/src/stores/stores.lib.ts:27,117-118`: `STORE_LOCALES` → registry codes (keep name, `StoreLocale = StoreLanguage`); `supportedLocales` deduped enum array; `defaultLocale: z.enum(DEFAULT_CAPABLE_LANGUAGES)`.
- `packages/lib/src/plans/index.ts`: `maxStoreLanguages` (free 2, pro null), `getMaxStoreLanguages`, `canUseStoreLanguages`.
- `packages/lib/src/stores/server.ts:389-460` `updateStoreSettings` (the choke point for dashboard, admin, AI builder and agent skills): a new non-ar/en code needs `isSwitchOn("store_languages_any", tx)` else `invalid_input`; read plan/expiry/grace (as createStore :324-341), `isProActive`; `language_limit` only when the count grows past the limit (lapsed Pro keeps what it has); call `requestStorefrontUiLanguages(tx, codes, sellerId)` (stub until T5).
- `platform-switches.lib.ts:9`: `"store_languages_any"`.
- Stop dropping extra codes on save: dashboard `settings/page.tsx:56-57`, `store-settings.dto.ts:21-22,44-45`; admin `site-settings.data.ts:66-67`, `site-settings.dto.ts:23-24,68-69` → `StoreLanguage[]`, pass every registry code through.
- `store-general.client.tsx:106-107,284-328`: zod accepts registry codes; extra codes as read-only chips with remove and a Preparing/Ready badge (picking new ones is F-144b); strings in ar.json and en.json; `store-settings.server.ts:37` maps `language_limit`.
Tests: plans (free 2, pro unlimited, lapsed = free); schema (`fr` default rejected, `["ar","fr"]` accepted); switch off rejects; Free 2→3 rejected, 3→3 and 3→2 allowed. Saving ar/en only behaves exactly as before.

### T4 Builder and content shapes (∥ T2)
In `packages/store-sections/src`: `config/schema.ts:246` translations partialRecord by registry codes; page `names` (:296) partial record (min 1, max 80 per value); `siteSettingsSchema` (:385-386) unchanged. `config/chrome-design.ts:20` `ChromeText = Partial<Record<StoreLanguage,string>>`. `code/section-schema.ts:110,224-233` `LocalizedText = {ar;en} & Partial<Record<StoreLanguage,string>>`, `localized()` keeps registry keys and always outputs ar/en; `code/code-node.ts:92-96` cleans every key. `code/render-code.server.tsx:111-119` `localText(value, chain)` via `pickLocalized`; `codeLocalePrefix` (:129) `/${locale}` for any non-default. `core/types.ts:483-484,629-630` add `language: StoreLanguage`, `uiText?`; `locale` stays `SiteLocale` = `appLocaleFor(language)`; `dir` from `languageDir`. `core/copy.ts:195-203` `sectionText`/`localized` read `uiText["section."+key]` first; `code/liquid-filters.ts:240-243` `translate` reads `uiText["liquid."+key]` first. Every `x[ctx.locale]` on a ChromeText (grep under `render/`, `elements/`, `config/chrome-draw.ts`, e.g. `render/bottom-nav.tsx:102`) → `pickLocalized(x, chainOf(ctx))`. Export `STOREFRONT_UI_SOURCE` (English key→text of `SECTION_COPY` + `STOREFRONT_STRINGS`). Tests: `{ar,en,fr}` parses; fr overlay merges; `normalizeSettingValue` keeps fr; ChromeText fr→default→en; T0 unchanged.

### T5 Shared storefront UI words (after T2, T4)
- `packages/lib/src/i18n/storefront-ui.server.ts`: `requestStorefrontUiLanguages` (INSERT … ON CONFLICT DO NOTHING, the unique claim), `getStorefrontUiStatus`, `readyStorefrontUiLanguages()` (cached, tag ready, TTL 300, `[]` on 42P01), `loadStorefrontUiWords(locale)` (cached, tag locale, TTL 3600).
- `packages/lib/src/i18n/storefront-ui-fill.server.ts` `runStorefrontUiFill({ budgetMs })`: claim one row with `UPDATE … WHERE locale = (SELECT … status IN ('pending','failed') OR (running AND claimed_at < now()-15 min) OR (ready AND source_set_hash IS DISTINCT FROM $current) … FOR UPDATE SKIP LOCKED) AND attempts < 6`; source = English strings of allow-listed `STOREFRONT_UI_NAMESPACES` from `apps/ecommerce/messages/en.json` (~1.5k of 2,934) + `STOREFRONT_UI_SOURCE`; only missing/changed keys; batches ≈ 6k chars / 120 keys to `generateStructured` (`feature: "storefront_ui_translate"`, `fast`, `thinkingLevel: "minimal"`, capped output, `sellerId` = requester, `refId: "ui:<locale>"`), exact-keys record schema; placeholders/ICU/tags validated (retry once, else skip → English); upsert `ON CONFLICT … WHERE origin='ai'`; all keys at current hash → `ready` + invalidate tags; error → `failed`, `last_error`.
- `packages/ai/src/usage.server.ts:70-77` `checkDailySpend` excludes `PLATFORM_AI_FEATURES = ["storefront_ui_translate"]` (still logged).
- `apps/dashboard/app/api/cron/storefront-ui-languages/route.ts` (CRON_SECRET, `maxDuration = 300`, like `mate-questions-cleanup`), `vercel.json` every 10 min, note the Coolify task; `store-settings.server.ts` `after(() => runStorefrontUiFill({ budgetMs: 250_000 }))`.
- `packages/cache/src/tags.ts` `storefrontUiTags`; `apps/ecommerce/i18n/messages.ts:4` ar/en unchanged, other codes → `deepMergeMessages(en, nest(loadStorefrontUiWords(code)))`.
Tests: fake-model fill (only missing keys, broken placeholder skipped, second run sends nothing); exclusive claim (integration); loader falls back to English; spend excludes platform feature. Measure one real fill, log in PLAN.md §23 (rule 20).

### T6 Storefront routing for N languages (after T1, T5)
`apps/ecommerce/lib/storefront-routing.ts`: `StoreLocales` (:89) `{ defaultLocale: AppLocale; supportedLocales: readonly StoreLanguage[] }`; `storeLocalesOf` (:100-111) keeps a non-ar/en code only when in `readyLanguages` (proxy passes `readyStorefrontUiLanguages()`); `splitLocale` (:113-121) matches only ar, en and the store's own codes (ISO codes like `/my`, `/no`, `/id` are real page slugs); `routeStorefrontRequest` (:170-178) rewrites non-app-language pass-through pages with the header (else `/fr/cart/checkout` 404s); `isInternalStorefrontPath` (:32-37) `[a-z]{2}`. `proxy.ts:129,145` pass the ready set. `app/[locale]/layout.tsx:57-64` accept `hasLocale(routing.locales,l) || isStoreLanguage(l)`, `dir = languageDir`, `generateStaticParams` unchanged. `i18n/request.ts:34-41` registry code kept, messages via T5. `packages/lib/src/storefront/index.ts:211-226` prefix for any non-default code (ar/en output unchanged). `storefront-language.client.tsx`: 2 languages → toggle as today; more → menu of native names; `updatePreferences` only for ar/en. `actions/i18n.ts` `resolveProductSlugForLocale` uses the chain. Tests: `/fr` store served/prefixed; unready `fr` 308 to unprefixed; `/my` page slug on a store without `my`; `/fr/cart/checkout` rewritten; T0 green.

### T7 Content fallback reads (after T6; ∥ T8)
`apps/ecommerce/lib/product-translations.ts:27-36,59-71` new `pickTranslationByChain` (ar/en branches byte-identical); `lib/products/product-list.server.ts:280` `IN ('en','ar', $locale)` bound; `actions/products.ts:79-160` chain for slug/translation; `_components/store-site.tsx:178-179,325` `locale: appLocaleFor(lang)`, `language`, `dir`, `uiText`; `lib/store-site/catalog.server.ts:111,329` and `product-detail.lib.ts` via `packages/lib/src/i18n/taxonomy-name.lib.ts` `taxonomyName({name,nameAr,translations}, lang)`; `formatPrice.ts:93-100` ar/en unchanged, others `languageIntlTag` + `numberingSystem: "latn"`, English currency label. Checkout passes `appLocaleFor(lang)` to `placeOrderFromCart` (place-order.ts:310) and WhatsApp metadata; snapshots/emails/WhatsApp stay ar/en (money paths untouched). Tests: chain picks, taxonomyName, `formatPricePlain("fr")` latn, T0 green.

### T8 SEO for N languages (after T6; ∥ T7)
`lib/store-seo/store-seo.lib.ts:98-130` `storeIndexLocales(supported, ready)`; `storeAlternates` loops the store's languages, `x-default` = default unprefixed; products get a non-ar/en hreflang only with a real translation row (strict, like `getProductSlugForLocaleStrict` product-translations.ts:140). `lib/sitemap/sitemap.lib.ts:8-10,85-115` `SitemapLocale = StoreLanguage`, `buildLocalizedUrl` any code; `store-sitemap.lib.ts:65-76`, `store-sitemap.server.ts:173` pass ready languages; OG `locale` via registry Intl tag. Tests: 3-language store → 3 hreflang + x-default; no fr row → no fr link; ar/en equal T0.

### T9 Hardening and records (last)
Full `pnpm lint`, `typecheck`, `test`. Manual staging check with the switch on (PLAN.md §23): add `fr` → Preparing → cron fills → `/fr` with `<html lang="fr" dir="ltr">`; `fa` → `dir="rtl"`. ROADMAP §6/§7; CLAUDE.md rule 6 note "0210 not applied anywhere"; Status "no changelog" until F-144b/c.

**Order:** T0 → T1 → {T2 ∥ T4} → T3 → T5 → T6 → {T7 ∥ T8} → T9 (≤ 3 agents at once).

## 4. Deferred
- **F-144b:** Translations page and providers; Languages card picks any language; default language beyond ar/en (drop `DEFAULT_CAPABLE_LANGUAGES`; editor/rebase/Liquid for an N-language base); switch `store_languages_any` on; docs; admin UI-words viewer; product feeds and catalog-share in new languages.
- **F-144c:** AI translation jobs, memory, points.
- **F-144d:** emails, WhatsApp, campaigns, stock alerts in new languages (widen their CHECKs), `store_text_translations`, UI-wording overrides, MCP/agent tools.

## 5. Open question (not blocking)
A Pro seller who lapses with ≥ 3 languages keeps them (only additions are limited). Hide the extras instead?
