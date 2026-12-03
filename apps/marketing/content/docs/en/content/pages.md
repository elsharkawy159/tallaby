---
title: Website pages
description: Add a page such as About us or a return policy, change its address and whether it's in the menu, and delete it.
order: 10
updated: 2026-12-03
sources:
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/website/pages/pages.client.tsx
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/website/pages/pages.lib.ts
  - packages/store-sections/src/config/schema.ts
---

To add a page to your Tallaby store, open **Store design › Header & footer › Pages** and press **New page**. Here you set the page's name, address and visibility. You add its content in the website editor.

## Add a page

1. Open **Store design › Header & footer › Pages** and press **New page**.
2. Choose a **Suggested name**: About us, Return policy, Shipping policy, Size guide or Offers. For any other name, choose **Blank**.
3. Write the name in Arabic, English or both.
4. Check the **Address**. It uses lowercase English letters, numbers and dashes, such as `about-us`.
5. Press **Create page**.
6. Press **Open the editor** and add the [page's sections](/design/sections-and-pages).
7. Publish your website so visitors see the page.

## Change a page

- **Edit page:** its name, address, search title and search description.
- **In menu:** lists the page in the phone menu when your header has no links. Add header and footer links on the [Header & footer page](/design/header-and-footer).
- **Hide from search engines:** the page stays on your website, and Google is asked not to list it.
- **Delete page:** it leaves your website the next time you publish.

Every change here is a draft until you publish.

## Rules

- Up to 50 pages on a website.
- The home page and the product page can't be deleted, and their addresses are fixed.
- The store itself uses some addresses, such as `products`, `cart`, `checkout` and `blog`.
- If you change a page's address, update the links you shared to it.

## Common problems

| Problem | Fix |
| --- | --- |
| Visitors don't see the page | Publish the website |
| Visitors can't find it | Add a link to it in the header or footer |
| The address is refused | Choose one that no other page, or the store itself, uses |

## What next

- [Sections and pages in the editor](/design/sections-and-pages)
- [Each page's title and description on Google](/content/seo)
- [Publish and restore a version](/design/publish-and-restore)
