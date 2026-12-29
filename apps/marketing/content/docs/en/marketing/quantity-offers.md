---
title: Quantity offers
description: Lower a product's price when a customer buys more of it, such as 2 for 10% off and 3 for 20% off.
order: 40
group: Offers and discounts
updated: 2026-12-29
sources:
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/products/[productId]/edit/quantity-offers.client.tsx
  - packages/lib/src/orders/quantity-offers.lib.ts
---

Quantity offers in Tallaby lower a product's price as a customer buys more of it. You set them on the product's edit page, and customers see them on the product's page in your store.

## Add a quantity offer

1. Open **Products › All products**, then open the product for editing. If it's new, save it first.
2. Scroll to **Quantity offers** and press **Add a tier**.
3. Enter the **Quantity**, such as 2.
4. Choose **Percent** or **Amount per unit**, and enter the discount.
5. Add another tier if you want, such as 3 units for a bigger discount.
6. Press **Save offers**.

## Example

A product costs EGP 100 and has two tiers:

| The customer buys | Discount | They pay |
| --- | --- | --- |
| 1 unit | None | EGP 100 |
| 2 units | 10% | EGP 180 |
| 3 units | 20% | EGP 240 |

The discount covers every unit, not only the extra ones.

## Rules

- Up to 6 tiers for a product, and the smallest quantity is 2.
- Order the quantities from smallest to largest.
- A percent is from 1 to 90.
- A fixed amount must be below the product's lowest price.
- If the product has an automatic discount too, the customer gets [only the bigger one](/marketing/offers-and-coupons).

Turn a tier off with the switch next to it, or remove it, then save.

To stop every quantity offer in your store at once, turn off **Quantity offers** in **Marketing › Marketing tools**. Your tiers stay saved.

## When to use something else

For an offer across different products, use “buy X get Y” in [automatic discounts](/marketing/automatic-discounts). To get customers to add another product, use [cross-selling](/marketing/cross-sell).

## What next

- [Cross-selling](/marketing/cross-sell)
- [Which offer should you use?](/marketing/offers-and-coupons)
