---
title: Products API
description: List, add, change, trash and restore products in your Tallaby store, with variants and photos, and find the right category.
order: 5
group: Reference
updated: 2026-12-16
sources:
  - apps/backend/src/rest/routes/products.ts
  - apps/backend/src/rest/routes/categories.ts
  - packages/lib/src/products/agent-products.dto.ts
  - packages/lib/src/products/agent-products.server.ts
---

The products addresses of the Tallaby API add and change products as the dashboard does. Names and texts are always in Arabic and English.

## List products

`GET /v1/products` · Permission: `store.read`

Newest first. With `updatedSince`, they come in the order they changed, the oldest change first.

| Parameter | Type | Required | Meaning |
| --- | --- | --- | --- |
| `search` | text | No | Words in the Arabic or English name, or part of a SKU |
| `status` | text | No | `active`, `draft` or `trash`. Left out: everything that isn't in Trash |
| `storeCategoryId` | id | No | One of [the store's categories](#list-the-stores-categories). A category includes every category inside it |
| `maxStock` | number | No | Only products whose `quantity` here is this much or less. Unlimited stock, pre-orders and bundles are left out |
| `updatedSince` | time | No | Only products that changed at this time or later, to keep a copy in sync. A variant's price or stock counts too |
| `limit`, `cursor` | number, text | No | [Pages](/developers/errors-and-limits#pages) |

- With `updatedSince` and no `status`, products in Trash come too, with `inTrash` as `true`, so your copy knows they left.
- `maxStock` looks at the whole product. To find one size or color that is running out, use [`lowStock` in the inventory](/developers/inventory#list-stock).

```bash
curl "https://api.tallaby.com/v1/products?status=active&search=shirt" \
  -H "Authorization: Bearer $TALLABY_KEY"
```

```json
{
  "data": [
    {
      "id": "6b1f3c0e-2a54-4c1d-9a43-0f3f6f1f7a10",
      "title": { "ar": "قميص قطن", "en": "Cotton shirt" },
      "status": "active",
      "inTrash": false,
      "currency": "EGP",
      "price": "349.00",
      "compareAtPrice": "450.00",
      "quantity": 24,
      "trackStock": true,
      "variants": 0,
      "sku": "SHIRT-01",
      "image": "https://example.com/shirt.webp",
      "storeCategoryId": null,
      "updatedAt": "2026-12-03T09:30:00.000Z"
    }
  ],
  "nextCursor": null
}
```

`variants` is how many variants the product has. `quantity` is the sum of their stock, or the product's own stock when it has none. `updatedAt` is the last change of the product or one of its variants.

## Get a product

`GET /v1/products/{id}` · Permission: `store.read`

```bash
curl https://api.tallaby.com/v1/products/6b1f3c0e-2a54-4c1d-9a43-0f3f6f1f7a10 \
  -H "Authorization: Bearer $TALLABY_KEY"
```

```json
{
  "data": {
    "id": "6b1f3c0e-2a54-4c1d-9a43-0f3f6f1f7a10",
    "status": "active",
    "inTrash": false,
    "sku": "SHIRT-01",
    "slug": "cotton-shirt",
    "url": "https://example.mytallaby.com/products/cotton-shirt",
    "currency": "EGP",
    "price": "349.00",
    "compareAtPrice": "450.00",
    "discountEndsAt": null,
    "quantity": 24,
    "trackStock": true,
    "isBundle": false,
    "bundleItems": null,
    "bundleAvailable": null,
    "images": ["https://example.com/shirt.webp"],
    "category": { "id": "0d0a4d3c-9d15-4b8e-8f58-5b7a3f1f2c11", "name": "Shirts", "nameAr": "قمصان" },
    "storeCategory": null,
    "condition": "new",
    "freeDelivery": false,
    "maxOrderQuantity": null,
    "weightGrams": 250,
    "copy": {
      "ar": { "title": "قميص قطن", "description": null, "bulletPoints": [] },
      "en": { "title": "Cotton shirt", "description": null, "bulletPoints": [] }
    },
    "variants": [
      {
        "id": "a2c4e6f8-1b3d-4f5a-8c7e-9d0b2f4a6c81",
        "title": { "ar": "أحمر", "en": "Red" },
        "price": "349.00",
        "compareAtPrice": null,
        "stock": 24,
        "sku": "SHIRT-01-1",
        "isDefault": true,
        "image": null
      }
    ],
    "createdAt": "2026-12-01T10:00:00.000Z",
    "updatedAt": "2026-12-03T09:30:00.000Z"
  }
}
```

| Field | Meaning |
| --- | --- |
| `status` | `active`: on the store. `draft`: hidden. `pending` and `rejected`: set by Tallaby |
| `price`, `compareAtPrice` | What the customer pays, and the higher price shown with a line through it |
| `quantity` | The product's own stock. With variants, each one has its own `stock` |
| `category`, `storeCategory` | Tallaby's category, and the store's own one |
| `copy` | The texts in each language, with the long text in `content` and the search texts in `metaTitle`, `metaDescription` and `keywords` |
| `isBundle`, `bundleItems`, `bundleAvailable` | For a [bundle](/marketing/product-bundles): what is inside it, and how many can be sold now |

## Add a product

`POST /v1/products` · Permission: `products.write`

These four are needed:

| Field | Type | Required | Meaning |
| --- | --- | --- | --- |
| `title` | object | Yes | The name as `ar` and `en`, up to 255 letters each |
| `price` | money | Yes | What the customer pays, such as `"349.00"` |
| `images` | list | Yes | 1 to 10 public `https` links to JPEG, PNG or WebP photos, up to 5 MB each. Tallaby copies them |
| `categoryId` | id | No | A [Tallaby category](#search-tallabys-categories). Needed, unless the store category you send was made from one |

And these are optional:

| Field | Type | Required | Meaning |
| --- | --- | --- | --- |
| `description` | object | No | The short text as `ar` and `en`, up to 5,000 letters |
| `content` | object | No | The long text as `ar` and `en`. Simple HTML works |
| `bulletPoints` | object | No | Lists of short points as `ar` and `en`, up to 10 each |
| `compareAtPrice` | money or null | No | The price before the discount. It must be higher than `price` |
| `discountEndsAt` | time or null | No | When the discount ends |
| `sku` | text | No | Your code. Left out: Tallaby makes one |
| `quantity` | number | No | The stock of a product without variants |
| `trackStock` | true or false | No | `false`: unlimited stock |
| `storeCategoryId` | id or null | No | One of [the store's categories](#list-the-stores-categories) |
| `storeCategoryName` | object | No | A store category by its name, as `en` and, if you want, `ar`. It is added if there is none |
| `variants` | list | No | [The variants](#variants), up to 100 |
| `freeDelivery` | true or false | No | No delivery cost for this product |
| `maxOrderQuantity` | number or null | No | The most one order can have |
| `condition` | text | No | `new`, `renewed`, `refurbished`, `used_like_new`, `used_very_good`, `used_good` or `used_acceptable` |
| `weightGrams` | number or null | No | The weight in grams |
| `seo` | object | No | For search engines, in `ar` and `en`: `metaTitle` (60 letters), `metaDescription` (160) and `keywords` (15). Left out: made from the name and text |
| `publish` | true or false | No | `false`: keep it as a draft. Left out: it goes live at once |

```bash
curl -X POST https://api.tallaby.com/v1/products \
  -H "Authorization: Bearer $TALLABY_KEY" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: product-shirt-01" \
  -d '{
    "title": {"ar": "قميص قطن", "en": "Cotton shirt"},
    "price": "349.00",
    "compareAtPrice": "450.00",
    "quantity": 24,
    "sku": "SHIRT-01",
    "categoryId": "0d0a4d3c-9d15-4b8e-8f58-5b7a3f1f2c11",
    "images": ["https://example.com/shirt.jpg"],
    "weightGrams": 250
  }'
```

You get `201` and the whole product, as in [get a product](#get-a-product). Read the `price` there, because the store's [price rounding](/apps/round-prices) may have changed it. Read the `status` too: an account that can't publish gets a `draft`.

One request can bring 30 new photos, the variants' photos included, and an account 1,000 photos or 1 GB a day. Over that, the answer is `image_failed`.

Digital products and bundles are made in the dashboard.

> [!NOTE]
> If the store was never published and has a theme, its first live product puts the website online, as in the dashboard.

### Variants

Give every variant the same options in the same order.

| Field | Type | Required | Meaning |
| --- | --- | --- | --- |
| `options` | list | Yes | 1 to 3 options, each with a `name` and a `value` |
| `options[].name` | object | Yes | Such as Color, as `ar` and `en` |
| `options[].value` | object | Yes | Such as Red, as `ar` and `en`. A color can have a `swatch`, such as `"#b91c1c"` |
| `price` | money | Yes | The variant's price |
| `compareAtPrice` | money | No | Its price before the discount |
| `stock` | number | No | Its stock. Left out: 0 |
| `sku` | text | No | Its code |
| `image` | text | No | An `https` link to its photo |
| `isDefault` | true or false | No | The one chosen when the page opens. Left out: the first |
| `id` | id | No | Only when you [change a product](#change-a-product): the variant to keep |

```json
{
  "variants": [
    {
      "options": [
        { "name": { "ar": "اللون", "en": "Color" }, "value": { "ar": "أحمر", "en": "Red", "swatch": "#b91c1c" } },
        { "name": { "ar": "المقاس", "en": "Size" }, "value": { "ar": "وسط", "en": "M" } }
      ],
      "price": "349.00",
      "stock": 12,
      "sku": "SHIRT-RED-M"
    }
  ]
}
```

## Change a product

`PATCH /v1/products/{id}` · Permission: `products.write`

Send only the fields to change. They are the fields of [a new product](#add-a-product) without `publish`, and some work differently here:

| Field | Type | Required | Meaning |
| --- | --- | --- | --- |
| `status` | text | No | `active` shows the product, and needs a photo. `draft` hides it |
| `images` | list | No | Replaces all the photos. Keep one by sending its address as the product gives it |
| `variants` | list | No | Replaces all the variants. Send the `id` of each one to keep. One you leave out is deleted, and `[]` deletes them all |
| `description`, `content` | object or null | No | `null` removes the text |

```bash
curl -X PATCH https://api.tallaby.com/v1/products/6b1f3c0e-2a54-4c1d-9a43-0f3f6f1f7a10 \
  -H "Authorization: Bearer $TALLABY_KEY" \
  -H "Content-Type: application/json" \
  -d '{"price": "299.00", "compareAtPrice": null, "status": "active"}'
```

The answer is the whole product. To change only stock, [change the inventory](/developers/inventory#change-stock): it can't undo an order that comes at the same moment.

> [!NOTE]
> Everything in the request is saved, or nothing. If you send `status` and the product can't be shown, you get an error and the other fields don't change either.

## Move a product to Trash

`DELETE /v1/products/{id}` · Permission: `products.write`

The product leaves the store and shoppers' carts at once. You can restore it for 30 days, then it is deleted for good.

```bash
curl -X DELETE https://api.tallaby.com/v1/products/6b1f3c0e-2a54-4c1d-9a43-0f3f6f1f7a10 \
  -H "Authorization: Bearer $TALLABY_KEY"
```

```json
{
  "data": { "id": "6b1f3c0e-2a54-4c1d-9a43-0f3f6f1f7a10", "inTrash": true }
}
```

## Restore a product from Trash

`POST /v1/products/{id}/restore` · Permission: `products.write`

It comes back with the status it had. A live product with no photo comes back as a draft. No body is needed, and the answer is the whole product.

```bash
curl -X POST https://api.tallaby.com/v1/products/6b1f3c0e-2a54-4c1d-9a43-0f3f6f1f7a10/restore \
  -H "Authorization: Bearer $TALLABY_KEY"
```

## List the store's categories

`GET /v1/categories` · Permission: `store.read`

The categories the seller made, all in one answer: each category, then everything inside it. A category can hold others, up to 5 levels. No parameters.

```bash
curl https://api.tallaby.com/v1/categories \
  -H "Authorization: Bearer $TALLABY_KEY"
```

```json
{
  "data": [
    {
      "id": "5f0b6b0a-6a3a-4c0e-8f5c-3f1c2b7d9e01",
      "name": "Men",
      "nameAr": "رجالي",
      "parentId": null,
      "parentName": null,
      "path": ["Men"],
      "pathAr": ["رجالي"],
      "platformCategoryId": null,
      "products": 12
    }
  ]
}
```

Send the `id` as a product's `storeCategoryId`. `parentId` is the category it sits directly in, and null for a main category. `path` lists the names from the main category down to it. `platformCategoryId` is the Tallaby category it was made from, if any.

## Search Tallaby's categories

`GET /v1/platform-categories` · Permission: `store.read`

Tallaby has one list of categories for all stores, and every product needs one of them. You get the 15 best matches. Pick the most exact one and send its `id` as `categoryId`. Only categories of physical products are here, because digital products and their categories are managed in the dashboard.

| Parameter | Type | Required | Meaning |
| --- | --- | --- | --- |
| `search` | text | Yes | Words in Arabic or English, up to 80 letters |

```bash
curl "https://api.tallaby.com/v1/platform-categories?search=shirts" \
  -H "Authorization: Bearer $TALLABY_KEY"
```

```json
{
  "data": [
    {
      "id": "0d0a4d3c-9d15-4b8e-8f58-5b7a3f1f2c11",
      "name": "Shirts",
      "nameAr": "قمصان",
      "parent": "Fashion",
      "parentAr": "أزياء"
    }
  ]
}
```
