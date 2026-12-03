# themes.tallaby.com, the theme store — design (ROADMAP.md F-122, owner request 2026-12-03)

**Status:** release 1 approved 2026-12-03: **free themes only, with a good showcase and filters** (§1, §2). Plan: [`docs/superpowers/plans/2026-12-03-theme-store.md`](../plans/2026-12-03-theme-store.md).

**Later, not now (owner, 2026-12-03):** paid themes (§3), Admin (its part in §3) and reviews (§4). The owner will make premium themes with Liquid and add them on top; every niche keeps its free theme. Until then no page mentions a price, "premium" or reviews; "Free" is the only label. §3 and §4 stay as the agreed starting point (try free, pay to publish) and are checked again before they are built, since Liquid themes may be stored differently.

## Why

The owner wants a public theme marketplace, with themes.shopify.com as the main reference, where a seller finds a theme and puts it in their store directly. Today `tallaby.com/templates` shows the themes, but its button only opens sign-up and forgets the theme. Paid themes are also new income.

**Goals**

1. A public, fast, searchable theme store in Arabic and English.
2. From "Use this theme" to the theme in the seller's store in one confirm, for existing and new sellers.
3. Sell our own premium themes: try free, pay to publish.
4. Outside designers can be added later without rebuilding the pages, the purchases or the links.

**Not goals now:** designer accounts, uploads, payouts, theme review, subscriptions to themes, themes included in Pro, discounts and bundles.

**It fails if:** a free theme ever asks for money; a live store goes offline or changes because of an unpaid theme; a seller pays twice for a theme in one store; a page shows an invented rating, sales number or feature.

## Decisions

Owner (2026-12-03):

- Our own themes first, some paid. Outside designers later, on the same site.
- **Try free, pay to publish.**

Proposed to the owner with the approaches, approved together with this document:

- One payment in USD from the store wallet, per theme and store, no expiry.
- All current themes stay free. Only new premium themes are paid.
- No refund after publishing. Admin can refund by hand.
- Reviews only from sellers who published the theme.
- `tallaby.com/templates` redirects to the new site.

## Approaches considered

| When the seller pays | Trade-off |
|---|---|
| **A. Try free, pay to publish (chosen by the owner)** | The seller sees the theme with their own products first. Every publish path needs the check. |
| B. Pay, then apply | Simpler, but sold from the demo only: fewer sales, more refunds. |
| C. Included in Pro | Nothing to buy, but no income per theme and hard to pay designers later. |

| Where the site lives | Trade-off |
|---|---|
| **Host-routed pages in `apps/marketing` (chosen)** | The gallery data, screenshots, cards, filters, i18n and SEO helpers are already there. Same method as docs.tallaby.com (F-123). |
| A new app | Clean split, but another server app, image and CI for pages that share everything with marketing. |
| Pages in the dashboard | One sign-in, but not public and no Google traffic. |

## 1. The site

`themes.<root>` joins `platform-hosts.lib.ts` (`THEMES_SUBDOMAIN`, `themesOrigin()`, `isThemesHost()`), and `apps/marketing/proxy.ts` rewrites to an internal `themes-site` folder exactly as the docs host does: Arabic unprefixed, `/en` for English, a 404 for the internal path on every other host, no session, no redirect by country. Pages are static; the seller's session is never read there.

| Page | What it has, in order |
|---|---|
| `/` | Short headline and search; industries with a theme picture each; **Top themes** (hand-picked list in code); **New**; one row per style; three short points (free, your products stay, change it any time); start-your-store button |
| `/themes` | All themes with filters, sort and numbered pages (24 a page). The filter state is in the URL |
| `/themes/<key>` | Name, "By Tallaby", Free, **Use this theme** and **View demo**; large desktop and phone screenshots; about; what it has; colours; pages included; similar themes |
| `/collections/<id>` | `new`, one per industry and one per style: indexable landing pages with their own title and text |

- **Filters:** industry, trade (niche), style (the existing six `style` values), main colour, features, and a text search over names, trades and descriptions in both languages. Options in one group add up (any of them), groups narrow each other (all of them). Every option shows how many themes it would give with the other groups applied; an option with none is disabled, and a group with one option is hidden. **Sort:** featured, newest, name.
- **Left out because they separate nothing** (measured on the 84 themes): light or dark look (83 are light) and catalog size (63 show 8 products).
- **Features** are computed, never typed by hand, and from what the seller really gets: `templateEssentials`, not the full demo, because "Use" leaves out the demo's own copy sections. Today: image slider (11 themes), video (11), moving announcement bar (4), categories in the header (7), newsletter in the footer (22), countdown (2), shop the look (1). What every theme has (Arabic and English, phone layout, product reviews, wishlist, contact form) is listed on the theme page, not as a filter.
- **Colour** is the family of the theme's main colour, computed from its design system.
- **No style picker at launch.** The reference sells one theme in several styles; ours have at most one niche edition each, so there is nothing to pick. The screenshots, the demo and the "Use this theme" link all use the edition the screenshots show. Real style variants (colours and fonts) are a later feature.
- **Demo** opens the existing full preview on `preview.<root>` in a new tab.
- **Look:** Tallaby's own marketing design, dark mode included. Structure is taken from the reference, never its text, images or layout details. Copy follows the `content-writer` skill; the Arabic word is **ثيم / ثيمات**, as in the dashboard.
- **SEO:** own robots, sitemap, canonical and `hreflang`, breadcrumb data. Filtered URLs are `noindex, follow`.
- **Old address:** `tallaby.com/templates`, `/templates/<key>` and their `/en` forms go to the new pages with a 308, keeping `edition`, `niche` and `category`. Menu, footer, home and industry links point to the new host. `template-preview` and `/template-previews/*` don't move. The `apps/ecommerce` copy of the gallery is not touched.

## 2. "Use this theme"

1. The button is a plain link: `dashboard.<root>/themes/use?theme=<key>&edition=<niche>`. The site holds no seller data and makes no change itself.
2. Not signed in → the normal login with `next`. The sign-up link keeps it: `afterSignupPath` accepts this one path shape, with the key and edition checked by pattern, never a free redirect.
3. `/themes/use` (dashboard) shows the theme, its price, what will change and what is kept, and the seller's active stores. One store is chosen already; several need a choice. A brand-new seller sees their new store chosen already.
4. **Add to my store** is a server action (never a GET). It checks the session and the store's owner, then calls the existing `applyTemplate` path, so content is kept, only drafts change, and "Undo" works as today. Then it opens the editor.
5. A free theme on a never-published store follows today's rule: it goes live by itself once the store has a published product. A paid theme doesn't until it is bought (§3).

An unknown or removed theme shows "This theme is no longer available" with a link to all themes. A read-only store can't be chosen.

## 3. Paid themes

### Price

`TemplateDefinition` gets `price?: { usdCents: number }` (missing = free) and `designer?: { id, name, url? }` (missing = Tallaby). Prices live in code with the theme, so a price change ships with a deploy. Every `isPremium: false` hard-coded today reads from it.

A purchase covers every later version of the same theme. A paid theme's key is never reused or deleted; `soldOut: true` takes it off the site and the galleries, while stores that have it keep it.

### Premium themes and niches (needs the owner's yes, §9)

Today every niche has exactly one theme, and a theme without a niche is hidden. **Every niche keeps its one free theme; premium themes are an extra choice on top.** A premium theme names the industry and niches it suits, is never hidden by the one-theme rule, and never becomes a niche's default. The catalog tests count free themes and premium themes separately.

### Data (one additive migration)

`theme_purchases`, server-only (RLS on, no policies):

| Column | Notes |
|---|---|
| `id` | uuid, also the wallet entry's `reference_id` |
| `seller_id`, `store_id` | seller CASCADE; store SET NULL, so the money record outlives a deleted store |
| `theme_key`, `theme_version` | |
| `price_usd_cents` | what was paid; 0 for an Admin gift |
| `source` | `purchase` or `gift` |
| `designer_id` | `tallaby` now; what payouts will group by later |
| `created_by`, `created_at`, `refunded_at`, `refunded_by` | |

Unique on `(store_id, theme_key)` where `refunded_at IS NULL`: one theme can't be bought twice for one store.

The same migration reserves `themes` and `theme` in `is_reserved_subdomain()` from its live definition. It aborts before any change if a seller, store or subdomain redirect already uses one of them. `RESERVED_SUBDOMAINS` gets both names. The migration number is the next free one when it is written.

### The right to publish

`canPublishTheme(tx, store)` in `packages/lib/src/themes/`:

1. The theme of the drafts (`stores.template_key`) has no price, or is no longer in the catalog → yes, with no query.
2. There is a purchase for this store and theme that isn't refunded → yes.
3. This store already published this theme, and it has no refunded purchase → yes. So putting a price on a free theme never touches a store that already uses it.
4. Otherwise → no.

It runs **inside `publishStoreSite`, under the store's row lock, with no option to switch it off**: the editor's Publish, the "Website live" switch, the AI Store Builder, the automatic first publish, AI agents (MCP) and Admin all go through that function. It returns the new error `theme_not_paid` with the theme's key and price. The automatic publish treats it as a normal reason to wait.

**The live site is never touched by this check.** It serves its published revision; only a new publish is refused.

**"Website live" off, then on, while trying:** switching on publishes the drafts today, which would be refused and leave the store offline. In that case only, switching on puts the last published revision back live as it was, and the drafts stay. Every other rule for going live still applies.

### Buying

- **When:** pressing Publish with an unpaid theme opens "Publish with <theme>": price, wallet balance, "one payment for this store", no refund after publishing. Two buttons: **Pay $X and publish**, and the way back: a store that was ever published gets **Go back to my live design** (restores the last published version into the drafts, with a warning that changes since then are lost); a new store gets **Choose a free theme** (the gallery, free only). The gallery's "Undo" stays as it is; it isn't used here because it goes back one theme only, which may be another unpaid one.
- **How:** one database transaction inserts the purchase, posts `service_charge` through `postStoreWalletEntry` (`reference_type = 'theme'`, reference = the purchase id, USD, `enforceNegativeLimit: true`) and publishes. If anything fails (no product yet, invalid page, billing offline), all of it rolls back, so nobody pays without going live.
- The price the seller saw is sent along and compared with the catalog's; if it changed, the dialog shows the new price and nothing is charged. A double click or a replay finds the unique purchase and only publishes.
- **Not enough balance:** the dialog says how much is missing and opens the top-up, then returns to the same store. Nothing is reserved.
- All of it is behind one server action that takes `storeId` explicitly and checks it against the session's seller (rule 5).

### Trying

- While an unpaid theme is in the drafts, the editor and Website › Overview show one line: "You're trying <theme>. Pay $X when you publish."
- The preview on the store's own address works as today.
- **Restoring an old version** must also restore which theme it was: `restoreRevisionToDraft` sets `stores.template_key` from the revision. Without this, a seller who goes back to their free design would still be asked to pay.

### Where paid themes appear

- The dashboard's theme gallery shows the price and "Try free" instead of "Use".
- The AI Store Builder and AI agents never pick a paid theme.
- Admin can apply one, but publishing needs a purchase or a gift.

### Refunds and Admin

Admin › Themes: purchases with seller, store, theme, price and date; totals per theme; **Refund** (a positive `adjustment` through `postStoreWalletEntry`, since the wallet's `refund` type only takes money out, with its own idempotent reference; sets `refunded_at`) and **Gift a theme** to a store. Both need a reason and are in the audit log. After a refund the live site stays as it is, and the next publish needs a purchase or another theme.

### Known limit

Sections of an unpaid theme that a seller saves as blocks, or pages it added that stay after switching to a free theme, can still be published. The check follows the theme, not each section. Tracking every section would be costly and would break editing; we accept it and look again before outside designers join.

## 4. Reviews

- `theme_reviews`, server-only: seller, store, theme, rating 1–5, text up to 1,000 characters, optional reply from Tallaby, status `pending | published | hidden`. One per seller and theme; it can be edited, and an edit goes back to `pending`.
- Only a seller with a store that **published** that theme can write one. Admin doesn't publish reviews from our own or test stores; there is no such mark on stores, so this is checked by the person who approves.
- The form is in the dashboard's theme gallery, on the current theme. It says that the store's name will be shown.
- Admin publishes or hides. Reviews are never written by us, and the text is shown as plain text.
- The average appears from 3 published reviews; before that the page shows the reviews without a score. No reviews → no section.

## 5. Ready for outside designers (later, not built now)

What is prepared: `designer` on the theme, `designer_id` on each purchase, designer name on cards and pages, `/designers/<id>` kept free, one purchase table for every seller of themes. What phase 3 still needs its own design for: accounts, uploads, where uploaded themes are stored (the catalog is code-only today), technical and quality review, revenue share and payouts, support duties and terms.

## 6. Errors and safety

- Theme keys, editions and store ids from the URL are checked by pattern, then against the catalog and the session. Prices come only from the server's catalog.
- Money is integer cents in code and posted only by `postStoreWalletEntry` (rule 7).
- Purchases and publish rights are never cached. The public catalog is cached per deploy; published reviews are cached with a tag and cleared when Admin changes one.
- If reviews can't be read, the theme page shows without them.
- The code tolerates the missing migration until it is applied: free themes work everywhere, and a paid theme can't be bought or published.

## 7. Work order

| Task | What | Needs |
|---|---|---|
| F-122d–g are **later** (see Status) | | |
| F-122a | Reserve `themes` and `theme`; host and routing in `apps/marketing` | F-123a committed (same files) |
| F-122b | Site: home, list, filters, theme page, collections, SEO, redirects | a |
| F-122c | "Use this theme": dashboard page, login and sign-up carry the theme | — |
| F-122d | Price and designer on themes, purchases table, publish check, pay-and-publish, trying notes, gallery prices | — |
| F-122e | Admin: purchases, refund, gift | d |
| F-122f | Reviews | b, d |
| F-122g | The first premium themes, each through the `store-templates` skill with the owner's approval of its look | d |
| F-122h | Go live: migration on production, deploy, Coolify domain, Cloudflare record, Search Console (owner approval for each) | a–c at least |

Release 1 is a, b, c and h.

## 8. Tests

- **Publish check:** free, paid unpaid, paid, gifted, refunded, published before the price existed, removed theme; each publish path returns `theme_not_paid` and leaves the live revision unchanged.
- **Buying:** rolls back when the publish fails; double submit charges once; short balance; changed price; another seller's store is refused; the same theme in a second store is a second purchase; refund twice credits once.
- **Restore and undo** put the right theme key back. Off and on while trying returns the same live revision. Going back works after trying two paid themes in a row, and for a new store.
- **Links:** only valid `/themes/use` paths survive login and sign-up; a GET never applies a theme.
- **Catalog:** computed features match the theme's sections; all 84 current themes have no price; the AI builder's shortlist has no paid theme.
- **Site:** every theme page renders in both languages; old addresses redirect with their parameters; same message keys in Arabic and English; phone, tablet and desktop checked in a browser, light and dark.
- **By hand before launch:** on one real store, use a free theme from the site; try, pay and publish a paid one; undo; refund.
- The public docs (F-123) get a page for choosing a theme and one for paid themes, in the same change as the feature.

## 9. Answered by the owner (2026-12-03)

No paid themes for now, so no price and no premium themes at launch. Later ones are added on top of the free ones (3: yes). The questions as they were asked:

1. **Price of premium themes.** Suggested: $29 for each, the same as one month of Pro.
2. **How many premium themes at launch, and for which industries.** Suggested: three, for fashion, beauty and electronics.
3. **Premium themes on top of the one-theme-per-niche rule** (§3). Suggested: yes; every niche keeps its free theme.

Only 3 blocks work (F-122d).
