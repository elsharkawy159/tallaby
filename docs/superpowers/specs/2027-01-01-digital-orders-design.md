# Digital orders: checkout, delivery and steps (F-108f)

Approved by the owner in chat, 2027-01-01.

## Why

A customer who buys a file should give only what is needed to get it, receive it by email without
the seller doing more than confirming a transfer, and see an order that ends as "Delivered".

## Already live (F-108a to F-108e), kept as is

One-time links (7 days), the delivery email, "Payment received", no cash on delivery, no shipping cost.

## Goals

1. **Digital-only checkout:** name, phone and a required email. No address, delivery choice or shipping
   line. The server enforces the same; it never trusts the client about what the cart holds.
2. **Mixed cart:** address and shipping as today, and the email is required too.
   A customer whose account already has a real email isn't asked again.
3. **Steps of a digital-only order:** Waiting for payment, Confirmed, Delivered. Never "To ship",
   "Shipped" or "Out for delivery": seller's order screen and tabs, customer's order page, Admin.
   No delivery messages to the customer.
4. **Delivered by itself:** once every digital line has a usable link and its email is queued, a paid
   digital-only order moves to `delivered` with `delivered_at`. If a link can't be made (no license key,
   manual delivery, product without files), it stays `confirmed`.
5. **Tallaby Pay:** that "delivered" releases the sale at once (owner's choice A), through the existing
   release function. After it, the seller handles refunds, as for physical orders.
6. **Every paid path sends the file,** including an order paid in full from the customer's wallet.
7. **Mixed orders** keep the physical steps; the file still goes out as soon as payment is confirmed.

## Non-goals

Attachments instead of links, download limits per product, a hold period for Tallaby Pay, new payment methods.

## Anti-goals

An order marked delivered with no link; money released twice or for a refunded or cancelled order;
any change for physical-only carts and orders.

## Approaches

- **Deliver inside the fulfilment function (picked):** every paid path already calls it and it holds a
  per-order lock, so the status moves in one place and once.
- Deliver in each caller (gateway webhooks, "Payment received", Admin): five places to keep equal.
- Treat "paid" as "delivered" only on screen: no status change, but Tallaby Pay, reports and affiliates
  would each need their own exception.

For the contact: an address row holding only name and phone, as pickup orders do, so every screen that reads
the customer from the order's address keeps working. The alternative, new order columns, changes every reader.

## Old orders

Count paid digital-only orders that never reached "delivered", read-only, and show the owner the list.
Nothing is changed without approval.

## Left to the builder

Names, file layout, exact Arabic and English wording (simple, short), tests.
