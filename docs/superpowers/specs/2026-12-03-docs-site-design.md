# docs.tallaby.com — design (ROADMAP.md F-123, owner request 2026-12-03)

**Why:** sellers, their developers and AI assistants (ChatGPT, Claude, Gemini) need public, exact how-to pages. Today `/docs` is a 404 and `docs.tallaby.com` falls through the DNS wildcard to a copy of the home page.

**Goals:** one place for every Tallaby guide and reference, Arabic and English, readable by people and machines. **Not goals:** building the public API (F-17, delayed), a themes marketplace (F-122), a CMS, versions, comments, AI chat. **Failure would be:** a page that describes something a seller can't do today.

## Approach

| Option | Trade-off |
|---|---|
| **Host-routed pages in `apps/marketing` (chosen)** | No new container, image or CI; same tokens, dark mode, i18n and SEO helpers. Content ships with a deploy. |
| New app with a docs framework (Fumadocs, Nextra) | Ready-made search and sidebar, but another server app, a second design and weaker Arabic RTL. |
| Hosted service (Mintlify, GitBook) | Fast, but monthly cost, and the content can't be tested against our code. |

## Routing

- `docs.<root>` is a platform host (already reserved). `DOCS_SUBDOMAIN`, `docsOrigin()`, `isDocsHost()` join `platform-hosts.lib.ts`.
- On the docs host `proxy.ts` rewrites `/<path>` → internal `/en/docs-site/<path>` and `/ar/<path>` → `/ar/docs-site/<path>`; English is the default and unprefixed (owner, 2026-12-03), and `/en/<path>` redirects to it. No session call, no IP-based language redirect. The internal path is a 404 on every other host.
- `www.tallaby.com/docs[/…]` and `/en/docs[/…]` → 308 to the docs host.
- The docs host has its own `/robots.txt`, `/sitemap.xml`, `/llms.txt` (index), `/llms-full.txt` (everything, English), and every page has a Markdown twin at `<page>.md`. tallaby.com's `llms.txt` and footer link to the docs.

## Content

- `apps/marketing/content/docs/<ar|en>/<section>/<slug>.md`, the same files in both languages. URL `/<section>/<slug>`; the docs home is a component.
- Front matter: `title`, `description` (≤ 155 characters), `order` (number), `updated` (YYYY-MM-DD), optional `group` (sidebar sub-heading), optional `keywords` (searches the page comes first for, in the words people type, Arabic and English on both pages), `sources` (repo paths the facts come from, never shown).
- Body: GitHub Markdown, starting at `##` (the title is the `h1`). Callouts `> [!NOTE]`, `> [!TIP]`, `> [!WARNING]`. Internal links are written `/section/slug` without a language; the renderer adds it. Fences carry a language (`liquid`, `html`, `css`, `json`, `bash`, `text`). No raw HTML.
- Each page answers one question: the short answer first, then steps or reference, then what to read next.
- Sections, in order (they follow the dashboard menu): `start`, `products`, `orders` (orders, customers, shipping), `payments` (payment methods, Tallaby Pay, wallet, plans), `design` (themes, editor, design system), `content` (pages, blog, forms, media, SEO), `marketing`, `apps`, `settings` (store and account), `connect`, `developers` (the API), `code`. A section has `live: true | false` in `lib/docs/docs-sections.ts`.
- **`code` starts with `live: false`**: UI Blocks and the Code Editor sit behind `code_blocks` (off, F-119). A section that isn't live is built in `next dev` only: absent from production pages, navigation, search, sitemap and llms files. Switching it on is one word, in the same deploy as the feature.

## Keeping it true

Tests fail when: a page exists in one language only; front matter is missing; an internal link is broken or points from a live section to one that isn't; a Liquid object, field, filter, tag, setting type or store element in `@workspace/store-sections/code-vocabulary` has no mention in the reference; a `liquid` example doesn't parse as a section file; an MCP tool in `apps/backend/src/mcp/tools` is undocumented.

## Full coverage and links from the dashboard (owner, 2026-12-03)

- The docs cover every live dashboard page, settings page, app and theme feature. Guides are short: about 150–400 words, the answer first; a reference can be longer.
- `packages/lib/src/docs/docs-links.ts` maps each dashboard page and app to its docs page (`/section/slug` or `/section/slug#heading`), with `docsUrl(path, locale)`. The dashboard will use it for "Learn more" links. Tests: every live sidebar link, settings page and app has an entry, and every entry exists.
- **Heading ids are the same in both languages:** an Arabic heading takes the id of the English heading in the same position, so one link works in both and is readable.
- **AI-readable:** the whole text is in the first HTML response, with no JavaScript needed; robots.txt allows every crawler, AI ones by name; `.md` twins, `llms.txt`, `llms-full.txt` (English) and `llms-full-ar.txt`; each page names Tallaby and its subject in its first sentence, so a quoted paragraph makes sense alone.

## Public API

There is none (F-17). `connect` documents what works today: AI assistants over MCP (`mcp.tallaby.com`) and the other live ways to move data, and says plainly that a REST API isn't available yet. The API reference is written together with F-17.

## Going live

Deploy `apps/marketing`, add `https://docs.tallaby.com` to the marketing app's domains in Coolify, then a proxied Cloudflare `A docs` record. Owner approval needed for each.
