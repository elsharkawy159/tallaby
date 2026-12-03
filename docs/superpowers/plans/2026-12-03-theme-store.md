# themes.tallaby.com (release 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (CLAUDE.md rule 21: agents build, the main session reviews and commits). Steps use checkbox (`- [ ]`) syntax.

**Goal:** A public theme store on themes.tallaby.com with our free themes, a strong showcase and useful filters, and a "Use this theme" button that puts the theme in the seller's store.

**Architecture:** Host-routed static pages in `apps/marketing` (like docs.tallaby.com, `lib/docs/docs-routing.ts`). Theme facts for the filters are computed in `packages/store-sections`. The button is a link to one new dashboard page that calls the existing `applyTemplate`.

**Tech Stack:** Next.js 16.3.3 (read `node_modules/next/dist/docs/` first), next-intl, Tailwind, vitest.

**Spec:** `docs/superpowers/specs/2026-12-03-theme-store-design.md` (§1, §2, §6, §8; not §3, §4).

## Global Constraints

- The root `.env` is production: never run anything against the database, never save to a store, never start the dashboard dev server against it.
- No git commits, pushes or deploys by agents. Touch only the files of your task.
- Every string in Arabic and English, same keys. Arabic first, simple MSA, word **ثيم / ثيمات**; English **theme**. Never «السحب والإفلات», never "Shopify". Short copy: headings ≤ 8 words, lines ≤ 20. Follow `.claude/skills/content-writer/SKILL.md`.
- Structure may follow themes.shopify.com; never its text, images or layout details.
- No price, "premium", rating, review, sales number or designer other than "By Tallaby" anywhere.
- Arabic unprefixed, English under `/en`. RTL-safe classes (`ms-`, `start-`), dark mode, visible focus, reduced motion respected.
- Pages are static; filter state is read from the URL after hydration.
- The `apps/ecommerce` copy of the gallery and `/template-preview`, `/template-previews/*` are not changed.

## Review Focus

- A shared link with unknown or removed filter values → they are ignored, never an empty page or a crash.
- Filters that together match nothing → a clear message and "Clear all".
- A theme key that no longer exists (old link, dashboard link) → the site's 404, or "no longer available" in the dashboard.
- Back button after opening a theme from a filtered list → the same filters are there.
- A seller with no active store, only read-only stores, or several stores on the "Use" page.

---

### Task 1: Host, reserved names, routing

**Files:**
- Create: `packages/db/migrations/0197_reserve_theme_subdomains.sql`, `apps/marketing/lib/themes/themes-routing.ts`, `apps/marketing/lib/themes/themes-urls.lib.ts`
- Modify: `packages/lib/src/storefront/platform-hosts.lib.ts`, `packages/lib/src/storefront/index.ts` (`RESERVED_SUBDOMAINS`), `apps/marketing/proxy.ts`
- Test: `apps/marketing/lib/themes/themes-routing.test.ts`, `platform-hosts.lib.test.ts`, `custom-domain.test.ts` if it pins the list

**Interfaces — Produces:**
- `THEMES_SUBDOMAIN = "themes"`, `themesOrigin(): string` (dev: `http://themes.localhost:3004`, as `docsOrigin`), `isThemesHost(host): boolean`
- `themesPath(locale, path): string`, `themesUrl(locale, path): string`, `themesHreflang(path): Record<string, string>` (same rules as `docs-urls.lib.ts`)
- `themesDecision(pathname): { action: "pass" | "redirect" | "rewrite"; path? }`, `isInternalThemesPath(pathname): boolean`, `routeThemesRequest(request): NextResponse`
- Routes under `app/[locale]/themes-site`: `/` → ``; `/themes` → `/themes`; `/themes/<key>` → `/themes/<key>`; `/collections/<id>` → `/collections/<id>`; `/robots.txt`, `/sitemap.xml` → `/files/robots`, `/files/sitemap`; anything else → `/_missing`. `<key>` and `<id>` match `[a-z0-9-]+`. `/ar/...` → 308 without the prefix.

- [ ] Write the routing tests: each route above in both languages; `/ar/themes` redirects to `/themes`; `/en/robots.txt`, `/pricing`, `/themes/a/b` go to `_missing`; `/themes-site/x` and `/en/themes-site/x` are internal. Run them: they fail.
- [ ] Implement. In `proxy.ts` the themes host is handled right after the docs host; the internal path is a 404 on every other host.
- [ ] Migration 0197: copy the pattern of `0193_reserve_souq_subdomains.sql` exactly (guard aborts if a seller, store or redirect uses `themes` or `theme`; function list = the live list of 0193 plus the two names). Not applied by anyone.
- [ ] Add `theme` and `themes` to `RESERVED_SUBDOMAINS`. `pnpm --filter marketing test`, `pnpm --filter @workspace/lib exec vitest run src/storefront`, typecheck both.

### Task 2: Theme facts

**Files:**
- Create: `packages/store-sections/src/templates/facts.ts`, `facts.test.ts`
- Modify: `packages/store-sections/src/templates/index.ts` (export)

**Interfaces — Produces:**
```ts
export const THEME_FEATURES = ["slider", "video", "movingBar", "headerCategories", "newsletter", "countdown", "shopTheLook"] as const;
export type ThemeFeature = (typeof THEME_FEATURES)[number];
export const THEME_COLORS = ["black", "brown", "red", "orange", "yellow", "green", "teal", "blue", "purple", "pink"] as const;
export type ThemeColor = (typeof THEME_COLORS)[number];
export type ThemeFacts = { styles: readonly TemplateStyle[]; features: ThemeFeature[]; color: ThemeColor };
export function themeFacts(template: TemplateDefinition): ThemeFacts; // cached per template (WeakMap)
export function colorFamily(hex: string): ThemeColor; // hex only; anything else is "black"
```

- [ ] Tests: counts over `CODE_TEMPLATES` are exactly slider 11, video 11, movingBar 4, headerCategories 7, newsletter 22, countdown 2, shopTheLook 1; every template has a colour and 1–2 styles; `colorFamily` for `#111111` black, `#7a4a2b` brown, `#c62828` red, `#f57c00` orange, `#f2c200` yellow, `#2e7d32` green, `#0e7c86` teal, `#1565c0` blue, `#6a1b9a` purple, `#e91e8c` pink, `red` black. Run: fail.
- [ ] Implement from `templateEssentials(config)` (what the seller gets), never the full config: `carousel` or `slide` on home = slider, `video` on home, `marquee` in the header, `categoryList` in the header, `storeForm` in the footer, `countdown` on home, `hotspot` on home. Colour from the design system's primary colour; if that is nearly black, white or grey, the accent colour when it has one, else black.
- [ ] Print the colour of each of the 84 themes once and check by eye that the families are sensible; report the list. `pnpm --filter @workspace/store-sections test -- templates`, typecheck.

### Task 3: "Use this theme" in the dashboard

**Files:**
- Create: `apps/dashboard/app/[locale]/(main)/themes/use/page.tsx`, `use-theme.client.tsx`, `use-theme.lib.ts`, `use-theme.lib.test.ts`
- Modify: `apps/dashboard/lib/auth/after-signup.lib.ts` + test, `apps/dashboard/supabase/middleware.ts`, the login and sign-up tab links if they drop `next`, `apps/dashboard/messages/{ar,en}.json` (new namespace `useTheme`)

**Interfaces — Produces:** the public link `/themes/use?theme=<key>[&edition=<nicheId>]` (`/en/themes/use` in English). **Consumes:** `applyTemplate(storeId, templateKey, editionId?)` unchanged.

- [ ] Tests first. `useThemePath(params): string | null` accepts only `theme` matching the template key pattern and an optional `edition` matching `[a-z0-9-]{1,60}`, drops everything else and returns the canonical path. `afterSignupPath` accepts exactly that path and rejects `//`, other hosts, extra paths and malformed keys; its existing cases still pass.
- [ ] `afterSignupPath` and the login redirect keep the link (signed out → `/login?next=…` → back; "create account" from there keeps it through email confirmation and Google).
- [ ] The page (server): session seller, the theme from the code catalog (name, screenshot, description), the edition checked with `templateEditionId`, the seller's stores. One writable store: chosen. Several: a radio list with name and address, none preselected unless only one has no chosen theme. None: link to create a store. Unknown theme: "This theme is no longer available" and a link to `themesUrl`.
- [ ] What it says, short: your products, orders and settings stay; a live store changes only when you publish; you can undo. For a store that was never published: it follows today's rule (live by itself when it has a published product).
- [ ] Button "Add to my store" → `applyTemplate` → on success the same result handling as the gallery (`needsProduct`, `live` dialog) and then the editor of that store. Nothing is applied on GET. Double click is disabled while pending.
- [ ] `pnpm --filter dashboard test`, typecheck, lint of changed files.

### Task 4: The site's data, filters, list page and chrome (after 1 and 2)

**Files:**
- Create: `apps/marketing/lib/themes/themes.server.ts`, `theme-filters.lib.ts` + test, `themes-picks.ts`, `app/[locale]/themes-site/layout.tsx`, `themes-site/themes/page.tsx`, `themes-site/not-found.tsx`, `themes-site/[...rest]/page.tsx`, `components/themes/*`, `messages/marketing/themes.{ar,en}.json`
- Modify: `apps/marketing/i18n/messages.ts`, `i18n/client-messages.lib.ts`

**Interfaces — Produces:**
```ts
export type ThemeEntry = GalleryEntry & { facts: ThemeFacts; niches: { id: string; name: string }[]; edition: string | null; search: string };
export const getThemes: (locale: string) => Promise<ThemeEntry[]>;
export type ThemeFilters = { q: string; industries: IndustryCode[]; niche: string | null; styles: TemplateStyle[]; colors: ThemeColor[]; features: ThemeFeature[]; sort: "featured" | "newest" | "name" };
export function parseThemeFilters(search, themes): ThemeFilters;
export function writeThemeFilters(filters): URLSearchParams;
export function filterThemes(themes, filters, locale): ThemeEntry[];
export function facetCounts(themes, filters): Record<"industries" | "styles" | "colors" | "features", Record<string, number>>;
export function useThemeHref(locale, entry): string; // dashboard link with the entry's edition
```
URL: `?q=&industry=fa,be&niche=&style=luxe&color=teal&feature=video&sort=newest`.

- [ ] Filter tests: any-of inside a group, all-of between groups; a count ignores its own group and applies the others; unknown values dropped; niche pins its industry; search matches Arabic and English names and trades, ignores case, tatweel, hamza and taa marbuta forms, and trims; parse(write(x)) = x; nothing matches → [].
- [ ] List page: sticky filter sidebar from 1081 px and a sheet below, search field, count, active chips, sort, 24 at a time with "Show more"; every card is in the server HTML. Reuse `TemplatePreviewCard`, `Sheet`, `CtaButton` and the marketing tokens; split so no file passes ~250 lines. Colour options are swatches with a name. Filters go in the URL with `replaceState`; coming back with the browser's Back shows them again.
- [ ] Header: logo + "Themes", All themes, New, industries menu, language switch, theme switch, log in, start your store. Footer: short, links to tallaby.com and the docs. Links to tallaby.com and the dashboard are absolute (the themes host serves only its own pages).

### Task 5: Home, theme page, collections, SEO (after 4)

**Files:**
- Create: `themes-site/page.tsx`, `themes-site/themes/[key]/page.tsx`, `themes-site/collections/[id]/page.tsx`, `themes-site/files/[file]/route.ts`, `components/themes/*`, `lib/themes/theme-collections.ts` + test, `lib/themes/themes-seo.lib.ts` + test

- [ ] Home as in spec §1: the showcase is the point. Large real screenshots, industries with a picture each, top picks, new, a row per style, three points, one call to action.
- [ ] Theme page: name, "By Tallaby", Free, both buttons (sticky bar on phones), `TemplateShotViewer`, about, what it has (its features, then what every theme has), colours, pages, similar themes (same trade, then industry, then style; 6 cards).
- [ ] Collections: `new` (latest 12), one per industry with themes, one per style; unknown → 404.
- [ ] `generateStaticParams` for keys and collections, canonical, hreflang, breadcrumb data, sitemap with every page in both languages, robots, filtered list canonical to `/themes`.
- [ ] Test: every theme has a page in both languages, every collection has at least 2 themes, every sitemap URL routes to a real page.

### Task 6: Old addresses, links, docs (after 5)

- [ ] `tallaby.com/templates`, `/templates/<key>` and `/en` forms → 308 to the new pages, keeping `edition`, and mapping `category` → `industry` and `niche`. Remove the old pages and the components only they used; keep what the home, industry and solution pages use.
- [ ] Every marketing link to `/templates` points to the themes host; nav and footer say ثيمات / Themes. tallaby.com's sitemap and `llms.txt` drop the old pages and name the new site. Tests updated.
- [ ] Docs (rule 22): the page about choosing a theme says it can be done from themes.tallaby.com, both languages, `updated` set.
- [ ] `PROJECT.md`, `ROADMAP.md` (§6, §7), `CLAUDE.md` rule 6 (0197 not applied; next free 0198).

### Task 7: Check in a browser, then go live

- [ ] `next dev` of `apps/marketing` only, no database writes: home, list, filters, a theme page, a collection, 404, in Arabic and English at 360, 768, 1280 and 1440 px, light and dark; console clean; build passes.
- [ ] Owner approval for each: apply 0197 to production, deploy marketing and dashboard, add `themes.tallaby.com` in Coolify, Cloudflare record, Search Console. Then one real "Use this theme" on a test store.
