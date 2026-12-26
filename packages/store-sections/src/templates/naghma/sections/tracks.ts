/**
 * The track list (Naghma's signature section): the store's products as rows of
 * a mixer, each with its cover, name, category, a drawn sound wave and its
 * price, the whole row linking to the product. The waves are decoration and
 * play nothing. No products draws nothing. No script. No React here.
 */
import { textSetting as T } from "../../_digital";
import type { KitSection } from "../../kit/compose";
import { bi } from "../../kit/snippets/i18n";
import { MO, moWords } from "../../kit/snippets/motion-parts";
import { BASE_CSS } from "../../kit/styles/base";
import { wave } from "./wave";

const WAVE = `{%- assign w = forloop.index0 | modulo: 3 -%}{%- if w == 0 -%}${wave(60, 2, "nt__wave", 50)}{%- elsif w == 1 -%}${wave(60, 5, "nt__wave", 50)}{%- else -%}${wave(60, 9, "nt__wave", 50)}{%- endif -%}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="nt" dir="{{ shop.dir }}">
<div class="wrap nt__wrap">
{%- if s.heading != blank or s.line != blank -%}<div class="nt__head">
{%- if s.heading != blank -%}<h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="nt__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
</div>{%- endif -%}
<ul class="nt__list">
{%- for p in s.items -%}<li${MO.item}><a class="nt__row" href="{{ p.url }}">
<span class="nt__cover">{%- if p.featured_image -%}<img src="{{ p.featured_image | image_url }}" alt="" loading="lazy" decoding="async" sizes="72px">{%- endif -%}</span>
<span class="nt__name"><b>{{ p.title }}</b>{%- if p.type != blank -%}<small>{{ p.type }}</small>{%- endif -%}</span>
${WAVE}
<span class="nt__price"><bdi>{{ p.price | money }}</bdi></span>
</a></li>{%- endfor -%}
</ul>
</div>
</section>
{%- endif -%}`;

const LINE = "color-mix(in srgb, var(--sf-ink) 20%, transparent)";

const CSS = `${BASE_CSS}
.nt { background: var(--sf-shelf); color: var(--sf-ink); }
.nt__wrap { display: grid; gap: clamp(24px, 3vw, 44px); padding-block: clamp(48px, 6vw, 96px); }
.nt__head { display: flex; flex-direction: column; gap: 8px; }
.nt__line { font-size: 18px; color: var(--sf-muted); }
.nt__list { margin: 0; padding: 0; list-style: none; border-block-end: 1px solid ${LINE}; }
.nt__list li { border-block-start: 1px solid ${LINE}; }
.nt__row { display: grid; grid-template-columns: 60px minmax(0, 1fr) auto; align-items: center; gap: 14px; padding-block: 12px; text-decoration: none; }
.nt__cover { overflow: hidden; inline-size: 60px; aspect-ratio: 1; border-radius: 6px; background: var(--sf-brand); }
.nt__cover img { inline-size: 100%; block-size: 100%; object-fit: cover; }
.nt__name { display: flex; flex-direction: column; min-inline-size: 0; }
.nt__name b { font-size: clamp(16px, 1.5vw, 21px); line-height: 1.5; }
.nt__name small { font-size: 14px; color: var(--sf-muted); }
.nt__wave { display: none; inline-size: 100%; block-size: auto; color: color-mix(in srgb, var(--sf-ink) 36%, var(--sf-shelf)); }
.nt__row:hover .nt__wave, .nt__row:hover b { color: var(--sf-brand); }
.nt__price { font-weight: 700; white-space: nowrap; }
@media (min-width: 860px) {
  .nt__row { grid-template-columns: 72px minmax(0, 1.1fr) minmax(0, 2fr) 7em; gap: 28px; }
  .nt__cover { inline-size: 72px; }
  .nt__wave { display: block; }
  .nt__price { text-align: end; }
}`;

export function tracks(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("قائمة الملفات الصوتية", "Track list"),
      settings: [
        T("heading", "العنوان", "Heading"),
        T("line", "سطر تحت العنوان", "Line under the heading"),
        { id: "items", type: "product_list", label: bi("الملفات", "Files"), limit: 8, default: { source: "newest", limit: 6 } },
      ],
    },
  };
}
