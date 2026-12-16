/**
 * A photo in focus (F-146f): a centred heading over one wide photo, and a
 * button under it. No photo draws nothing.
 *
 * - `layout`: `compare` (two photos in one frame with a handle the visitor
 *   drags to compare them, Before and After: the renderer's comparison marks,
 *   `data-sf-ba`, moved by the photo-tools runtime; with one photo it is a
 *   plain photo) or `notes` (dots on the photo, one per `note` block, each
 *   opening the seller's short note: the renderer's hotspot marks,
 *   `data-sf-hotspot="text"`; until the runtime runs, hover and focus open a
 *   note).
 * - `image` is the After photo (and the notes' photo), `image_before` the
 *   Before; `fade_before` lays a grey wash over the Before photo (for a demo
 *   with one photo twice). `start`: where the handle starts, in percent.
 * - A note's `x` and `y` are percent from the photo's left and top: a photo
 *   doesn't mirror in Arabic, so neither do the dots (the notes' photo box is
 *   `dir="ltr"`, each note takes the page's direction).
 * - `ratio`: `wide` (square on phones) or `square`; `tone`.
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { choice } from "../snippets/hero-parts";
import { bi, tr } from "../snippets/i18n";
import { MO, moWords } from "../snippets/motion-parts";

const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 5%, var(--sf-paper, #fff)))";
const RADIUS = "max(12px, calc(var(--sf-radius, 8px) * 2))";

const PLUS = `<svg class="pd__plus" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14"/><path d="M5 12h14"/></svg>`;
const ARROWS = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 7l-5 5 5 5"/><path d="M15 7l5 5-5 5"/></svg>`;

const IMG = (setting: string, alt: string, cls: string) =>
  `<img class="${cls}" data-setting="${setting}" src="{{ s.${setting} | image_url }}" alt="{{ ${alt} }}" loading="lazy" decoding="async" sizes="(min-width: 900px) 860px, 100vw">`;

const LABEL = (setting: string, side: string) => `{%- if s.${setting} != blank -%}<span class="pd__tag pd__tag--${side}" data-setting="${setting}">{{ s.${setting} }}</span>{%- endif -%}`;

const COMPARE = `<div class="pd__frame pd__ba" data-sf-ba style="--sf-ba: {{ start }}%">
<div class="pd__layer" data-sf-ba-layer="after">${IMG("image", "s.image_alt", "pd__img")}${LABEL("label_after", "after")}</div>
<div class="pd__layer pd__before{% if s.fade_before %} pd__before--fade{% endif %}" data-sf-ba-layer="before">${IMG("image_before", "s.image_before_alt", "pd__img")}${LABEL("label_before", "before")}</div>
<div class="pd__rail" data-sf-ba-rail><div class="pd__handle" data-sf-ba-handle role="slider" tabindex="0" aria-orientation="horizontal" aria-label="{{ 'compare_handle' | t }}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="{{ start }}"><span class="pd__knob" aria-hidden="true">${ARROWS}</span></div></div>
</div>`;

/** Sets `shown` for block `b` (Liquid has no parentheses). */
const NOTE_SHOWN = `{%- assign shown = false -%}{%- if b.type == "note" -%}{%- if b.settings.title != blank or b.settings.text != blank -%}{%- assign shown = true -%}{%- endif -%}{%- endif -%}`;
const NOTE = `<div class="pd__spot" data-sf-hotspot="text" data-hs-static style="--x: {{ t.x }}%; --y: {{ t.y }}%">
<button type="button" class="pd__dot" data-sf-hotspot-dot aria-label="{% if t.title != blank %}{{ t.title }}{% else %}{{ 'show_details' | t }}{% endif %}" aria-expanded="false" aria-controls="pd-note-{{ i }}">${PLUS}</button>
<div class="pd__pop{% if t.y > 50 %} pd__pop--above{% endif %}" id="pd-note-{{ i }}" data-sf-hotspot-pop role="group"><div class="pd__card" dir="{{ shop.dir }}">
{%- if t.title != blank -%}<p class="pd__note-title" data-setting="{{ b.id }}.title">{{ t.title }}</p>{%- endif -%}
{%- if t.text != blank -%}<p class="pd__note-text" data-setting="{{ b.id }}.text">{{ t.text }}</p>{%- endif -%}
</div></div></div>`;

const NOTES = `<div class="pd__frame" dir="ltr">${IMG("image", "s.image_alt", "pd__img")}
{%- assign i = 0 -%}{%- for b in section.blocks -%}${NOTE_SHOWN}{%- if shown -%}{%- assign i = i | plus: 1 -%}{%- assign t = b.settings -%}${NOTE}{%- endif -%}{%- endfor -%}
</div>`;

const MARKUP = `{%- assign s = section.settings -%}
{%- if s.image != blank -%}
{%- assign start = s.start | default: 50 -%}
{%- assign has_btn = false -%}{%- if s.button != blank and s.link != blank -%}{%- assign has_btn = true -%}{%- endif -%}
<section class="pd pd--{{ s.layout }} pd--r-{{ s.ratio }} pd--tone-{{ s.tone }}" dir="{{ shop.dir }}" aria-label="${tr("صورة بالتفاصيل", "Photo in focus")}">
<div class="wrap pd__wrap">
{%- if s.eyebrow != blank or s.heading != blank or s.line != blank -%}<header class="pd__head">
{%- if s.eyebrow != blank -%}<p class="pd__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="pd__heading" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="pd__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
</header>{%- endif -%}
{%- if s.layout == "compare" and s.image_before != blank -%}${COMPARE}
{%- elsif s.layout == "notes" -%}${NOTES}
{%- else -%}<div class="pd__frame"${MO.media}>${IMG("image", "s.image_alt", "pd__img")}</div>{%- endif -%}
{%- if has_btn -%}<a class="button pd__btn" href="{{ s.link }}" data-setting="button"${MO.text}>{{ s.button }}</a>{%- endif -%}
</div>
</section>
{%- endif -%}`;

const CSS = `${BASE_CSS}
.pd { box-sizing: border-box; background: var(--sf-paper, #fff); color: var(--sf-ink); }
.pd *, .pd *::before, .pd *::after { box-sizing: border-box; }
.pd--tone-shelf { background: ${SHELF}; }
.pd__wrap { display: flex; flex-direction: column; align-items: center; gap: clamp(24px, 3.6vw, 40px); }
.pd__head { display: flex; flex-direction: column; align-items: center; gap: 10px; max-inline-size: 40rem; text-align: center; }
.pd__eyebrow { font-size: 14px; font-weight: 600; color: var(--sf-muted); }
.pd__line { color: var(--sf-muted); font-size: clamp(15px, 1.1vw, 17px); max-inline-size: 32em; }
.pd__frame { position: relative; inline-size: 100%; max-inline-size: 1040px; aspect-ratio: 1 / 1; overflow: hidden; border-radius: ${RADIUS}; background: ${SHELF}; }
.pd--compare .pd__frame { max-inline-size: 860px; }
.pd__img { position: absolute; inset: 0; inline-size: 100%; block-size: 100%; object-fit: cover; }
.pd__layer { position: absolute; inset: 0; }
.pd__before { z-index: 1; clip-path: inset(0 calc(100% - var(--sf-ba)) 0 0); }
.pd[dir="rtl"] .pd__before { clip-path: inset(0 0 0 calc(100% - var(--sf-ba))); }
.pd__before--fade .pd__img { opacity: 0.7; filter: grayscale(0.6); }
.pd__tag { position: absolute; inset-block-end: 12px; padding: 5px 12px; border-radius: 999px; background: var(--sf-paper, #fff); color: var(--sf-ink); font-size: 12px; font-weight: 600; }
.pd__tag--before { inset-inline-start: 12px; }
.pd__tag--after { inset-inline-end: 12px; }
.pd__rail { position: absolute; inset: 0; z-index: 2; pointer-events: none; transform: translateX(var(--sf-ba)); }
.pd[dir="rtl"] .pd__rail { transform: translateX(calc(var(--sf-ba) * -1)); }
.pd__handle { position: absolute; inset-block: 0; inset-inline-start: 0; display: grid; place-items: center; inline-size: 44px; margin-inline-start: -22px; outline: none; cursor: ew-resize; touch-action: none; pointer-events: auto; }
.pd__handle::before { content: ""; position: absolute; inset-block: 0; inset-inline-start: 50%; inline-size: 2px; margin-inline-start: -1px; background: #fff; box-shadow: 0 0 0 1px rgb(0 0 0 / 0.15); }
.pd__knob { position: relative; display: grid; place-items: center; inline-size: 40px; block-size: 40px; border-radius: 50%; background: #fff; color: #000; box-shadow: 0 0 0 1px rgb(0 0 0 / 0.1), 0 6px 16px rgb(0 0 0 / 0.2); }
.pd__handle:focus-visible .pd__knob { outline: 3px solid var(--sf-brand); outline-offset: 3px; }
.pd__spot { display: contents; }
.pd__dot { position: absolute; z-index: 2; inset-inline-start: var(--x); inset-block-start: var(--y); translate: -50% -50%; display: grid; place-items: center; inline-size: 32px; block-size: 32px; padding: 0; border: 0; border-radius: 999px; background: var(--sf-paper, #fff); color: var(--sf-ink); cursor: pointer; box-shadow: 0 0 0 4px rgb(255 255 255 / 0.4), 0 6px 16px rgb(0 0 0 / 0.22); }
.pd__dot::before { content: ""; position: absolute; inset: -8px; border-radius: inherit; }
.pd__dot:focus-visible { outline: 3px solid var(--sf-brand); outline-offset: 3px; }
.pd__plus { transition: rotate 0.15s ease; }
[data-hs-open] .pd__plus { rotate: 45deg; }
.pd__pop { --w: min(15rem, calc(100% - 16px)); position: absolute; z-index: 3; inline-size: var(--w); inset-inline-start: clamp(8px, calc(var(--x) - var(--w) / 2), calc(100% - var(--w) - 8px)); inset-block-start: calc(var(--y) + 22px); max-block-size: calc(100% - var(--y) - 30px); display: flex; flex-direction: column; visibility: hidden; opacity: 0; transition: opacity 0.15s ease, visibility 0.15s ease; }
.pd__pop--above { inset-block-start: auto; inset-block-end: calc(100% - var(--y) + 22px); max-block-size: calc(var(--y) - 30px); }
[data-hs-open] > .pd__pop, [data-hs-static]:hover > .pd__pop, [data-hs-static]:focus-within > .pd__pop { visibility: visible; opacity: 1; }
.pd__card { min-block-size: 0; overflow-y: auto; padding: 12px 14px; border-radius: 12px; background: var(--sf-paper, #fff); color: var(--sf-ink); text-align: start; box-shadow: 0 10px 24px rgb(0 0 0 / 0.16); }
.pd__note-title { font-size: 14px; font-weight: 600; line-height: 1.4; }
.pd__note-text { margin-block-start: 4px; font-size: 14px; line-height: 1.6; color: var(--sf-muted); white-space: pre-line; }
.pd__btn { transition: filter 0.2s ease; }
.pd__btn:hover { filter: brightness(1.08); }
@media (min-width: 768px) {
  .pd--r-wide .pd__frame { aspect-ratio: 16 / 9; }
  .pd__tag { inset-block-end: 16px; }
  .pd__tag--before { inset-inline-start: 16px; }
  .pd__tag--after { inset-inline-end: 16px; }
}
@media (prefers-reduced-motion: reduce) { .pd__plus, .pd__pop, .pd__btn { transition: none; } }`;

const TEXT = (id: string, ar: string, en: string, value: [string, string] = ["", ""]) => ({ id, type: "text", label: bi(ar, en), default: bi(...value) });

export function photoDetail(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("صورة بالتفاصيل", "Photo in focus"),
      settings: [
        choice("layout", ["الترتيب", "Layout"], [["compare", "قبل وبعد بفاصل يتحرك", "Before and after with a handle"], ["notes", "نقاط عليها ملاحظات", "Dots with notes"]]),
        choice("ratio", ["شكل الصورة", "Photo shape"], [["wide", "عريضة", "Wide"], ["square", "مربعة", "Square"]]),
        choice("tone", ["الخلفية", "Background"], [["page", "لون الصفحة", "Page"], ["shelf", "لون هادئ", "Soft"]]),
        TEXT("eyebrow", "سطر صغير فوق العنوان", "Small line above the heading"),
        TEXT("heading", "العنوان", "Heading"),
        TEXT("line", "سطر تحت العنوان", "Line under the heading"),
        { id: "image", type: "image_picker", label: bi("الصورة (بعد)", "Photo (after)") },
        TEXT("image_alt", "وصف الصورة", "Photo description"),
        { id: "image_before", type: "image_picker", label: bi("صورة قبل", "Before photo") },
        TEXT("image_before_alt", "وصف صورة قبل", "Before photo description"),
        { id: "fade_before", type: "checkbox", label: bi("طبقة رمادية على صورة قبل", "Grey wash on the before photo"), default: false },
        TEXT("label_before", "كلمة على صورة قبل", "Label on the before photo", ["قبل", "Before"]),
        TEXT("label_after", "كلمة على صورة بعد", "Label on the after photo", ["بعد", "After"]),
        { id: "start", type: "range", label: bi("مكان الفاصل في البداية", "Where the handle starts"), min: 0, max: 100, step: 5, unit: "%", default: 50 },
        TEXT("button", "نص الزر", "Button text"),
        { id: "link", type: "url", label: bi("رابط الزر", "Button link") },
      ],
      blocks: [
        {
          type: "note", name: bi("ملاحظة على الصورة", "Note on the photo"),
          settings: [
            { id: "x", type: "range", label: bi("من اليسار", "From the left"), min: 0, max: 100, step: 1, unit: "%", default: 50 },
            { id: "y", type: "range", label: bi("من الأعلى", "From the top"), min: 0, max: 100, step: 1, unit: "%", default: 50 },
            TEXT("title", "العنوان", "Title"),
            { id: "text", type: "textarea", label: bi("النص", "Text"), default: bi("", "") },
          ],
        },
      ],
      max_blocks: 8,
    },
  };
}
