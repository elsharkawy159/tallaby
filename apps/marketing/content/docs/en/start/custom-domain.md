---
title: Connect your own domain
description: Open your Tallaby store on a domain you own, such as yourstore.com: adding the DNS records, how long it takes and common fixes.
order: 40
updated: 2026-12-27
keywords: [الدومين, دومين, النطاق, ربط الدومين, domain, dns]
sources:
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/website/domain/custom-domain-card.client.tsx
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/website/domain/domain-dns.lib.ts
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/website/domain/store-address-card.client.tsx
  - apps/dashboard/actions/custom-domain.ts
---

To connect your domain to your Tallaby store, type it on the **Domain** page, then add the DNS records we show in your account at the company you bought it from. The security certificate is free.

## Before you start

- You can connect a domain on every plan.
- For now, only your main store can have its own domain.
- Tallaby doesn't sell domains. Buy yours from any registrar, and it stays registered to you.

## Connect the domain

1. Open **Domain** from the side menu.
2. Under **Custom domain**, type your domain and press **Connect domain**.
3. Choose where you manage your DNS. Not sure? Choose **Other**.
4. Add the records at your registrar in the order the page shows, and copy the values exactly.
5. Come back and press **Check now**.

It starts working within minutes to a few hours, and rarely 48 hours. After that, your Tallaby address sends visitors to your domain.

> [!WARNING]
> Don't delete MX or email records, or email on this domain will stop.

## Change your Tallaby address

Your free address ends with `.mytallaby.com`, such as `yourstore.mytallaby.com`. An old address that ends with `.tallaby.com` sends visitors to it by itself.

Under **Store address**, press **Change**, type the new address, then save it. The old address keeps working and sends visitors to the new one.

## If something goes wrong

- **The status is “Waiting for DNS”:** compare every record with the values shown, then wait a few hours.
- **You use Cloudflare:** set the records to **DNS only** (grey cloud).
- **It only opens with www:** at your registrar, add a permanent (301) redirect from the domain without www to the one with it.
- **The domain is already connected:** disconnect it from the other website or store first.

## What next

- [Publish your store](/start/publish-your-store)
- [Connect tracking tools](/connect/tracking)
