# Cart reminder apps (WhatsApp and email): design

ROADMAP.md F-158. Owner request 2026-12-26, approved 2026-12-27 ("Build the apps").

## Why

Customers who leave at checkout are the cheapest sales a store can win back. The seller pays per message
and Tallaby earns a margin on each one.

## Goals

- Two App Center apps, `cart_reminders_whatsapp` and `cart_reminders_email`. Same screen, same rules, same price.
- EGP 6.00 (600 piastres) per message, no monthly fee. WhatsApp is charged when it is delivered, email when it is sent.
- The seller picks one delay (1, 2, 3, 6, 12 or 24 hours), 1 to 3 reminders per cart at that same interval,
  a daily limit (20 to start) and an optional overall limit. Each limit shows the most it can cost.
- Tallaby's fixed text in Arabic and English: store name, products, a button that reopens the cart on any device.
- A reminder goes out from 10:00 to 21:00 Cairo time; the rest wait for the morning.
- It stops when the customer orders or opts out, a limit is reached, or the wallet can't pay.
- The seller sees messages sent, orders that came after a reminder, and money spent.
- Checkout says that a reminder may be sent, and keeps the email a guest types.

## Not now

Seller-written text, coupons in the reminder, countries other than Egypt on WhatsApp, marketplace carts,
carts that never reached the contact step (no phone, no email, no notice).

## Must not happen

A message nobody was told about; a message after the order; a charge for a message that did not arrive
(WhatsApp) or did not leave (email); reminders hurting the number that sends order confirmations; a shared
link that opens someone else's session, name, phone or address.

## Approaches

1. **On top of checkout leads, the WhatsApp outbox and app usage billing (picked).** Leads already hold the contact,
   the notice and the cart, and an order closes them by trigger. Least new code; only carts that reached the
   contact step are covered.
2. Watch every cart: more carts, but most have no contact and no notice, so nothing could be sent.
3. One combined app with two channels: less code in the App Center, but the owner asked for two apps with their own cost.

## Rules that decide a send

A lead gets reminder `n` on a channel when all of these hold:

- the channel's Admin switch is on, the app is installed and the seller's settings row (or the defaults) allows it;
- the lead is open, was active after the app was installed, and its cart has fewer than `max_per_cart` reminders;
- it is the latest lead of its cart: a shopper who corrects their phone leaves two, and the wrong number gets nothing;
- `due = max(lead.updated_at, last reminder on this channel) + delay` is between 24 hours ago and now;
- the daily limit (Cairo day) and the overall limit have room (skipped and failed messages don't count);
- the store is published, active and not offline for billing;
- the customer isn't muted by the seller, hasn't opted out (WhatsApp) or unsubscribed (email);
- WhatsApp: an Egyptian mobile, the reminder number is set and the template is approved;
- the wallet can pay for this message and for the messages of both apps still on their way.

Both channels check the ones that can change again right before the message leaves, and drop one that waited more than
24 hours. A reminder dropped then gives the cart its turn back.

## Calls made by the builder

- **Second WhatsApp number:** `TWILIO_WHATSAPP_REMINDER_FROM`. Without it nothing is queued. STOP sent to it stops only
  reminders (`whatsapp_contacts.marketing_opted_out_at`); STOP sent to the main number stops everything.
- **Switches:** two rows in `platform_switches`, off when missing, turned on in Admin › WhatsApp › Cart reminders.
  Off means: "Coming soon" in the App Center, no install, no new message, nothing charged for a new message.
  A message already delivered is still charged.
- **Cart link:** a signed token of the send, valid 7 days. It copies the lines into an empty cart of whoever opens it, at today's
  price and stock, after a click-free server action (not on GET). Lines with customer uploads or gifts are left out.
- **Wallet can't pay:** same as the per-order apps: the bell notice, then three days before the app is removed.
- **Data:** settings and sends are new tables (0221); a send outlives its lead because limits and results count it.
- **Typed emails:** a guest's email is used for the order and the reminder only. It never goes into the ad audiences export.
- **Full runs:** a run plans at most 200 reminders per channel. Stores that can't send (empty wallet, offline) are passed over, so they
  never hold back the others.
- **"Orders after a reminder"** counts leads that ordered after a reminder went out. It is a fact, not proof that the
  reminder caused the order, and the screen says so.

## Undo

Turn off the two switches. The migration only adds, so the code can be rolled back without touching data.
