---
title: Buttons and actions
description: Add to cart, buy now, wishlist, show and hide, the cart count and in-page links, all with attributes and no JavaScript.
order: 16
group: Reference
updated: 2026-12-25
sources:
  - packages/store-sections/src/code/code-actions.ts
  - packages/store-sections/src/render/code-actions.client.ts
  - apps/ecommerce/app/[locale]/(shop)/storefront/[subdomain]/_components/code-actions.client.tsx
  - apps/ecommerce/lib/store-site/code-product.lib.ts
  - apps/ecommerce/lib/store-site/code-search-link.lib.ts
---

A Tallaby code section can't run JavaScript, but its buttons can still work. Add an attribute to a button, and the store does the rest.

## The attributes

| Attribute | Value | What it does |
| --- | --- | --- |
| `data-tl-action` | `add-to-cart`, `buy-now`, `wishlist` or `toggle` | What a press does |
| `data-tl-product` | A product's id, usually `{{ product.id }}` | The product of the first three actions |
| `data-tl-target` | The `id` of an element in the same section | What `toggle` shows and hides |
| `data-tl-cart-count` | Nothing | Its text becomes the number of items in the cart |

Any other attribute that starts with `data-tl-` is removed.

## add-to-cart and buy-now

```liquid
{% if product.available %}
  <button data-tl-action="add-to-cart" data-tl-product="{{ product.id }}">{{ 'add_to_cart' | t }}</button>
  <button data-tl-action="buy-now" data-tl-product="{{ product.id }}">{{ section.settings.buy_label }}</button>
{% else %}
  <span>{{ 'sold_out' | t }}</span>
{% endif %}
```

- `add-to-cart` adds one piece and tells the shopper, like the store's own buttons.
- `buy-now` adds one piece and opens checkout. If the product is already in the cart, it goes straight to checkout.
- When `product.has_options` is true, both open the product's page, because the shopper has to choose first.
- Stock, minimum quantity and price are always checked by the store. A changed id in the HTML can't get around them.
- While it works, the button has `aria-busy="true"`. Style it if you like.

Put the action on a link and the button still works if scripts fail to load: the link opens the product's page.

```liquid
<a href="{{ product.url }}" data-tl-action="add-to-cart" data-tl-product="{{ product.id }}">{{ 'add_to_cart' | t }}</a>
```

## wishlist

```liquid
<button class="heart" data-tl-action="wishlist" data-tl-product="{{ product.id }}" aria-label="{{ 'add_to_wishlist' | t }}">♥</button>
```

Adds the product to the shopper's wishlist, or takes it out. A visitor who isn't signed in is asked to sign in. The button has `aria-pressed="true"` while the product is in the wishlist, so the on state is `.heart[aria-pressed="true"]` in your CSS.

## toggle

```liquid
<button class="help" data-tl-action="toggle" data-tl-target="size-help">{{ 'show_details' | t }}</button>

<div class="help__panel" id="size-help">
  <p>{{ section.settings.size_note }}</p>
</div>
```

The button shows and hides the element with that `id`. Use it for phone menus and panels.

- The part starts hidden by itself. Don't hide it in your CSS.
- While it is open it has the attribute `data-tl-open`, and the button has `aria-expanded="true"`.
- `Escape` closes it, and so does a link inside it that goes to another part of the page.
- If the button isn't shown on a wide screen, the part follows your CSS there. So a menu can be a panel on phones and a row on computers.
- For questions and answers, use `details` and `summary`. They need no attribute.

## The cart count

```liquid
<a href="{{ routes.cart_url }}">
  {{ section.settings.cart_label }}
  <span class="count" data-tl-cart-count></span>
</a>
```

The number appears when the cart has items and the element is hidden when it is empty. Over 99 it shows `99+`. Keep the element empty in your code.

## A search button

```liquid
<a href="{{ routes.search_url }}" aria-label="Search">🔍</a>
```

A link to the shop page with "search" in its `aria-label` or text opens the search box on the same page. A link with any other name opens the shop page.

## Links inside the page

```liquid
<a href="#sizes">{{ section.settings.link_label }}</a>

<div id="sizes">{{ section.settings.size_table }}</div>
```

A link to `#sizes` scrolls to the element with `id="sizes"`. It looks in its own section first, then in the page's other code sections.

Ids are changed when the page is drawn, so two sections can use the same one. `data-tl-target`, `href="#…"` and `aria-controls` still work, but `#sizes { … }` in your CSS doesn't. Use classes for styles.

## Moving parts in converted sections

**Convert to code** writes sliders, before and after photos, photo dots and counting numbers with attributes that start with `data-carousel`, `data-sf-` and `data-hs-`. The store's own scripts use them. Leave them as they are and change the texts, photos and CSS around them.
