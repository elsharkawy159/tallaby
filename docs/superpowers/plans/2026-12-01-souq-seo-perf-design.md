# Tallaby Souq: speed, SEO and marketplace design — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development. Each task's detailed requirements live in the two reports below; the brief for a task names the exact sections.

**Goal:** Make souq.tallaby.com fast, ready to rank in Egypt (Arabic first) while sending shoppers and link equity to the sellers' own stores, and look like a professional big marketplace (Amazon.eg / noon class, own brand).

**Inputs (binding, read the sections each task names):**
- SEO and performance audit: `.superpowers/sdd/souq-seo-perf-audit.md` (findings C*/H*/M*/L*, §(c) product-page canonical, §(d) pre-indexing checklist). Copy kept at `docs/plans/souq-seo-perf-audit.md`.
- Design proposal: `.superpowers/sdd/souq-design-proposal.md` (§1 problems P*, §2.1 tokens, §3–§12 per area, §13 owner decisions O1–O6, §14 task list). Copy kept at `docs/plans/souq-design-proposal.md`. Home mock: `docs/plans/souq-design-mock.html`.
- Spec: `docs/plans/souq-marketplace.md`.

## Global Constraints
- CLAUDE.md rules 3, 5, 8, 13, 14, 15, 16, 21. Souq-only changes: no change to storefront pages, `globals.css` or `formatPrice`; Souq styles scoped under a `.souq` class.
- Product pages stay **noindex** (D3/D11) with the canonical equal to the store page's own canonical; robots becomes `noindex, follow`; add a plain followed "عرض في المتجر" link (audit §(c)).
- Indexing stays OFF until the owner turns `souq_indexable` on; the switch must be read in code with "missing row = off", so no migration is needed now (inserting the row is the owner's later action).
- Images through `next/image` (Supabase host already in `remotePatterns`), correct `sizes`, LCP image eager with `priority`/`fetchPriority`, all others lazy.
- Every task: `pnpm --filter ecommerce test`, `typecheck` (only the 16 old `profile.chunks.tsx` errors allowed), `lint`; `pnpm --filter @workspace/lib test souq` when lib changes; screenshots 390/1440 ar+en of touched pages into the scratchpad `souq-shots/`.
- Another session commits in this worktree: stage by explicit path, commit in the same command.

## Phase A — speed (no owner decision needed)
- **A1 Photos.** Fix blank card photos (design P5) and serve every Souq image through `next/image` with `sizes` (cards, rails, gallery, store logos/banners, tiles); LCP image eager. Audit Critical "images". Acceptance: home transfer < 3 MB on mobile Lighthouse, no blank cards.
- **A2 Payload and rendering.** Send only `souq.*` messages to the client on Souq pages; cache the product page (no request reads) and make listing pages reuse cached data without `no-store` where Next 16 allows; trim client JS (department menu). Audit "rendering", "HTML", "JS".

## Phase B — SEO (no owner decision needed; indexing stays off)
- **B1 Indexing plumbing.** `souq_indexable` switch read (missing = off); metadata from `souqShouldIndex` + switch; drop the hard-coded `X-Robots-Tag` in `souq-routing.ts` in favour of the same rule; `metadataBase` = Souq origin; absolute self-canonicals that strip `utm_*`, `page=1` and filter params per the audit; page ≥ 2 indexable with self-canonical; 308 from a collapsed category URL to its link target; hreflang ar/en/x-default and a visible language switch.
- **B2 Crawl files.** Souq `robots.txt` and `sitemap.xml` (home, departments/categories that are not thin, deals, stores, `/stores` once it exists), served on the Souq host only.
- **B3 On-page and structured data.** Meta descriptions and titles per the audit's Arabic patterns («عروض», «أفضل الأسعار», «مصر»); Open Graph/Twitter images; JSON-LD `WebSite`+`SearchAction`, `Organization`, `BreadcrumbList`, `ItemList`; SEO text below the grid on category pages.
- **B4 Equity to stores.** Product page `noindex, follow`, canonical identical to the store page's canonical, followed "عرض في المتجر" link; store pages link the store home followed; buy buttons keep `nofollow`; `ref=souq` / `utm_source=tallaby_souq` on every link to a store.

## Phase C — marketplace design (after the owner answers O1–O6; defaults in the proposal §13)
Design proposal §14 tasks 2–16, in that order (task 1 = A1). Task 7 depends on O4/O5, 9 on O1/O2, 12 on O6, 2 on O3.

## Phase D — before indexing on
Audit §(d) checklist re-run with Lighthouse; owner turns `souq_indexable` on and adds the Search Console property.
