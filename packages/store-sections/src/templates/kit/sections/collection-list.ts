/**
 * The store's categories as a ruled list, so the names lead and the photos
 * support them (F-146f). A store with no categories draws nothing.
 *
 * Runtime settings:
 * - `style`: `rows` (a small photo at the start, the name and the count, an
 *   arrow at the end, over a hairline; `columns` 1–3 on a computer), `index`
 *   (a number, the name set large, an arrow) or `big` (very large names with
 *   the count, a round photo at the end; the photo hides on a phone).
 * - `lead`: `none`, `photo` (the first category's photo beside the list,
 *   hidden on a phone) or `tile` (the first category as a big tile with a
 *   paper name plate; the list shows the rest).
 * - `show_count` (each category's own product count), `tone`, `eyebrow`.
 * No JavaScript.
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { choice } from "../snippets/hero-parts";
import { COLLECTION_ARROW, collectionCount, collectionCss, collectionEyebrowSetting, collectionHead, collectionSettings } from "../snippets/collection-parts";
import { bi } from "../snippets/i18n";
import { MO } from "../snippets/motion-parts";
import { SHELF_BG } from "../snippets/product-parts";

const RULE = "1px solid color-mix(in srgb, var(--sf-ink) 14%, transparent)";
const cols = (n: number) => `grid-template-columns: repeat(${n}, minmax(0, 1fr));`;

const CSS = `${BASE_CSS}
${collectionCss("cl")}
.cl--tone-shelf { background: ${SHELF_BG}; }
.cl__body { display: grid; gap: clamp(24px, 4vw, 64px); margin-block-start: clamp(20px, 3vw, 36px); }
@media (min-width: 900px) { .cl--lead-photo .cl__body, .cl--lead-tile .cl__body { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); align-items: center; } .cl--lead-tile .cl__body { align-items: start; } }
.cl__list { display: grid; ${cols(1)} column-gap: clamp(20px, 3vw, 48px); }
@media (min-width: 700px) { .cl--cols-2 .cl__list, .cl--cols-3 .cl__list { ${cols(2)} } }
@media (min-width: 1000px) { .cl--cols-3 .cl__list { ${cols(3)} } }
.cl__row { display: flex; align-items: center; gap: 16px; min-block-size: 56px; padding-block: 16px; border-block-end: ${RULE}; color: inherit; text-decoration: none; transition: color 0.2s ease; }
.cl__item:first-child .cl__row { border-block-start: ${RULE}; }
@media (min-width: 700px) { .cl--cols-2 .cl__item:nth-child(2) .cl__row, .cl--cols-3 .cl__item:nth-child(2) .cl__row { border-block-start: ${RULE}; } }
@media (min-width: 1000px) { .cl--cols-3 .cl__item:nth-child(3) .cl__row { border-block-start: ${RULE}; } }
.cl__row:hover { color: var(--sf-brand); }
.cl__copy { flex: 1 1 auto; min-inline-size: 0; }
.cl__name { display: block; font-family: var(--sf-font-heading); font-size: clamp(17px, 1.6vw, 21px); font-weight: 600; line-height: 1.35; overflow-wrap: anywhere; }
.cl__thumb { flex: 0 0 auto; display: block; overflow: hidden; inline-size: clamp(56px, 6vw, 80px); aspect-ratio: 3 / 4; border-radius: max(4px, calc(var(--sf-radius) * 0.4)); background: color-mix(in srgb, var(--sf-ink) 7%, transparent); }
.cl__thumb img, .cl__photo img, .cl__lead img { inline-size: 100%; block-size: 100%; object-fit: cover; }
.cl__num { flex: 0 0 auto; min-inline-size: 2.2em; color: var(--sf-muted); font-weight: 600; }
.cl__arrow { flex: 0 0 auto; color: var(--sf-brand); }
.cl--index .cl__name { font-size: clamp(24px, 3vw, 40px); font-weight: 700; line-height: 1.2; }
.cl--index .cl__row { padding-block: clamp(14px, 1.8vw, 22px); }
.cl--big .cl__name { font-size: clamp(30px, 5.6vw, 84px); font-weight: 700; line-height: 1.1; }
.cl--big .cl__row { padding-block: clamp(16px, 2.2vw, 28px); }
.cl--big .cl__thumb { order: 2; inline-size: clamp(64px, 7vw, 104px); aspect-ratio: 1; border-radius: 50%; }
@media (max-width: 699px) { .cl--big .cl__thumb { display: none; } }
.cl__photo { display: none; overflow: hidden; aspect-ratio: 3 / 4; border-radius: var(--sf-radius); background: color-mix(in srgb, var(--sf-ink) 7%, transparent); }
@media (min-width: 900px) { .cl__photo { display: block; } }
.cl__lead { position: relative; display: block; overflow: hidden; aspect-ratio: 4 / 3; border-radius: var(--sf-radius); background: color-mix(in srgb, var(--sf-ink) 7%, transparent); color: var(--sf-ink); text-decoration: none; }
.cl__lead img { transition: transform 0.5s ease; }
.cl__lead:hover img { transform: scale(1.04); }
.cl__plate { position: absolute; inset-inline-start: 16px; inset-block-end: 16px; max-inline-size: calc(100% - 32px); padding-block: 10px; padding-inline: 18px; border-radius: max(6px, calc(var(--sf-radius) * 0.6)); background: var(--sf-paper, #fff); box-shadow: 0 8px 22px -12px color-mix(in srgb, var(--sf-ink) 50%, transparent); }
.cl__plate .cl__name { font-size: clamp(20px, 2.2vw, 28px); }
@media (prefers-reduced-motion: reduce) { .cl__row { transition: none; } .cl__lead img { transition: none; } .cl__lead:hover img { transform: none; } }`;

const ROW = `<li class="cl__item"${MO.item}><a class="cl__row" href="{{ c.url }}">
{%- if s.style == "index" -%}<span class="cl__num" dir="ltr">{% if n < 10 %}0{% endif %}{{ n }}</span>
{%- else -%}<span class="cl__thumb">{%- if c.image -%}<img src="{{ c.image | image_url }}" alt="" loading="lazy" decoding="async" sizes="104px">{%- endif -%}</span>{%- endif -%}
<span class="cl__copy"><span class="cl__name">{{ c.title }}</span>{%- if s.show_count -%}${collectionCount("cl")}{%- endif -%}</span>
{%- if s.style != "big" -%}<span class="cl__arrow">${COLLECTION_ARROW}</span>{%- endif -%}</a></li>`;

const MARKUP = `{%- assign s = section.settings -%}
{%- if s.categories.size > 0 -%}
{%- assign lead_tile = false -%}{%- if s.lead == "tile" and s.categories.size > 1 -%}{%- assign lead_tile = true -%}{%- endif -%}
<section class="cl cl--{{ s.style }} cl--lead-{% if lead_tile or s.lead == 'photo' %}{{ s.lead }}{% else %}none{% endif %} cl--cols-{{ s.columns }} cl--tone-{{ s.tone }}" dir="{{ shop.dir }}">
<div class="wrap cl__inner">
${collectionHead("cl")}
<div class="cl__body">
{%- if lead_tile -%}{%- for c in s.categories limit: 1 -%}<a class="cl__lead" href="{{ c.url }}"${MO.media}>{%- if c.image -%}<img src="{{ c.image | image_url }}" alt="" loading="lazy" decoding="async" sizes="(min-width: 900px) 50vw, 100vw">{%- endif -%}<span class="cl__plate"><span class="cl__name">{{ c.title }}</span>{%- if s.show_count -%}${collectionCount("cl")}{%- endif -%}</span></a>{%- endfor -%}
{%- elsif s.lead == "photo" -%}{%- for c in s.categories limit: 1 -%}{%- if c.image -%}<div class="cl__photo"${MO.media}><img src="{{ c.image | image_url }}" alt="" loading="lazy" decoding="async" sizes="50vw"></div>{%- endif -%}{%- endfor -%}{%- endif -%}
<ol class="cl__list">
{%- assign n = 0 -%}
{%- for c in s.categories -%}{%- unless lead_tile and forloop.first -%}{%- assign n = n | plus: 1 -%}
${ROW}
{%- endunless -%}{%- endfor -%}
</ol>
</div>
</div>
</section>
{%- endif -%}`;

export function collectionList(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("قائمة الأقسام", "Category list"),
      settings: [
        ...collectionSettings(6),
        collectionEyebrowSetting(),
        choice("style", ["الشكل", "Style"], [
          ["rows", "صورة صغيرة واسم", "Small photo and name"],
          ["index", "أرقام وأسماء كبيرة", "Numbers and large names"],
          ["big", "أسماء ضخمة", "Huge names"],
        ]),
        choice("lead", ["أول قسم", "First category"], [
          ["none", "في القائمة", "In the list"],
          ["photo", "صورته بجانب القائمة", "Its photo beside the list"],
          ["tile", "كارت كبير بجانب القائمة", "A large tile beside the list"],
        ]),
        { id: "columns", type: "range", label: bi("عدد الأعمدة (على الكمبيوتر)", "Columns (computer)"), min: 1, max: 3, step: 1, default: 1 },
        { id: "show_count", type: "checkbox", label: bi("عدد المنتجات", "Product count"), default: true },
        choice("tone", ["اللون", "Colour"], [["page", "لون الصفحة", "Page"], ["shelf", "لون هادئ", "Soft"]]),
      ],
    },
  };
}
