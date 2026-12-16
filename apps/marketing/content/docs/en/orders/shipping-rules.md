---
title: Delivery price rules
description: Change your Tallaby store's delivery price by the order: items, weight, amount, categories, area or cash on delivery.
order: 85
group: Shipping and delivery
updated: 2026-12-16
sources:
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/shipping/rules.client.tsx
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/shipping/rule-sheet.client.tsx
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/shipping/rules-settings.client.tsx
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/shipping/try-cart.client.tsx
  - packages/lib/src/shipping/rules.dto.ts
  - packages/lib/src/shipping/store-quote.ts
---

Price rules change the delivery price by the order. For example: if items are 5 or more, add EGP 20. Find them in **Store settings › Delivery prices**, in the **Price rules** card under your delivery areas.

Every rule starts from the area's price. With no rules, each area keeps its own price.

## Add a rule

1. Press **Add rule**, or **Use a ready rule** such as **Big orders** or **Cash on delivery fee**.
2. Under **When**, press **Add condition**. The order must match all of them. No conditions means every order.
3. Under **Then**, choose one change.
4. Press **Save rule**.

The rule shows as a plain sentence, such as “If items are 5 or more: add EGP 20”. You can turn it off, edit it or delete it any time.

## Conditions

- **Number of items**, **Total weight** and **Order amount:** from a number, up to a number, or between two.
- **Categories in the cart**, **Products in the cart** and **Brands in the cart:** any of them, all of them, or only these.
- **Delivery area:** one or more of your areas.
- **Cash on delivery:** when the customer pays cash on delivery.

Digital products don't count in the items or the weight.

## What a rule can do

- **Add or take off an amount.**
- **Change by a percent** of the delivery price.
- **Add a percent of the order.**
- **Add for each extra item or kg**, for the whole cart or for matching items only.
- **Set the delivery price.**
- **Free delivery:** later rules stop.

Amounts are in your store's currency, like your area prices.

## Rule order

Rules run from top to bottom, each on the price before it. Drag & Drop to change the order. Turn on **Stop later rules after this one** to make a rule the last.

After the rules come, in order: your **price limits**, then free delivery over an amount, then free-delivery products and coupons. Customers see one delivery price.

## Price limits and weight

- **Lowest delivery price** and **Highest delivery price:** the price stays between them. Free delivery stays free.
- **Default weight (kg):** used for products with no weight. Left empty, it's 1 kg.

If some products have no weight, a message shows how many. Press **Show them** to open the **No weight** tab and set their weight. While you have a weight rule, the product form asks for the weight.

## Try a cart

In **Try a cart**, pick an area, then type the items, weight and amount, or pick products. You see the area price, what each rule does, and what the customer pays.

## If something goes wrong

- **The rules card doesn't show:** rules work only with your own delivery prices and change your areas' prices. Add a delivery area first.
- **A rule does nothing:** check it's on, and that a rule above it doesn't stop later rules.

The limit is 20 rules per store.

## What next

- [Delivery areas and prices](/orders/shipping)
- [Coupons](/marketing/coupons)
