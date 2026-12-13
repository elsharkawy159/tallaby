# Store languages and translations — design (ROADMAP.md F-144, owner request 2026-12-13)

**Status:** Approved 2026-12-13 with the owner's decisions in §9. Nothing is built yet.

**Owner:** "improve the multi language app for storefront so seller can add any language and translate the content to that language with AI, and make a page on settings called Translations … showing the whole storefront content in languages and can edit any text from any language".

## 1. Goal

A seller adds a language to a store, translates the whole storefront into it with AI in one step (seeing the cost first), and then reads and edits every storefront text, in every language, on one page: **Store settings › Translations**.

**It fails if:** a shopper sees a page in two languages mixed; a seller's own edit is overwritten by AI; AI points are taken before the seller sees the cost, or taken for work that failed; a language breaks routing, SEO or right-to-left layout; existing Arabic/English stores change in any way.

## 2. Today (checked in code 2026-12-13)

- A store has `stores.default_locale` (CHECK `IN ('ar','en')`) and `stores.supported_locales text[]`; zod `STORE_LOCALES = ["ar","en"]`. The Languages app is a card in Store settings › General.
- Storefront: next-intl `locales: ["en","ar"]`, URL prefix as-needed, `dir` by `locale === "ar"`, hreflang assumes "the other language". UI words: `apps/ecommerce/messages/{ar,en}.json` (~3.6k lines), `SECTION_COPY` `{ar,en}`, emails `["en","ar"]`.
- Content: `product_translations` (one row per language, CHECK `{en,ar}`), variants `localized {en,ar}`, seller categories/brands `name` + `name_ar`, builder trees with `props.translations[locale]` overlays (merge is generic, zod enum is not), Liquid/code-section settings `{ar,en}` `.strict()`, header/footer `ChromeText {ar?,en?}`, forms `Record<"ar"|"en">`. Store name/description/SEO, policies (on `sellers`) and CMS items have one language only.
- AI: Builder › "Fill missing translations" (ar⇄en only, `site_translate`, 1 point per batch of ≤40 texts, in-process 7-day cache, daily cap 20). Product autofill writes ar+en in one call.
- About 213 `"ar" | "en"` type unions and ~500 `=== "ar"/"en"` checks across apps and packages.

## 3. Approach

| Option | Trade-off |
|---|---|
| **A. Language registry + overlays everywhere (chosen)** | One code list of languages; every bilingual shape becomes "default value + partial map by language code". Existing `{ar,en}` data stays valid as-is (a two-key map is a subset). Reuses the builder overlay model already in place. |
| B. One central `store_text_translations` table for all text | One place to read and edit, but duplicates content that already has a home (products, trees), and every renderer would need a second lookup per text. Kept only for texts with no bilingual home (§4.3). |
| C. Separate store per language | Simple to render, terrible to manage (stock, orders, design drift). Rejected. |

## 4. Data

### 4.1 Language registry (code, not DB)
`packages/lib/src/i18n/store-languages.ts`: `STORE_LANGUAGES`, **every ISO 639-1 language** (owner: any language), each `{ code, dir: "rtl"|"ltr", intl }`; names come from `Intl.DisplayNames` (native, Arabic, English), `dir` from a fixed RTL list (ar, fa, ur, he, ps, sd, ug, yi, dv, ku-Arab…). Helpers: `isStoreLanguage`, `languageDir`, `fallbackChain(target, store) = [target, store.default, "en", "ar"]`.

### 4.2 Widen what exists (one additive migration, no row changes)
- `stores_default_locale_check`, `product_translations` locale CHECK and the ~10 `locale` columns (newsletter, campaigns, WhatsApp, push…) → `locale ~ '^[a-z]{2,3}(-[A-Z]{2})?$'`; the code allow-list is the real gate, so a new language needs no migration.
- Seller categories and brands: add `translations jsonb` (`{ "<code>": "name" }`), keep `name`/`name_ar` working (read `name_ar` as the `ar` entry).
- zod: `STORE_LOCALES`, builder `SUPPORTED_LOCALES`, code-section settings, `ChromeText`, page `names`, size charts, forms → `z.partialRecord(z.enum(STORE_LANGUAGE_CODES), …)`. `.strict()` stays on everything else.

### 4.3 New tables (server-only, RLS on, no policies)
- `store_text_translations` — texts that have one language today: store name, description, SEO, policies, CMS fields, page SEO. `(store_id, seller_id, locale, source_kind, source_id, field, value, source_hash, origin 'ai'|'seller', updated_at)`, unique `(store_id, locale, source_kind, source_id, field)`.
- `store_ui_text_overrides` — a seller's own wording for a storefront button or message: `(store_id, locale, key, value)`.
- `ai_translation_memory` — `(hash(source, from, to, glossary), text)`, replacing the in-process cache, shared across stores (identical input only, so nothing leaks).
- `store_translation_jobs` + `store_translation_job_items` — a whole-store AI run, processed in batches by a cron worker; each item claimed with `UPDATE … WHERE status = 'pending'`, points claimed per batch and refunded on failure (rule 7 style idempotency).

**Seller edits win:** every translated value records `origin`; AI never overwrites `origin = 'seller'`. `source_hash` marks a translation **outdated** when the source text changes.

## 5. One provider per kind of text

`packages/lib/src/translations/` defines `TranslationProvider { kind, list(store, locale, filter), apply(store, locale, entries) }`, each checking that the store belongs to the session seller (rule 5) and taking an explicit `storeId`:

| Provider | Source |
|---|---|
| `products` | `product_translations`, variants `localized` |
| `taxonomy` | seller categories and brands |
| `pages` | builder drafts (reuses `collect/apply` in `site-locale.server.ts`); applying writes drafts, the seller publishes as usual |
| `chrome` | header, footer, menus, announcement bar |
| `store` | name, description, SEO, policies (`store_text_translations`) |
| `forms` | `store_forms` fields |
| `ui` | storefront UI words: Tallaby's text, overridden by `store_ui_text_overrides` |

The Translations page, the AI job and the MCP/agent tools all use the same providers.

## 6. Storefront

- next-intl `locales` = every code in the registry (static, build-time); the store host allows only the store's `supported_locales` (others 404 → default). `dir` and `Intl` locale from the registry; `<html lang dir>`; hreflang and sitemap loop over the store's languages, `x-default` = default language.
- Text lookup everywhere goes through `fallbackChain`, so a missing translation shows the default language, never an empty string or a mix inside one block.
- **Storefront UI words (any language):** Tallaby ships `messages/<code>.json`, `SECTION_COPY` and email copy for Arabic and English as today. For any other language, the storefront's buttons and messages are **platform text**: translated once by AI the first time any seller adds that language, stored in a shared server-only table `storefront_ui_translations (locale, key, value, source_hash)`, paid by Tallaby (not the seller's points: ~3.6k short strings, a one-time cost per language, measured and logged), and reused by every store. Until a language's UI words are ready, the store can't switch that language on (the Languages card shows "Preparing…"), so a page never mixes languages. Tallaby can re-check or hand-fix any language's UI words in Admin later. A seller's own wording overrides come in release 2 (`store_ui_text_overrides`).

## 7. Dashboard

- **Languages card** (Store settings › General): pick languages from the registry (searchable, native names), set the default, "Translate with AI" per language.
- **Store settings › Translations** (new page, docs page + docs link, rule 22):
  - Top: target language picker (source = default language), progress per section ("Products 120/140").
  - Sections: Products, Categories & brands, Pages, Header & footer, Store info & policies, Forms, Store buttons & messages.
  - Each row: source text | translation (editable inline, autosave), badges *Missing / AI / Edited / Outdated*; filter by badge, search in both columns.
  - Actions: "Translate missing with AI" (whole section or selected rows) shows the size and points first; per-row ✨ translate; long texts (product content) open a side panel with the rich editor.
- **AI run:** estimate (characters → points) → confirm → job with a progress bar; the seller can leave the page; a bell notification when done.

## 8. AI (docs/ai.md)

`generateStructured`, fast tier, thinking minimal, batches by characters (not count), glossary (store name, brand names, SKUs never translated), keeps HTML/Liquid/`{placeholders}` intact (validated after, retried once, else skipped and flagged), memory hit = free, daily cap and dollar cap reused (`checkDailyCap`, `checkDailySpend`), price per 1k source characters set from a live cost measurement logged in `PLAN.md` §23. New feature id `store_translate`.

## 9. Owner decisions (2026-12-13)

1. **Languages:** any language (ISO 639-1), not a curated list. Storefront buttons and messages for a new language are platform text translated once by AI (§6).
2. **Plan limit:** Free = 2 languages per store (any two), Pro = unlimited. Enforced in the plans module and on the server (Languages save, AI job), not only in the UI.
3. **AI cost:** AI points by size of text, shown before confirming, claimed per batch, refunded on failure, memory hits free.
4. **First release:** core first: languages, storefront routing/SEO/RTL, Settings › Translations for products, categories & brands, pages, header & footer and store info, with AI. Button-wording overrides, policies, forms, emails and WhatsApp in new languages come in release 2 (F-144d).

## 10. Phases (after the decisions)

- **F-144a** Registry, migration (widen CHECKs, taxonomy `translations`), zod widening, storefront routing/dir/hreflang/sitemap/fallback; plan limit; the shared UI-words table and its one-time AI fill. Check early that next-intl and caching cope with a large static locale list (or route unknown codes through one dynamic segment). Arabic/English stores unchanged (snapshot tests).
- **F-144b** Providers + Store settings › Translations (manual editing) + Languages card update + docs.
- **F-144c** AI: memory table, jobs, cost estimate, points, bell; cost measured.
- **F-144d** Store info/policies/forms/CMS texts, UI wording overrides, emails and WhatsApp in the new languages; agent/MCP tools.
- Changelog entry when F-144a–c go live (rule 24).
