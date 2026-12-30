# Supplier apps (F-99)

A seller connects a supplier (Taager first), adds its products as drafts, and sends cash orders to it. The supplier ships the order, collects the cash and pays the seller. Tallaby never holds that money.

**Status:** stage 1, the shared engine, is built and tested against a fake supplier. No real supplier, screen or cron is connected yet, and the `supplier_apps` switch keeps it off. The rules and the reasons are in [the design](superpowers/specs/2026-12-30-supplier-apps-design.md).

## Where things are

Everything is in `packages/lib/src/suppliers/`.

| File | Job |
| --- | --- |
| `supplier.types.ts` | What every supplier must answer (`SupplierAdapter`) |
| `supplier-registry.server.ts` | Which suppliers exist |
| `supplier-connection.server.ts` | Connect, read the account, stop after three refused sign-ins |
| `supplier-import.server.ts` | Search, add as drafts, unlink |
| `supplier-order.lib.ts` | Pure rules: can this order be sent, and for how much cash |
| `supplier-state.server.ts` | Where an order stands: `none`, `unsent`, `held` or `released` |
| `supplier-send.server.ts` | Send once, answer a lost reply, "I'll handle it myself" |
| `supplier-sync.server.ts` | Follow orders, stock and prices |

Data: `supplier_products` links a product, or one option, to the supplier's. The account is a `store_integrations` row, and the order's state is on its one `shipments` row.

## Rules that must hold

- **An order is sent once.** If the reply is lost, the order is `unknown` until the seller says what they see at the supplier. Never retry a send in code.
- **Store couriers leave supplier orders alone.** A new way to ship, cancel or edit an order must ask `loadSupplierStandings` first, and `isAtSupplier` inside its transaction.
- **A supplier's price never changes the seller's price.** It changes the cost and the lowest price, and a bell tells the seller.
- **Never log** the secret, the customer's details or an adapter's own error.

## Adding a supplier

1. Get the supplier's written permission to use its API.
2. Add its key to `INTEGRATION_PROVIDERS` and `SUPPLIER_PROVIDERS` in `integrations/registry.ts`, and to the database checks in a new migration.
3. Write the adapter in `suppliers/<key>/`. Amounts are integer piastres. Map each status to a fixed number, and give an unknown status `code: 0` and `status: null`. `sendOrder` answers `refused` only when the supplier clearly said no; anything unclear is `unknown`. Every call must give up well before 120 seconds: after that a send counts as stopped.
4. Return it from `getSupplierAdapter`.
5. Add its name to the `supplier_disconnected` text in the dashboard's `ar.json` and `en.json`.
6. Test the adapter with saved answers from the supplier, never with a real account.

## Before a real supplier is connected (stage 2)

- **"Close this order":** when the supplier cancels a parcel that is already on the road, or no longer has the order, Tallaby only flags it. The seller needs a button that ends it as cancelled or returned.
- **Own texts:** the "needs attention" bell and the order panel's courier note name Bosta.
- **New options:** picking a new option of a product that was already added answers "already added" and leaves it out.

Crons to add in stage 2: `syncSupplierOrders` every 15 minutes and `syncSupplierProducts` every 4 hours.
