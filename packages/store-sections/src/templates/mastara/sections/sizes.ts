/**
 * Sizes (Mastara's signature section): the formats a template comes in, each
 * drawn as an artboard in its true proportion with its measure under it. Four
 * `size` blocks at most, each with a name, a measure and a shape. One with no
 * name is skipped; with none nothing is drawn. No script. No React here.
 */
import { textSetting as T } from "../../_digital";
import type { KitSection } from "../../kit/compose";
import { bi } from "../../kit/snippets/i18n";
import { MO, moWords } from "../../kit/snippets/motion-parts";
import { BASE_CSS } from "../../kit/styles/base";

const MARKUP = `{%- assign s = section.settings -%}
{%- assign n = 0 -%}{%- for b in section.blocks -%}{%- if b.settings.name != blank -%}{%- assign n = n | plus: 1 -%}{%- endif -%}{%- endfor -%}
{%- if n > 0 -%}
<section class="mz" dir="{{ shop.dir }}">
<div class="wrap mz__wrap">
<div class="mz__head">
{%- if s.heading != blank -%}<h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
</div>
<ul class="mz__list">
{%- for b in section.blocks -%}{%- if b.settings.name != blank -%}{%- assign shape = b.settings.measure | split: " " -%}{%- assign w = shape[0] | plus: 0 -%}{%- assign h = shape[2] | plus: 0 -%}
<li class="mz__item"${MO.item}><span class="mz__board{% if h > w %}{% assign r = h | times: 10 | divided_by: w %}{% if r > 16 %} mz__board--story{% else %} mz__board--page{% endif %}{% elsif w > h %} mz__board--slide{% endif %}" aria-hidden="true"></span><h3 data-setting="{{ b.id }}.name">{{ b.settings.name }}</h3>{%- if b.settings.measure != blank -%}<p><bdi class="mz__measure" data-setting="{{ b.id }}.measure">{{ b.settings.measure }}</bdi></p>{%- endif -%}</li>{%- endif -%}{%- endfor -%}
</ul>
</div>
</section>
{%- endif -%}`;

const CROSS = "color-mix(in srgb, currentColor 55%, transparent)";

const CSS = `${BASE_CSS}
.mz { background: var(--sf-brand); color: var(--sf-brand-ink); }
.mz h2, .mz h3 { color: inherit; }
.mz__wrap { display: grid; gap: clamp(32px, 4vw, 64px); padding-block: clamp(48px, 6vw, 96px); }
.mz__head { display: flex; flex-direction: column; gap: 10px; }
.mz__head p { max-inline-size: 36em; font-size: 18px; }
.mz__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 32px 18px; margin: 0; padding: 0; list-style: none; }
.mz__item { display: flex; flex-direction: column; justify-content: flex-end; min-inline-size: 0; }
.mz__item h3 { margin-block-start: 16px; }
.mz__measure { direction: ltr; unicode-bidi: isolate; }
.mz__board { display: block; box-sizing: border-box; inline-size: 100%; aspect-ratio: 1; border: 2px solid currentColor; background: linear-gradient(to top right, transparent calc(50% - 0.7px), ${CROSS} 50%, transparent calc(50% + 0.7px)), linear-gradient(to bottom right, transparent calc(50% - 0.7px), ${CROSS} 50%, transparent calc(50% + 0.7px)); }
.mz__board--story { inline-size: 56%; aspect-ratio: 9 / 16; }
.mz__board--slide { aspect-ratio: 16 / 9; }
.mz__board--page { inline-size: 71%; aspect-ratio: 210 / 297; }
.mz__item:nth-child(even) .mz__board { color: var(--sf-sun); }
@media (min-width: 860px) { .mz__list { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: clamp(24px, 3vw, 48px); } }`;

export function sizes(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("مقاسات التصميم", "Design sizes"),
      settings: [T("heading", "العنوان", "Heading"), T("line", "سطر تحت العنوان", "Line under the heading", ["", ""], "textarea")],
      blocks: [{ type: "size", name: bi("مقاس", "Size"), settings: [T("name", "الاسم", "Name"), T("measure", "المقاس (العرض × الارتفاع)", "Measure (width × height)")] }],
      max_blocks: 4,
    },
  };
}
