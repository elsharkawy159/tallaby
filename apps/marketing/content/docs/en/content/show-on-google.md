---
title: Show on Google and the sitemap
description: When Google can list your store, what its sitemap holds, and what to do if the store doesn't show in search.
order: 80
group: Showing on Google
updated: 2026-12-16
sources:
  - apps/ecommerce/lib/storefront.server.ts
  - apps/ecommerce/lib/sitemap/store-sitemap.server.ts
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/website/seo/seo-form.client.tsx
---

Google can list your Tallaby store once it's published, has at least one product, and is allowed in search engines. After that, Google decides when to show it and where.

## What it needs

| Condition | Where to check |
| --- | --- |
| The website is open to visitors | **Online store › Overview** |
| At least one published product | **Products › All products** |
| **Show in search engines** is on | **Store settings › SEO** |

If one is missing, your store asks search engines not to list it, and its sitemap is empty.

## The sitemap

A sitemap is a list of your store's links that Google reads. Tallaby makes it and keeps it up to date by itself. Its address is:

```text
https://YOUR-STORE/sitemap.xml
```

It holds your pages, products, categories, brands and blog posts. Pages you hid from search aren't in it.

## Show up sooner

1. Connect your store to [Google Search Console](/marketing/google-search-console) and submit the sitemap.
2. Write your [store's title and description](/content/seo).
3. Give each product a clear name and its own description.
4. Put your store's link on your social accounts.

A new store can take days or weeks to show.

## Common problems

| Problem | Fix |
| --- | --- |
| The store never shows | Check the conditions above, then search for `site:` followed by your store's address |
| One page doesn't show | Check that **Hide from search engines** isn't on for it |
| Google shows an old title | Wait for its next visit, or request indexing in Search Console |
| You connected your own domain | Add the new address to Search Console. To Google it's a new site |
| Google shows your old `.tallaby.com` address | It sends visitors to your `.mytallaby.com` address, and Google moves to it over time. Add the new address to Search Console |

## What next

- [Connect Google Search Console](/marketing/google-search-console)
- [SEO settings](/content/seo)
- [Connect your own domain](/start/custom-domain)
