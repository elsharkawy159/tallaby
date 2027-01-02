---
title: Delivery areas and prices
description: Set where your Tallaby store delivers and for how much, free delivery, preparation time, and what happens outside your areas.
order: 80
group: Shipping and delivery
updated: 2026-12-31
keywords: [الشحن, التوصيل, أسعار الشحن, سعر التوصيل, بكام التوصيل, شركات الشحن, shipping, delivery]
sources:
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/settings/delivery/page.tsx
  - packages/lib/src/shipping/store-zones.ts
  - apps/ecommerce/actions/cart-delivery.ts
---

In Tallaby you set where you deliver and for how much, under **Store settings › Shipping & delivery**. Tallaby doesn't deliver orders: you deliver them yourself, or connect your store with many shipping companies from **Apps**. The ones you add show in the **Shipping companies** tab.

## Add a delivery area

An area is a group of places with one price.

1. Press **Add delivery area**.
2. Add countries, governorates or cities.
3. Enter the **Delivery price** and **Delivery time**.
4. Choose whether **Cash on delivery** is available there.
5. Press **Save zone**.

The more specific place comes first: a New Cairo area beats a Cairo area. In Egypt you can start from a ready template, such as **One price for all Egypt**.

## Places outside your areas

- **A store in Egyptian pounds:** under **Other places**, choose the default rates or not delivering. Until you add your first area, the default rates apply to all of Egypt.
- **A store in another currency:** nobody can order from a place no area covers.

## Price rules

To change the price by the order, such as more for 5 items or more, or by weight, add **Price rules** under your areas. See [Delivery price rules](/orders/shipping-rules).

On the cart page, customers see **Delivery from** your lowest price. The final price shows at checkout, after the address.

## Free delivery

Choose **Free over an amount** or **Free on every order**. You pay the cost. Each area can have its own amount.

You can also turn on **Free delivery on this product** on a product's page, or create a **Free delivery** [coupon](/marketing/coupons). The customer pays no delivery only when every item in the cart has free delivery. One item without it, and the normal price applies.

## Preparation time

Enter the days you need before handing over an order. They're added to the time customers see.

## If something goes wrong

- **A customer sees “We don't deliver here yet”:** add their place to an area.
- **The place is in another area:** the same place can't be in two areas that are on.

The limit is 30 areas per store.

## What next

- [Delivery price rules](/orders/shipping-rules)
- [Connect Bosta](/orders/bosta)
- [Connect ShipBlu](/orders/shipblu)
- [Your riders](/orders/riders)
