---
title: Liquid basics
description: The Liquid tags you can use in a section, how output is escaped, loops, variables and white space.
order: 12
group: Reference
updated: 2026-12-03
sources:
  - packages/store-sections/src/code/liquid-vocabulary.ts
  - packages/store-sections/src/code/liquid.server.ts
---

Liquid is the language that puts your Tallaby store's data into HTML. There are two marks: `{{ … }}` prints a value, and `{% … %}` does something, such as a condition or a loop.

## Print a value

```liquid
<h2>{{ section.settings.heading }}</h2>
<p>{{ product.price | money }}</p>
```

The part after the line is a [filter](/code/filters). It changes the value before it is printed, and you can use several in a row. A field that doesn't exist prints nothing.

## Output is escaped for you

Every value you print is made safe: `<b>` shows as the characters, not as bold text. So you never need the `escape` filter. Code that has it still works: the text is escaped once. Keep `escape` last, because text that another filter changes after it is escaped again.

```liquid
{{ section.settings.heading }}            {% comment %} <b> prints as text {% endcomment %}
{{ section.settings.body }}               {% comment %} richtext prints as HTML {% endcomment %}
{{ '<strong>New</strong>' | raw }}        {% comment %} raw prints HTML, cleaned afterwards {% endcomment %}
```

Two kinds of values print as HTML: rich text settings, and filters that build HTML, such as `image_tag`. Use `raw` only for HTML you wrote yourself. Even then, the [cleaner](/code/security-and-limits) checks the result.

## Tags

| Tag | What it does |
| --- | --- |
| `if`, `elsif`, `else`, `endif` | Shows a part when a condition is true |
| `unless`, `endunless` | Shows a part when a condition is false |
| `case`, `when`, `endcase` | Chooses between several values |
| `for`, `endfor` | Repeats a part for each item |
| `break`, `continue` | Ends the loop, or goes to the next item |
| `cycle` | Prints the next of its values each time |
| `assign` | Makes a variable |
| `capture`, `endcapture` | Puts a piece of output in a variable |
| `increment`, `decrement` | Prints a number that goes up from 0, or down from -1 |
| `liquid` | Several tags in one block, one on each line |
| `echo` | Prints a value inside `liquid` |
| `comment`, `endcomment` | Text nobody sees |
| `#` | A comment on one line |
| `raw`, `endraw` | Prints Liquid as written |
| `store_element` | Adds a form, a video and other [store elements](/code/store-elements) |

## Conditions

```liquid
{% if product.on_sale and product.available %}
  <span>{{ 'sale' | t }}</span>
{% elsif product.available %}
  <span>{{ product.price | money }}</span>
{% else %}
  <span>{{ 'sold_out' | t }}</span>
{% endif %}

{% unless section.settings.hide_note %}<p>{{ section.settings.note }}</p>{% endunless %}

{% case section.settings.size %}
  {% when 'small' %}<p class="small">…</p>
  {% when 'medium', 'large' %}<p class="big">…</p>
  {% else %}<p>…</p>
{% endcase %}
```

- Compare with `==`, `!=`, `>`, `<`, `>=`, `<=` and `contains`. Join with `and` and `or`. There are no brackets.
- Only `false` and nothing count as false. An empty text and `0` count as true, so use `!= blank` to check a text.
- For a list, check its size: `section.blocks.size > 0`.

## Loops

```liquid
{% for product in section.settings.items limit: 4 offset: 1 %}
  {% if product.featured_image == nil %}{% continue %}{% endif %}
  {% if forloop.index > 3 %}{% break %}{% endif %}
  <a href="{{ product.url }}">{{ forloop.index }}. {{ product.title }}</a>
{% else %}
  <p>{{ section.settings.empty_text }}</p>
{% endfor %}

{% for star in (1..5) %}★{% endfor %}
{% for line in section.blocks reversed %}<p class="{% cycle 'odd', 'even' %}">{{ line.settings.text }}</p>{% endfor %}
```

- `limit`, `offset` and `reversed` choose which items and in what order.
- `else` inside `for` shows when the list is empty.
- `(1..5)` counts from 1 to 5.

Inside a loop, `forloop` knows where you are:

| Field | Value |
| --- | --- |
| `forloop.index`, `forloop.index0` | The place of the item, from 1 or from 0 |
| `forloop.rindex`, `forloop.rindex0` | How many are left, to 1 or to 0 |
| `forloop.first`, `forloop.last` | `true` on the first or last item |
| `forloop.length` | How many items there are |

## Variables

```liquid
{% assign sale_items = section.settings.items | where: 'on_sale', true %}
{% capture label %}{{ sale_items.size }} / {{ section.settings.items.size }}{% endcapture %}
<p>{{ label }}</p>

{% increment row %} {% increment row %}
{% decrement left %}

{% liquid
  assign saving = product.compare_at_price | minus: product.price
  if saving > 0
    echo saving | money
  endif
%}
```

## Comments and raw text

```liquid
{% comment %} Nobody sees this text {% endcomment %}
{%# A short comment on one line %}
{% raw %}{{ this prints as written }}{% endraw %}
```

## White space

Tags leave empty lines in the HTML. Browsers ignore them, so most of the time you can too. Where it matters, such as between inline items, add a dash inside the mark to remove the white space on that side.

```liquid
<ul>
  {%- for block in section.blocks -%}
    <li>{{- block.settings.line -}}</li>
  {%- endfor -%}
</ul>
```

## Two languages

Settings already come in the visitor's language. For a word that isn't a setting, use the [`t` filter](/code/filters), or check the language:

```liquid
{% if request.locale == 'ar' %}العربية{% else %}English{% endif %}
```

## Tags that aren't available

These give a problem when you save: `include`, `render`, `layout`, `block`, `tablerow`, `javascript`, `form`, `paginate`, `section`, `sections`, `content_for` and `style`. A section is one file, so it can't load snippets or other sections. For a form use the `form` store element, and for CSS use the stylesheet.
