# tallaby.com/changelog — design (ROADMAP.md F-137)

Owner request 2026-12-08. Approach A picked by the owner; the other calls below are Claude's ("do what you recommend").

## Why

Show sellers and visitors that Tallaby ships something useful every day, give each change a page Google and AI assistants can find and quote, and give the owner a ready image to announce each change on the Tallaby WhatsApp channel.

## Goals

- `tallaby.com/changelog` (Arabic, default) and `/en/changelog`: a centred vertical timeline, entries alternating left and right on desktop (one column on mobile, line at the start edge). Each entry: card image, date, a "New" / "Improved" badge, title, one-line summary; the whole card links to its page.
- `/changelog/<slug>`: a short blog-like page: summary first (answer-first), "What changed", "How to use it" (link to its docs.tallaby.com page when there is one), the card image, share buttons (WhatsApp, Facebook, X, LinkedIn, copy link, native share; reuse the blog's `ShareBar`), previous/next entry, CTA band.
- Every seller-visible feature or improvement adds its entry in the same change (new durable rule 24 in `CLAUDE.md`, skill `.claude/skills/changelog-entry`).
- Every entry has one brand card image in a fixed design, used on the page, as its OG image and on WhatsApp.

## Non-goals / anti-goals

- No Supabase, no admin screen: entries live in the repo and go live with the deploy.
- No entry for refactors, internal tools, admin-only changes, or anything not live (switch off, `coming_soon`, unapplied migration). No invented numbers or claims (marketing-site rules apply).
- No mangled Arabic in images: text on the card is real text rendered by a browser, never AI pixels.
- No heavy client JS: both pages are static Server Components; only the share bar is a client island.

## Content model (Claude's call)

- One Markdown file per entry and language, like docs.tallaby.com: `apps/marketing/content/changelog/<ar|en>/<slug>.md`. Same slug in both languages (a test enforces parity).
- Front matter: `title`, `summary` (≤ 160 chars, used as meta description), `date` (YYYY-MM-DD, Cairo), `kind` (`new` | `improved`), `roadmap` (e.g. `F-127`, optional), `docs` (docs path, optional), `icon` (lucide name for the card fallback, optional). Body: two short sections, `## What changed` and `## How to use it` (Arabic headings in the Arabic file).
- Images: `apps/marketing/public/changelog/<slug>.<ar|en>.webp` (1080×1080, site + OG) and `<slug>.ar.png` (1080×1080, the WhatsApp file). Illustration source: `apps/marketing/public/changelog/art/<slug>.png`.
- Sorted newest first; slugs are kebab-case English, never renamed (they are URLs).

## Card image (approach A)

| | Approach | Trade-off |
|---|---|---|
| **A (picked)** | Fixed HTML card rendered to PNG/WebP by a script; Codex draws only the illustration in a fixed slot | Same look every time, Arabic always correct; two steps per entry |
| B | Codex makes the whole image | Least work; Arabic and style drift |
| C | HTML card, icon only | Most consistent, free; plainer |

- Card (1080×1080): the homepage look: white-to-`#f3f8f9` base with the soft teal/amber gradient glow and the home hero pattern faint behind; Tallaby logo top-start; kind badge (amber "جديد" / teal "تحسين"); title in Noto Kufi Arabic (Montserrat for English), max 3 lines, auto-shrink; illustration in a fixed rounded square at the bottom-end; `tallaby.com/changelog` and the date at the bottom-start. RTL for Arabic.
- Script: `apps/marketing/scripts/changelog-card.mjs <slug>…` (or `--all`, `--missing`): reads the front matter, fills the HTML template, screenshots with Playwright (same `PLAYWRIGHT_DIR` / `CHROME_PATH` convention as `template-shots.mjs`), writes the ar/en WebP and the ar PNG. No art file → a lucide icon (`icon`) in the slot.
- Illustration: made with the Codex plugin (Codex CLI image generation) from one fixed prompt in `.claude/skills/changelog-entry/art-prompt.md`: flat 3D-ish object illustration of the feature, Tallaby teal (#145163 family) and amber (#fdad28), soft shadow, no text, no people, no logos, transparent or white background, square. Saved to `public/changelog/art/<slug>.png`, then the card script runs.

## SEO / GEO / AEO

- Static generation (`generateStaticParams`), `pageMetadata` with hreflang ar/en, canonical, OG/Twitter with the card image.
- JSON-LD: list page `CollectionPage` + `ItemList` + breadcrumb; entry page `BlogPosting` (headline, description, datePublished, image, author/publisher = Tallaby organization, inLanguage, mainEntityOfPage) + breadcrumb.
- Sitemap: `/changelog` (lastModified = newest entry) and every entry (its date). `llms.txt`: a Changelog line. An RSS feed `/changelog/rss.xml` per locale (`/en/changelog/rss.xml`), linked with `<link rel="alternate">`.
- Semantic HTML: `<ol>` timeline, `<article>`, `<time datetime>`, one `<h1>`; real alt text; first card image `priority`, the rest lazy with `sizes`.
- Footer link "Changelog / ما الجديد" and a link from the blog page.

## The rule (goes into CLAUDE.md as rule 24)

Every change a seller or visitor can see that is live (a new feature, app, page, or a clear improvement) adds a changelog entry in the same change: both Markdown files, the Codex illustration, and the card images, by following `.claude/skills/changelog-entry`. Several small improvements on one day can share one entry. Not for refactors, fixes of our own regressions, internal or admin-only work, or features that are not live.

## Left to the builder

Exact spacing and motion of the timeline, the card's typographic details within the brand tokens, the RSS shape, and test coverage, all following `docs/marketing-site-rules.md`.

## Seed

Six to eight entries for recent live features from `ROADMAP.md` §7 (owner-verified live), so the page launches with real history.
