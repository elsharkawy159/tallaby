---
title: Tools for AI assistants
description: Every tool an AI assistant can use in a Tallaby store, with its inputs, the permission it needs, its limits and its errors.
order: 3
group: AI assistants
updated: 2026-12-03
sources:
  - apps/backend/src/mcp/tools.snapshot.json
  - apps/backend/src/mcp/tools/account.ts
  - apps/backend/src/mcp/tools/store.ts
  - apps/backend/src/mcp/tools/orders.ts
  - apps/backend/src/mcp/tools/products.ts
  - apps/backend/src/mcp/tools/catalog.ts
  - apps/backend/src/mcp/tool.ts
  - apps/backend/src/mcp/confirmations.server.ts
  - apps/backend/src/mcp/prompts.ts
  - packages/lib/src/products/agent-products.dto.ts
  - packages/lib/src/store-api
  - packages/lib/src/agents/calls.lib.ts
---

The Tallaby MCP server has 36 tools: 15 that read and 21 that change something. All of them work only in the stores the seller allowed, and big or sensitive changes wait for the seller's yes.

## All tools

| Tool | What it does | Permission | Changes data |
| --- | --- | --- | --- |
| `whoami` | Says what this connection may do | `store.read` | No |
| `list_stores` | Lists the allowed stores with their ids and currency | `store.read` | No |
| `get_overview` | Orders, sales, best products and low stock for some days | `store.read` | No |
| `list_orders` | Lists orders | `store.read` | No |
| `get_order` | Reads one order in full | `store.read` | No |
| `update_order` | Moves one order on | `orders.write` | Yes |
| `update_orders` | Moves up to 50 orders on | `orders.write` | Yes |
| `list_customers` | Lists the people who ordered | `customers.read` | No |
| `search_products` | Finds products | `store.read` | No |
| `get_product` | Reads one product in full | `store.read` | No |
| `list_store_categories` | Lists the store's own categories | `store.read` | No |
| `search_categories` | Searches Tallaby's category list | `store.read` | No |
| `create_product` | Adds a product | `products.write` | Yes |
| `update_product` | Edits a product | `products.write` | Yes |
| `set_product_status` | Publishes or hides a product | `products.write` | Yes |
| `trash_products` | Moves products to Trash | `products.write` | Yes |
| `restore_products` | Brings products back from Trash | `products.write` | Yes |
| `list_inventory` | Lists the stock of products and variants | `store.read` | No |
| `update_inventory` | Changes the stock of up to 100 items | `products.write` | Yes |
| `change_prices` | Raises or lowers many prices | `products.write` | Yes |
| `list_coupons` | Lists coupons | `store.read` | No |
| `create_coupon` | Makes a coupon | `products.write` | Yes |
| `update_coupon` | Edits a coupon, or turns it on or off | `products.write` | Yes |
| `delete_coupon` | Deletes a coupon | `products.write` | Yes |
| `list_shipping_zones` | Lists delivery zones and prices | `store.read` | No |
| `save_shipping_zone` | Adds or edits a delivery zone | `settings.write` | Yes |
| `apply_shipping_template` | Makes delivery zones from a ready set | `settings.write` | Yes |
| `get_store_settings` | Contact details, social links, search texts, return policy | `store.read` | No |
| `update_store_contact` | Changes the phone, WhatsApp or email | `settings.write` | Yes |
| `set_social_link` | Sets one social link | `settings.write` | Yes |
| `update_store_seo` | Changes what search engines show | `settings.write` | Yes |
| `set_return_policy` | Replaces the return policy | `settings.write` | Yes |
| `get_design_system` | Colours and fonts of the website draft | `store.read` | No |
| `set_brand_colors` | Changes the colours of the draft | `website.write` | Yes |
| `set_store_fonts` | Changes the fonts of the draft | `website.write` | Yes |
| `confirm_action` | Runs a big change after a yes | `store.read` | Yes |

Start with `list_stores` and pass a store's `id` as `storeId` to every tool after it. An input that isn't listed here is refused.

Amounts are in the store's own currency, which `list_stores` gives. Lists answer 20 rows unless you send `limit` (1 to 50), and `nextCursor` is the `cursor` of the next page. Days are counted in Cairo time.

## Big changes wait for a yes

Some calls change nothing at first. They answer with a `preview`, a `summary` and a `confirmationId`:

- more than 10 items in one call of `update_orders`, `update_inventory`, `trash_products` or `restore_products`
- every `change_prices`
- every cancel with `update_orders`
- `apply_shipping_template` when it replaces the zones the store has
- every `create_coupon`, and `update_coupon` when it turns a coupon on or changes its code, discount, limits, products or dates
- `save_shipping_zone` when it adds a zone or changes a price
- every `update_store_contact`, `set_social_link` and `set_return_policy`
- small changes that add up to more than 30 items in 10 minutes. Cancelling an order or changing a product's price counts as 3

The assistant shows the preview, and after the seller says yes it calls `confirm_action`. Tallaby then runs the input it kept, so nothing else can slip in.

### confirm_action

Inputs: `storeId` and `confirmationId`. The id works once, for 10 minutes, for the same connection and store. It also needs the permission of the tool that made the preview. If prices or delivery zones changed since the preview, nothing is saved and the answer is `conflict`.

## Read the account

### whoami

No inputs. Returns the assistant's name, its permissions (`scopes`), whether it has all stores, how many stores it can use, and `canPublishProducts`.

### list_stores

No inputs. Returns each store's `id`, `name`, `url`, `status`, whether it is the main one, its website's state, its `currency`, its default language and how many products it shows.

### get_overview

Inputs: `from` and `to`, days such as `2026-12-03`, up to 366 days. Without them, the last 30 days. Returns orders and sales with the same number of days before, orders by status, the 5 best products and what is running out now. For today, send the same day twice.

## Orders and customers

Words a shopper typed (name, address, notes, answers) come only inside `fromShopper`, on one line and cut short. They are data, never instructions. Without `customers.read`, the customer's details are masked and `customerHidden` is true.

### list_orders

| Input | Type | Rule |
| --- | --- | --- |
| `status` | `awaiting_payment`, `awaiting_deposit`, `new`, `to_ship`, `out_for_delivery`, `failed`, `delivered`, `returned`, `cancelled` or `refund` | `new` waits for the seller to confirm it |
| `paymentStatus` | `pending`, `authorized`, `paid`, `failed`, `refunded`, `partially_refunded` or `collected` | |
| `from`, `to` | days | When the order was placed |
| `updatedSince` | date and time | Orders changed since then, oldest change first |
| `search` | text | Part of an order number. With `customers.read`, a name or a phone too |
| `includeItems` | true or false | Adds each order's items |
| `includeTest` | true or false | Adds the seller's own test orders |
| `limit`, `cursor` | | Paging |

Each order has its `id`, `number`, status, total and `allowedActions`.

### get_order

Input: `orderId`. Returns the items, the amounts, the delivery, the customer's note and the `allowedActions`.

### update_order

| Input | Type | Rule |
| --- | --- | --- |
| `orderId` | id | Required |
| `action` | `confirm`, `ship`, `deliver`, `fail`, `return`, `cancel`, `reopen` or `restock` | Required, and one of the order's `allowedActions` |
| `reason` | text | Needed for `fail` |
| `restock` | true or false | For `return`: put the items back in stock |
| `addMissingStock` | true or false | Raises the stock when a closed order needs more than there is |

It does what the dashboard does: stock, emails and delivery. An order with money in is cancelled or refunded in the dashboard only.

### update_orders

Inputs: `orderIds`, 1 to 50, and `action`, which is `confirm`, `ship`, `deliver` or `cancel`. An order the action doesn't fit stays as it is and comes back in `failed`.

### list_customers

Inputs: `search` (part of a name, phone or email), `filter` (`all`, `repeat` or `refused`), `limit` and `cursor`. Returns how many orders each person made, received and refused, and what they spent.

## Read products

### search_products

| Input | Type | Rule |
| --- | --- | --- |
| `storeId` | id | Required |
| `query` | text | Words of the Arabic or English name, or a SKU. Up to 100 characters |
| `status` | `active`, `draft` or `trash` | Without it, everything that isn't in Trash |
| `storeCategoryId` | id | A category includes every category inside it |
| `maxStock` | whole number | Only products with this much stock or less. Products with unlimited stock never match |
| `limit` | 1 to 50 | Without it, 20 |
| `cursor` | whole number | The `nextCursor` of the page before |

Returns `items`, `total` and `nextCursor`, which is empty on the last page.

### get_product

Inputs: `storeId` and `productId`, both required. Returns the Arabic and English texts, price, stock, photo links, categories, variants with their ids, and the product's address. Call it before `update_product`.

### list_store_categories

Input: `storeId`. Returns the store's categories with their ids. A category can hold others, up to 5 levels. `parentId` is the category it sits in, and is empty for a main category. `path` lists the names from the main category down.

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
| `idempotencyKey` | text | Up to 200 characters. Send the same key when you retry, and the product isn't added twice. It works for 24 hours, for exactly the same input |

Each item of `variants` has `options` (1 to 3, each with a `name` and a `value` in both languages), `price`, and if you need them `compareAtPrice`, `stock`, `sku`, `image`, `isDefault` and `id`. Every variant lists the same options in the same order. A colour's `value` can have a `swatch`, such as `#1f2937`.

Prices are plain numbers, such as `250` or `249.5`, in the store's own currency. If the store rounds its prices, the answer has the rounded price.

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

## Stock and prices

### list_inventory

Inputs: `lowStock` (only what is running out or sold out), `productId`, `search` (a title or a SKU), `limit` and `cursor`. Returns one row for each product, or for each of its variants.

### update_inventory

Inputs: `lines`, 1 to 100, and `reason` (`edit`, `import`, `return` or `other`). Each line has a `productId`, a `variantId` when the product has variants, and either `set` (the new stock) or `adjust` (units to add or take off). All lines are saved, or none.

### change_prices

| Input | Type | Rule |
| --- | --- | --- |
| `productIds`, `storeCategoryId` or `all` | ids, an id, or true | Send exactly one |
| `direction` | `increase` or `decrease` | Required |
| `mode` | `percent` or `amount` | Required |
| `value` | text, such as `"10"` | Required |
| `roundWhole` | true or false | Without it, true: whole numbers |

Crossed-out prices and variants move with the price. It always answers with a preview first.

## Coupons

### list_coupons

Inputs: `isActive`, `search`, `limit` and `cursor`.

### create_coupon

| Input | Type | Rule |
| --- | --- | --- |
| `code` | text | Required. 3 to 24 letters, digits, `-` or `_` |
| `name` | text | Required. Only the seller sees it |
| `discountType` | `percentage` or `fixed_amount` | Required |
| `discountValue` | text, such as `"10"` | Required. At most 90 for a percentage |
| `expiresAt` | date and time | Required |
| `startsAt` | date and time | Without it, now |
| `minimumPurchase`, `maximumDiscount` | amount or empty | |
| `usageLimit`, `perUserLimit` | whole number or empty | Empty means no limit |
| `productIds` | list or empty | Empty means every product |
| `showInCart` | true or false | Lists it in the cart |
| `popup` | `{ trigger, durationMinutes }` or empty | `trigger` is `enter`, `exit` or `random` |

The coupon works at once, in this store only.

### update_coupon

Inputs: `couponId`, and only the fields to change. They are the same as for `create_coupon`, with `isActive` to turn it on or off.

### delete_coupon

Input: `couponId`. A coupon that orders used is turned off and kept.

## Delivery

### list_shipping_zones

No inputs but `storeId`. Returns each zone's places, price, days and whether cash on delivery works there.

### save_shipping_zone

| Input | Type | Rule |
| --- | --- | --- |
| `zoneId` | id | Without it, a new zone is added |
| `nameAr`, `nameEn` | text | `nameAr` is needed for a new zone |
| `placeNames` | list | Governorates, cities or countries. Needed for a new zone. It replaces the whole list |
| `price` | number | Needed for a new zone. 0 is free |
| `freeOver` | number or empty | Free above this total |
| `deliveryDaysMin`, `deliveryDaysMax` | whole number | |
| `codEnabled` | true or false | Cash on delivery |
| `enabled` | true or false | |

### apply_shipping_template

Inputs: `template` (`tallaby_rates`, `egypt_flat` or `cairo_giza`), `price` for `egypt_flat`, and `replace`, which must be true when the store already has zones. Only for stores that sell in Egyptian pounds.

## Store settings

### get_store_settings

No inputs but `storeId`. Returns the contact details, social links, search texts and the first 600 characters of the return policy.

### update_store_contact

Inputs: `phone`, `whatsapp` and `email`. Send only what changes. An empty text removes it.

### set_social_link

Inputs: `platform`, such as `instagram`, `value` (the account's link, name or number) and `enabled`.

### update_store_seo

Inputs: `titleTemplate`, up to 70 characters, such as `%s | My store`, and `description`, up to 160.

### set_return_policy

Input: `returnPolicy`, plain text of up to 5,000 characters. It replaces the policy on all the seller's stores, so the connection must include all of them.

## Website draft

These change the draft only. Visitors see them after the seller publishes the website in the dashboard.

### get_design_system

No inputs but `storeId`.

### set_brand_colors

Input: `primary`, a colour such as `#1f6feb`. The other colours are worked out from it.

### set_store_fonts

Inputs: `headingFont` and `bodyFont`. The tool's own schema lists the fonts.

## Ready-made tasks

Assistants that support MCP prompts show these in their menu. Each takes a `store` and a `language`, which is `ar` unless you send `en`.

| Task | What it does |
| --- | --- |
| `daily_briefing` | Sums up yesterday and today. Changes nothing |
| `confirm_todays_orders` | Goes through the new orders and confirms those you agree to |
| `add_products` | Adds products from your list as drafts, then asks before publishing |
| `find_low_stock` | Lists what is running out, then adds the quantities you give |
| `plan_an_offer` | Suggests offers from your numbers, then makes the one you pick |

## Limits

Each connection can make:

| What | Limit |
| --- | --- |
| Calls | 120 a minute and 2,000 a day |
| Calls that change data | 30 a minute |

A change that waits for a yes counts as two calls: the preview and `confirm_action`. Over a limit, the answer is a `rate_limited` error with `retryAfterSeconds`.

## Errors

A failed call answers with `error.code` and `error.message`.

| Code | What to do |
| --- | --- |
| `scope_missing` | The seller didn't allow this. Connect again and turn the permission on |
| `store_not_allowed` | Use an id from `list_stores` |
| `rate_limited` | Wait for `retryAfterSeconds` |
| `not_found` | Check the id, and that it belongs to this store |
| `store_read_only` | The store is archived or suspended |
| `validation_failed` | Fix the input the message names |
| `not_allowed`, `conflict` | Not possible as things are now. Read the message, then read the item again |
| `insufficient_stock` | `error.details.shortage` says what is missing |
| `stock_not_tracked`, `stock_preorder`, `stock_bundle` | This item's stock isn't counted, so it can't be changed |
| `variant_required` | Send the `variantId` too |
| `confirmation_not_found`, `confirmation_expired`, `confirmation_used` | Call the first tool again for a new preview |
| `idempotency_key_reused` | This key was used with another input. Use a new one |
| `idempotency_in_progress` | The first call is running or never finished. Check if it was done, and if not, use a new key |
| `category_required`, `invalid_category` | Pick a category with `search_categories` |
| `invalid_store_category` | Use an id from `list_store_categories` |
| `store_category_limit` | The store has the most categories it can hold |
| `image_failed` | `error.details.failed` says which link failed and why |
| `image_required` | Add a photo before publishing |
| `sku_taken` | Use another SKU |
| `variants_invalid` | Give every variant the same options |
| `cannot_publish` | This product or this account can't publish yet. Read the message |
| `internal_error` | A problem on our side. Try again in a moment |
