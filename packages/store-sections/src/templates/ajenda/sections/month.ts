/**
 * The month page (Ajenda's signature section): a full month grid with a few
 * days marked in colour (`mark` blocks: a day and a short text), the way a
 * printed planner looks in use, and the marks listed beside it. The grid is a
 * drawing (`aria-hidden`); the list says the same in words. The day is text
 * like every other word, so a niche pack can fill it. No script. No React here.
 */
import { textSetting as T } from "../../_digital";
import type { KitSection } from "../../kit/compose";
import { bi, tr } from "../../kit/snippets/i18n";
import { MO, moWords } from "../../kit/snippets/motion-parts";
import { BASE_CSS } from "../../kit/styles/base";

const DAYS: [string, string][] = [["أحد", "S"], ["اثنين", "M"], ["ثلاثاء", "T"], ["أربعاء", "W"], ["خميس", "T"], ["جمعة", "F"], ["سبت", "S"]];

const MARKUP = `{%- assign s = section.settings -%}
{%- if s.heading != blank or section.blocks.size > 0 -%}
<section class="jm" dir="{{ shop.dir }}">
<div class="wrap jm__wrap">
<div class="jm__copy">
{%- if s.heading != blank -%}<h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="jm__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
<ul class="jm__marks">{%- for b in section.blocks -%}{%- if b.settings.text != blank -%}<li><span class="jm__day jm__day--{{ forloop.index }}" data-setting="{{ b.id }}.day">{{ b.settings.day }}</span><span data-setting="{{ b.id }}.text">{{ b.settings.text }}</span></li>{%- endif -%}{%- endfor -%}</ul>
</div>
<div class="jm__page" aria-hidden="true"${MO.media}>
<div class="jm__week">${DAYS.map(([ar, en]) => `<b>${tr(ar, en)}</b>`).join("")}</div>
<div class="jm__grid">{%- for i in (1..28) -%}{%- assign hit = 0 -%}{%- for b in section.blocks -%}{%- assign day = b.settings.day | plus: 0 -%}{%- if day == i and b.settings.text != blank -%}{%- assign hit = forloop.index -%}{%- endif -%}{%- endfor -%}<span{% if hit > 0 %} class="jm__hit jm__day--{{ hit }}"{% endif %}>{{ i }}</span>{%- endfor -%}</div>
</div>
</div>
</section>
{%- endif -%}`;

const LINE = "color-mix(in srgb, var(--sf-brand) 28%, #fff)";

const CSS = `${BASE_CSS}
.jm { background: var(--sf-shelf); color: var(--sf-ink); }
.jm *, .jm *::before { box-sizing: border-box; }
.jm__wrap { display: grid; gap: 32px; align-items: center; padding-block: clamp(48px, 6vw, 96px); }
.jm__copy { display: flex; flex-direction: column; gap: 14px; min-inline-size: 0; }
.jm__line { max-inline-size: 30em; font-size: 18px; color: var(--sf-muted); }
.jm__marks { display: grid; gap: 10px; margin: 8px 0 0; padding: 0; list-style: none; }
.jm__marks li { display: flex; align-items: center; gap: 14px; font-size: 17px; font-weight: 600; }
.jm__day { flex: none; display: grid; place-items: center; inline-size: 44px; aspect-ratio: 1; font-family: var(--sf-font-heading); font-size: 20px; font-weight: 700; }
.jm__day--1 { background: var(--sf-sun, #ffdc63); color: #1b2733; }
.jm__day--2 { background: #ffb4a6; color: #1b2733; }
.jm__day--3 { background: #a8e0c4; color: #1b2733; }
.jm__day--4 { background: var(--sf-brand); color: var(--sf-brand-ink); }
.jm__page { padding: clamp(12px, 1.8vw, 28px); background: #fff; color: #1b2733; box-shadow: 0 18px 44px rgb(16 40 80 / 0.13); }
.jm__week, .jm__grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); }
.jm__week b { padding-block-end: 10px; overflow: hidden; color: var(--sf-brand); font-size: clamp(11px, 1.1vw, 16px); text-align: center; }
.jm__grid { border-block-start: 1px solid ${LINE}; border-inline-start: 1px solid ${LINE}; }
.jm__grid span { aspect-ratio: 1; padding: 6px 8px; border-block-end: 1px solid ${LINE}; border-inline-end: 1px solid ${LINE}; font-size: clamp(13px, 1.1vw, 17px); font-variant-numeric: tabular-nums; }
.jm__hit { font-weight: 800; }
@media (min-width: 900px) { .jm__wrap { grid-template-columns: minmax(0, 2fr) minmax(0, 3fr); gap: clamp(40px, 6vw, 96px); } .jm__grid span { aspect-ratio: 5 / 4; } }`;

export function month(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("صفحة الشهر", "Month page"),
      settings: [T("heading", "العنوان", "Heading"), T("line", "سطر تحت العنوان", "Line under the heading", ["", ""], "textarea")],
      blocks: [{ type: "mark", name: bi("يوم معلّم", "Marked day"), settings: [T("day", "رقم اليوم (١ إلى ٢٨، بأرقام إنجليزية)", "Day number (1 to 28)"), T("text", "ما فيه", "What is on it")] }],
      max_blocks: 4,
    },
  };
}
