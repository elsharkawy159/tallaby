---
title: Staff
description: Add people to help run your Tallaby store by email, give each one a role, and remove them at any time.
order: 35
updated: 2026-12-20
sources:
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/settings/staff/staff.client.tsx
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/settings/staff/staff.server.ts
  - apps/dashboard/app/[locale]/(main)/stores/shared-stores.client.tsx
  - apps/dashboard/components/dashboard/store-switcher.client.tsx
  - apps/dashboard/components/dashboard/sidebar.config.ts
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/settings/store-settings-menu.lib.ts
  - packages/lib/src/staff/permissions.ts
  - packages/lib/src/staff/staff.server.ts
  - packages/lib/src/plans/index.ts
---

Staff lets other people help run your Tallaby store, each with their own sign-in. Add them by email and pick a role. They see only what their role allows.

## Add a person

1. Open **Store settings › Staff**.
2. Type their **Email** and pick a **Role**.
3. Press **Add**.

There's no invite link to accept. If they already have a Tallaby account with that email, they can open the store right away. If not, they show as **Waiting to sign in** until they sign in to Tallaby with that email and confirm it. We also email them to tell them they were added.

Each store has its own staff. To add someone to two stores, add them in each one. You can add up to 20 people a day.

## Roles

- **Store manager:** orders, customers, products, marketing, the website, reports, the App Center and most store settings. Can cancel a paid order and delete products forever.
- **Orders staff:** orders, delivery, customers and the **Not completed** list. Can see products. Can't cancel a paid order.
- **Products staff:** products, stock, categories, brands, reviews and photos.
- **Website staff:** the website, its pages and photos. Can publish it, and change the logo and tab icon. Can't delete a form that has messages from customers.

To change a role, pick a new one next to the person's name. It applies at once.

## What stays with you

Only the store owner can open: the wallet and top-ups, earnings and payouts, plan and usage, payment methods, the domain, contact details, policies, phone alerts, staff, the Developer API and AI assistants, paid apps, and archiving or deleting the store.

Only you can connect Google Sheets. AI and email campaign credits your staff use come from your account.

## Seats

- **StartUp (Free):** 2 people.
- **Plus:** 5 people.
- **Pro:** 10 people.

A seat is one person across all your stores, so the same email in two stores takes one seat. People still waiting to sign in count too. If you move to a smaller plan, nobody is removed; you just can't add more until you're under the limit.

## Remove a person

Press the bin next to their name, then **Remove**. They lose access to the store right away.

If you archive the store, or it is paused, your staff can't open it. You can still change roles and remove people there.

## If someone added you

The store shows in your store switcher and in **My stores**, under **Shared with you**, with your role. Open it to see the pages your role allows.

To stop helping, open **My stores**, then **Leave** next to the store. You lose access at once, and the owner can add you again.

You can still have your own stores on Tallaby. They show next to the shared ones. To make your first one, press **Create your own store** in the store switcher or in **My stores**.

## What next

- [StartUp (Free), Plus and Pro plans](/payments/plans)
- [General settings](/settings/general)
