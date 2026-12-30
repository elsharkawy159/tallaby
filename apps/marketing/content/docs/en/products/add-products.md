---
title: Add a product
description: Add a product to your Tallaby store by hand or with AI. A name, a photo, a category and a price are enough to publish it.
order: 10
updated: 2026-12-30
sources:
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/products/add/sections/shipping-section.tsx
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/products/_components/set-weight.lib.ts
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/products/add/add-product.tsx
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/products/add/add-method.lib.ts
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/products/add/add-product.schema.ts
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/products/add/product-images.lib.ts
  - packages/lib/src/products/product-videos.lib.ts
  - packages/lib/src/products/page-options.lib.ts
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/products/cost/product-cost.query.ts
---

To add a product to your Tallaby store, open **Products** and press **Add new product**. You need only four things to publish it: a name, a photo, a category and a price.

## Choose how to add it

At the top of the page, pick one:

- **With AI:** write the product in a chat.
- **From a link:** paste a product's link from another site. Several links, one per line, add several products.
- **From a file:** upload Excel, CSV or PDF. See [Import products](/products/import-products).
- **Manual:** fill in the form yourself.

## Add it by hand

1. Enter the **Product name** in Arabic. To write it in English too, change the language in the menu at the top of the page.
2. Upload the photos. The first is the cover. You can add a video too; it shows after them.
3. Choose one of your store's categories in **Category**, or type a new one.
4. Enter the **Product price**.
5. Press **Publish product**. What you write is saved as a draft by itself, so you can finish it later on the same device.

## Add it with AI

1. At the top of the page, press **Add with AI**. A chat opens.
2. Write the product and its price in one message, such as “White cotton shirt, sizes S to XL. Price 450 EGP”.
3. Attach at least one photo, then send the message.
4. The chat closes and the form is filled in. Check the price, sizes and text, then publish.

It writes the title, description and search details in Arabic and English, and uses your [AI credits](/payments/ai-credits).

## Show a sale price

In the **Price** section, turn on **Discount** and set a percentage or an amount. You can set a date when the original price comes back by itself.

## Product cost

In the **Price** section, enter what one piece costs you in **Product cost**. It's optional and customers never see it. **Net profit** on your home page is worked out from it.

- Each order takes the cost of its own day. Orders from before you added a cost take the first cost you entered.
- If you change the cost, older orders keep the old one.
- The cost is the same for all colors and sizes.

## Weight

Enter the **Packed weight** in **Shipping & handling**. Each color and size combination has a **Weight (g)** field; leave it empty to use the product's weight.

Weight is optional, unless your store has a weight [delivery price rule](/orders/shipping-rules): then physical products need it. A product with no weight counts as your store's default weight.

To set the weight of many products at once, open the **No weight** tab in **Products**, select the products and press **Set weight**. Up to 500 products at a time.

## Advanced settings

The product's last section. Everything in it is off until you turn it on:

- **Buy button text:** such as “Order now”.
- **Skip the cart:** the buy button opens the checkout.
- **Buy from the same page:** the order form opens on the product page, and the customer finishes the order without leaving it. Good for landing pages.
- **Buy button fixed at the bottom:** stays in view on phones and computers.
- **Hide from listings:** not shown in your store or its search. It opens only from its link.
- **Hide the header** and **Hide stock** on the product page.
- **Fake visitors counter**, **fake low stock** and **fake countdown:** numbers you choose, for display only. They never change your real stock. The countdown shows when the product is on sale.

> [!WARNING]
> Numbers that aren't real may break consumer protection laws and ad platforms' policies. You are responsible for using them.

## Limits

- Up to 8 photos per product, up to 10 MB each after we make them smaller. A square 1000×1000 photo works best.
- Up to two MP4 videos, up to 50 MB each. A product still needs at least one photo.
- The product belongs to the store selected in your menu, at the top of the page.

## If something goes wrong

- **Publishing doesn't finish:** complete the fields marked in red.
- **The product isn't on the store:** make sure it's **Published** and that [your store is too](/start/publish-your-store).

## After you publish

The message that shows offers **Add another** and **View**. While your store has no delivery prices, it offers **Set delivery prices** too.

## What next

- [Colors and sizes](/products/options)
- [Add products from a file](/products/import-products)
