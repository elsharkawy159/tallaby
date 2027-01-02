---
title: Team members
description: Invite people to help run your Tallaby store, give each one a role, and choose what they can view, add, edit or delete.
order: 35
updated: 2026-12-30
keywords: [موظفين, صلاحيات, صلاحيات الموظفين, staff, permissions, employees]
sources:
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/settings/staff/staff.client.tsx
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/settings/staff/access-fields.client.tsx
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/settings/staff/staff.server.ts
  - apps/dashboard/app/[locale]/(main)/stores/shared-stores.client.tsx
  - apps/dashboard/components/dashboard/store-switcher.client.tsx
  - apps/dashboard/components/dashboard/sidebar.config.ts
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/settings/store-settings-menu.lib.ts
  - packages/lib/src/staff/permissions.ts
  - packages/lib/src/staff/staff.server.ts
  - packages/lib/src/plans/index.ts
---

Team members help you run your Tallaby store, each with their own sign-in. Invite them by email, pick a role, and change any switch for one person.

## Add a person

1. Open **Store settings › Team members**.
2. Press **Invite member**, type their **Email** and pick a **Role**.
3. Change the switches if you need to, then press **Send invite**.

We email them, and there's no link to accept. If they already have a Tallaby account with that email, they can open the store right away. If not, they show as **Waiting to sign in** until they sign in to Tallaby with that email and confirm it.

Each store has its own team. To add someone to two stores, add them in each one. You can add up to 20 people a day.

## Roles

- **Store manager:** orders, customers, products, marketing, the website, reports, the App Center and most store settings. Can cancel a paid order and delete products forever.
- **Orders:** orders, delivery, customers and the **Not completed** list. Can't cancel a paid order.
- **Products:** products, stock, categories, brands, reviews and photos.
- **Website:** the website, its pages and photos. Can publish it, and change the logo and tab icon. Can't delete a form that has messages from customers.

- **Media buyer:** marketing, tracking and pixels, and reports. Can see and add photos.

## Choose what one person can do

A role is only a start. To change one person:

1. Press **Edit access** next to their name.
2. Turn **View**, **Add**, **Edit** or **Delete** on or off for each part of the store.
3. Press **Save**. It applies at once.

Some switches need another one. Turning on **Edit** for products also turns on **View**.

Someone whose switches differ from their role shows as **Custom**. **Role settings** puts the role's switches back, and so does picking another role.

## What stays with you

Only the store owner can open: the wallet and top-ups, earnings and payouts, plan and usage, payment methods, the domain, contact details, policies, phone alerts, team members, the Developer API and AI assistants, paid apps, and archiving or deleting the store.

Only you can connect Google Sheets. AI and email campaign credits your team uses come from your account.

## Seats

- **Starter:** 3 people.
- **Plus:** 5 people.
- **Pro:** 15 people.

A seat is one person across all your stores, so the same email in two stores takes one seat. People still waiting to sign in count too. If you move to a smaller plan, nobody is removed; you just can't add more until you're under the limit.

## Remove a person

Press the bin next to their name, then **Remove**. They lose access to the store right away.

If you archive the store, or it is paused, your team can't open it. You can still change access and remove people there.

## If someone added you

The store shows in your store switcher and in **My stores**, under **Shared with you**, with your role. Open it to see the pages the owner opened for you.

To stop helping, open **My stores**, then **Leave** next to the store. You lose access at once, and the owner can add you again.

You can still have your own stores on Tallaby. They show next to the shared ones. To make your first one, press **Create your own store** in the store switcher or in **My stores**.

## What next

- [Starter, Plus and Pro plans](/payments/plans)
- [General settings](/settings/general)
