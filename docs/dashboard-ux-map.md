# Seller dashboard: pages map and UX recommendations

**Status:** analysis written 2026-12-13 against `main` at `86ee00f7`. Bugs B1–B8 (§5.1) and the products category filter were fixed the same day (`da5e0322`, `db26a5f4`, `3349da18`; ROADMAP.md §7). B6's low-stock link still needs a migration that adds `storeId` to the notification. Everything in §6 beyond the P0 bug fixes waits for the owner's decisions (§7).
**Scope:** `apps/dashboard` (dashboard.tallaby.com), the seller's view only.
**Next step:** the owner picks recommendations, each becomes a ROADMAP.md feature (rule 19), and then the work is done one task at a time.

Paths are relative to `apps/dashboard/` unless they start with `packages/`.

---

## 1. Summary

The dashboard has **101 `page.tsx` routes**. About **70 are real pages** and **31 are redirects, aliases or 404 stubs** kept for old links. Features are complete. The problems are in **how a seller finds them and how they move between them**:

1. **Two navigation models are mixed.** Some pages live under `/stores/<id>/…` (products, website, settings, apps, shipping settings). Others have account-level URLs but show only the *selected* store (orders, coupons, marketing, reviews, customers). The seller can't tell which is which, and the sidebar mixes both in every group.
2. **One thing has many names.** For example, the same design page is called "Design system", «الهوية والتصميم», «نظام التصميم» and «هوية المتجر» in four places (§5.2).
3. **The same page is reachable from many places.** Domain alone is in the sidebar, the settings menu, the website hub, a setup step and an App Center tile. Meanwhile, useful pages have **no menu entry at all**: Account statements `/financial`, Reports `/reports`, Store views `/stores/<id>/analytics` and New order `/orders/new`.
4. **Search is weak.** The command palette has no visible button on desktop (Ctrl/⌘K only), and it leaves out almost every store page. Searching "shipping", "domain", "payment" or "settings" finds nothing.
5. **First-run guidance contradicts itself.** The two setup guides don't agree on the first step. The theme step is already ticked at signup. The trial countdown almost never shows on the home page. Shipping is not a setup step.
6. **There are real bugs in the flow.** Opening an account-level page from the App Center of store B while store A is selected shows A's data. The "All stores" filters do nothing. Some links in the settings menu, bell and checklist land on redirects.

---

## 2. How navigation works today

| Surface | File | Notes |
|---|---|---|
| Sidebar | `components/dashboard/sidebar.config.ts:78-250`, `Sidebar.tsx` | 3 section headings (Selling, Store, Account), 10 groups, ~50 items. Group labels only open the group; one group is open at a time. |
| Store switcher | `components/dashboard/store-switcher.client.tsx` | Sets the `tallaby_store` httpOnly cookie. On `/stores/<old>/x` it opens `/stores/<new>/x`; anywhere else the URL stays the same and the page refreshes. It also holds **Log out** (there is no profile menu). |
| Selected store resolution | `lib/stores/current-store.server.ts:23-35` | Cookie store, else primary, else first, else `/stores`. |
| Store-less links | `lib/navigation/storeless-routes.lib.ts`, `storeless-redirect.server.ts` | `/settings/x`, `/apps/…`, `/website/…`, `/tracking/…`, `/catalog/…`, `/earnings/…`, `/analytics/…`, `/products/…` → `/stores/<selected>/…`. |
| Header | `components/layout/dashboard-header.client.tsx` | Hamburger (≤1020px), "Next step" button, bell, install app, language, theme. No page title, no breadcrumb, no search button (commented out at 84-100), no balance chip, no profile menu. |
| Command palette | `components/layout/dashboard-routes.lib.ts:290-301`, `command-palette-body.client.tsx` | Ctrl/⌘K, or the mobile Search tab. Finds orders by number and products by name/SKU, plus non-store pages and the Products pages. `resolveDashboardRoute` is dead code. |
| Mobile | `components/layout/bottom-nav.client.tsx`, `bottom-nav.lib.ts` | 4 tabs: Home, Products, Orders, then Mate or Search. Everything else is in the hamburger drawer (same list as the sidebar). |
| Store settings menu | `app/[locale]/(main)/stores/[storeId]/settings/store-settings-tabs.client.tsx:66-101` | Store / Selling / Account groups. Five items open **outside** the settings frame (Domain, Shipping, App Center, Plan, Delete account), so the menu disappears. |
| App Center | `stores/[storeId]/apps`, `packages/apps/src/manifests` (59) | 24 apps with their own settings, 20 "feature page" tiles that open an existing page, 8 coming soon. Shipping and payment apps are hidden from the list (`app-center.lib.ts:175-180`). |
| Home | `app/[locale]/(main)/(home)/page.tsx` | Setup ring and cards, then every metric block (empty for a new seller). |
| Tallaby Mate | `components/mate/*` | Floating launcher (Ctrl/⌘I) when `mate_enabled` is on. Uses `DOCS_LINKS`. |
| Docs links | `packages/lib/src/docs/docs-links.ts` | Covers every page, but on-page "Learn more" links show only in 2 app settings screens. Mostly used by Mate. |

---

## 3. Pages map

`S` = store id in the URL. `A` = account-level. `A(sel)` = account URL that shows the selected store's data.

### 3.1 Sidebar tree as configured today

```
Dashboard                         /                                   A
── Selling ──
Products ▸ All products           /stores/[id]/products               S
           Categories             /stores/[id]/products/categories    S
           Brands                 /stores/[id]/products/brands        S
           Inventory              /stores/[id]/products/inventory     S
           Reviews & Q&A          /reviews                            A(sel)
Orders   ▸ All orders             /orders                             A(sel)  [badge = all order items ever]
           Not completed          /orders/missed                      A(sel)
           Pending carts          /orders/pending-carts               A(sel)
           Customers              /orders/customers                   A(sel)
Shipping & delivery ▸ Delivery tracking   /orders/delivery            A(sel)
                      Your own riders     /orders/riders              A(sel)  (self-delivery only)
                      Shipping settings   /stores/[id]/shipping       S
                      Fulfillment setup   /settings/fulfillment       (off: TALLABY_SERVICES_ENABLED=false)
Wallet   ▸ Balance & top-ups      /wallet                             A
           Tallaby Pay earnings   /stores/[id]/earnings               S (Tallaby Pay only)
           Transactions           /wallet/transactions                A
── Store ──
Store design ▸ Overview           /stores/[id]/website                S
               Themes             …/website/templates                 S
               Edit store design  /stores/[id]/editor                 S (full screen, no sidebar)
               Design system      …/website/design                    S
               Header & footer    …/website/pages                     S
               Domain             …/website/domain                    S
               SEO                …/website/seo                       S
               Connect social     …/website/social                    S
               Forms              …/website/forms                     S  [badge counts ALL stores]
               Media library      …/website/media                     S
Blog     ▸ Manage posts           …/website/blog                      S
           Blog categories        …/website/blog/categories           S
Tracking tools ▸ Pixels           /stores/[id]/tracking/pixels        S
                 Google Analytics …/tracking/google-analytics         S
                 Search Console   …/tracking/search-console           S
Marketing tools ▸ Coupons         /coupons                            A(sel)
                  Automatic discounts /marketing/discounts            A(sel)
                  Newsletter subscribers /marketing/subscribers       A(sel)
                  Email campaigns /marketing/emails                   A(sel)
                  Shareable catalog /marketing/catalog                A(sel)
                  Downsell        /stores/[id]/apps/downsell          S
                  Cross-selling   /stores/[id]/apps/cross-sell        S
                  Sales pop-up    /stores/[id]/apps/sales-popup       S
                  Free shipping & min order /stores/[id]/shipping#free-shipping  S
App Center                        /stores/[id]/apps                   S
── Account ──
Account & help ▸ Plan & usage     /settings/plan                      A
                 Help & Support   /help                               A
Affiliate program                 /earn                               A
Suggest a feature                 /roadmap                            (leaves the dashboard frame)
Settings                          /stores/[id]/settings               S  (store settings under "Account")
```

### 3.2 Real pages not in the sidebar

| Page | How a seller reaches it |
|---|---|
| `/financial` Account statements | Home sales KPI and sales chart only |
| `/reports` Reports & analytics | Command palette only |
| `/stores/[id]/analytics` Store views (GA) | Home KPIs, traffic sources, journey card |
| `/orders/new` New manual order | Button in the Orders header only |
| `/marketing` Advertise products | **No link: true orphan** (sidebar entry commented out, hidden from the palette) |
| `/orders/scan` Scan returns | `notFound()`. The feature is hidden but the code remains |
| `/stores` My stores | Store switcher › Manage my stores |
| `/settings/account/delete` | Store settings menu |
| `/ai-builder` AI store builder | `/stores` page only (plus tallaby.com). Not in setup |
| `/stores/[id]/settings/*` (general, contact, policies, app, payments, checkout, protection, souq, notifications, trash) | Store settings menu only. None are in the palette |

### 3.3 Redirects, aliases and stubs (31)

| From | To |
|---|---|
| `/analytics/…` `/apps/…` `/catalog/…` `/earnings/…` `/tracking/…` `/website/…` | `/stores/<selected>/<same path>` (allowlist `TOP_LEVEL_STORE_SECTIONS`, else 404) |
| `/settings`, `/settings/[...storePath]` | `/stores/<selected>/settings[/page]` |
| `/products/[[...path]]` | selected store's products (no store: account list or `/stores`) |
| `/stores/[uuid]` | **404**: a store has no landing page |
| `/welcome`, `/stores/[id]/welcome` | `/` |
| `/shipping` | 308 → `/orders/delivery` (while `/stores/[id]/shipping` is the *settings*) |
| `/financial/top-up` | `/wallet/top-up` or `/wallet` |
| `/stores/[id]/catalog` | `settings#catalog-mode` (so `/catalog` makes two hops) |
| `products/categories-brands`, `products/trash` | `products/categories`, `settings/trash` |
| `settings/sales-popup` | `apps/sales-popup/settings` |
| `website/domain/seo`, `website/domain/sitemap`, `website/forms/submissions` | `website/seo`, `apps/google-search-console/settings`, `website/forms#submissions` |
| `/settings/fulfillment` | 404 while `TALLABY_SERVICES_ENABLED = false` |

### 3.4 Gating patterns

- **Orders lock (not activated):** `/orders`, `/orders/*`, `/financial` and `/reports` are replaced by the top-up notice. An offline store turns the home page into one card.
- **Store builder rollout** (`STORE_BUILDER_SELLER_IDS`): website pages, editor and `/themes/use` return 404 outside the rollout.
- **Read-only stores:** `store.status !== "active"`.
- **Plan / app installs:** **no route** is blocked by plan or by `store_app_installs`. Install state only drives App Center badges. `website/domain` has no Pro check.

---

## 4. Seller journey

### 4.1 Signup → first sale

| Step | What happens | Friction |
|---|---|---|
| Signup 1/2 | Google, or email + password (+ confirm) | Google does an extra hop: callback → `/` → SellerGate → `/signup` |
| Signup 2/2 | Brand name, address, phone, industry, store language | 5 questions before the seller sees anything. **The 3-day trial is never mentioned**, yet its clock starts here |
| Created | Seller, primary store, **Tallaby Classic installed**, pages and forms | The theme counts as "chosen" at once |
| Lands on | `/?welcome=1&signup=…` | The query stays in the address bar |
| Home | Setup ring (starts at 1/4) and cards: **Get the app** (non-iOS), product, theme ✓, identity, domain (opt.), SEO (opt.), wallet. Then **every empty metric block** | See §4.2 |
| First product | Setup card → `add?method=ai`; empty product list → `add` (manual form) | Two entry points open different modes. The AI quota (5/month before activation) can pop "Activate your store" in the middle of the first product |
| Goes live | Chosen template + first active product → auto-publish, then the "Your store is live!" pop-up | The rule is explained only on Website › Overview and `/themes/use`. The Help FAQ says "Products go live right away" (wrong before the first publish). The pop-up doesn't point to the remaining steps |
| Shipping | Not a setup step | A store can go live and take orders with no delivery setup |
| Trial end | Every store goes offline until a top-up | The home countdown waits for `isSetupDone`, which needs the wallet step. So in practice only `/wallet` and emails warn the seller |

### 4.2 Verified first-run contradictions

- **Two guides disagree.** On a computer or Android phone, the home's first step is "Get the Tallaby app": `buildHomeSteps` puts the non-optional app card first and `nextHomeStep` picks it (`app/[locale]/(main)/_components/setup-checklist.lib.ts:95-143`). The header "Next step" skips the app card and points at the product (`setup-next-step.lib.ts:22-26`). On desktop, "Get it on Google Play" is the first step.
- **The trial countdown is gated on setup.** `OrdersLockedNotice storeReady={… isSetupDone(…)}` (`(home)/page.tsx:105-108`). This was an owner decision (2026-11-18: "sellers left on seeing it too early"), but the result is that a seller can reach the offline state without seeing a countdown on the home page.
- **The doc comment is stale.** `setup-home.data.tsx:17-22` says a new seller sees "just these six steps, no metrics". Since 2026-12-06 every metric block renders under them, empty.

### 4.3 Daily loops

| Task | Clicks today (desktop, from Home) | Notes |
|---|---|---|
| See new orders | 2 (Orders › All orders); mobile 1 | No "new / to handle" filter link. The badge isn't a to-do count |
| Add product | 3 (Products › All › Add); mobile 2; setup card 1 | Import by URL can't be reached (`IMPORT_VISIBLE = false`, no link to `?method=url`). File import is hidden in the Import/Export menu |
| New manual order | 3 (Orders › All › Create) | Not in the sidebar, home or palette quick actions |
| Change a delivery price | 3+ | Not in the palette. "Shipping & delivery" means tracking in one place and settings in another |
| Connect domain | 2-3 | Five entry points |
| Top up wallet | 3; notices 1 | After paying, only "Back to wallet". No way back to where the seller came from |
| Create coupon | 3 | – |
| Change store phone | 1 + scroll (General › Contact) | "Business & contact" holds a *different* phone (account support). Both sections use `id="contact"` |

### 4.4 Empty states

| Page | Has a next action? |
|---|---|
| Products | Yes, "Add new", but it opens the manual form (the home opens AI) |
| Orders | Yes, a first-orders growth guide. It shares the store link even when the store isn't live |
| Coupons | Yes |
| Customers, Missed orders, Pending carts | **No**, text only |
| Store views (analytics) | **No button**, text only |
| Home metrics | All-zero blocks, no guidance |

### 4.5 Overlays

On the first home load, a brand-new seller gets **the native "Allow notifications" prompt at once**, plus the Mate launcher. Later pop-ups (AI points, store live, negative wallet) are not queued together. Only "heard about us" waits its turn, despite the "one pop-up at a time" comment in `shell.data.tsx:130`.

### 4.6 Multi-store

- Create store (`/stores?create=1`) asks industry and niche first, then name. Signup asks the name first and also asks language; the dialog has no language choice.
- Switching on account-level pages keeps the URL and silently changes the data. Nothing on `/orders` or `/coupons` says *which store* is shown.
- The wallet setup step shows per store but is really account-wide.
- F-87g / F-87i (wallet split, switcher scope, banners, empty states) are still planned in ROADMAP.md.

---

## 5. Problems by type

### 5.1 Bugs (fix regardless of redesign)

| # | Problem | Evidence |
|---|---|---|
| B1 | An App Center feature tile opens an account-level page (`/orders/missed?store=`, `/coupons`, `/reviews`, `/orders/customers`, `/marketing/*`). The page ignores `?store=` and shows the **cookie store**. Opening it from store B while A is selected shows A's data | `apps/_settings/feature-page/feature-page.lib.ts:9-30`, `lib/stores/current-store.server.ts` |
| B2 | Missed orders shows an "All stores" chip, but its data is already limited to the selected store | `orders/missed/missed-orders.client.tsx:61-66`, `missed-orders.data.tsx:28-30` |
| B3 | The home offers "all stores" in `ChannelSelect`, but `/orders` ignores `?channel=`. Links from home cards with `?channel=` lose the filter | `orders/vendor-orders.data.tsx:50-54`, `(home)/page.tsx:129` |
| B4 | The Orders badge is amber like a to-do count but counts **all order items ever** in the store | `components/dashboard/sidebar-counts.server.ts:40-45` |
| B5 | The Forms badge counts new submissions across **all stores**, while every other badge is per store | `sidebar-counts.server.ts:62-64` |
| B6 | Links land on redirects: settings menu Sales pop-up (`tabs:83`), checklist "Edit policies" → `/settings/policies`, low-stock bell → `/products/inventory`, bell gear → `/settings/notifications` (falls back to General without VAPID) | navigation report |
| B7 | Help FAQ "Products go live on your store right away" is false before the first publish | `messages/*.json` `help.faqs.addProduct.answer` |
| B8 | The palette lists "Your own riders" even when the sidebar hides it | `dashboard-routes.lib.ts` |

### 5.2 Naming (one name per thing)

| Thing | Names in use today | Suggested single name (EN / AR) |
|---|---|---|
| `/website/design` | Design system · «الهوية والتصميم» · «نظام التصميم» · Store identity «هوية المتجر» | **Brand & style / الهوية والألوان**, used everywhere |
| `/wallet` | Wallet · Balance & top-ups · Store wallet | **Wallet / المحفظة** |
| `/wallet/transactions` | Transactions · Wallet activity | **Wallet activity / حركة المحفظة** |
| `/website/social` | Connect social media · Social media · «وسائل التواصل» | **Social links / روابط التواصل** |
| `/reviews` | Reviews & Q&A · Reviews · Reviews and questions | **Reviews & questions / التقييمات والأسئلة** |
| `/orders/missed` | Not completed · Missed orders | **Not completed / طلبات لم تكتمل** (rename the app too) |
| Shipping | "Shipping & delivery" (group) · "Shipping & delivery" (settings item → *settings*) · Shipping settings · Delivery tracking · orphan key "Shipping & Logistics" | **Delivery prices / أسعار الشحن** (settings) and **Delivery tracking / متابعة التوصيل** (operations) |
| Home | Dashboard · Home | **Home / الرئيسية** |
| `/stores` | My stores · Manage my stores · Your stores | **My stores / متاجري** |
| Settings | Settings · Store settings | **Store settings / إعدادات المتجر** |
| Store phone | General › Contact (store phone) vs Business & contact (support phone) | Merge, or name them "Phone shown on your store" vs "Phone Tallaby uses to reach you" |

### 5.3 Structure

- Account-level and store-level pages are mixed in every group (Selling holds the account Wallet; "Settings" for the store sits under "Account").
- A store has no landing page (`/stores/<uuid>` is a 404).
- Marketing tools mixes pages, apps and an anchor inside shipping settings.
- Tracking tools duplicates the App Center pixel and Google apps (same components, two URLs).
- Payment gateways are in Store settings › Payments *and* hidden app pages. Shipping carriers are in Shipping settings *and* hidden app pages.
- `/roadmap` leaves the dashboard frame. The only way back is the logo.
- Insight pages (`/financial`, `/reports`, store views) have no home in the menu.

---

## 6. Recommendations

Ordered by value for effort. **P0** = small, fixes bugs or confusion, no redesign. **P1** = medium, changes navigation. **P2** = larger, needs owner decisions.

### P0: quick fixes (one task each, no new pages)

1. **Fix store targeting for App Center tiles (B1, B2, B3).** Recommended: when an account-level page is opened with `?store=<id>` of one of the seller's stores, switch the selected store first (same server action as the switcher), then render. Remove the dead "All stores" chip. Make `/orders` honour `?channel=`, or stop the home from offering "all stores". This follows rule 5: the store comes from the server, and the client id is only a hint that is checked against the session seller.
2. **Make badges mean "to do"** (B4, B5). Orders = orders waiting for action (new / to confirm), Delivery = active shipments (already right), Forms = this store only. Remove counts that aren't actions (Products, Coupons, Reviews totals), or show them grey only on hover.
3. **Point every link at its final URL** (B6): settings menu Sales pop-up, checklist policies, low-stock notification href with the storeId, bell gear.
4. **One "next step" rule.** Either the header also shows the app card, or (recommended) the app card stops being the first required step on desktop: show it only on Android, or after the product step. Fix the stale `setup-home.data.tsx` comment.
5. **Copy fixes:** Help FAQ "go live" answer (B7); add the live rule ("Your store opens when it has a published product") to the product step card and the add-product success. The `tasks.template` string already exists.
6. **Show a "Search" button in the desktop header** and **add every page to the palette**: store settings pages, shipping, payments, domain, SEO, pixels and App Center, filled with the selected store (`fillStoreHref` already exists). Add quick actions: New order, Top up, Create coupon, Change delivery prices. Remove "Your own riders" when hidden (B8).
7. **Unify names** per §5.2. This is a strings-only change in `ar.json`/`en.json`, plus docs pages (rule 22) and `docs-links.ts`.
8. **Empty states with one action each:** Customers → "Share your store link"; Missed orders / Pending carts → "Turn on WhatsApp confirm" or "Add a coupon"; Store views → "Connect Google Analytics".
9. **Push prompt:** ask for notification permission after the first order or from a card ("Get a sound for every new order"), not on first load.
10. **Delete the true orphans and dead code** after an owner check: `/marketing` (Advertise), `resolveDashboardRoute`, the `/api/setup-prompts` route, the `nav.shipping` key. Keep the legacy redirects, since they protect old links and emails.

### P1: navigation restructure

**11. A task-based sidebar with a clear store/account split.** Proposed tree (no pages added; only moved and renamed):

```
[Store switcher: logo · name · Live/Offline · Visit]
Home
Orders            ▸ All orders · Not completed · Pending carts · Customers · Delivery tracking · Your riders
Products          ▸ All products · Categories · Brands · Inventory · Reviews & questions
Marketing         ▸ Coupons · Automatic discounts · Offers (cross-sell, downsell, quantity, bundles) · Sales pop-up
                    · Email campaigns · Subscribers · Shareable catalog
Store design      ▸ Overview · Edit design · Themes · Brand & style · Header & footer · Media · Blog · Forms
Insights (new)    ▸ Reports · Store views · Account statements          ← surfaces 3 hidden pages
App Center
Store settings    ▸ (opens the settings hub, which holds General, Contact, Policies, Payments,
                    Checkout, Delivery prices, Domain, SEO, Social links, Tracking & pixels,
                    Order protection, Souq, Store app, Trash)
─────────────
Account (bottom, separate block): Wallet [balance] · Plan & usage · Affiliate · Help · Suggest a feature · Log out
```

- **Why:** the store block holds everything about *this* store, and the account block holds money, plan and help. Shipping prices, domain, SEO, social links and pixels become settings (set once), not daily menu items. Delivery tracking joins Orders, since it is daily work on orders.
- **Effect:** about 50 sidebar items drop to about 35. Tracking tools, Blog and Wallet stop being groups. The "Shipping & delivery" name clash goes away.
- **Old links keep working:** every move is a menu change only, and URLs don't move. `docs-links.ts` and its tests stay valid. The docs pages that describe menu paths are updated in the same change (rule 22).

12. **A store landing page at `/stores/<id>`** that redirects to Home with that store selected. This also gives emails and Mate a stable store link.
13. **"Showing: <store name>" chip on account-level pages** (Orders, Coupons, Marketing, Reviews, Customers), with a quick switch. This removes the silent data change on switch.
14. **Store settings hub as one frame.** Settings items that open outside the frame (Domain, Delivery prices, App Center, Plan) either render inside the settings layout or are clearly marked as leaving it. Remove account items from the store settings menu (Plan, Delete account), since they live in the Account block.
15. **One home for each integration.** Pixels, Google Analytics and Search Console live in the App Center (their components are already shared). Store settings › "Tracking & pixels" is a short list that links to those apps. The Tracking tools group goes.
16. **Mobile:** add a 5th tab, **More**, that opens a short grid (Marketing, Store design, Apps, Settings, Wallet, Help) instead of the full drawer. Make `/orders/delivery` and `/reviews` light up their tab.
17. **`/roadmap` inside the dashboard frame**, or open it in a new tab.

### P2: first-run and flow redesign (needs owner decisions)

18. **The setup guide is one ordered path, and it includes delivery.**
    1. Add your first product (AI)
    2. Set delivery prices (default template button) ← new
    3. Check your store design (theme already picked: "Classic is ready; change it if you want")
    4. Brand & style
    5. Top up to stay online, with the deadline in the card ("2 days left")

    The theme step says plainly that a theme is already set, rather than starting pre-ticked with no explanation.
19. **Trial visibility.** Revisit the 2026-11-18 decision. Suggestion: keep the large notice gated, but show a small, calm days-left line in the wallet setup card and the sidebar Wallet item from day 1, so no seller goes offline without seeing it in the dashboard.
20. **Home for a new seller:** hide the empty metric blocks until the first order (or show one "Your numbers appear after your first order" card), as F-86 first intended. This reverses the owner's 2026-12-06 change, so it is the owner's call.
21. **After-success next actions everywhere:** product published → "Add another / Share your store / Set delivery prices"; top-up done → back to the page that sent the seller; store live → the remaining setup steps.
22. **Signup step 2:** ask only name and phone; derive the address from the name (it already is); move industry and language to the first product or AI step, or default them. Mention the trial in one line.
23. **Restore an add-product chooser:** AI · From a link · From a file · Manual, in one place. Today URL import can't be reached and file import is hidden in a menu.
24. **On-page help:** a small "?" in each page header that opens its `DOCS_LINKS` page or Mate (the data already exists; only 2 screens render it). This is also where F-97's «شاهد الشرح» button should go.

---

## 7. Decisions the owner needs to make

| # | Decision | Recommended |
|---|---|---|
| D1 | Adopt the P1 sidebar tree (§6 #11)? | Yes, in one change, with the docs pages updated |
| D2 | Delivery tracking under Orders, delivery prices under Store settings? | Yes |
| D3 | Show a calm trial countdown from day 1 (reverses part of 2026-11-18)? | Yes, small line only |
| D4 | Hide empty metrics for sellers with no order (reverses 2026-12-06)? | Yes |
| D5 | "Get the app" card: Android only, after the first product? | Yes |
| D6 | Delete the `/marketing` Advertise page and the scan-returns code? | Yes, if those features are dropped |
| D7 | Pixels, GA and Search Console: App Center only? | Yes |
| D8 | Names in §5.2 | Approve the list (content-writer skill for final wording) |

---

## 8. Suggested ROADMAP.md breakdown (when approved)

| Feature | Tasks | Size |
|---|---|---|
| Dashboard nav fixes | P0 #1–#3, #10 | S |
| One setup guide | P0 #4–#5, P2 #18 | M |
| Find anything | P0 #6, P1 #12 | S |
| One name per thing | P0 #7 (+ docs bundle) | S |
| Helpful empty states and prompts | P0 #8–#9, P2 #21 | M |
| Sidebar v2 | P1 #11, #13–#17 | L |
| New seller home and trial clarity | P2 #19–#20, #22–#23 | M |
| On-page help | P2 #24 (with F-97) | S |

Each task follows CLAUDE.md: rule 5 (store checks on every `?store=` hint), rule 13 (ar + en strings), rule 22 (docs pages and `docs-links.ts` in the same change, then `docs:bundle`), rule 24 (changelog entry for seller-visible changes) and rule 15 checks.

---

## Appendix: evidence index

- Routes and redirects: `app/[locale]/**/page.tsx`, `lib/navigation/storeless-routes.lib.ts`, `lib/stores/current-store.server.ts`
- Sidebar: `components/dashboard/sidebar.config.ts`, `Sidebar.tsx`, `sidebar.data.tsx`, `sidebar-counts.server.ts`
- Header, palette, mobile: `components/layout/dashboard-header.client.tsx`, `dashboard-routes.lib.ts`, `command-palette-body.client.tsx`, `bottom-nav.lib.ts`
- Shell and overlays: `app/[locale]/(main)/layout.tsx`, `components/layout/shell.data.tsx`
- Setup: `app/[locale]/(main)/_components/setup-checklist.lib.ts`, `setup-next-step.lib.ts`, `setup-home.data.tsx`, `packages/lib/src/sellers/store-setup.lib.ts`, `(home)/page.tsx`
- Settings menu: `stores/[storeId]/settings/store-settings-tabs.client.tsx`
- Apps: `packages/apps/src/manifests`, `stores/[storeId]/apps/_settings/feature-page/feature-page.lib.ts`, `app-center.lib.ts`
- Notifications: `packages/lib/src/notifications/notifications.lib.ts:259-329`
- Related plans: ROADMAP.md F-86, F-87g/i, F-97, F-114, F-129, F-135, F-141; `docs/seller-top-up-rules.md`; `docs/seller-dashboard-design.md`

---

## 9. Approved structure (F-145, owner 2026-12-13)

The owner approved every recommendation, D1–D8 as recommended, Customers as its own section, Domain/SEO/Social links in Store settings, and all three phases. This section is the spec. Where it differs from §6 #11, this section wins.

### 9.1 Sidebar

```
┌ [Logo] Store name · ● Live · Visit        ▾ switch store
│ Home
│ Orders  [to-do badge]   All orders · Not completed · Pending carts · Delivery tracking · Your riders*
│ Products                All products · Categories · Brands · Inventory
│ Customers               Customers · Reviews & questions · Subscribers
│ Marketing               Coupons · Automatic discounts · Offers¹ · Email campaigns · Shareable catalog
│ Insights                Reports · Store visits · Statements
│ Online store            Overview · Edit design · Themes · Brand & style · Header & footer · Blog · Forms · Media
│ Apps
│ Store settings          (opens the settings hub)
├──────── account ────────
│ Wallet  $12.40          (balance always shown; days left while in the trial)
│ Plan & usage · Affiliate program · Help · Suggest a feature
└ Seller name ▾           (profile menu: language, theme, install app, log out)
```

`*` only for self-delivery stores. `¹` Offers = cross-sell, downsell, quantity offers, bundles and sales pop-up on one page.

### 9.2 Store settings hub

| Store | Selling | Online presence | Other |
|---|---|---|---|
| General · Contact · Policies · Languages | Payments · Checkout · Delivery prices · Order protection · Tallaby Souq | Domain · SEO · Social links · Tracking & pixels · Store app | Phone alerts · Trash |

Plan & usage and Delete account leave this menu: Plan is in the account block, and Delete account sits under the profile menu › Account. Every item renders inside the settings frame.

### 9.3 Mobile

Tabs: Home · Orders · Products · Mate/Search · More. More opens a grid of the other sections plus the account block.

### 9.4 Addresses (phase 2)

Store pages move under `/stores/<id>/`:
- `orders`, `orders/missed`, `orders/pending-carts`, `orders/delivery`, `orders/riders`, `orders/new`
- `customers`, `reviews`, `subscribers`
- `coupons`, `marketing/discounts`, `marketing/emails`, `marketing/catalog`, `offers`
- `insights/reports`, `insights/visits`, `insights/statements`

The old account addresses redirect to the selected store's new address and keep their query (`/orders?order=<id>` keeps working for emails and notifications). Account pages stay where they are: `/wallet`, `/settings/plan`, `/earn`, `/help`, `/stores`, `/roadmap`.

### 9.5 Names

Use the §5.2 table. Final wording goes through the content-writer skill.
