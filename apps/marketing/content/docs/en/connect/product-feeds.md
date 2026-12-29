---
title: Product feeds
description: One link with all your products for Meta, Google Merchant Center and TikTok catalogs, the steps for each, and what the feed holds.
order: 5
group: Your data
updated: 2026-12-29
sources:
  - apps/ecommerce/app/api/feeds/[file]/route.ts
  - apps/ecommerce/lib/product-feed/product-feed.lib.ts
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/apps/product-feeds.lib.ts
  - apps/dashboard/messages/en.json
---

Every published Tallaby store has a product feed: a link with its products, prices, photos and stock. Give it to Meta, Google or TikTok, and they read it on a schedule and keep your catalog up to date.

## Find your link

Open **Marketing › Tracking & pixels**, choose **Product feeds** and copy **Feed address**. With `YOUR-STORE` as your store's own address, it looks like this:

```text
https://YOUR-STORE/api/feeds/products.xml
```

| Link | What you get |
| --- | --- |
| `/api/feeds/products.xml` | XML, in the store's first language. All three platforms read it |
| `/api/feeds/products.csv` | The same products as CSV |
| Add `?lang=en` or `?lang=ar` | The texts in that language, if the store has it |

## Meta (Facebook and Instagram)

1. Open **Meta Commerce Manager** and pick your catalog, or create one.
2. Go to **Catalog › Data sources**, then **Add items › Data feed**.
3. Choose **Scheduled feed** and paste the link.
4. Set it to update daily and save.

## Google Merchant Center

1. Open **Google Merchant Center** and add your store's address as your website.
2. Go to **Products › Add products**, then **Add products from a file**.
3. Choose **Add a file link** and paste the link.
4. Set it to fetch daily and save.

## TikTok

1. Open **TikTok Ads Manager**, then **Assets › Catalogs**.
2. Create a catalog, or open yours, and choose **Add products**.
3. Choose **Data feed** and paste the link.
4. Set it to update daily and save.

## What is in the feed

| Field | Value |
| --- | --- |
| `id`, `item_group_id` | The product's id. A product with variants has one line for each variant, joined by the product's id |
| `title`, `description`, `link` | In the feed's language, or the other one when it is missing |
| `image_link`, `additional_image_link` | The first photo and up to 10 more |
| `availability` | `in stock` or `out of stock` |
| `price`, `sale_price` | For example `1250.00 EGP`, in the store's currency |
| `brand` | The product's brand, or the store's name |
| `product_type`, `google_product_category` | The store's category with the ones above it, such as `Men > Shoes > Boots`, and Google's when it is known |
| `color`, `size` | From the variants |

## Good to know

- A product needs a name, a price and a photo to be in the feed. Drafts and products in Trash aren't in it.
- The feed holds up to 5,000 lines, the newest products first.
- A change can take up to 15 minutes to reach the link. Then the platform reads it on its own schedule.
- If the store isn't published or is offline, the link answers "Not found".
- Store addresses now end with `.mytallaby.com`. A feed link you added with `.tallaby.com` still works, but paste the new link from **Feed address** to be safe.
