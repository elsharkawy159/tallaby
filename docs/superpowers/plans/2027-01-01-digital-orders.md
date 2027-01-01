# Digital orders (F-108f) implementation plan

**Goal:** a digital-only order asks for no address, costs no shipping, and is delivered (and its Tallaby Pay money released) as soon as its link is ready.
**Spec:** `docs/superpowers/specs/2027-01-01-digital-orders-design.md`
**Where:** branch `feat/digital-orders`, cut from the live version, so it can go live alone. No migration. Executed natively.

## Global constraints
- Physical-only and mixed orders behave exactly as before, apart from mixed carts requiring an email.
- The server decides whether a cart is digital-only; the client is never trusted.
- Money moves only through `creditSellerOnDelivery` and `releaseTallabyPayOrderOnDelivery`.
- Strings in `ar.json` and `en.json`. No "Shopify". No customer "delivered" message for digital orders.

## Tasks
1. **Deliver when ready** (`packages/lib/src/digital/deliver.server.ts`, used by `fulfillment.ts` and `access.server.ts`)
   - `markDigitalOrderDelivered(tx, orderId): Promise<boolean>` and `afterDigitalOrderDelivered(orderId): Promise<void>`.
   - Tests: paid + link = delivered once, even when two calls race; missing license key = confirmed, then delivered by a new link; mixed, unpaid, test, cancelled and refunded orders are untouched; a Tallaby Pay sale becomes available once.
2. **Every paid path** (`place-order.ts`): an order paid in full from the customer's balance saves a `digital-delivery` job.
3. **Checkout** (`checkout.ts`, `order.ts`, `checkout-address.*`, checkout form): name, phone and required email only; a contact row (`address_line1 = ''`) that no saved-address list shows; its ownership and blocked phone are checked.
4. **Steps**: digital-only is never `to_ship` or `out_for_delivery` (TypeScript and SQL twins); dashboard track, customer page, Admin picker and its action.
5. **Checks, docs, changelog, ROADMAP**, then push this branch alone and bring it to local `main`.

## Review focus
- The last physical line is removed on the checkout page: the form turns digital-only without a reload.
- A client sends an address, or no email, for a digital cart: the address is ignored, the missing email refused.
- The link exists but posting the fee fails: the customer keeps the link.
- A refund lands between payment and delivery: the order isn't delivered.
- An admin sets "shipped" on a digital-only order: refused on the server.
