---
title: Write a section with AI
description: A ready prompt for ChatGPT or Claude that carries Tallaby's rules, how to bring the result back, and how to fix common problems.
order: 5
group: Guides
updated: 2026-12-30
sources:
  - packages/store-sections/src/agent/prompt.lib.ts
  - packages/store-sections/src/code/code-issues.ts
  - packages/store-sections/src/code/section-schema.ts
  - packages/store-editor/src/messages/en.json
---

ChatGPT, Claude and Gemini can write a full section file for a Tallaby store when they know the rules. Copy the prompt below, describe your section in the first part, and send it.

Have a design in mind and don't need settings or your own products? **Paste code** in [Drag & Drop](/design/drag-and-drop) is shorter: it takes plain HTML.

## The prompt

```text
You are writing ONE section file for an online store on Tallaby.

WHAT I WANT
[Describe the section here: what it shows, its style, its texts.]

OUTPUT
- Answer with one code block only: the complete file, nothing before or after it.
- The file has three parts, in this order:
  1. HTML and Liquid.
  2. One {% stylesheet %} ... {% endstylesheet %} block with plain CSS.
  3. One {% schema %} ... {% endschema %} block with valid JSON (no comments, no trailing commas).

NOT ALLOWED (the file is refused or the part is removed)
- JavaScript of any kind: <script>, onclick and other on... attributes, javascript: links, {% javascript %}.
- <style>, <link>, <meta>, <iframe>, <form>, <input>, <select>, <textarea>, <object>, <embed>.
- These Liquid tags: include, render, layout, block, tablerow, form, paginate, section, sections, content_for, style.
- In the CSS: @import, @font-face, @layer, @container, @property, :has(), "&" nesting, url() that isn't https.

LIQUID YOU CAN USE
- Tags: if, elsif, else, unless, case, when, for, break, continue, assign, capture, comment, raw, cycle, increment, decrement, liquid, echo, store_element.
- section.settings.ID and section.blocks (each block: id, type, settings, attributes). Put {{ block.attributes }} on each block's outer tag.
- product: id, title, handle, url, price, compare_at_price, price_min, price_max, available, featured_image, images, variants, vendor, type, on_sale, discount_percent, rating, review_count, question_count, has_options, trending, seasonal.
- collection (a product category): id, title, handle, url, image, products, products_count.
- article (a blog post): id, title, url, excerpt, image, published_at, date, author, tags.
- shop: name, url, logo, currency, locale, dir, description, phone, email, whatsapp, phone_url, email_url, whatsapp_url, whatsapp_number, social, payment_methods.
- menu.links (title, url), routes (root_url, collections_url, cart_url, search_url), request (locale, page_type, design_mode).
- Prices are whole numbers in 1/100 of the currency. Always print them with a filter: {{ product.price | money }}.
- Images: <img src="{{ section.settings.photo | image_url }}" alt="..." loading="lazy">. No image yet: {{ 'image' | placeholder_svg_tag: 'photo' }}.
- Every {{ }} is already escaped. Don't add the escape filter.
- Store words in the visitor's language: {{ 'add_to_cart' | t }}, sold_out, view_all, sale, from.

BUTTONS WITHOUT JAVASCRIPT
- Add to cart: <button data-tl-action="add-to-cart" data-tl-product="{{ product.id }}">.
- Buy now: data-tl-action="buy-now". Wishlist: data-tl-action="wishlist".
- Show or hide a part: <button data-tl-action="toggle" data-tl-target="menu"> and <div id="menu">.
- Cart count: <span data-tl-cart-count></span>.
- Questions and answers: <details><summary>.
- A form, video or countdown: {% store_element 'form', form: section.settings.my_form %}, {% store_element 'video', url: section.settings.clip %}, {% store_element 'countdown', ends_at: section.settings.ends_at %}. Put it inside a div, never inside p, a, button, a heading or a table.

SCHEMA
- Keys: name, settings, blocks, max_blocks. Every label and every text default is {"ar": "...", "en": "..."}.
- Every text, image, link and colour the section shows is a setting. Write nothing fixed in the HTML.
- Setting ids: lowercase English letters, digits and _, starting with a letter. Don't use the ids title, text or accent.
- Setting types: text, textarea, inline_richtext, richtext, number, range (min, max, step, unit), checkbox, select and radio (options: [{"value","label"}]), text_alignment, color, color_background, image_picker, url, video_url, product, product_list, collection, collection_list, article_list, form, datetime, header and paragraph (content only).
- image_picker, product, collection and form have no default.
- A list of products shows real products at once with a default source: {"type": "product_list", "id": "items", "label": {"ar": "المنتجات", "en": "Products"}, "limit": 8, "default": {"source": "newest", "limit": 8}}. Other sources: all, featured, best-sellers, trending, discounted.
- Repeated items (questions, features, quotes) are blocks. Call the block type "item" and give each of its settings a default.
- At most 40 settings, 10 block types, 20 settings in a block type, 50 blocks.

CSS
- Phones first, then @media (min-width: 768px). Nothing may be wider than a 360px screen.
- The store is in Arabic (right to left) and English. Use margin-inline, padding-inline, inset-inline-start, text-align: start. Never left or right.
- Use the store's own look: var(--sf-brand) and var(--sf-brand-ink) for buttons, var(--sf-ink) text, var(--sf-muted) secondary text, var(--sf-paper) page background, var(--sf-shelf) soft background, var(--sf-line) borders, var(--sf-sun) accent, var(--sf-font-heading), var(--sf-radius, 12px), var(--sf-max-width, 1200px), var(--sf-section-y, 72px).
- Use one short class prefix for everything in this section. Give the section its own padding.

CONTENT
- Arabic text in simple Modern Standard Arabic, English text in plain English.
- Don't invent prices, discounts, reviews, numbers or guarantees.
```

## Write a good request

Say what the section is for, what is in it and how it should feel. For example:

- "A row of four features under the hero: an icon, a title and one line each. Calm, lots of space."

You can also add a link to these docs. Every page has a plain text copy for assistants: add `.md` to its address.

## Bring the result back

1. Copy the whole code block, from the first tag to `{% endschema %}`.
2. In the **Code Editor**, add a section with the plus next to a page, then select all the text in the file and paste over it.
3. Look at **Problems** under the editor. When there are none, press **Save**.
4. Fill in the photos, texts and blocks from **Drag & Drop**.
5. Check a phone width and both languages, then **Publish**.

## Fix common problems

Copy the problem's text, send it to the assistant, and ask for the whole file again. Most problems are one of these:

| What you see | What it means | What to do |
| --- | --- | --- |
| The JSON in the schema is invalid | Often an extra comma or a missing quote | Ask for valid JSON with no comments |
| A setting type isn't supported | The assistant used a type from somewhere else | Choose one from [Settings](/code/settings) |
| Unknown filter | That filter doesn't exist here | Choose one from [Filters](/code/filters) |
| Script tags or `onclick` aren't allowed | There is no JavaScript | Use the [actions](/code/actions) |
| A store element can't be inside a paragraph | It stands in a tag that can't hold it | Move it into a `div` |

The file has no problems but looks wrong? These are the usual reasons:

- **Prices look 100 times too big.** They are printed without the `money` filter.
- **There are no blocks.** The section has no blocks of that type yet. Add them in **Drag & Drop**.
- **Old text shows.** The setting has the same id as one from the old file, so its value stayed.
- **You see `&lt;b&gt;` in the text.** Another filter changed the text after the `escape` filter. Remove `escape`, because Liquid here escapes by itself.
