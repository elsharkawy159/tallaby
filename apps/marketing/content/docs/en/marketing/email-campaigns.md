---
title: Email campaigns
description: Design an email from your store, send it to subscribers and customers or schedule it, and see the sending limits.
order: 90
group: Reaching customers
updated: 2026-12-30
sources:
  - apps/dashboard/app/[locale]/(main)/marketing/emails/email-campaigns.client.tsx
  - apps/dashboard/app/[locale]/(main)/marketing/emails/editor/email-editor.client.tsx
  - packages/lib/src/email-campaigns/email-campaigns.lib.ts
  - packages/lib/src/plans/index.ts
---

An email campaign in Tallaby is a message you send to your customers and newsletter subscribers under your store's name and colors, about a sale or new products. It shows only your store's logo, details and social links. Every email has an unsubscribe link.

## Send a campaign

1. Open **Marketing › Email campaigns** and press **New campaign**, then pick a ready design or start blank.
2. Write the **Subject**, then open any part under **Email parts** to change it.
3. Check the preview for computer and phone. It updates as you edit.
4. Under **Who gets it**, choose the audience.
5. Press **Send me a test** and check it in your inbox.
6. Choose **Send now** or **Schedule for later**, then confirm.

| Audience | Who they are |
| --- | --- |
| **Newsletter subscribers** | People who left their email in your website's newsletter form |
| **Customers who received an order** | Signed-in customers with a delivered order |
| **All customers** | Every signed-in customer who ordered from the store |
| **Customers who stopped ordering** | Customers with no order in the number of days you set |

## Change the design

- **Order:** drag any part to move it, or press **Add a part**.
- **Parts:** store logo, heading, text, picture, button, products, coupon, line and social links.
- **Products:** up to 10 products in an email, as a grid or a list.
- **Colours and font:** the email uses your store's colours and font until you change them.
- **Footer:** add a text, and choose whether to show your contact details and address.

## Conditions and limits

- Your website must be published, and you must have topped up your wallet once.
- One campaign a day for each store.
- 500 emails a month on Starter, 3,000 on Basic and 10,000 on Pro, shared by all your stores. You can buy more on the same page.
- A scheduled campaign goes out within about 10 minutes of the time you chose, up to 30 days ahead.
- Don't write links in the text. Buttons, pictures and products open pages of your store.
- A coupon must be active at the sending time.

## Common problems

| Problem | Fix |
| --- | --- |
| Fewer recipients than customers | The email doesn't go to people who unsubscribed, or who ordered as guests with no account |
| You made a mistake after sending | Press **Stop sending**. Emails already sent can't be taken back |

## What next

- [Newsletter subscribers](/marketing/subscribers)
- [Coupons](/marketing/coupons)
- [Plans and wallet](/payments/plans)
