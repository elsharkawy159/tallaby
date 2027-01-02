---
title: Affiliates
description: Give people who promote your store their own link, and see the visits, orders and commission each one brings.
order: 95
group: Reaching customers
updated: 2026-12-30
keywords: [affiliates]
sources:
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/marketing/affiliates/affiliates.data.tsx
  - packages/lib/src/store-affiliates/store-affiliates.lib.ts
  - packages/lib/src/store-affiliates/affiliate-commission.sql.ts
---

An affiliate is someone who promotes your store and earns a commission on the orders they bring. Add them in **Marketing › Affiliates**. It's on [paid plans](/payments/plans).

## Add an affiliate

1. Open **Marketing › Affiliates** and press **Add affiliate**.
2. Enter their name and email. The phone is optional.
3. Choose a **Percentage of the order** or a **Fixed amount per order**, and enter the commission.
4. Set how many days an order counts after the customer opens the link. It starts at 30.
5. Press **Add affiliate**, then press **Copy link** and send it to them.

The link opens your store. To share one product, they add the `?aff=` part of their link to the end of that product's link.

## How is the commission counted?

- It's worked out from the products' price after discounts. Delivery doesn't count.
- It's **Pending** until the order is delivered, then it's **Earned**. A digital order counts once it's paid.
- If the order is cancelled, returned or refunded, the commission is taken back.
- If a customer opens two affiliates' links, the order goes to the last one.
- An affiliate earns nothing on their own purchases.
- If you change the commission, only new orders use it.

## Pay an affiliate

You pay the affiliate yourself, by transfer or cash. Then open their **Details** and press **Mark as paid**. Tallaby only keeps a note: no money leaves your wallet. If you pressed it by mistake, press **Undo**.

If an order comes back after you paid for it, its commission comes off the next one.

## What does the affiliate see?

They open `affiliate.tallaby.com`, enter the email you added, and sign in with a code we email them. They see their visits, orders, earnings and payments. They never see your customers' names or numbers.

## Common problems

| Problem | Fix |
| --- | --- |
| An order didn't count | Check that the affiliate is active, and that the customer opened their link on the same device within the days you set |
| The code doesn't reach them | Check the email in the affiliate's details, and ask them to look in spam |
| You can't delete an affiliate | They have orders. Turn off **Active** instead |
| You moved to the free plan | New orders don't count. Everything earned before is saved, and you can still mark it as paid |
