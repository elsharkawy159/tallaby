---
title: The section file
description: The format of a section file. Liquid and HTML, one stylesheet, one schema, and what each key of the schema does.
order: 10
group: Reference
updated: 2026-12-03
sources:
  - packages/store-sections/src/code/section-file.ts
  - packages/store-sections/src/code/section-schema.ts
  - packages/store-sections/src/agent/section-ops.ts
---

A Tallaby code section is one text file: a template, then a stylesheet, then a schema. Only the template is required.

```liquid
<div class="promo">
  <h2 class="promo__title">{{ section.settings.heading }}</h2>
  <ul class="promo__list">
    {% for block in section.blocks %}
      <li {{ block.attributes }}>{{ block.settings.line }}</li>
    {% endfor %}
  </ul>
</div>

{% stylesheet %}
.promo { padding: 40px 20px; background: var(--sf-shelf); color: var(--sf-ink); }
.promo__title { margin: 0 0 12px; font-family: var(--sf-font-heading); }
.promo__list { margin: 0; padding-inline-start: 20px; line-height: 2; }
{% endstylesheet %}

{% schema %}
{
  "name": { "ar": "لماذا متجرنا", "en": "Why our store" },
  "settings": [
    { "type": "text", "id": "heading", "label": { "ar": "العنوان", "en": "Heading" }, "default": { "ar": "لماذا متجرنا؟", "en": "Why our store?" } }
  ],
  "blocks": [
    {
      "type": "item",
      "name": { "ar": "سطر", "en": "Line" },
      "settings": [
        { "type": "text", "id": "line", "label": { "ar": "النص", "en": "Text" }, "default": { "ar": "اكتب ميزة هنا", "en": "Write a benefit here" } }
      ]
    }
  ],
  "max_blocks": 8,
  "presets": [
    {
      "name": { "ar": "ثلاثة أسطر", "en": "Three lines" },
      "blocks": [{ "type": "item" }, { "type": "item" }, { "type": "item" }]
    }
  ]
}
{% endschema %}
```

## The three parts

| Part | How many | What goes in it | Size |
| --- | --- | --- | --- |
| Template | 1 | HTML and Liquid | 64 KB |
| `{% stylesheet %}` … `{% endstylesheet %}` | 0 or 1 | CSS | 32 KB |
| `{% schema %}` … `{% endschema %}` | 0 or 1 | JSON | No limit of its own |
| The whole file | 1 | All three | 100 KB, or the editor can't check and preview it |

- Put the two blocks at the top level of the file, not inside an `if` or a `for`.
- A second stylesheet or schema is a problem, and only the first is kept.
- Liquid doesn't run inside the stylesheet or the schema. To use a setting in CSS, pass it as a variable. See [CSS and the store's look](/code/css-and-design-tokens).
- `{% javascript %}` isn't allowed.

## Keys of the schema

| Key | Type | What it does |
| --- | --- | --- |
| `name` | text or `{ "ar", "en" }` | The section's name in the editors, up to 200 characters |
| `settings` | list | The section's fields, up to 40. See [Settings](/code/settings) |
| `blocks` | list | The types of repeated items, up to 10 |
| `max_blocks` | number | The most blocks the seller can add, 1 to 50. Without it, 50 |
| `presets` | list | Named starting sets of `settings` and `blocks`, up to 5 |
| `default` | object | One starting set of `settings` and `blocks` |
| `tag` | `section`, `div`, `article`, `aside`, `header` or `footer` | Accepted and kept, with no effect today |
| `class` | class names | Accepted and kept, with no effect today |

Any other key is a problem, so a typing mistake never passes quietly.

> [!NOTE]
> `presets` and `default` are kept in the file, but pasting a file in an editor doesn't add their blocks. The seller adds blocks from the section's fields. To start with three blocks, use the trick in [the Code Editor](/code/code-editor): name the block type `item`.

## Blocks

A block type has a `type`, a `name` and its own `settings`, up to 20.

- `type` follows the same rule as a setting id: a lowercase letter first, then lowercase letters, digits and `_`, up to 40 characters.
- Blocks have one level. A block can't hold other blocks.
- The seller adds, removes and reorders them, and `section.blocks` gives them in that order.

## Labels in two languages

`name`, `label`, `info`, `placeholder`, option labels and the `content` of `header` and `paragraph` can be one text, or `{ "ar": "…", "en": "…" }`. With two, the seller sees the one for the dashboard's language. Give both keys when you use the object form.

## What happens to saved values

The seller's values are kept apart from the file. When you save a changed file:

- A value stays when its setting still exists with the same id and accepts it.
- A value that no longer fits goes back to the setting's default.
- Values of removed settings and blocks of removed types are dropped.

Rename a setting and its old value is gone, so keep ids that the seller has already filled.
