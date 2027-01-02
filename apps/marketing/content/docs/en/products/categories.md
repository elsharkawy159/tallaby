---
title: Categories
description: Sort your Tallaby store's products into categories up to five levels deep, add many at once, and set their order.
order: 60
updated: 2026-12-26
keywords: [تصنيفات, أقسام المتجر, categories, collections]
sources:
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/products/categories-brands/category-tree.client.tsx
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/products/categories-brands/category-tree-list.client.tsx
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/products/categories-brands/category-paste.lib.ts
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/products/categories-brands/category-tree.dto.ts
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/products/categories-brands/categories-brands.dto.ts
  - packages/lib/src/store-sites/category-tree.lib.ts
  - packages/lib/src/store-sites/category-page-text.lib.ts
---

Categories in Tallaby group your store's products the way customers shop. Add them from **Products › Categories**, then choose a category on each product's page. A category can hold others, up to five levels: Men › Shoes › Sneakers.

## Add a category

1. Press **Add category**.
2. To put it in another category, choose that one in **Inside**. Otherwise leave **None (main category)**.
3. Choose from Tallaby's ready-made categories, or press **Create “…”** to add your own name.

**Add inside**, on each category, does the same with **Inside** already filled. To add a photo or change the name, press the edit button.

## Add many at once

1. Press **Add many**.
2. Write or paste your list, one category per line. Start a line with two spaces, a tab or a dash to put it inside the one above.
3. Check the preview, then press **Add categories**.

```text
Men
  Shoes
    Sneakers
Women
```

A name that's already there isn't added twice. You can add up to 200 lines at a time.

## Put a product in a category

Choose it in the product's **Category** field and save. The product also shows in every category above it.

## Sort products with no category

When some products have no category, a line at the top of the page says how many. Press **Choose categories**, select the products, choose where they go, then press **Move products**.

To move products out of a category, open its menu and press **Move products**.

## Change the order

- **Categories:** drag the handle next to a category. Move it sideways to put it inside another one, or take it out. What's inside moves with it. You can also use **Move up** and **Move down** in its menu, or **Inside** in its edit window.
- **Products in a category:** press **Arrange products**, drag them, then press **Save order**.

The order shows on your store right away.

## Describe a category

A category's page can have its own description, and its own title and description on Google.

1. Press the edit button next to the category.
2. Open **Page description and search**, then choose the language.
3. Write the **Category description**. It shows under the category name on your store.
4. Write the **Search title** and **Search description** if you want different words on Google.
5. Press **Save**.

All three are optional. With no search title, Google gets the category name. With no search description, it gets the category description. Each language shows only on its own pages, so write both if your store has both.

## Delete a category

Deleting a category never deletes its products or the categories inside it. If it has any, choose where they go. If you don't, its products stay with no category and the categories inside move up one level.

## Limits

- Up to five levels.
- Up to 1,000 categories per store, and one per product.
- Two categories in the same place can't have the same name.

## What next

- [Brands](/products/brands)
- [Home page sections](/design/sections-and-pages)
