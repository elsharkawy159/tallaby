---
title: Delivery areas and prices
description: Set where your Tallaby store delivers and for how much, free delivery, preparation time, and what happens outside your areas.
order: 80
group: Shipping and delivery
updated: 2026-12-13
sources:
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/settings/delivery/page.tsx
  - packages/lib/src/shipping/store-zones.ts
---

In Tallaby you set where you deliver and for how much, under **Store settings › Delivery prices**. Tallaby doesn't deliver orders: you deliver them yourself, or connect your store with many shipping companies.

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

## Free delivery

Choose **Free over an amount** or **Free on every order**. You pay the cost. Each area can have its own amount.

You can also turn on **Free delivery on this product** on a product's page. The customer pays no delivery only when every item in the cart has free delivery. One item without it, and the normal price applies.

## Preparation time

Enter the days you need before handing over an order. They're added to the time customers see.

## If something goes wrong

- **A customer sees “We don't deliver here yet”:** add their place to an area.
- **The place is in another area:** the same place can't be in two areas that are on.

The limit is 30 areas per store.

## What next

- [Connect Bosta](/orders/bosta)
- [Your riders](/orders/riders)
