# Supplier apps (dropshipping) — design (ROADMAP.md F-99, part of the apps.tallaby.com request)

Date: 2026-12-30. Status: **approved by the owner 2026-12-30.** Nothing is built. Stage 1 plan: [`2026-12-30-supplier-engine.md`](../plans/2026-12-30-supplier-engine.md). Connecting Taager waits for Taager's answer.
"Owner" marks what the owner decided. "Call" marks a choice made here that the owner can change.

## 1. Why

On 2026-12-30, 394 of 722 stores (55%) had no product at all, and 84 had ever had an order. A new
seller without stock has nothing to publish. Supplier apps give them products to sell on day one:
the seller picks products and sets a price, the supplier stores, ships and collects the cash, and
the seller keeps the difference.

**Owner, 2026-12-30:** dropshipping first; the apps.tallaby.com redesign waits.

**Goals**

1. A seller connects a supplier account and has products in their store as drafts in a few minutes.
2. An order for those products reaches the supplier once, never twice, with the right amount to collect.
3. The supplier's status comes back to the order, so the shopper's messages and the seller's numbers stay right.
4. A second supplier is a new adapter, not a new feature.

**Not goals:** a Tallaby supplier marketplace; Tallaby holding or paying out any supplier money; a
Tallaby fee on supplier orders beyond today's per-order fee; several shipments per order; reviews,
prices or a new look on apps.tallaby.com.

**It fails if:** a shopper gets the same goods twice; a shopper pays twice (online and again at
the door); a seller sells below the supplier's minimum without being told; one store sees another
store's supplier account; or a seller's own products stop shipping as they do today.

## 2. What we know about the suppliers

| | Taager | Safka | AliExpress |
| --- | --- | --- | --- |
| Source | Its own WooCommerce plugin 1.16.0 (GPL, wordpress.org), read 2026-12-30 | Vondera's app page; no public API docs found, and its site refuses automated reading | Third-party guides; the official reference was not read |
| Connect | Email or Taager id + password, sent as Basic auth **on every call** | Vondera describes a one-click link with no key to copy | OAuth on our registered app; needs AliExpress approval. The seller signs in again about every 60 days |
| Products | By id, name or category: name, text, photos, price, profit, available or not | Vondera's app sends orders and doesn't mention importing products | By product link: options, price, stock |
| Send an order | `POST /orders`: customer, province, product ids, prices, quantities, cash to collect | Yes | Yes, created **unpaid**: the seller pays on AliExpress |
| Status | `GET /orders` by id, no webhook in the plugin | Pushed to the store (Vondera's page) | By order, with tracking |
| Cash on delivery | Yes, Taager collects | Yes, Safka collects (to confirm) | No |
| Delivery to Egypt | Local | Local | 2–6 weeks (Vondera's page) |

Facts from the Taager plugin that shape the design:

- It **refuses** an order whose product price is below Taager's own price ("lower than defined product price").
- `POST /orders` has **no idempotency key**, and an order can only be looked up by Taager's own id. A lost answer therefore can't be repaired by asking again.
- Each colour or size is its own Taager product id. The plugin joins ids with the **same product name** into one product with options; we saw no parent id.
- Prices and cash are sent as whole pounds. Each price sent is the **line's total**, cut down to a whole pound; the cash is the order's total.
- Prepaid orders use another endpoint (`/orders/prepaid`).
- It works in Egypt, Saudi Arabia, the UAE and Iraq, one country per store.

**That API is made for Taager's own plugin.** Being readable is not permission. We don't call it from
Tallaby before Taager agrees in writing (§9).

## 3. Approaches

| | For | Against |
| --- | --- | --- |
| **A. One supplier engine with an adapter per supplier, modelled on Bosta (chosen)** | Reuses connection, encryption, claims, status updates and the sync job that already work. The second supplier is small | A little more design before the first one ships |
| B. A separate app per supplier, written alone | Fastest first app | Order sending and duplicate protection get written, and go wrong, once per supplier |
| C. Our own supplier marketplace | Full control, and a margin for Tallaby | Needs suppliers, payouts, returns and disputes before one seller benefits. A different business, and a change to `PLAN.md` §13 |

**Order of suppliers (call):** Taager first, Safka when it gives us access, then AliExpress, then print
on demand (Printful, Gelato). If Taager says no or doesn't answer, AliExpress goes first: its API is open to
apply for, and stage 1 is the same work.

## 4. What the seller sees

**Connect.** Apps › Taager › Install → sign in to Taager, choose the country → "Connected as …". The
page says plainly that Tallaby sends Taager the customer's name, phone and address when an order is sent.

**Pick products.**

```
Taager › Products                                [ Search ]  [ Category v ]
+------------------------------------------------------------+
| [x] Electric chopper      Taager price  450   You earn  90  |
| [ ] Car vacuum            Taager price  620   You earn 120  |
| [ ] Kids backpack         Not available                     |
+------------------------------------------------------------+
Add to my price: ( ) nothing  (•) 50 EGP  ( ) 10%
Category in your store: [ Kitchen v ]          [ Add 1 as draft ]
```

Products arrive as **drafts** with photos and options. The seller checks and publishes them. Adding the
same product again updates nothing and says "Already added".

**On the product page (dashboard):** a "From Taager" line with Taager's price, what the seller earns, and a
warning when the price is below Taager's. Stock is shown as "Available at Taager", not a number.

**On an order:** a **Send to Taager** button, or automatically when the seller confirms the order (a
setting, off by default). After sending: "Sent to Taager · no. 12345" and Taager's latest status. If it
can't be sent, the reason and what to do:

| Situation | What the seller reads |
| --- | --- |
| Price below Taager's | "Taager won't accept this price. The lowest is EGP 450." |
| Mixed order | "This order also has your own products, so it can't be sent to Taager from here." Then **I'll handle it myself** (§5.7) |
| Paid online, or a deposit paid | "The customer already paid, so Taager can't collect for this one." Then **I'll handle it myself** |
| Product no longer available | "Taager has run out of: Electric chopper." |
| No answer from Taager | "We don't know if Taager got this order. Check your Taager orders first." Then **It's there** (asks for its number) or **It's not there, send again** |

## 5. Rules

1. **Money.** Tallaby never touches it. The supplier collects the cash and pays the seller in the supplier's own account. No ledger entry is added. Today's per-order fee and its timing don't change. The apps are free.
2. **Only full supplier orders are sent.** An order is one shipment in our database (`shipments_order_id_unique`), so an order is sent only when **every** line is from that one supplier. Mixed carts stay allowed at checkout (call): refusing a sale is worse than one manual order.
3. **Cash on delivery only, for Taager** (call). Paid, part-paid and deposit orders are never sent, so nobody pays twice. Taager's prepaid endpoint is a later step. Test and pickup orders are never sent.
4. **One order, one send.** The `shipments` row is claimed before the call, as Bosta does. A clear refusal releases the claim. **A timeout or unclear answer never retries by itself**; it waits for the seller's answer (§4). This differs from Bosta on purpose: Taager can't be asked "did you get order X?".
5. **Amount to collect** = the order's total, in whole pounds. An order whose total has piastres is refused with a message to edit it; we never round a customer's price silently. Line totals are cut down to whole pounds, as Taager's plugin does, and that changes nothing the customer pays. If lines + delivery differ from the total by more than that rounding (a total typed by hand), the order is refused with the same message (call; to confirm with Taager, §9).
6. **The minimum** is checked on the line total after discounts and rounding, against Taager's price × quantity. A coupon that takes a line below it blocks sending; checkout itself doesn't change.
7. **Supplier orders don't go to the store's own delivery by accident.** While the supplier is connected, Bosta (by hand and on confirm), the Wassalha sheet, the store's riders and "ship it myself" refuse an unsent order with any linked supplier line. **I'll handle it myself** on the order lifts that for this order, for good: it can't be sent to Taager afterwards, and the seller is told to buy the Taager items there or remove them with the order editor, so each parcel collects the right cash (call). Once an order is sent, or its result is unknown, nothing lifts it. Today a rider can be assigned over a carrier's shipment (`apps/dashboard/actions/shipping.ts`), so that path needs its own guard. Orders without supplier lines behave exactly as today.
8. **Status only moves forward,** through `applySellerShipmentStatus`, so messages, fees and reports work as for Bosta. A supplier status we don't recognise is stored and shown as text, changes nothing, and is reported to Admin.
9. **Cancel.** After sending, the seller cancels at Taager, and Tallaby cancels the order when Taager reports it (call). This matches today's code, where an order at a carrier has no cancel button. The order says so and links to Taager. It avoids telling a shopper "cancelled" while the parcel is still coming.
10. **Editing** a sent or unknown order is refused with a clear message. This is new: today an order at a carrier can be edited with only a note.
11. **Disconnecting** keeps products and orders. Products stop updating and count as the seller's own, so rule 7 no longer applies to unsent orders. Orders already sent stop getting statuses, and the seller can then move them by hand. **Unlink from Taager** on a product does the same for one product, for a seller who buys stock. Connecting again restores the links, except unlinked ones.
12. **Price changes at the supplier** update cost and minimum, never the seller's price. If the seller's price is now below the minimum, the bell tells them once.

## 6. How it is built

**Package code** `packages/lib/src/suppliers/`:

- `supplier.types.ts`: the adapter contract: `connect`, `searchProducts`, `getProducts`, `deliveryPrices`, `sendOrder`, `getOrder`, plus what the supplier supports (cash, prepaid, import, status push).
- `sendOrder` returns one of three results: `sent` (with the supplier's id), `refused` (with a reason), `unknown`. There is no fourth.
- `taager/`: client (HTTPS to one fixed host, timeout, zod-checked answers, redacted errors) and pure mapping files.
- `supplier-import.server.ts`, `supplier-send.server.ts`, `supplier-sync.server.ts`, and `supplier-order.lib.ts` with the pure "can this order be sent, and why not".

The import follows `shopify-import.server.ts`: pages driven by the browser, drafts, own SKU `taager-<id>`,
duplicates ignored, ids with the same name joined into one product with options (the product takes the first id for its SKU, each option its own id), photos downloaded from allow-listed hosts into our bucket and counted by
`image-imports.server.ts`.

**Connection:** a `store_integrations` row, provider `taager`, secret through `encryptCredentials`. Every
call checks that the store belongs to the session's seller (rule 5).

**Database, one migration** (next free number, `0238` today). Additive, applied before the code:

- New table `supplier_products`: `store_id`, `seller_id`, `provider`, `supplier_product_id`, `product_id`, `variant_id` (null for a product without options), `cost`, `min_price`, `currency`, `available`, `unlinked_at`, `last_synced_at`. Unique on (`store_id`, `provider`, `supplier_product_id`) and on the product + option. Server-only: RLS on, no policies. It is private because cost must never reach the storefront.
- `store_integrations_provider_check` gains `taager`; `products_added_via_check` gains `supplier`; `seller_notifications_type_check` gains `supplier_price_low` and `supplier_disconnected`. All start from the **live** list, never a copied one.
- No order table: the supplier's order id, state, errors and attempts fit the carrier columns `shipments` already has (`carrier = 'taager'`). The `unknown` result is an `external_state` value beside Bosta's `creating`. Status history (`shipment_carrier_events`) needs a number per status, so each adapter has a fixed number for every status it knows and one for "unrecognised"; the text is kept beside it. "I'll handle it myself" is a flag in `orders.metadata`.

**Cost and profit.** Cost = supplier price − the seller's built-in profit, written to `product_costs` with the
existing dated logic, so net profit on Home works. That table holds one cost per product, so when options
differ the highest is used (call: profit is never overstated).

**Stock.** Suppliers say only "available" or not, and our stock switch is per product, not per option. So
imported products keep stock tracking on: available = 100, not available = 0, topped back up by the sync when
below 50. The dashboard shows the words, never the 100.

**Delivery price.** After connecting, the seller can copy Taager's price per governorate into the store's
delivery zones, after a preview. It never overwrites existing zones. If an order's delivery is lower than
Taager's, sending warns first.

**Sync job.** A cron beside `bosta-sync`: open supplier orders every 15 minutes, products every 4 hours, in
small batches with a time limit. Three login failures mark the connection `error`, stop the calls and tell the
seller through the bell.

**Security.** Taager's API needs the password on every call. We ask Taager for a revocable key first. Storing
a password (encrypted) needs the owner's explicit yes, because a leak would expose the seller's Taager
earnings. Passwords and customer data never reach logs, PostHog or error messages. Supplier text is cleaned
by the product text sanitizer before saving.

**App list.** `taager` joins `packages/apps` in a new category, **Products to sell** («منتجات جاهزة للبيع»),
so it appears in the dashboard and on apps.tallaby.com. An empty product list gains a third choice beside
"Add product" and "Import": "Sell without stock". Everything sits behind the switch `supplier_apps`, off by default.

## 7. Stages

| Stage | What ships | Needs |
| --- | --- | --- |
| 0 | Written agreement, test account and answers to §9 | Owner contacts Taager and Safka |
| 1 | Engine, migration, order rules and courier guards, all tested against a fake supplier | Approval of this design |
| 2 | Taager: connect, pick products, send, status | Stage 0 |
| 3 | 5–10 invited stores for two weeks, then everyone, with docs page and changelog | Stage 2 |
| 4 | Safka or AliExpress | Its own access |

Stage 1 doesn't depend on any supplier, so it can start on approval.

**We measure:** stores connected, stores whose first product came from a supplier, orders sent, refused and
unknown, and the share delivered. After stage 3: did stores without products drop below 55% of new stores?

## 8. Checks

- **Unit:** every row of §4's table; price, discount and whole-pound rules; status mapping, including unknown and backward ones.
- **Database suites:** two sends at once make one call; a timeout never re-sends; a store can't read or use another store's connection or links, including another store of the same seller; importing twice makes one product.
- **Existing behaviour:** the Bosta, Wassalha, rider and order-edit suites pass, plus new cases for orders with and without supplier lines.
- **By hand, on Taager's test account:** import a product with options, order, send, follow it to delivered and to refused.

## 9. Questions for the suppliers

1. May Tallaby connect sellers' accounts, and is there an official API with a key per seller instead of a password?
2. Is there a test account?
3. Can we send our own order number, and look an order up by it? (This would remove the "we don't know" case.)
4. What is the full list of order statuses, and can they be pushed to us?
5. Is the seller's profit = our price − Taager's price + the built-in profit? Who pays when a customer refuses the parcel? Are line prices line totals, in whole pounds, and may they differ from the cash by the rounding?
6. If the store's delivery price is lower than yours, who pays the difference?
7. Are there limits on calls, and may we copy product photos and texts to the seller's store?
8. Is there an id that groups the colours and sizes of one product, better than its name?

## 10. For the owner

- Approve this design, including the calls in §3, §5 (mixed orders by hand, cash only, cancelling at Taager) and §6.
- Contact Taager and Safka with §9.
- Later, only if there is no key: a yes or no on storing Taager passwords, encrypted.
- The migration on production, as always, separately.
