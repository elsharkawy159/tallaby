/**
 * The course outline (Sabbora's signature section): the parts of a recorded
 * course, each a native `<details>` with what it covers, so a shopper sees how
 * a course is built before paying for a file. `part` blocks; one with no title
 * is skipped, and with none nothing is drawn. No script. No React here.
 */
import { textSetting as T } from "../../_digital";
import type { KitSection } from "../../kit/compose";
import { bi } from "../../kit/snippets/i18n";
import { MO, moWords } from "../../kit/snippets/motion-parts";
import { BASE_CSS } from "../../kit/styles/base";

const MARKUP = `{%- assign s = section.settings -%}
{%- assign n = 0 -%}{%- for b in section.blocks -%}{%- if b.settings.title != blank -%}{%- assign n = n | plus: 1 -%}{%- endif -%}{%- endfor -%}
{%- if n > 0 -%}
<section class="ol" dir="{{ shop.dir }}">
<div class="wrap ol__wrap">
<div class="ol__head">
{%- if s.heading != blank -%}<h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="ol__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
</div>
<div class="ol__parts">
{%- assign i = 0 -%}{%- for b in section.blocks -%}{%- if b.settings.title != blank -%}{%- assign i = i | plus: 1 -%}<details class="ol__part"{% if i == 1 %} open{% endif %}${MO.item}><summary><span class="ol__no" aria-hidden="true"></span><span class="ol__name" data-setting="{{ b.id }}.title">{{ b.settings.title }}</span><span class="ol__mark" aria-hidden="true"></span></summary>{%- if b.settings.text != blank -%}<p data-setting="{{ b.id }}.text">{{ b.settings.text }}</p>{%- endif -%}</details>{%- endif -%}{%- endfor -%}
</div>
</div>
</section>
{%- endif -%}`;

const CSS = `${BASE_CSS}
.ol { background: var(--sf-shelf); color: var(--sf-ink); }
.ol__wrap { display: grid; align-items: start; gap: 28px; padding-block: clamp(48px, 6vw, 96px); }
.ol__head { display: flex; flex-direction: column; gap: 12px; }
.ol__line { max-inline-size: 30em; font-size: 18px; color: var(--sf-muted); }
.ol__parts { display: grid; gap: 10px; counter-reset: part; }
.ol__part { border-radius: 14px; background: var(--sf-paper, #fff); counter-increment: part; }
.ol summary { display: flex; align-items: center; gap: 16px; min-block-size: 64px; padding: 12px clamp(16px, 2vw, 26px); cursor: pointer; list-style: none; font-size: clamp(17px, 1.4vw, 20px); font-weight: 700; }
.ol summary::-webkit-details-marker { display: none; }
.ol__no::before { content: counter(part); display: grid; place-items: center; inline-size: 38px; aspect-ratio: 1; border-radius: 50%; background: var(--sf-brand); color: var(--sf-brand-ink); font-size: 17px; }
.ol[dir="rtl"] .ol__no::before { content: counter(part, arabic-indic); }
.ol__name { flex: 1; min-inline-size: 0; }
.ol__mark { inline-size: 11px; aspect-ratio: 1; border-block-end: 2.5px solid var(--sf-brand); border-inline-end: 2.5px solid var(--sf-brand); transform: translateY(-3px) rotate(45deg); }
.ol[dir="rtl"] .ol__mark { transform: translateY(-3px) rotate(-45deg); }
.ol [open] .ol__mark { transform: translateY(3px) rotate(225deg); }
.ol[dir="rtl"] [open] .ol__mark { transform: translateY(3px) rotate(135deg); }
.ol__part p { padding-block: 0 20px; padding-inline: calc(clamp(16px, 2vw, 26px) + 54px) clamp(16px, 2vw, 26px); color: var(--sf-muted); }
@media (min-width: 900px) { .ol__wrap { grid-template-columns: minmax(0, 2fr) minmax(0, 3fr); gap: clamp(40px, 6vw, 96px); } }`;

export function outline(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("محتوى الدورة", "Course outline"),
      settings: [T("heading", "العنوان", "Heading"), T("line", "سطر تحت العنوان", "Line under the heading", ["", ""], "textarea")],
      blocks: [{ type: "part", name: bi("جزء", "Part"), settings: [T("title", "اسم الجزء", "Part name"), T("text", "ما فيه", "What it covers", ["", ""], "textarea")] }],
      max_blocks: 10,
    },
  };
}
