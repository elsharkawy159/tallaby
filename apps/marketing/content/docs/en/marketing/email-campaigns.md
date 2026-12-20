---
title: Email campaigns
description: Send an email from your store to subscribers and customers, choose who gets it, schedule it, and see the sending limits.
order: 90
group: Reaching customers
updated: 2026-12-20
sources:
  - apps/dashboard/app/[locale]/(main)/marketing/emails/email-campaigns.client.tsx
  - packages/lib/src/email-campaigns/email-campaigns.lib.ts
  - packages/lib/src/plans/index.ts
---

An email campaign in Tallaby is a message you send to your customers and newsletter subscribers under your store's name and colors, about a sale or new products. Every email has an unsubscribe link.

## Send a campaign

1. Open **Marketing › Email campaigns** and press **New campaign**.
2. Write the **Subject** and the **Message**. The preview updates as you type.
3. Add up to 4 products and a button text if you want. The button opens your website's home page.
4. Under **Who gets it**, choose the audience.
5. Press **Send me a test** and check it in your inbox.
6. Choose **Send now** or **Schedule for later**, then confirm.

| Audience | Who they are |
| --- | --- |
| **Newsletter subscribers** | People who left their email in your website's newsletter form |
| **Customers who received an order** | Signed-in customers with a delivered order |
| **All customers** | Every signed-in customer who ordered from the store |
| **Customers who stopped ordering** | Customers with no order in the number of days you set |

## Conditions and limits

- Your website must be published, and you must have topped up your wallet once.
- One campaign a day for each store.
- 500 emails a month on StartUp (Free), 3,000 on Plus and 10,000 on Pro, shared by all your stores. You can buy more on the same page.
- Scheduled campaigns go out in the first daily send after the time you chose, around 10:00 Cairo time, up to 30 days ahead.
- Don't write links in the message. The button and the products open your website.

## Common problems

| Problem | Fix |
| --- | --- |
| Fewer recipients than customers | The email doesn't go to people who unsubscribed, or who ordered as guests with no account |
| You made a mistake after sending | Press **Stop sending**. Emails already sent can't be taken back |

## What next

- [Newsletter subscribers](/marketing/subscribers)
- [Coupons](/marketing/coupons)
- [Plans and wallet](/payments/plans)
