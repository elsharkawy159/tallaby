---
title: Google Search Console
description: Verify your store in Google Search Console and submit its sitemap, so Google finds your pages and products faster.
order: 120
group: Tracking
updated: 2026-12-16
sources:
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/apps/search-console.client.tsx
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/apps/search-console.lib.ts
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/settings/tracking/page.tsx
---

To connect your Tallaby store to Google Search Console, you paste a verification code in the dashboard, then submit your sitemap to Google. After that you see which searches you show up in and how many clicks you get.

## Connect your store

You need one [wallet top-up](/payments/wallet) first. Until then, the page asks you to top up.

1. Open **Store settings › Tracking & pixels**, choose **Google Search Console**, and copy the **Store address**.
2. Press **Open Search Console** and sign in with a Google account.
3. Add a **URL prefix** property and paste your store's address.
4. Choose the **HTML tag** method, and copy the tag.
5. Go back to Tallaby, paste it in **Verification code**, then press **Save code**.
6. In Search Console, press **Verify**.

## Submit the sitemap

1. In Tallaby, copy the **Sitemap** address. It ends with `/sitemap.xml`.
2. In Search Console, open **Sitemaps**.
3. Paste the address and submit it.

You submit it only once. The sitemap updates by itself when you add products or pages.

## Common problems

| Problem | Fix |
| --- | --- |
| Google can't find the tag | Publish your website first, check that you saved the code, then press **Verify** again |
| The steps don't show | [Top up your wallet](/payments/wallet) once, then open the page again |
| Tallaby refuses the code | Paste the whole meta tag as Google shows it |
| The sitemap is empty | Check [what Google needs](/content/show-on-google) |
| You changed your store's domain | Add the new address as a new property, and submit its sitemap |
| You added a `.tallaby.com` address before | Your store now opens on `.mytallaby.com`. Add the new address as a new property, verify it, and submit its sitemap |

> [!NOTE]
> Connecting helps Google discover your pages. It doesn't promise where they rank. The data takes a few days to show.

For the other tracking tools, such as Google Analytics and the Meta, TikTok and Snapchat pixels, see [Tracking and pixels](/connect/tracking).

## What next

- [Show on Google](/content/show-on-google)
- [SEO settings](/content/seo)
- [Tracking and pixels](/connect/tracking)
