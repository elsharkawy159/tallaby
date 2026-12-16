---
title: Motion
description: Make parts of a code section appear on scroll, move with the page or fill in, with attributes and CSS only, no JavaScript.
order: 16.5
group: Reference
updated: 2026-12-16
sources:
  - packages/store-sections/src/code/code-actions.ts
  - packages/store-sections/src/code/sanitize-code.ts
  - packages/store-sections/src/elements/motion.ts
  - packages/motion/src/tokens.ts
  - packages/store-sections/src/render/motion-runtime.client.tsx
  - packages/store-sections/src/render/scroll-engine.client.ts
---

Add an attribute and the store moves the part for you. A code section never needs JavaScript or an animation library for motion.

```liquid
<section class="story" data-tl-motion="2" data-sf-track>
  <h2 data-reveal="blur-in">{{ section.settings.heading }}</h2>
  <div class="story__photo" data-sf-frame>
    <img src="{{ section.settings.image | image_url: width: 1200 }}" alt="{{ section.settings.heading }}" data-sf-scroll="parallax">
  </div>
  <p data-reveal="fade-up">{{ section.settings.text }}</p>
</section>
```

## Smoother motion

Write `data-tl-motion="2"` on the section's outer tag. Its reveals then use the newer, smoother timing, start a little earlier and play one after another when several enter together. `2` is the only value kept.

## Appear on scroll

`data-reveal` makes a part appear the first time it scrolls into view. It plays once.

| Value | What it does |
| --- | --- |
| `fade-up` | Fades in and rises a little |
| `fade` | Fades in |
| `zoom-in` | A photo settles from a slight zoom |
| `slide-start`, `slide-end` | Comes in from the start or the end side. Arabic pages flip it |
| `wipe-start`, `wipe-end`, `wipe-up` | A photo opens from one edge |
| `blur-in` | Rises out of a short blur |
| `scale-in` | A card grows into place |
| `mask-circle` | A photo opens from its centre |
| `curtain` | A photo opens from the top down |
| `words` | Each word rises in turn (see below) |

Never put a reveal on the first screen of the page, such as the hero's heading, photo or button. They must show at once.

### Word by word

`words` moves the words you wrap in `<span data-w>`. Give each one its turn in `--i`, from 0 to 11:

```liquid
<h2 data-reveal="words">
  {%- assign words = section.settings.heading | split: ' ' -%}
  {%- for word in words -%}
    <span data-w style="--i: {{ forloop.index0 | at_most: 11 }}">{{ word }}</span>{% unless forloop.last %} {% endunless %}
  {%- endfor -%}
</h2>
```

Words are never split into letters, so Arabic stays joined. Keep it to short headings.

## Move with the page

`data-sf-scroll` links a part to the scroll.

| Value | Put it on | What it does |
| --- | --- | --- |
| `parallax` | An `<img>` inside a `data-sf-frame` box | The photo drifts slower than the page |
| `zoom` | An `<img>` inside a `data-sf-frame` box | The photo grows slowly as it passes |
| `fade-exit` | Text in a section with `data-sf-track` | Fades and rises as the section leaves the top |
| `progress` | A thin bar in a section with `data-sf-track` | Fills from 0 to full as the section passes. Add `data-sf-axis="y"` for a tall bar |
| `track` | Any box | Gives your CSS `--sf-progress` (below) |
| `highlight` | A `<span>` of text | The text fills in with its colour as it scrolls |

- `data-sf-frame` is the box that clips the photo. Give it a size or an `aspect-ratio`.
- `data-sf-track` marks the section whose pass drives `fade-exit` and `progress`. Put it on the outer tag.
- `data-sf-depth` sets a parallax layer's speed: `1` or `2` (faster), `-1` or `-2` (the other way). Use it to give two photos different depths.

## Second photo on hover

Put `data-sf-swap` on a link or box with two `<img>`. On hover the second photo shows over the first. It needs `data-tl-motion="2"` on the section.

```liquid
<a href="{{ product.url }}" class="card__photo" data-sf-swap>
  <img src="{{ product.images[0] | image_url: width: 600 }}" alt="{{ product.title }}">
  <img src="{{ product.images[1] | image_url: width: 600 }}" alt="">
</a>
```

## Your own effect with --sf-progress

`data-sf-scroll="track"` gives the element, and everything inside it, `--sf-progress`: a number from 0 to 1 while it crosses the screen. Use it in your CSS:

```liquid
<div class="band" data-sf-scroll="track">
  <h2 class="band__title">{{ section.settings.heading }}</h2>
</div>

{% stylesheet %}
.band__title {
  opacity: calc(0.3 + 0.7 * var(--sf-progress));
  transform: translateY(calc((1 - var(--sf-progress)) * 40px));
}
{% endstylesheet %}
```

Write it so that `1` is the finished look. When motion is off, `--sf-progress` stays at 1, so the shopper sees that look. Move only `opacity`, `transform` and `clip-path`, never sizes or spacing.

## When nothing moves

- **Reduced motion:** if the shopper's phone or computer asks for less motion, nothing moves and everything shows at once.
- **Animations off:** if the seller turns off sections appearing on scroll (in the editor under **Brand**), nothing moves on any page.
- **Editor:** nothing is hidden on the editing canvas. Press **Preview on store** to see the motion.
- Without scripts, every part still shows.

Motion never plays on the header, footer, buy box, cart, checkout, forms or popups. Leave those without these attributes.

## What isn't kept

Any other `data-sf-` attribute or value is removed when you save, and so is any `data-tl-motion` other than `2`. See [Security and limits](/code/security-and-limits).
