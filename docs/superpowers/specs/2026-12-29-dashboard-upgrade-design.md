# Seller dashboard upgrade: design and phases

Owner request, 2026-12-29. Roadmap ids F-190 to F-201.
Status: **approved by the owner 2026-12-29, with all four recommendations in §6. Phases 0 to 3 are built, not deployed; Phase 3 waits for the owner's review.**

## 1. Goal

A dashboard that feels finished: every page has the same frame, features sit where sellers look for them, and "Apps" holds only real add-ons. Vondera is the reference for structure. The colours, fonts and components stay Tallaby's.

**Not in this work:** copying Vondera's look or wording, a rewrite of working pages, paying affiliates through Tallaby, or any deploy before the owner says so.

## 2. How we work

- Each phase is committed on `main` in small commits. The owner reviews it before the next one starts.
- One deploy at the end. Migrations go to staging first, then to production **before** the code that reads their columns (rule 6).
- A phase that touches money, checkout, permissions or a migration says so below. Approving the phase approves that change; production migrations still get their own OK.
- Seller-facing changes update both docs languages in the same change (rule 22). Changelog entries are written for go-live day (rule 24).

**Approaches considered**

| Approach | Trade-off |
|---|---|
| **By area, frame first (chosen)** | Later pages are built once, in the final frame. The first visible change comes early |
| Your list, top to bottom | Simple to track, but Reports, Email and Settings would be built in the old frame and moved later |
| New dashboard beside the old one | Clean start, but two dashboards to maintain and a risky switch for live sellers |

**Speed rules for every page**

- Server components by default. Client code only for the part that needs it.
- Charts, drag-and-drop, the email editor and dialogs load only when used.
- The page frame and title show at once; data streams in behind skeletons.
- Compare each route's JavaScript before and after the phase. An existing page must not get heavier without a stated reason.

## 3. What we found

| Your point | What is true today |
|---|---|
| Page alignment | About 41 routes use other widths (480 to 1536px) instead of the standard 1360px. "How it works?" is placed by hand on each page |
| Settings menu | The phone version you want already exists and can open on desktop too |
| Cross-sell error | Confirmed: the offer adds the product without asking for its required inputs, and hides the reason. Downsell, reorder, buy again and wishlist have the same gap |
| Dashboard turns Arabic | Confirmed: the editor's back link has no language in it, and Arabic is the default |
| Buttons & Layout scroll | Very likely: hidden labels in that accordion stretch the page. To reproduce before fixing |
| Email product images | The picker uses the raw file key as the image address. Images inside sent emails still need a real test |
| 4 products per email | Limited in code **and** in the database, so 10 needs a migration |
| Checkout settings | Four optional fields, their order, minimum order and thank-you message exist. Answers are pasted into the order notes |
| Product reports | Best and worst sellers exist. For owners the numbers can mix in other stores and marketplace sales |
| Plans | Monthly and yearly only. There is no early renewal and no invoice list |
| Staff | Permissions come from the role only; no per-person changes |
| Clear cache | Built, but only for Admin |
| Funnels, affiliates | Neither exists. Ordering on the product page does, and funnels can reuse it |

**Vondera, seen in the live dashboard:** settings replace the sidebar, with a back button; Reports, Marketing and Store open as sidebar groups; settings pages use tabs under the title, a form on one side and a live preview on the other. Measured: sidebar text 14px, rows 36px high, Home title 26px. Their pages are **not** all one width, so ours will be more consistent than theirs. Funnels were locked on the test account, so that page was not seen.

## 4. The new structure

```
MAIN SIDEBAR                                SETTINGS SIDEBAR
Home                                        ‹ Back
Orders                                      General          profile, contact, cache, danger zone
Products                                    Plan
Customers                                   Billing          overview, invoices, billing details
Marketing                                   Team members
  Marketing tools   NEW                     Checkout
  Coupons                                   Payments
  Email campaigns                           Delivery prices
  Affiliates        NEW                     Order protection
  Funnels           NEW                     Policies
  Tracking & pixels MOVED                   Languages
Reports             was Insights            Domain · SEO · Social links
  Overview · Statistics · Products          Store app · Tallaby Souq
  Sales channels · Expenses · Statements    Notifications
Online store                                Developers       Connect AI (MCP), API keys
Apps                only real add-ons       Trash
Settings            opens the other list
```

Every page: `PageContainer` (one width, 1360px) → `PageHeader` (title, subtitle, actions, then "How to use" always last) → tabs → content. A long form is not a narrow page: it uses the same width with the form on one side and a preview or help on the other.

## 5. Phases

### Phase 0 · Fixes (F-190)
*No migration.*

1. **Cross-sell dialog.** An offer whose product has required inputs (or options) opens a dialog with its photo, price and inputs, then adds it. It reuses the product page's input form. Downsell, reorder, buy again and wishlist get the same dialog or a link to the product.
2. **Language.** All editor links keep the dashboard's language.
3. **Buttons & Layout scroll.** Reproduce, fix, and check the editor's other panels for the same cause.
4. **Themes tab** removed from the editor. After "New page", the editor opens Sections instead. Themes stay on Online store › Themes.
5. **Expired store page.** "This website has expired", your text, an owner sign-in link and "Powered by Tallaby". Only for stores offline because of billing. A store its owner unpublished keeps the neutral message, because "expired" would be false.
6. **Marketing › Catalog** hidden: menu, search, home links and app card. Catalog links sellers already shared keep working.

**Done when:** each bug has a test that failed before the fix, where it can be tested.

**Built as:** the cross-sell dialog asks for the product's details; its options stay in the offer's own list. "Order again" (both kinds) brings back what the shopper filled before. A downsell that needs details opens the product's page, as one with options does. The wishlist has no button that adds to the cart, so nothing changed there. The old Catalog address still opens; Products › Share catalog stays.

### Phase 1 · Frame and navigation (F-191)
**Built 2026-12-29, not deployed.** "Back" only swaps the menu and keeps the page open, so nothing unsaved is lost.

*No migration. Starts with a clickable mockup of three screens for your OK: the main sidebar with a list page, Settings › General, and Marketing tools.*

- One width and one header on every page, with a fixed place for "How to use".
- Settings menu in the sidebar with a back button; the list beside the page goes away.
- Reports, Marketing and Settings groups as in §4. Old addresses redirect. A menu item appears only when its page works.
- Desktop text sizes: see decision 1.
- **Animation picker in the website editor** (left out of the first plan by mistake): the dropdown becomes a grid of small moving previews, for a section and for the whole site.

**Done when:** a script checks the title and "How to use" sit at the same position on every main page, in Arabic and English.

### Phase 2 · General and Developers (F-192)

Built 2026-12-29. No migration: `stores.deleted_at` was already there. A deleted store's monthly apps end with the paid month. Open for the owner: the address in Tallaby Classic, and whether a deleted store's bought domain keeps renewing.
*Small migration for deleted stores.*

- **Store profile:** logo upload, name, slogan, industry, with "How customers see you" beside it (browser tab, shared link), updating as the seller types.
- **Contact and address:** email, phone, address, apartment, city, state, postal code, country. Stored in the store's existing contact data and shown on its contact page and footer.
- **Clear store cache** with your confirmation text. Once every 10 minutes per store, enforced on the server.
- **Danger zone:** Delete store (type its name to confirm; offline at once; can be restored for 30 days). Orders and wallet records are kept. Transfer ownership: decision 4.
- The **Delete account** tab goes away. Its address stays, linked from the account menu, because Google Play requires it.
- **Developers:** Connect AI (Claude, ChatGPT, Claude Code and Cursor exist; add VS Code and "Other tools") and API keys, moved out of Apps.

### Phase 3 · Marketing tools, tracking and a smaller App Center (F-193)
*No migration planned. Live stores must not change.*

- **Marketing tools:** one page of cards with a switch and Settings: Cross-selling, Downsell, Bundles, Quantity offers, Automatic discounts, Free delivery, Sales pop-up, Countdown bar, Trust badges, Size chart, QR codes.
- **Tracking & pixels** moves to Marketing with all its forms: Meta, TikTok, Snapchat, Google Analytics, Tag Manager, Search Console, product feeds.
- **App Center** keeps payments, delivery companies, Google Sheets, Shopify import, WhatsApp, customer notifications, the WhatsApp button, Remove branding and "coming soon". That is about 20 cards instead of 73. Everything removed has a home in the dashboard first.
- Each tool keeps its saved on/off state, so nothing switches off on a live store.
- Public pages on apps.tallaby.com stay, marked "Built in", so Google links don't break.

Built 2026-12-29. No migration: quantity offers and automatic discounts got a store switch in `stores.settings.offerSwitches`, on unless turned off. Bundles and QR codes have no switch, and free delivery follows its amount. Payment and delivery companies stay out of the App Center (owner, 2026-12-02), so it lists eight add-ons. Round prices and Top loader moved to Store settings.

### Phase 4 · Checkout and thank-you (F-194)
*Touches checkout. Migration: delivery method on orders.*

- **Rules:** minimum order, Buy now button, required email (off). A confirmation email already goes only to orders with an email.
- **Fulfilment:** delivery (on), pickup from the shop (off, with pickup addresses), digital (sent to the customer). At least one stays on.
- **Form:** drag to sort, show or hide, required or not. Name, phone and address are locked on. Ready-made fields to add, plus custom fields (text, long text, number, choice, checkbox, date).
- **Custom answers** are saved as data on the order (`orders.metadata`, JSONB) with the label the customer saw, and shown in their own block on the order, invoice and export. Old orders stay as they are.
- **Phone:** extra phone field, and all country codes on or off.
- **Layout:** form then summary, summary then form, or one column. Phones always use one column.
- **Texts:** order button, checkout note, thank-you message. Live preview of both pages.

**Database check:** `user_addresses` requires name, phone, address, city, state and country. Country is already hidden for stores that sell in one country.

**Limit on hiding city or area:** delivery prices and shipping companies use the governorate. If the store charges different prices by governorate or uses a shipping company, the settings page explains this and keeps the governorate on. Otherwise it can be hidden, and we read it from the address when we can.

#### Phase 4 build brief

**Settings (all in `stores.settings`, pure parsers in `packages/lib/src/stores`):**
- `checkoutForm` v2: one ordered `items` list (built-in and custom fields, each hidden / optional / required). The v1 shape is still read, and its extra fields stay in their own card after payment until the seller edits the form. Nothing saved = today's form.
- `checkoutPage`: layout, button text, note, all country codes, Buy now button. Defaults = today.
- `fulfillment`: delivery on, digital on, pickup off with its places. At least one on; pickup needs a place.

**Order:** migration `0232` adds `orders.delivery_method` (`delivery` | `pickup`, default `delivery`) and `user_addresses.is_pickup` (default false). A pickup order still gets an address row (name, phone, the shop's address), so every screen that reads the customer from it keeps working; `is_pickup` rows never show in a saved-address list. The pickup place is snapshotted in `orders.metadata.pickup`, custom answers in `orders.metadata.checkoutAnswers`.

**Money:** pickup costs EGP 0 delivery. Cash paid at the shop sets the existing `paymentCollector: "seller"`, so delivery posts only the order fee. No ledger code changes.

**Pickup never ships:** Bosta, Wassalha and the Tallaby shipping app refuse it. It uses the same steps, named "Ready for pickup" and "Picked up".

**Governorate:** hideable only when one zone covers all Egypt, no courier is connected and the deposit has no place rule. Checked again by the server at every address save, so it comes back by itself if the seller changes delivery prices.

**Out of scope:** pickup for manual orders, public API changes, the marketplace checkout.

**Accept when:** a store that saved nothing has the same checkout; server refuses switched-off methods, missing required answers and unknown places; tests cover v1 reading, placing a pickup order and its fee-only delivery.

Built 2026-12-29. A pickup customer gets the order-received and cancelled WhatsApp messages only, and an "Your order is ready" email in place of the shipped one, because the other WhatsApp templates speak of delivery.

### Phase 5 · Plans and billing (F-195)
*Touches money. Migration: quarterly and half-yearly.*

- **Plan page:** three clear cards with benefits, the current plan with its end date, Monthly / Quarterly / Half-yearly / Yearly, upgrade, downgrade, Renew now, and a full comparison table. AI credits and marketing emails stay as progress bars.
- **Renew now** adds the period after the current end date, so no paid days are lost.
- **Team members:** Free 3, Basic 5, Pro 15 (today 2, 5, 10).
- **Billing page:** Overview (current plan, renewal, wallet), Invoices (from existing wallet charges, printable), Billing details (company name, address, tax number). You named two of the three tabs; the third follows Vondera.

#### Phase 5 build brief

**Prices** (`plan-prices.lib.ts`, one price per month times the months charged): 3 months = 3, 6 months = 5, a year = 10. Basic EGP 499 / 1,497 / 2,495 / 4,990; Pro 1,199 / 3,597 / 5,995 / 11,990.

**Charging** (`plan-transition.lib.ts` decides, `plan-billing.server.ts` charges through `postStoreWalletEntry`):
- Renew now, and the same plan for a longer period, start at the current end date. Both are refused when the plan is already paid more than 12 months ahead.
- The client sends back the end date it showed; if it moved, nothing is charged, so a double tap never pays twice.
- A bigger plan starts now at its full price, for the seller's own period or a longer one. A smaller plan or a shorter period waits for the end date.

**Migration `0233`:** the two interval checks accept the new periods; `sellers.billing_details` for the invoice's company name, address and tax number.

**Billing** (`/settings/billing`, owner only): Overview, Invoices, Invoice details. An invoice is an existing wallet charge for a plan, AI credits, campaign emails, a domain or an app; no new table. Per-order fees stay in Transactions. It says it is proof of payment, not a tax invoice.

**Out of scope:** the public site's monthly / yearly switch, tax invoices, Admin grants.

**Accept when:** current subscribers keep their plan, period and price; the database tests cover a renewal, a double tap and a short wallet; one seller can't open another's invoice.

### Phase 6 · Team members (F-196)
*Touches permissions. Migration: permissions per member.*

- **Invite member:** email, role, then switches. Roles: Manager, Orders, Products, Website, Media buyer (marketing, tracking, reports).
- Each area lists View, Add, Edit and Delete where they make sense. The seller can change any switch for one person.
- Existing staff keep exactly today's access until the seller changes it.
- Wallet, plan, payouts, domains, API keys and team management stay owner-only.

**Done when:** tests prove each switch is enforced on the server, not only hidden on the page.

#### Phase 6 build brief

- **Rules in one file:** `packages/lib/src/staff/permissions.ts` holds the switches, what each needs, what each role starts with, and the table the page shows. `permissionsFor(role, own switches)` is the only way to know what someone may do.
- **Saved** in `store_staff.permissions` (`0234`). NULL means the role decides, so today's members keep their access; a list equal to the role's is saved as NULL. A new role without switches goes back to that role's own.
- **Server:** `requireStoreAccess` and its helpers read the member's own permissions. Every action asks for its own switch: `products.manage`, `marketing.manage` and `media.manage` are gone, split into view, add, edit and delete.
- **Adding without editing:** the product form saves cost, files, fields and page options after the product. `requireProductExtras` lets someone who may only add do that for a product made in the last 30 minutes.
- **Never shown:** `products.lookup` (picking a product inside orders, coupons or the editor) and `products.write` (add or edit).
- **Buttons:** `AccessProvider`, `useCan` and `<Can>` (`apps/dashboard/lib/auth/can.client.tsx`) hide what the server would refuse. Presentation only.
- **Out of scope:** an invite link to accept, and roles the seller names.

### Phase 7 · Reports (F-197)
*Migration: expenses.*

- **Overview:** sales, orders, average order, visits, conversion, profit, sales over time, breakdown. Date range and compare.
- **Statistics:** one number at a time as a chart, with a daily table and CSV.
- **Products:** revenue, orders, units, best and worst sellers.
- **Sales channels:** direct, social, ads, manual orders and Souq, from data orders already carry.
- **Expenses:** add with amount, date, category and note; monthly totals. Profit = sales − product cost − expenses.
- Reports cover the selected store only. Some owners will see different numbers than today, because other stores are no longer mixed in.

#### Phase 7 build brief

- **One frame:** `reports/report-page.tsx` checks the store and the person, reads the period and draws the header. Each report is one server file beside it; only the chart and the expense form need JavaScript.
- **Numbers:** sales are product lines of the store's orders, without cancelled and returned ones, in piastres. Every figure is compared with the same number of days before. Conversion = website orders ÷ visits, so manual orders don't raise it.
- **Net profit** = sales − sales of products with no cost − product costs − expenses. Home uses the same sum. Shipping and Tallaby fees count only if the seller adds them as expenses.
- **Channels** come from the first visit saved on the order. A paid ad counts as Ads only when its link says so (`utm_medium=paid`).
- **Expenses:** table `store_expenses` (`0235`), never the wallet. Owner only, and open while orders are locked.
- **Access:** `reports.view` for the first four; expenses and profit are refused on the server for team members.
- **Cache:** sales sums for 5 minutes per seller and store; expenses never.
- **Out of scope:** receipts, repeating expenses, and reports over several stores.

### Phase 8 · Email campaigns (F-198)
*Migration: email design, and up to 10 products.*

- **Editor** made of blocks: header, text, image, button, products, coupon, divider, social links, footer. Colours, font and logo start from the store. Live preview for phone and computer, and a test email.
- **Templates:** new arrivals, sale, coupon, back in stock, we miss you, blank.
- **Only the store appears:** its logo, contact details and social links. No Tallaby logo, links or "Follow Tallaby".
- **Products:** up to 10, images that load, a better picker and layout.
- **Quota** as a progress bar, with bought emails shown separately.

**Stays fixed for safety:** the unsubscribe link, no custom code, and links only to the store and its own social pages. Emails show the store's name as sender but still come from Tallaby's address; a sender on the seller's own domain is a separate feature.

#### Phase 8 build brief

- **One design, one set of rules:** `packages/lib/src/email-campaigns/email-design.lib.ts` holds the parts, limits and checks. The editor, the server and the email use the same file. The design is saved as data (`0236`), never as HTML.
- **Templates** live in code (`email-templates.lib.ts`), in Arabic and English.
- **Looking things up** (prices, pictures, the coupon's code, addresses) happens in the backend when the email is made, only from the campaign's own store. A coupon that ended stops the send.
- **Links** are chosen from the store's own pages, never typed as full addresses.
- **Pictures:** the picker and the email use the full storage address. The email used to drop pictures when one server setting was missing.
- **Old campaigns** keep their text and still send; opening a draft turns it into parts.
- **Light page:** the editor and the template dialog load only when opened.
- **Out of scope:** the seller's own sending address, custom code, and the design of order emails.

### Phase 9 · Affiliates (F-199)
*Touches the order process. Migration. Replaces the delayed F-18.*

- **Seller:** list and form with name, email, phone, commission (% or fixed), value, cookie days and status; each affiliate's link, clicks, orders and commission; "Mark as paid".
- **affiliate.tallaby.com:** the affiliate signs in with a code sent to their email and sees their links, clicks, orders and earnings per store. They never see customer details.
- Commission is saved with the order, counted once it is delivered, and reversed if it is returned.
- **Tallaby only records what is owed.** The seller pays the affiliate directly; no wallet is touched.

#### Phase 9 build brief

- **Shared rules** in `packages/lib/src/store-affiliates`: the seller's page, the storefront and affiliate.tallaby.com use the same code. Tables in `0237`, server only.
- **Nothing hooks into order status.** An order keeps only the affiliate and the rate of that day. What it earns is read from the order each time, so edits, returns and refunds are right on every path.
- **Commission:** the products' price after discounts, without delivery, and never more than that price. Delivered = earned (a digital order: paid); cancelled, returned or refunded = nothing. A paid order that comes back makes the balance negative and comes off the next payment.
- **Link:** any store page with `?aff=<code>`. A small script posts the code to `/api/store-visit`; the server checks it and sets a host-only cookie for the affiliate's days. The last link wins, and one visitor counts once a day.
- **Checkout** links the order inside its transaction, in a savepoint that never throws: an order is placed whatever happens here. Test orders, the affiliate's own purchases and stores without a paid plan don't count.
- **Mark as paid** saves only the amount the seller saw, once, and can be undone.
- **affiliate.tallaby.com** is served by `apps/ecommerce` (routing like Souq), so it needs no new server. Sign-in is a 6-digit emailed code (10 minutes, 5 tries, 5 codes an hour). No answer says whether an email is an affiliate's, and the page has no customer, order number or tracking.
- **After a downgrade** affiliates stay readable and payable; new orders don't count.
- **Out of scope:** paying affiliates through Tallaby, a sign-up form for affiliates, coupon codes per affiliate, and a different commission per product.

### Phase 10 · Funnels (F-200)
*Touches checkout. Migration. Replaces the delayed F-08.*

- **List:** name, product, link, status, views, orders, conversion.
- **Create:** pick a product, pick a landing design, edit in the website editor.
- **Address:** `<store>.mytallaby.com/funnels/<name>`. Each funnel is published on its own, without publishing the whole site.
- The order form is on the page and uses the normal checkout rules, prices and stock.
- First version is one page → thank-you. Upsell steps come after sellers use it.

### Phase 11 · Release (F-201)

Full check in Arabic and English, phone and computer, light and dark; speed comparison; docs and changelog; migrations; deploy on your word; check the live site.

## 6. Decisions for the owner

| # | Decision | Recommendation |
|---|---|---|
| 1 | **Text size.** On 2026-12-26 you asked for smaller, Shopify-like text (built, not deployed). Vondera's is larger | Move to Vondera's scale: body and menu 14px (now 13), page title 24px (now 18), buttons 36px high (now 32). It is one set of values, so it is easy to undo |
| 2 | **Quarterly and half-yearly prices** | Quarterly: no discount (Basic EGP 1,497, Pro 4,497). Half-yearly: one month free (Basic 2,495, Pro 7,495). Yearly stays two months free |
| 3 | **Affiliates and Funnels by plan** | Paid plans only (Basic and Pro), as a reason to upgrade. Vondera also keeps Funnels for its higher plans |
| 4 | **Transfer ownership.** Products, orders and wallet all belong to the seller's account, not only the store | Do it as its own project after this one, and show no button until it works. Everything else in the danger zone ships in Phase 2 |

**Plans compared with Vondera (their quarterly price per month):** Startup about EGP 800, Plus about 1,000, Pro about 1,500. Tallaby: Free, Basic 499, Pro 1,499. I would keep our prices: Basic costs less than their cheapest plan, and Free has no match there.

## 7. Risks

| Risk | How we handle it |
|---|---|
| An app removed from Apps switches off on a live store | Keep the saved state; test before and after on a store that uses it |
| Checkout changes lose orders | Stores that change nothing get today's checkout; order tests run in every step |
| A staff member gains access | Deny by default; empty permissions mean today's role |
| Double charge on renewal | Same once-only wallet claims as today, with tests |
| Old links break | Redirects for every moved page; docs links updated together |
| Other sessions edit the same files | `git status` before each task; commit only our files, by path |

## Change after Phase 9: a shorter settings menu (owner, 2026-12-30)

Store settings lists 13 items: General, Plan, Billing, Team members · Payments, Checkout, Shipping & delivery, Order protection · SEO, Store app · Developers, Phone alerts, Trash. This replaces the settings menu drawn above.

- **General** also holds the legal business name, social links and policies (`#contact`, `#social`, `#policies`). The business name and policies belong to the account, so only the owner sees them there.
- **Developers** has two tabs: Connect AI, and API keys & webhooks.
- **Shipping & delivery** has two tabs: Delivery prices, and Shipping companies. "Try a cart" is gone.
- **Round prices** is an app again. **Top loader** is in Brand & style › Loading screen. **Domain** is only in the main menu.
- **Tallaby Souq** has no seller page. Exclusions saved before stay in force, and Admin can still hide a product or a store.
- Every old address redirects to the new place.
