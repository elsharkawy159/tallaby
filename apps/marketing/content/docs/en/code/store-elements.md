---
title: Store elements
description: Forms, videos, countdowns, search and other ready parts you add to a section with one Liquid tag, and every argument they take.
order: 15
group: Reference
updated: 2026-12-03
sources:
  - packages/store-sections/src/code/store-elements.ts
  - packages/store-sections/src/code/draw-store-elements.tsx
  - packages/store-sections/src/code/code-output.ts
---

Store elements are Tallaby's ready parts that need more than HTML: a form that sends, a video player, a countdown. Add them with the `store_element` tag, and the store draws the part in that place.

```liquid
{% comment %} Each one between tags, never inside p, a, button or a heading {% endcomment %}
<div>{% store_element 'form', form: section.settings.contact_form, layout: 'stacked' %}</div>
<div>{% store_element 'video', url: section.settings.clip, title: section.settings.heading, poster: section.settings.cover, thumbnail: 'custom', controls: true, muted: true %}</div>
<div>{% store_element 'video_playlist', videos: section.blocks, list: 'end' %}</div>
<div>{% store_element 'countdown', ends_at: section.settings.ends_at, caption: section.settings.caption %}</div>
<div>{% store_element 'search', placeholder: section.settings.search_text, icon: 'start' %}</div>
<div>{% store_element 'account_button' %}</div>
<div>{% store_element 'language_switch' %}</div>
<div>{% store_element 'theme_switch' %}</div>
<div>{% store_element 'app_button', class: 'get-app' %}</div>
```

The first value is the element's name in quotes. The arguments come after it, each with a name.

## Arguments every element takes

| Argument | Value | What it does |
| --- | --- | --- |
| `class` | Class names, up to 200 characters | Adds them to the element's outer tag, so your stylesheet can reach it |
| `reveal` | `fade`, `fade-up`, `slide-start`, `slide-end` or `zoom-in` | How it appears on scroll |

## form

A form of this store, made in **Forms**. It sends to the store like any other form.

| Argument | Value |
| --- | --- |
| `form` | A `form` setting |
| `layout` | `stacked` or `inline` |

```liquid
<div class="join">
  <h2 class="join__title">{{ section.settings.heading }}</h2>
  <div class="join__box">
    {% store_element 'form', form: section.settings.signup_form, layout: 'inline', class: 'join__form', reveal: 'fade-up' %}
  </div>
</div>

{% stylesheet %}
.join { padding: 48px 20px; background: var(--sf-shelf); text-align: center; }
.join__title { margin: 0 0 20px; font-family: var(--sf-font-heading); }
.join__box { max-width: 560px; margin-inline: auto; }
.join__form { width: 100%; }
{% endstylesheet %}

{% schema %}
{
  "name": { "ar": "النشرة البريدية", "en": "Newsletter" },
  "settings": [
    { "type": "text", "id": "heading", "label": { "ar": "العنوان", "en": "Heading" }, "default": { "ar": "اعرف الجديد أولًا", "en": "Be the first to know" } },
    { "type": "form", "id": "signup_form", "label": { "ar": "النموذج", "en": "Form" } }
  ]
}
{% endschema %}
```

## video

| Argument | Value |
| --- | --- |
| `url` | The video's link, from a `video_url` setting: YouTube, Vimeo, TikTok, Instagram, Facebook or a video file |
| `title` | The video's name for screen readers, up to 120 characters |
| `poster` | A cover photo, from an `image_picker` setting |
| `thumbnail` | `auto` (from the video), `custom` (your `poster`) or `none` |
| `background` | `true` fills its box, with no sound and repeating |
| `autoplay`, `muted`, `loop`, `controls` | `true` or `false` |
| `start`, `end` | Seconds, 0 to 86,400 |

## video_playlist

Several videos with one player.

| Argument | Value |
| --- | --- |
| `videos` | `section.blocks`. Each block has the settings `url`, `title`, `duration` and `poster` |
| `list` | Where the list sits: `end`, `start` or `below` |
| `controls` | `true` or `false` |

It reads up to 24 blocks. Links to video files aren't shown in a playlist, so use the sites above.

## countdown

| Argument | Value |
| --- | --- |
| `ends_at` | A `datetime` setting |
| `caption` | A line with it, up to 80 characters |

When the time has passed it shows nothing.

## search

The store's product search. With a `placeholder` it is a box. Without one it is an icon that opens the search.

| Argument | Value |
| --- | --- |
| `placeholder` | Text in the box, up to 120 characters |
| `icon` | The side of the icon: `start` or `end` |

## Elements with no arguments of their own

| Element | What it shows |
| --- | --- |
| `account_button` | Sign in, or the shopper's account |
| `language_switch` | The other language. Nothing in a store with one language |
| `theme_switch` | The light and dark switch |
| `app_button` | The button that installs the store's app |

They take `class` and `reveal`, like the others.

## Rules for where they go

- Put each element between tags, best in its own `div`.
- Never inside `p`, `a`, `button`, `summary`, a heading, a table or an `svg`.
- Print it once. Don't put it in an attribute, and don't keep it with `capture` to print it later.
- A section holds up to 20. A page draws up to 60 in all, where a playlist counts as 10.
- A product card draws up to 2, and no playlist.

An empty argument is left out. A wrong element name, a wrong argument or a wrong fixed value is a problem when you save. A wrong value that comes from a setting counts as empty.

In the editors a form or a video is shown but doesn't work. Test it in the store's preview.
