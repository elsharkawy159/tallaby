---
title: Objects
description: Every object and field Liquid can read in a section, with its type. Products, categories, posts, store, menu and theme.
order: 13
group: Reference
updated: 2026-12-30
sources:
  - packages/store-sections/src/code/liquid-objects.ts
  - packages/store-sections/src/code/liquid-vocabulary.ts
  - packages/store-sections/src/code/render-code.server.tsx
  - packages/store-sections/src/code/shop-links.ts
---

Objects are your Tallaby store's data in Liquid. They hold only what a visitor can already see: there are no cost prices, stock counts, orders or customers.

> [!WARNING]
> Prices are whole numbers in the smallest unit: 250 pounds is `25000`. Always print them with a [money filter](/code/filters).

## Where each object works

| Object | Where it has a value |
| --- | --- |
| `section`, `shop`, `menu`, `request`, `routes`, `settings`, `localization` | Everywhere |
| `block` | Inside `{% for block in section.blocks %}` |
| `product` | On the product page and inside a product card. Anywhere else it is empty |
| `collection`, `article`, `image` | They are values of settings and of other objects, such as `section.settings.group` |

`store` is another name for `shop`.

## section

| Field | Type | Value |
| --- | --- | --- |
| `section.id` | text | The section's id on the page |
| `section.settings` | object | The values of its [settings](/code/settings), by id |
| `section.blocks` | list of `block` | Its blocks, in the seller's order |

## block

| Field | Type | Value |
| --- | --- | --- |
| `block.id` | text | The block's id. It doesn't change when blocks are reordered |
| `block.type` | text | Its type from the schema |
| `block.settings` | object | The values of its settings, by id |
| `block.attributes` | HTML | An attribute for the block's outer tag, so the editor can select it |

## product

| Field | Type | Value |
| --- | --- | --- |
| `product.id` | text | Use it in `data-tl-product` |
| `product.title` | text | The name, in the page's language |
| `product.handle` | text | The last part of its address |
| `product.url` | text | Its page, in the page's language |
| `product.price` | whole number | The price. With variants, the lowest one |
| `product.compare_at_price` | whole number or nothing | The price before the discount |
| `product.price_min`, `product.price_max` | whole number | The lowest and highest variant price |
| `product.available` | true or false | It can be bought |
| `product.featured_image` | `image` or nothing | The first photo |
| `product.images` | list of `image` | Up to 20 on the product page, up to 2 elsewhere |
| `product.variants` | list | Up to 50. Only on the product page |
| `product.vendor` | text | The brand. Only on the product page |
| `product.type` | text | The category's name. Only on the product page |
| `product.on_sale` | true or false | It has a higher price before the discount |
| `product.discount_percent` | whole number or nothing | The discount, for example `25` |
| `product.rating` | number or nothing | The average rating |
| `product.review_count` | whole number | The number of reviews. Only on the product page, `0` elsewhere |
| `product.question_count` | whole number | The number of public questions. Only on the product page, `0` elsewhere |
| `product.has_options` | true or false | The shopper has to open its page to buy it: it has variants, a minimum above 1 or a required field |
| `product.trending`, `product.seasonal` | true or false | The seller's marks |

Each item of `product.variants`:

| Field | Type | Value |
| --- | --- | --- |
| `id` | text | The variant's id |
| `title` | text | For example "Red / Large" |
| `price` | whole number | Its price |
| `available` | true or false | It is in stock |

```liquid
{% if product %}
  <h2>{{ product.title }}</h2>
  {% if product.price_min != product.price_max %}
    <p>{{ 'from' | t }} {{ product.price_min | money }}</p>
  {% else %}
    <p>{{ product.price | money }}</p>
  {% endif %}
  <ul>
    {% for variant in product.variants %}
      <li>{{ variant.title }}: {{ variant.price | money }}{% unless variant.available %} ({{ 'sold_out' | t }}){% endunless %}</li>
    {% endfor %}
  </ul>
{% endif %}
```

## image

| Field | Type | Value |
| --- | --- | --- |
| `image.src` | text | The photo's address. Print it with `image_url` |
| `image.alt` | text | The product's or category's name. Empty for a photo from an `image_picker` setting, so write your own |
| `image.width`, `image.height` | number or nothing | Usually empty. Set the size in your CSS |

## collection

A collection is a product category of the store.

| Field | Type | Value |
| --- | --- | --- |
| `collection.id` | text | The category's id |
| `collection.title` | text | Its name, in the page's language |
| `collection.handle` | text | Its key in the address |
| `collection.url` | text | The products page with this category open |
| `collection.image` | `image` or nothing | Its photo |
| `collection.products` | list of `product` | Up to 24 when the category was picked in a setting. Empty when it came from a source |
| `collection.products_count` | whole number | How many products it has |

## article

An article is a published blog post.

| Field | Type | Value |
| --- | --- | --- |
| `article.id` | text | The post's id |
| `article.title` | text | Its title |
| `article.url` | text | Its page |
| `article.excerpt` | text or nothing | Its short summary |
| `article.image` | `image` or nothing | Its photo |
| `article.published_at` | text or nothing | The date for machines (ISO) |
| `article.date` | text or nothing | The date for people, in the page's language |
| `article.author` | text or nothing | Who wrote it |
| `article.tags` | list of text | Its tags |

## shop

| Field | Type | Value |
| --- | --- | --- |
| `shop.name` | text | The store's name |
| `shop.url` | text | Its address |
| `shop.logo` | `image` or nothing | Its logo |
| `shop.currency` | text | The currency's code, such as `EGP` |
| `shop.locale` | text | The page's language: `ar` or `en` |
| `shop.dir` | text | The direction: `rtl` or `ltr` |
| `shop.description` | text or nothing | The store's description |
| `shop.phone`, `shop.email`, `shop.whatsapp` | text or nothing | The contact details as the seller wrote them |
| `shop.phone_url` | text or nothing | A `tel:` link |
| `shop.address` | text or nothing | The store's address on one line, in the page's language |
| `shop.email_url` | text or nothing | A `mailto:` link |
| `shop.whatsapp_url` | text or nothing | A link to the WhatsApp chat. Without a WhatsApp number, the phone's |
| `shop.whatsapp_number` | text or nothing | The WhatsApp number as text. Empty for a WhatsApp username |
| `shop.social` | list | The store's social accounts |
| `shop.payment_methods` | list | What the store's checkout offers |

Each item of `shop.social`:

| Field | Type | Value |
| --- | --- | --- |
| `platform` | text | For example `instagram` |
| `url` | text | The account's address |
| `name` | text | The platform's name, in the page's language |
| `icon` | HTML or nothing | Its icon, the size and colour of the text around it |

Each item of `shop.payment_methods`:

| Field | Type | Value |
| --- | --- | --- |
| `type` | text | The method's key |
| `name` | text | Its name, in the page's language |
| `image` | text or nothing | Its logo's address |
| `is_card` | true or false | The logo is a whole card, so it needs no frame |
| `icon` | HTML or nothing | An icon for methods with no logo |

```liquid
<p>{{ shop.name }}</p>
{% if shop.phone %}<a href="{{ shop.phone_url }}"><bdi dir="ltr">{{ shop.phone }}</bdi></a>{% endif %}
{% for account in shop.social %}
  <a href="{{ account.url }}" target="_blank" aria-label="{{ account.name }}">{{ account.icon }}</a>
{% endfor %}
{% for method in shop.payment_methods %}
  {% if method.image %}<img src="{{ method.image }}" alt="{{ method.name }}">{% else %}<span>{{ method.icon }} {{ method.name }}</span>{% endif %}
{% endfor %}
```

## menu

| Field | Type | Value |
| --- | --- | --- |
| `menu.links` | list | The store's pages, the home page first |

Each item of `menu.links`:

| Field | Type | Value |
| --- | --- | --- |
| `title` | text | The page's name |
| `url` | text | Its address, in the page's language |
| `active` | true or false | Always `false` today, so don't use it to mark the current page |

```liquid
<nav>
  {% for link in menu.links %}<a href="{{ link.url }}">{{ link.title }}</a>{% endfor %}
</nav>
```

## request

| Field | Type | Value |
| --- | --- | --- |
| `request.locale` | text | `ar` or `en` |
| `request.page_type` | text | `page`, `product` (the product page) or `catalog` (the cards on the products page) |
| `request.design_mode` | true or false | `true` in the editors, `false` in the store. Use it for hints that only the seller sees |

## routes

| Field | Type | Value |
| --- | --- | --- |
| `routes.root_url` | text | The home page |
| `routes.collections_url` | text | The products page |
| `routes.cart_url` | text | The cart |
| `routes.search_url` | text | The products page, which has the search |
| `routes.blog_url` | text | The blog |

They follow the page's language, so use them instead of writing `/products` yourself.

## settings

The store's [Brand & style](/design/design-system). Don't mix it up with `section.settings`. In CSS, use [the variables](/code/css-and-design-tokens) instead.

| Field | Type | Value |
| --- | --- | --- |
| `settings.colors` | object | `primary`, `secondary`, `background`, `foreground`, `muted`, `border`, `accent` and `destructive`, those the theme sets |
| `settings.font_heading`, `settings.font_body`, `settings.font_arabic` | text | Font names |
| `settings.border_radius` | number or nothing | The corner radius in pixels |
| `settings.container_max_width` | number or nothing | The content width in pixels |
| `settings.section_padding_y` | number or nothing | The space above and below sections in pixels |

## localization

| Field | Type | Value |
| --- | --- | --- |
| `localization.language` | object | `iso_code` (`ar` or `en`) and `name` (العربية or English) |
| `localization.direction` | text | `rtl` or `ltr` |
