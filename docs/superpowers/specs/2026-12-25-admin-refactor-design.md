# Admin refactor: map, design system and pages (F-156)

> **Status:** Approved by the owner 2026-12-25 (decisions in §9: all as recommended). Task plan: [`2026-12-25-admin-refactor.md`](../plans/2026-12-25-admin-refactor.md).
> **Built alongside this plan:** the analytics page, the test top-ups on the overview and the Orders total (§8, F-156a).
> **Older admin spec:** [`docs/admin-saas.md`](../../admin-saas.md). This plan replaces its §2.1 sidebar once approved.
> **Evidence:** `apps/admin` read on `main` at `69d0e85e6`; 24 pages opened on admin.tallaby.com; read-only production queries. All on 2026-12-25.

## 1. Goal

The admin should answer three questions fast: **what needs me now, how is Tallaby doing, and what is happening with this seller.** Every page should look and work the same way, so a page learned once is learned everywhere.

**Goals:** a shorter menu, one place for work waiting on us, one set of components, correct numbers, and a record of every admin change.

**Not goals:** no new business features, no change to money or ledger rules, no Arabic admin, no new framework, no database change except where a task says so.

**It has failed if** an old link stops working, a page loses something it can do today, or a number changes without us saying why.

## 2. What we have today

`apps/admin` has 34 visible menu links in 8 groups. The data and server side are in good shape: pages stream, queries are limited, and most changes to stores, wallets and settings are audited. The problems are in the map, the look, and a few unsafe gaps.

### 2.1 Wrong or unsafe

| # | Finding | Evidence | Fix |
|---|---|---|---|
| 1 | Admin can delete orders for good, with no audit entry and no specific permission check. Delete functions for products and customers exist too, but no screen calls them | `deleteOrders`, `deleteProducts` and `deleteCustomers` in `actions/`; no file in `actions/` writes the audit log | P1 |
| 2 | Order status, payment status and price edits are not audited either | `actions/orders.ts` | P1 |
| 3 | 5 seller account deletion requests exist, and admin only shows a bell message for them; no page lists them | table `seller_account_deletions`; only `notification-bell.lib.ts` mentions it | P3 |
| 4 | Unpaid online orders count as sales. In the last 30 days: 4 orders, EGP 24,136 of about EGP 166,000 (15%). The top product by revenue is one unpaid flight ticket | orders with status `payment_processing` and payment `pending` | Decision D2 |
| 5 | The audit log's "Change" text prints over "Reason" | `/audit` on production | P2 |
| 6 | Customers counts guests: 1,568 of the 1,751 accounts created as "customer" in 30 days are guest sessions | `users.is_guest`; the Customers page lists rows named "Guest User" | P4 |
| 7 | The badge on Pending carts (1,440) is a backlog nobody clears, so it hides the badges that matter | sidebar; only 5 carts were ever marked reminded | P3 |

### 2.2 Hard to find

- **Work is spread over 9 pages:** top-ups, app requests, theme requests, media buyers, ad campaigns, fulfillment, Tallaby Pay, referrals, domains. "Needs attention" on the home page shows only 6 kinds of work and leaves out app requests, theme requests, media buyers, Tallaby Pay and referrals.
- **Top-ups are in two places:** Store top-ups, and a Top-ups tab inside Store wallets. Payments shows a third summary.
- **Related pages sit apart:** Integrations and App requests; Ad campaigns and Media buyers; AI usage and Mate questions; Categories and Brands.
- **WhatsApp sits under Money**, and it isn't money.
- **No global search.** Finding a seller by phone means opening Sellers first.

### 2.3 Looks different on every page

| Part | Today | Target |
|---|---|---|
| Page title | A bar title made from the URL ("Store Top Ups", "Whatsapp"), repeated as a second title on most pages and missing on others | One title and one line of description, from the menu config |
| Tables | `DataTable`, `AdminTable`, and 12 files with hand-written `<table>` | `DataTable` for lists, `AdminTable` for small tables |
| Filters | Filter menus on Sellers, Orders and Products; orange buttons plus a Search button on Stores, Domains, Audit and Fulfillment. Stores shows about 60 template buttons above the list | One filter bar |
| Tabs | Three looks: underlined links, a grey segmented box, orange or teal pills | Underlined links that keep the tab in the URL |
| Number cards | `KpiCard`, `MetricCard`, `StatsCard`, and plain cards built on the page | One `StatCard` |
| Status labels | More than 20 separate badge and tone helpers | One `StatusBadge` and one status map |
| Money and dates | More than 30 formatters. The same page set shows "0 EGP", "EGP 0.00" and "EGP0.00"; dates come in at least 3 styles, some without the Cairo time zone | One `format` module |
| Colours | About 650 fixed colour classes in 90 files, so dark mode is uneven | Theme tokens only |
| Main button | Orange means "main action" on one page and "selected filter" on the next | Orange is only the main action |

### 2.4 Leftovers

- The Templates and Sections pages and their editors have been off since 2026-10-27, kept as commented-out code. External orders and the pricing calculator have been hidden since 2026-10-18.
- `dashboard.saas.tsx`, `chart-card`, `summary-card`, the `alert-dialog` and `confirm-dialog` wrappers, `form-wrapper`, `submit-button`, `form-message`, `header-auth` and several empty files are not imported anywhere.
- Every page's browser tab says "Admin Dashboard".

## 3. Ways to do it

| Way | What it means | Good | Bad |
|---|---|---|---|
| A. Polish page by page | Fix each page's look where it stands | Starts at once | Keeps every duplicate, and drifts apart again |
| **B. Kit first, then pages by group (recommended)** | Fix the unsafe gaps, build one small kit from the parts we have, then convert pages group by group | Each step ships alone; pages get shorter; one look | The first visible change comes after the kit |
| C. New admin app | Rebuild beside the old one | Clean start | Two admins for a long time, and a high risk of losing features |

**B**, because the server code is good and only the outer layer needs replacing.

**Which components to reuse.** Build on `@workspace/ui` plus the best admin parts we already have. The seller dashboard's kit (`seller-ui`) stays where it is: it depends on that app's language routing and `.seller-shell` colours, and its large, soft layout suits a seller's phone, not dense admin tables. We borrow its rules: one main button per screen, and tables that become rows on phones.

## 4. New map

34 links become 28. **No URL changes.** Pages that belong together get a shared tab bar, and each tab is the page that exists today at its current address. Old bookmarks and bell links keep working.

| Group | Links | What moves |
|---|---|---|
| *(always open)* | **Home** · **To do** · **Analytics** | To do is new |
| **Sellers** | Sellers · Stores · Domains · Messages | Messages is today's Seller notifications |
| **Sales** | Orders · Carts · Customers · Products · Categories · Coupons | Categories gets a Brands tab |
| **Money** | Wallets · Tallaby Pay · Payments · Billing · Referrals | Wallets gets a "To review" tab, which is today's Store top-ups |
| **Services** | Shipping · Apps · WhatsApp · Marketing | Shipping + Fulfillment; Integrations + App requests; Ad campaigns + Media buyers |
| **Tallaby** | AI · Blog · Roadmap | AI usage + Mate questions; Seller roadmap + Theme requests |
| **System** | Audit log · Health · Settings | Health is today's System |

**To do** (`/todo`): one list of everything waiting on the team, oldest first, with tabs by type. Each row shows who, what, how long it has waited, and a button to the page that handles it. It covers top-ups, Tallaby Pay withdrawals, refunds and identity checks, referral withdrawals, account deletions, theme requests, app requests, media buyers, ad campaigns, fulfillment, failing domains and integration errors.

**Badges** appear only for work someone must do. New sellers, new customers and unreminded carts lose theirs; those numbers belong on their own pages.

**Search** (`Ctrl K`, and a button in the top bar): sellers and stores by name, phone, email or domain; orders by number; and every admin page. It uses the shared `command` component.

```
┌───────────────┬──────────────────────────────────────────────────────┐
│ Tallaby Admin │  ☰  Search sellers, stores, orders…  Ctrl K    🔔  AD │
│               ├──────────────────────────────────────────────────────┤
│ Home          │  Stores                                    [Export]  │
│ To do      12 │  Every store, its website and its domain             │
│ Analytics     │                                                      │
│               │  ┌ Stores ─┐ ┌ Live ───┐ ┌ Domains ┐ ┌ Orders ─┐     │
│ ▾ Sellers     │  │ 703     │ │ 300     │ │ 22      │ │ 223     │     │
│   Sellers     │  └─────────┘ └─────────┘ └─────────┘ └─────────┘     │
│   Stores      │                                                      │
│   Domains   2 │  🔍 Search   Site ▾   Status ▾   Template ▾   Clear  │
│   Messages    │  ┌──────────────────────────────────────────────┐    │
│ ▸ Sales       │  │ Store      Seller     Site     Products  Date │    │
│ ▸ Money     3 │  │ …                                             │    │
│ ▸ Services    │  └──────────────────────────────────────────────┘    │
│ ▸ Tallaby     │                                1–25 of 703   ‹  ›    │
│ ▸ System      │                                                      │
└───────────────┴──────────────────────────────────────────────────────┘
```

## 5. Admin kit

New folder `apps/admin/components/admin-ui`, with one guide: `docs/admin-design.md`.

| Part | Comes from | Replaces |
|---|---|---|
| `AdminPage` (title, description, actions, tabs, width) | new, small | hand-written `<h1>` blocks and the URL-made title |
| `Panel`, `PanelHeader`, `PanelBody`, `Note` | the overview's `dashboard.ui.tsx` | loose `Card` layouts |
| `StatCard`, `StatGrid` | `KpiCard` plus the overview's change arrow and small line | `MetricCard`, `StatsCard`, plain number cards |
| `StatusBadge` and one status map (orders, payments, sites, wallets, top-ups, domains…) | the overview's `Pill` | the 20+ badge helpers |
| `FilterBar` (search, filters, clear, state in the URL) | `data-table-toolbar` and `data-table-faceted-filter` | orange filter buttons and `<select>` forms |
| `DataTable`, `AdminTable` | kept; both get the same header, row height, empty state and phone rows | hand-written tables |
| `UrlTabs` | kept | the two other tab looks |
| `PeriodNav` and charts (line, bar, ranked list) | the overview's period control and the new analytics charts (F-156a) | one-off date pickers and chart wrappers |
| `EmptyState`, `LoadError`, `PageSkeleton` | new, small | plain "Nothing here" text and one shared error page |
| `ConfirmAction` (says what will happen; no typed reason) | `reason-action.client.tsx` | separate dialogs |
| `format` (`money`, `number`, `percent`, `date`, `dateTime`, `ago`; always Cairo time) | the overview's helpers | the 30+ formatters |

**Rules:**
1. Theme tokens only. A test fails when a fixed colour class is added; its allowed list starts at today's files and only gets shorter.
2. Orange is for the one main action on a page. A selected tab or filter uses the soft teal.
3. Money is `1,234 EGP`, with piastres only when they aren't zero. Numbers line up on the right.
4. Every list has a search, filters in the URL, a count, an empty state and an error state.
5. Every page works at 360 px and in dark mode.
6. Each page folder keeps the repo's file split (`*.server.ts`, `*.data.tsx`, `*.client.tsx`, `*.lib.ts`).

## 6. Page patterns

Every page uses one of four patterns, so there is one right place for each thing.

1. **List** (Sellers, Stores, Orders, Products, Customers, Domains, Audit…): title, up to 4 numbers, filter bar, table, pages.
2. **Detail** (seller, store, order, customer, product): name and status, links to related records, tabs, main column plus a side column with facts and actions.
3. **Review** (To do and each queue): waiting items first with Approve and Reject on the row, finished items in a second tab.
4. **Settings** (WhatsApp, Billing, Tallaby Pay settings, Health): sections with a title, what it does, the control, and who changed it last.

**Specific page changes**

| Page | Change |
|---|---|
| Home | Shorter: right-now numbers, period numbers, one sales chart, To do, top stores. Top-up methods, admin credits and the old USD 5 list move to Wallets |
| Seller | Opens with what we need when a seller calls: contact, stores and whether they are live, days left before going offline, wallet, last order, last sign-in. Plan controls move to a Plan tab |
| Stores | The 60 template buttons become one searchable filter |
| Customers | Registered customers by default; "Guests" becomes a filter |
| Products | The long seller list becomes a Seller filter, so the table gets the full width |
| Audit log | Change shows as "field: before → after", shortened, with the full text on click |
| Orders | The customer column shows the phone, not the guest's made-up email |

**Missing information to add:** account deletion requests (list, date due, cancel); last sign-in on the seller page; and a "Tallaby's own account" label on `seller@tallaby.com` wherever it is listed.

## 7. Order of work

Each phase ships alone and leaves the admin working.

| Phase | Work | Done when |
|---|---|---|
| **P1 Safety** (F-156b) | Audit and a permission check on order, product and customer changes; deletes ask for a plain confirmation (no typed reason, owner 2026-10-24); orders linked to money can't be deleted, only cancelled; the same check on the other actions that call plain `getAdminUser()` | Every change made from admin appears in the Audit log; a moderator can't delete |
| **P2 Kit** (F-156c) | §5 and its guide; `format` and the status map with tests; the audit log layout; remove the unused files of §2.4 | The kit is used by Home, Analytics, Stores and Audit |
| **P3 Map** (F-156d) | New menu, shared tab bars, page titles, To do, badges, search | Every old link opens the same page; menu tests updated |
| **P4 Lists** (F-156e) | Sellers, Orders, Customers, Products, Carts, Domains, Coupons, Categories and Brands, Payments, Wallets | No hand-written table or orange filter button left on a list |
| **P5 Details** (F-156f) | Seller, store, order, customer, product | Same header, tabs and side column on all five |
| **P6 Review and settings** (F-156g) | Top-ups, Tallaby Pay, referrals, media buyers, theme and app requests, ads, fulfillment, WhatsApp, Billing, Health, Settings | The colour test's allowed list is empty |

**How each task runs:** its own brief, its own commit on `main`, `lint`, `typecheck` and `test`, screenshots at 360 and 1440 px in light and dark, and no deploy until the owner says so. No changelog or docs page, since sellers don't see the admin.

**Risks**

| Risk | What we do |
|---|---|
| A page loses a feature | Before converting a page, list what it can do and check that list after |
| Links from the bell, emails or other pages break | URLs stay the same, plus a test that opens every bell link's route |
| To do slows every page | One count query as today; the full list loads only on `/todo` |
| Other sessions edit the same files | One page group at a time, commits by path |

## 8. Already in progress: F-156a

Asked for directly, so it does not wait for this plan:
- Overview top-ups leave out Tallaby's own test account.
- The analytics page: same periods and same numbers as the overview, right units, real customers only, readable charts.
- Orders "Total Orders" showed `031163361314925`, because counts were joined as text instead of added.

## 9. Decisions for the owner

| # | Question | Recommendation |
|---|---|---|
| D1 | Way B and the map in §4? | Yes |
| D2 | Should unpaid online orders stop counting as sales, on Home and Analytics? This lowers the last 30 days by about EGP 24,136 | Yes: count them once paid |
| D3 | Remove the disabled Templates and Sections pages, External orders and the pricing calculator? Git keeps the code | Yes, but keep the invoice code that Orders uses |
| D4 | The old affiliate program has 7 accounts and its page has no menu link. Keep it reachable? | Yes, as a tab in Referrals, until you say it is closed |
