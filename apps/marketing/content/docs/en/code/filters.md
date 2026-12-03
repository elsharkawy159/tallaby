---
title: Filters
description: Every Liquid filter you can use. Money, photos, links and store words in detail, then the standard filters in short tables.
order: 14
group: Reference
updated: 2026-12-03
sources:
  - packages/store-sections/src/code/liquid-filters.ts
  - packages/store-sections/src/code/liquid-vocabulary.ts
  - packages/store-sections/src/code/liquid.server.ts
---

In Tallaby's Liquid, a filter changes a value before it is printed. Write it after the value and a `|`. Options come after a colon: `{{ value | filter: option }}`.

An unknown filter is a problem when you save, so a typing mistake never reaches visitors.

## Money

Prices are whole numbers in the smallest unit of the currency, so 250 pounds is `25000`.

```liquid
{{ 25000 | money }}
{{ 125050 | money }}
{{ 25000 | money_with_currency }}
{{ 25000 | money_without_trailing_zeros }}
{{ 125050 | money_without_currency }}
{{ 25000 | money_with_symbol }}
```

| Filter | Input | Arabic page | English page |
| --- | --- | --- | --- |
| `money` | `25000` | 250 جنيه | 250 EGP |
| `money` | `125050` | 1,250.5 جنيه | 1,250.5 EGP |
| `money_with_currency` | `25000` | 250 EGP | 250 EGP |
| `money_without_trailing_zeros` | `25000` | 250 جنيه | 250 EGP |
| `money_without_currency` | `125050` | 1,250.5 | 1,250.5 |
| `money_with_symbol` | `25000` | 250 جنيه | 250 EGP |

- The currency's name is the one the store shows. `money_with_currency` always ends with the three-letter code.
- Whole amounts never show decimals, so `money` and `money_without_trailing_zeros` give the same result.
- `money_with_symbol` draws the currency's symbol when the store uses one, such as the Saudi riyal symbol. Otherwise it is the same as `money`.
- Use `money_without_currency` for the struck-through price beside the real one.

## Photos and links

```liquid
{{ section.settings.photo | image_url }}
{{ section.settings.photo | image_tag: class: 'photo', alt: 'A cup', width: 600, height: 400 }}
{{ 'image' | placeholder_svg_tag: 'photo' }}
{{ 'Shop now' | link_to: '/products', 'All products' }}
```

| Filter | Options | Result |
| --- | --- | --- |
| `image_url` | `width` and `height` are accepted | The photo's address, unchanged |
| `image_tag` | `alt`, `class`, `width`, `height`, `loading` (`lazy`, or `eager` for the first photo of the page) | A whole `img` tag |
| `placeholder_svg_tag` | A class name | A gray picture for when there is no photo yet |
| `link_to` | The address, then a title | The text as a link. An unsafe address gives the text alone |

You don't ask for a smaller photo yourself. In the store, an `img` with no `srcset` gets smaller copies of your photo for phones. Add `sizes` to say how wide the photo is drawn:

```liquid
<img src="{{ section.settings.photo | image_url }}" alt="{{ section.settings.heading }}" sizes="(min-width: 900px) 50vw, 100vw" loading="lazy">
```

## Words and numbers

```liquid
{{ 'add_to_cart' | t }}
{{ 'Summer Sale 2026!' | handleize }}
{{ 4.666 | format_number: 1 }}
{{ 1250 | format_number }}
```

| Filter | Input | Result |
| --- | --- | --- |
| `t` | `add_to_cart` | "Add to cart", or أضف إلى السلة on an Arabic page |
| `handleize` | Summer Sale 2026! | `summer-sale-2026`. Arabic letters stay |
| `format_number` | `4.666` with the option `1` | `4.7`, in the page's digits: ٤٫٧ on an Arabic page |
| `format_number` | `1250` | `1,250`, or ١٬٢٥٠ on an Arabic page |

The words `t` knows. Any other text comes back as it is:

| Key | English | Arabic |
| --- | --- | --- |
| `add_to_cart` | Add to cart | أضف إلى السلة |
| `sold_out` | Sold out | نفدت الكمية |
| `out_of_stock` | Out of Stock | غير متوفر |
| `sale` | Sale | خصم |
| `from` | From | يبدأ من |
| `price` | Price | السعر |
| `quantity` | Quantity | الكمية |
| `view_all` | View all | عرض الكل |
| `search` | Search | بحث |
| `menu`, `open_menu`, `close_menu` | Menu, Open menu, Close menu | القائمة، افتح القائمة، اقفل القائمة |
| `add_to_wishlist` | Add to wishlist | أضف للمفضلة |
| `trending`, `seasonal` | Trending, Seasonal | رائج، موسمي |
| `previous`, `next` | Previous, Next | السابق، التالي |
| `show_details`, `show_product` | Show details, Show product | اعرض التفاصيل، اعرض المنتج |
| `slides`, `slide`, `pause_slides` | Featured, Slide, Pause slideshow | عروض مميزة، الشريحة، إيقاف العرض |
| `compare_handle` | Move the handle to compare before and after | حرّك الفاصل للمقارنة بين قبل وبعد |

## Standard filters: text

| Filter | Result |
| --- | --- |
| `append`, `prepend` | Adds text after or before |
| `upcase`, `downcase`, `capitalize` | Changes the case |
| `strip`, `lstrip`, `rstrip` | Removes white space at both ends, the start or the end |
| `squish`, `normalize_whitespace` | Turns repeated white space into one space. `squish` also trims the ends |
| `strip_html` | Removes HTML tags |
| `strip_newlines`, `newline_to_br` | Removes line breaks, or adds `<br>` before them |
| `replace`, `replace_first`, `replace_last` | Replaces every match, the first or the last |
| `remove`, `remove_first`, `remove_last` | Removes every match, the first or the last |
| `truncate` | Cuts to a number of characters, with "..." counted in it |
| `truncatewords` | Cuts to a number of words |
| `split` | Cuts text into a list |
| `slice` | A part of a text or a list: the start, then the length |
| `slugify` | Text for an address, like `handleize` |
| `number_of_words` | Counts the words |
| `default` | Another value when this one is empty, missing or `false` |
| `raw` | Prints HTML without escaping it |
| `escape`, `escape_once`, `xml_escape` | Escapes HTML, once. Output is already escaped, so you don't need them |

## Standard filters: numbers

| Filter | Result |
| --- | --- |
| `plus`, `minus`, `times` | Adds, subtracts, multiplies |
| `divided_by` | Divides. `5` by `2` is `2.5`. For whole numbers only, add `true` as a second option |
| `modulo` | What is left after dividing |
| `round`, `floor`, `ceil` | Rounds to the nearest, down or up. `round: 1` keeps one decimal |
| `abs` | Without the minus sign |
| `at_least`, `at_most` | Not under, or not over, a number |
| `to_integer` | Text as a number |

## Standard filters: lists

| Filter | Result |
| --- | --- |
| `size` | How many items, or characters of a text |
| `first`, `last` | The first or last item |
| `join` | One text, with something between the items |
| `array_to_sentence_string` | One text: "a, b, and c" |
| `map` | One field of every item |
| `where`, `reject` | The items whose field has a value, or the others |
| `find`, `find_index` | The first such item, or its place |
| `has` | `true` when there is such an item |
| `group_by` | Groups by a field. Each group has `name` and `items` |
| `sort`, `sort_natural` | Sorted, by a field if you give one. `sort_natural` ignores the case |
| `reverse` | In the opposite order |
| `uniq` | Without repeats |
| `compact` | Without empty items |
| `concat` | Two lists as one |
| `push`, `unshift` | With an item added at the end or the start |
| `pop`, `shift` | Without the last or the first item |
| `sum` | The total, of a field if you give one |
| `sample` | A random item. Your section can be kept for a minute, so it doesn't change on every visit |

`where_exp`, `reject_exp`, `group_by_exp`, `has_exp`, `find_exp` and `find_index_exp` aren't available. Use `for` with `if`.

## Standard filters: dates

| Filter | Result for 3 December 2026 |
| --- | --- |
| `date` | Your format: `date: '%d/%m/%Y'` gives 03/12/2026 |
| `date_to_string` | 03 Dec 2026 |
| `date_to_long_string` | 03 December 2026 |
| `date_to_xmlschema`, `date_to_rfc822` | The formats of feeds and email |

Month names come in English. For a blog post use `article.date`, which follows the page's language. `'now'` can be up to a minute old, because a drawn section is kept for a minute.

## Standard filters: data and addresses

| Filter | Result |
| --- | --- |
| `url_encode`, `cgi_escape` | Text for the query of an address, with `+` for a space |
| `uri_escape` | Text for an address, with `%20` for a space |
| `url_decode` | Back to plain text |
| `json`, `jsonify`, `inspect` | The value as JSON, useful while you test |
| `base64_encode`, `base64_decode` | To and from Base64 |
| `sha256`, `hmac_sha256` | A fingerprint of the text |
