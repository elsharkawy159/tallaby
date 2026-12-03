---
title: CSS and the store's look
description: How a section's CSS stays inside it, the store's colour, font and radius variables, and rules for Arabic, English and phones.
order: 17
group: Reference
updated: 2026-12-03
sources:
  - packages/store-sections/src/code/scope-css.ts
  - packages/store-sections/src/core/theme.ts
  - packages/store-sections/src/agent/prompt.lib.ts
---

In a Tallaby code section you write plain CSS in the `{% stylesheet %}` block. It reaches this section only, so short class names are safe.

```liquid
<div class="note" style="--note-accent: {{ section.settings.accent_color }}">
  <h2 class="note__title">{{ section.settings.heading }}</h2>
  <p class="note__text">{{ section.settings.details }}</p>
</div>

{% stylesheet %}
.note {
  max-width: var(--sf-max-width, 1200px);
  margin-inline: auto;
  padding: 32px 20px;
  border-inline-start: 4px solid var(--note-accent);
  border-radius: var(--sf-radius, 12px);
  background: var(--sf-shelf);
  color: var(--sf-ink);
  text-align: start;
}
.note__title { margin: 0 0 8px; font-family: var(--sf-font-heading); font-size: 22px; }
.note__text { margin: 0; color: var(--sf-muted); line-height: 1.9; }

@media (min-width: 768px) {
  .note { padding: 48px; }
  .note__title { font-size: 30px; }
}
@media (prefers-reduced-motion: no-preference) {
  .note { animation: note-in 0.5s ease both; }
}
@keyframes note-in {
  from { opacity: 0; transform: translateY(12px); }
  to { opacity: 1; transform: none; }
}
{% endstylesheet %}

{% schema %}
{
  "name": { "ar": "ملاحظة", "en": "Note" },
  "settings": [
    { "type": "text", "id": "heading", "label": { "ar": "العنوان", "en": "Heading" }, "default": { "ar": "معلومة تهمك", "en": "Good to know" } },
    { "type": "textarea", "id": "details", "label": { "ar": "النص", "en": "Text" }, "default": { "ar": "اكتب الملاحظة هنا.", "en": "Write the note here." } },
    { "type": "color", "id": "accent_color", "label": { "ar": "لون الخط الجانبي", "en": "Side line colour" }, "default": "#fdad28" }
  ]
}
{% endschema %}
```

## CSS stays in its section

- `.note` becomes `.note` inside this section. The same class in another section isn't touched.
- `:root`, `html`, `body` and `:host` mean the section itself.
- `@keyframes` names belong to the section too, so two sections can both have `fade`.
- Sections start with no padding. Give yours its own space.

## The store's variables

Use these instead of fixed colours, and the section follows the store's [design system](/design/design-system).

| Variable | What it is |
| --- | --- |
| `--sf-brand` | Brand colour, for buttons and links |
| `--sf-brand-ink` | Text on the brand colour |
| `--sf-ink` | Main text |
| `--sf-muted` | Secondary text |
| `--sf-paper` | Page background |
| `--sf-shelf` | Soft background for panels |
| `--sf-surface` | Background of cards. Give it a second value: `var(--sf-surface, #fff)` |
| `--sf-line` | Borders |
| `--sf-sun` | Accent colour |
| `--sf-font-heading` | Heading font |
| `--sf-font-body` | Body font. Texts already use it |
| `--sf-radius` | Corner radius |
| `--sf-max-width` | Content width |
| `--sf-section-y` | Space above and below sections |

A theme may leave out the radius, the width and the spacing, so give them a second value, as in `var(--sf-radius, 12px)`. If the store has the light and dark switch, the variables change by themselves. Fixed colours don't.

## Use a setting in CSS

Liquid doesn't run in the stylesheet. Put the value in a variable on the outer tag, then read it in the CSS, as `--note-accent` does above.

## Arabic and English

The store shows the same section from right to left and from left to right. Name sides by start and end:

| Instead of | Write |
| --- | --- |
| `margin-left`, `margin-right` | `margin-inline-start`, `margin-inline-end` |
| `padding-left`, `padding-right` | `padding-inline-start`, `padding-inline-end` |
| `left`, `right` | `inset-inline-start`, `inset-inline-end` |
| `border-left` | `border-inline-start` |
| `text-align: left` | `text-align: start` |

Phone numbers and codes read from left to right in both languages, so put them in `<bdi dir="ltr">`.

## Phones first

- Write the basic rules for phones, then add `@media (min-width: 768px)` and wider.
- Nothing may be wider than 360 pixels. Use `minmax(0, 1fr)` in grids, `flex-wrap`, and `overflow-x: auto` on wide tables.
- Buttons need about 44 pixels of height to be easy to press.

## What isn't kept

| In your CSS | What happens |
| --- | --- |
| `@import`, `@font-face`, `@layer`, `@container`, `@property`, `@page`, `@namespace`, `@charset` | A problem when you save. `@media`, `@supports` and `@keyframes` are fine |
| `&` and rules inside rules | Removed |
| `:has()`, `:host()`, `::part`, `::slotted` | That selector is removed |
| `body + div` and other selectors that reach outside | Removed |
| `url()` that isn't `https` or a path | That line is removed |
| A backslash in a value or a condition | That line is removed, so write characters such as "→" as they are |

Fonts are the store's. Choose them in the design system, not in the code.
