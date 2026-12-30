---
title: اكتب قسمًا بالذكاء الاصطناعي
description: نص جاهز ترسله إلى ChatGPT أو Claude وفيه قواعد طلبي، وكيف تنقل النتيجة إلى متجرك وتصلح المشاكل الشائعة.
order: 5
group: أدلة
updated: 2026-12-30
sources:
  - packages/store-sections/src/agent/prompt.lib.ts
  - packages/store-sections/src/code/code-issues.ts
  - packages/store-sections/src/code/section-schema.ts
  - packages/store-editor/src/messages/en.json
---

يستطيع ChatGPT وClaude وGemini كتابة ملف قسم كامل لمتجر طلبي إذا عرفوا القواعد. انسخ النص التالي، واكتب وصف قسمك في أوله، ثم أرسله.

لديك تصميم ولا تحتاج إلى إعدادات أو إلى منتجاتك؟ **الصق الكود** في [Drag & Drop](/design/drag-and-drop) أقصر، لأنه يأخذ HTML عاديًا.

## النص الجاهز

كتبناه بالإنجليزية لأن المساعدات تتبع القواعد بها أدق. اكتب وصف القسم بالعربية كما تشاء.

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

## اكتب طلبًا جيدًا

اذكر هدف القسم وما فيه والإحساس الذي تريده. أمثلة:

- «صف من أربع مميزات تحت الواجهة: أيقونة وعنوان وسطر لكل ميزة. شكل هادئ ومساحات واسعة.»

ويمكنك إضافة رابط من هذا الدليل. لكل صفحة نسخة نصية للمساعدات: أضف `.md` إلى عنوانها.

## انقل النتيجة إلى متجرك

1. انسخ مربع الكود كاملًا، من أول وسم إلى `{% endschema %}`.
2. في **محرر الكود** أضف قسمًا من علامة الزائد بجانب الصفحة، ثم حدّد كل النص في الملف والصق فوقه.
3. انظر إلى **المشاكل** أسفل المحرر. إذا لم توجد مشاكل فاضغط **حفظ**.
4. املأ الصور والنصوص والعناصر من **Drag & Drop**.
5. راجع عرض الهاتف واللغتين، ثم اضغط **نشر**.

## أصلح المشاكل الشائعة

انسخ نص المشكلة وأرسله إلى المساعد، واطلب الملف كاملًا مرة أخرى. معظم المشاكل واحدة من هذه:

| ما تراه | معناه | ماذا تفعل |
| --- | --- | --- |
| الـ JSON في الـ schema غير صحيح | غالبًا فاصلة زائدة أو علامة تنصيص ناقصة | اطلب JSON صحيحًا دون تعليقات |
| نوع الإعداد غير مدعوم | استخدم المساعد نوعًا من مكان آخر | اختر نوعًا من [الإعدادات](/code/settings) |
| الفلتر غير معروف | هذا الفلتر غير موجود هنا | اختر من [الفلاتر](/code/filters) |
| وسم script أو `onclick` غير مسموح | لا يوجد JavaScript | استخدم [الإجراءات](/code/actions) |
| لا يمكن وضع عنصر متجر داخل فقرة | موجود داخل وسم لا يقبله | انقله إلى داخل `div` |

لا توجد مشاكل في الملف لكن شكله خطأ؟ هذه هي الأسباب المعتادة:

- **الأسعار أكبر 100 مرة.** طُبعت دون فلتر `money`.
- **لا تظهر العناصر.** ليس في القسم عناصر من هذا النوع بعد. أضفها من **Drag & Drop**.
- **يظهر نص قديم.** رقم الإعداد (id) هو نفسه رقم إعداد في الملف القديم، فبقيت قيمته.
- **ترى `&lt;b&gt;` داخل النص.** غيّر فلتر آخر النص بعد فلتر `escape`. احذف `escape`، لأن Liquid هنا يحمي النص وحده.
