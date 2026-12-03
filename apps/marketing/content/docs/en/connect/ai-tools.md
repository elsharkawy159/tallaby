---
title: Tools for AI assistants
description: Every tool an AI assistant can use in a Tallaby store, with its inputs, the permission it needs, its limits and its errors.
order: 3
group: AI assistants
updated: 2026-12-03
sources:
  - apps/backend/src/mcp/tools/account.ts
  - apps/backend/src/mcp/tools/products.ts
  - apps/backend/src/mcp/tool.ts
  - packages/lib/src/products/agent-products.dto.ts
  - packages/lib/src/products/agent-products.server.ts
  - packages/lib/src/agents/calls.lib.ts
---

The Tallaby MCP server has 11 tools: 6 that read and 5 that change products. All of them work only in the stores the seller allowed.

## All tools

| Tool | What it does | Permission | Changes data |
| --- | --- | --- | --- |
| `whoami` | Says what this connection may do | `store.read` | No |
| `list_stores` | Lists the allowed stores with their ids | `store.read` | No |
| `search_products` | Finds products | `store.read` | No |
| `get_product` | Reads one product in full | `store.read` | No |
| `list_store_categories` | Lists the store's own categories | `store.read` | No |
| `search_categories` | Searches Tallaby's category list | `store.read` | No |
| `create_product` | Adds a product | `products.write` | Yes |
| `update_product` | Edits a product | `products.write` | Yes |
| `set_product_status` | Publishes or hides a product | `products.write` | Yes |
| `trash_products` | Moves products to Trash | `products.write` | Yes |
| `restore_products` | Brings products back from Trash | `products.write` | Yes |

Start with `list_stores` and pass a store's `id` as `storeId` to every tool after it. An input that isn't listed here is refused.

## Read the account

### whoami

No inputs. Returns the assistant's name, its permissions (`scopes`), whether it has all stores, how many stores it can use, and `canPublishProducts`.

### list_stores

No inputs. Returns each store's `id`, `name`, `url`, `status`, whether it is the main one, its website's state, its default language and how many products it shows.

## Read products

### search_products

| Input | Type | Rule |
| --- | --- | --- |
| `storeId` | id | Required |
| `query` | text | Words of the Arabic or English name, or a SKU. Up to 100 characters |
| `status` | `active`, `draft` or `trash` | Without it, everything that isn't in Trash |
| `storeCategoryId` | id | A main category includes its sub-categories |
| `maxStock` | whole number | Only products with this much stock or less. Products with unlimited stock never match |
| `limit` | 1 to 50 | Without it, 20 |
| `cursor` | whole number | The `nextCursor` of the page before |

Returns `items`, `total` and `nextCursor`, which is empty on the last page.

### get_product

Inputs: `storeId` and `productId`, both required. Returns the Arabic and English texts, price, stock, photo links, categories, variants with their ids, and the product's address. Call it before `update_product`.

### list_store_categories

Input: `storeId`. Returns the store's categories with their ids. Categories have two levels: `parentId` is empty for a main category.

### search_categories

| Input | Type | Rule |
| --- | --- | --- |
| `storeId` | id | Required |
| `query` | text | Required. Arabic or English, up to 80 characters |
| `productKind` | `physical` or `digital` | Without it, `physical` |

Returns up to 15 matches. Every product needs one of these categories.

## Change products

### create_product

| Input | Type | Rule |
| --- | --- | --- |
| `storeId` | id | Required |
| `title` | `{ ar, en }` | Required, both languages, up to 255 characters |
| `price` | number | Required. What the customer pays, more than 0 |
| `images` | list of links | Required, 1 to 10. Public `https` links to JPEG, PNG or WebP, up to 5 MB each |
| `categoryId` | id | From `search_categories`. Needed unless the store category already has one |
| `description` | `{ ar, en }` | Up to 5,000 characters |
| `content` | `{ ar, en }` | The long description, HTML or plain text, up to 50,000 characters |
| `bulletPoints` | `{ ar: [], en: [] }` | Up to 10, of up to 300 characters |
| `seo` | `{ ar, en }` | `metaTitle` (60), `metaDescription` (160) and `keywords` (15, of up to 40 characters) |
| `compareAtPrice` | number or empty | The price before the discount. It counts only when it is higher than `price` |
| `discountEndsAt` | date and time | When the discount ends |
| `quantity` | whole number | Stock, for a product with no variants |
| `trackStock` | true or false | `false` means unlimited stock |
| `sku` | text | Up to 100 characters. One product per SKU |
| `storeCategoryId` | id | From `list_store_categories` |
| `storeCategoryName` | `{ ar, en }` | Finds a store category by its name, or adds it. `en` is required |
| `variants` | list | Up to 100. See below |
| `freeDelivery` | true or false | |
| `maxOrderQuantity` | 1 to 10,000 | The most one order can have |
| `condition` | `new`, `renewed`, `refurbished`, `used_like_new`, `used_very_good`, `used_good` or `used_acceptable` | Without it, `new` |
| `weightGrams` | whole number | The weight for shipping |
| `publish` | true or false | `false` keeps it as a draft. Without it, a product with a photo goes live |
| `idempotencyKey` | text | Up to 200 characters. Send the same key when you retry, and the product isn't added twice. It works for 24 hours |

Each item of `variants` has `options` (1 to 3, each with a `name` and a `value` in both languages), `price`, and if you need them `compareAtPrice`, `stock`, `sku`, `image`, `isDefault` and `id`. Every variant lists the same options in the same order. A colour's `value` can have a `swatch`, such as `#1f2937`.

Prices are plain numbers, such as `250` or `249.5`, in the store's own currency. The tools' descriptions speak of Egyptian pounds, so tell the assistant the currency if your store uses another one. If the store rounds its prices, the answer has the rounded price.

### update_product

Inputs: `storeId`, `productId`, and only the fields to change. They are the same as for `create_product`, without `publish` and `idempotencyKey`.

- `title`, `description`, `content` and `bulletPoints` need both languages.
- `images` replaces the whole list. Keep a photo by sending its link from `get_product`.
- `variants` replaces the whole list. Send the `id` of each variant you keep, leave one out to delete it, or send an empty list to remove them all.
- It doesn't publish or hide a product. Use `set_product_status`.

### set_product_status

Inputs: `storeId`, `productId` and `status`, which is `active` or `draft`. A product needs a photo to be `active`.

### trash_products

Inputs: `storeId` and `productIds`, 1 to 50. The products leave the store and shoppers' carts. They can come back for 30 days.

### restore_products

Inputs: `storeId` and `productIds`, 1 to 50. Each product comes back with the status it had. One with no photo comes back as a draft.

## Limits

Each connection can make:

| What | Limit |
| --- | --- |
| Calls | 120 a minute and 2,000 a day |
| Calls that change data | 30 a minute |

Over a limit, the answer is a `rate_limited` error with `retryAfterSeconds`.

## Errors

A failed call answers with `error.code` and `error.message`.

| Code | What to do |
| --- | --- |
| `scope_missing` | The seller didn't allow this. Connect again and turn the permission on |
| `store_not_allowed` | Use an id from `list_stores` |
| `rate_limited` | Wait for `retryAfterSeconds` |
| `not_found` | Check the store's or the product's id |
| `store_read_only` | The store is archived or suspended |
| `category_required`, `invalid_category` | Pick a category with `search_categories` |
| `invalid_store_category` | Use an id from `list_store_categories` |
| `store_category_limit` | The store has the most categories it can hold |
| `image_failed` | `error.details.failed` says which link failed and why |
| `image_required` | Add a photo before publishing |
| `sku_taken` | Use another SKU |
| `variants_invalid` | Give every variant the same options |
| `cannot_publish` | This product or this account can't publish yet. Read the message |
| `internal_error` | A problem on our side. Try again in a moment |
