/**
 * Sabbora's hero: the promise on the board colour beside a lesson window. The
 * window is drawn (a chalk diagram and a progress line) and lists the lessons
 * as real text (`lesson` blocks), so a new shop has a finished hero with no
 * photo. With no lesson the window hides and the copy takes the row. It plays
 * nothing, so it shows no play button. Logical properties only. No React here.
 */
import { textSetting as T } from "../../_digital";
import type { KitSection } from "../../kit/compose";
import { bi, tr } from "../../kit/snippets/i18n";
import { MO, moWords } from "../../kit/snippets/motion-parts";
import { BASE_CSS } from "../../kit/styles/base";

/** A chalk drawing: axes, a rising curve and its points. */
const CHALK = `<svg viewBox="0 0 480 262" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M62 28v196h368"/><path d="M52 40l10-13 10 13M418 214l13 10-13 10"/><g class="sh__accent"><path d="M64 205c58-4 84-34 122-62s60-20 96-52 64-46 112-50" stroke-width="6"/></g><path d="M186 143v80M282 91v132M394 41v182" stroke-dasharray="3 13"/><circle cx="186" cy="143" r="9" fill="currentColor"/><circle cx="282" cy="91" r="9" fill="currentColor"/><circle cx="394" cy="41" r="9" fill="currentColor"/><path d="M92 52h66M92 74h42"/><path d="M168 248c8-6 28-6 36 0M264 248c8-6 28-6 36 0M376 248c8-6 28-6 36 0" stroke-width="3"/></svg>`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign n = 0 -%}{%- for b in section.blocks -%}{%- if b.settings.title != blank -%}{%- assign n = n | plus: 1 -%}{%- endif -%}{%- endfor -%}
<section class="sh{% if n == 0 %} sh--solo{% endif %}" dir="{{ shop.dir }}" aria-label="${tr("الرئيسية", "Hero")}">
<div class="sh__in">
<div class="sh__copy">
<h1 class="sh__title" data-setting="heading"${MO.head}>${moWords("s.heading")}</h1>
{%- if s.line != blank -%}<p class="sh__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
{%- if s.button != blank and s.link != blank -%}<a class="button sh__btn" href="{{ s.link }}" data-setting="button">{{ s.button }}</a>{%- endif -%}
</div>
{%- if n > 0 -%}<div class="sh__window">
<div class="sh__screen">${CHALK}</div>
<div class="sh__bar" aria-hidden="true"><span></span></div>
{%- if s.list_title != blank -%}<p class="sh__cap" data-setting="list_title">{{ s.list_title }}</p>{%- endif -%}
<ol class="sh__lessons">{%- for b in section.blocks -%}{%- if b.settings.title != blank -%}<li data-setting="{{ b.id }}.title">{{ b.settings.title }}</li>{%- endif -%}{%- endfor -%}</ol>
</div>{%- endif -%}
</div>
</section>`;

const SUN = "var(--sf-sun, #ffd35a)";

const CSS = `${BASE_CSS}
.sh { box-sizing: border-box; overflow: hidden; background: var(--sf-brand); color: var(--sf-brand-ink); }
.sh *, .sh *::before { box-sizing: border-box; }
.sh__in { display: grid; gap: 36px; align-items: center; max-inline-size: var(--sf-max-width); margin-inline: auto; padding: clamp(36px, 5vw, 80px) clamp(20px, 4vw, 64px); }
.sh__copy { display: flex; flex-direction: column; align-items: flex-start; gap: 20px; min-inline-size: 0; }
.sh__title { max-inline-size: 12em; color: inherit; font-size: clamp(38px, 5vw, 78px); font-weight: 800; line-height: 1.3; }
.sh__line { max-inline-size: 34em; font-size: clamp(17px, 1.4vw, 20px); color: color-mix(in srgb, var(--sf-brand-ink) 86%, var(--sf-brand)); }
.sh__btn { min-block-size: 54px; padding-inline: 32px; background: ${SUN}; color: #14251e; font-size: 17px; }
.sh__btn:hover { background: color-mix(in srgb, ${SUN} 82%, #fff); }
.sh a:focus-visible { outline-color: currentColor; }
.sh__window { min-inline-size: 0; padding: 12px; border-radius: 18px; background: #fff; color: #14251e; }
.sh__screen { padding: clamp(14px, 2vw, 28px); border-radius: 10px; background: color-mix(in srgb, var(--sf-brand) 88%, #000); color: #fff; }
.sh__screen svg { display: block; inline-size: 100%; block-size: auto; }
.sh__accent { stroke: ${SUN}; }
.sh__bar { block-size: 6px; margin: 14px 8px 0; border-radius: 3px; background: color-mix(in srgb, var(--sf-brand) 16%, #fff); }
.sh__bar span { display: block; inline-size: 34%; block-size: 100%; border-radius: 3px; background: var(--sf-brand); }
.sh__cap { padding: 14px 8px 2px; font-weight: 700; }
.sh__lessons { margin: 0; padding: 0 8px 6px; list-style: none; counter-reset: lesson; }
.sh__lessons li { display: flex; align-items: baseline; gap: 12px; padding-block: 9px; border-block-start: 1px solid color-mix(in srgb, var(--sf-brand) 16%, #fff); counter-increment: lesson; font-size: 16px; line-height: 1.5; }
.sh__lessons li::before { content: counter(lesson); min-inline-size: 1.4em; color: var(--sf-brand); font-weight: 800; }
.sh[dir="rtl"] .sh__lessons li::before { content: counter(lesson, arabic-indic); }
.sh__lessons li:first-child { border: 0; font-weight: 700; }
@media (min-width: 900px) { .sh:not(.sh--solo) .sh__in { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: clamp(40px, 6vw, 96px); } }`;

export function boardHero(): KitSection {
  return {
    style: false,
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("هيرو نافذة الدرس", "Hero, lesson window"),
      settings: [
        T("heading", "العنوان", "Heading", ["دورات مسجّلة خطوة بخطوة", "Recorded courses, step by step"]),
        T("line", "الوصف", "Description", ["", ""], "textarea"),
        T("button", "نص الزر", "Button text", ["تصفّح الدورات", "Browse courses"]),
        { id: "link", type: "url", label: bi("رابط الزر", "Button link"), default: "/products" },
        T("list_title", "عنوان قائمة الدروس", "Lesson list heading"),
      ],
      blocks: [{ type: "lesson", name: bi("درس", "Lesson"), settings: [T("title", "اسم الدرس", "Lesson name")] }],
      max_blocks: 5,
    },
  };
}
