/**
 * Photo rows: a few short items, each a photo, a title and a line, under an
 * optional heading (F-146f). For how the store works, a process or a few
 * values, with photos. An item with no photo, title and line is skipped;
 * with none left the section draws nothing (the heading alone never shows).
 *
 * - `layout`: `rows` (one item per row, the photo beside the words, swapping
 *   sides each row), `columns` (the items side by side, photo on top) or
 *   `steps` (the words in a column beside one photo that stays in view and
 *   changes with the step being read; the renderer's steps marks,
 *   `data-sf-steps`, drive it with no script of ours. On phones, with reduced
 *   motion or Animations off, each step shows its own photo under its words;
 *   with reduced motion the steps then sit side by side on wide screens).
 * - `marker`: `number` (01, 02 ...), `step` ("Step 1") or `none`.
 * - `first_side`: where the first row's photo sits (`rows`); `ratio`, `tone`.
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { choice } from "../snippets/hero-parts";
import { bi, tr } from "../snippets/i18n";
import { MO, moWords } from "../snippets/motion-parts";

const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 5%, var(--sf-paper, #fff)))";
const RADIUS = "max(16px, calc(var(--sf-radius, 8px) * 2))";

/** Sets `shown` for block `b` (Liquid has no parentheses). */
const SHOWN = `{%- assign shown = false -%}{%- if b.type == "item" -%}{%- if b.settings.image != blank or b.settings.title != blank or b.settings.text != blank -%}{%- assign shown = true -%}{%- endif -%}{%- endif -%}`;

/** The item's number or step label; `k` is its 1-based place. */
const MARK = `{%- if s.marker == "number" -%}<span class="ir__no">{%- if k < 10 -%}{{ 0 | format_number }}{%- endif -%}{{ k | format_number }}</span>{%- elsif s.marker == "step" -%}<span class="ir__step">${tr("خطوة", "Step")} {{ k | format_number }}</span>{%- endif -%}`;
const WORDS = `${MARK}{%- if t.title != blank -%}<h3 class="ir__title" data-setting="{{ b.id }}.title">{{ t.title }}</h3>{%- endif -%}{%- if t.text != blank -%}<p class="ir__text" data-setting="{{ b.id }}.text">{{ t.text }}</p>{%- endif -%}`;
const PHOTO = (cls: string, attrs = "") => `<div class="${cls}"${attrs}><img data-setting="{{ b.id }}.image" src="{{ t.image | image_url }}" alt="{{ t.image_alt }}" loading="lazy" decoding="async" sizes="(min-width: 768px) 50vw, 100vw"></div>`;

const LOOP = (body: string) => `{%- assign k = 0 -%}{%- for b in section.blocks -%}${SHOWN}{%- if shown -%}{%- assign k = k | plus: 1 -%}{%- assign t = b.settings -%}${body}{%- endif -%}{%- endfor -%}`;

const LIST = `<ol class="ir__list">${LOOP(`<li class="ir__item"${MO.item}>{%- if t.image != blank -%}${PHOTO("ir__photo")}{%- endif -%}<div class="ir__words">${WORDS}</div></li>`)}</ol>`;

/** Steps: `data-sf-steps` needs 2 to 8 steps; with one, it is a plain list. */
const STEPS = `<div class="ir__steps"{% if n > 1 %} data-sf-steps="{{ n }}"{% endif %}>
<ol class="ir__list">${LOOP(`{%- assign j = k | minus: 1 -%}<li class="ir__item"${MO.item}{% if n > 1 %} data-sf-step-item="{{ j }}"{% endif %}><div class="ir__words">${WORDS}</div>{%- if t.image != blank -%}${PHOTO("ir__photo ir__own", `{% if n > 1 %} data-sf-step-own{% endif %}`)}{%- endif -%}</li>`)}</ol>
{%- if n > 1 -%}<div class="ir__column" data-sf-steps-media>${LOOP(`{%- assign j = k | minus: 1 -%}{%- if t.image != blank -%}${PHOTO("ir__photo", ` data-sf-step-media="{{ j }}"`)}{%- else -%}<div class="ir__photo ir__blank" data-sf-step-media="{{ j }}"></div>{%- endif -%}`)}<span class="ir__bar" aria-hidden="true"><span class="ir__fill" data-sf-scroll="progress"></span></span></div>{%- endif -%}
</div>`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign n = 0 -%}{%- for b in section.blocks -%}${SHOWN}{%- if shown -%}{%- assign n = n | plus: 1 -%}{%- endif -%}{%- endfor -%}
{%- if n > 0 -%}
<section class="ir ir--{{ s.layout }} ir--first-{{ s.first_side }} ir--r-{{ s.ratio }} ir--tone-{{ s.tone }}" dir="{{ shop.dir }}" aria-label="${tr("صور ونص", "Photos with text")}">
<div class="wrap ir__wrap">
{%- if s.eyebrow != blank or s.heading != blank or s.line != blank -%}<header class="ir__head">
{%- if s.eyebrow != blank -%}<p class="ir__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="ir__heading" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="ir__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
</header>{%- endif -%}
{%- if s.layout == "steps" -%}${STEPS}{%- else -%}${LIST}{%- endif -%}
</div>
</section>
{%- endif -%}`;

const CSS = `${BASE_CSS}
.ir { box-sizing: border-box; background: var(--sf-paper, #fff); color: var(--sf-ink); }
.ir *, .ir *::before, .ir *::after { box-sizing: border-box; }
.ir--tone-shelf { background: ${SHELF}; }
.ir__wrap { display: flex; flex-direction: column; gap: clamp(28px, 4vw, 56px); }
.ir__head { display: flex; flex-direction: column; gap: 10px; max-inline-size: 40rem; }
.ir__eyebrow { font-size: 14px; font-weight: 600; color: var(--sf-brand); }
.ir__line { color: var(--sf-muted); font-size: clamp(16px, 1.2vw, 18px); }
.ir__list { display: grid; grid-template-columns: minmax(0, 1fr); gap: clamp(36px, 5vw, 72px); margin: 0; padding: 0; list-style: none; }
.ir__item { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; align-items: center; min-inline-size: 0; }
.ir__words { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; min-inline-size: 0; }
.ir__photo { overflow: hidden; border-radius: ${RADIUS}; aspect-ratio: 4 / 3; background: color-mix(in srgb, var(--sf-ink) 7%, transparent); }
.ir__photo img { inline-size: 100%; block-size: 100%; object-fit: cover; }
.ir--r-square .ir__photo { aspect-ratio: 1 / 1; }
.ir--r-portrait .ir__photo { aspect-ratio: 4 / 5; }
.ir__no { font-family: var(--sf-font-heading); font-size: clamp(26px, 2.6vw, 36px); font-weight: 800; line-height: 1.2; color: var(--sf-brand); }
.ir__step { font-size: 14px; color: var(--sf-muted); }
.ir__title { font-size: clamp(20px, 2vw, 30px); }
.ir__text { color: var(--sf-muted); font-size: clamp(16px, 1.2vw, 18px); max-inline-size: 34em; }
.ir--columns .ir__item { align-items: start; gap: 12px; }
.ir--columns .ir__title { font-size: clamp(20px, 1.8vw, 26px); }
.ir__own { margin-block-start: 8px; }
.ir__steps { display: grid; grid-template-columns: minmax(0, 1fr); gap: 36px; }
.ir--steps .ir__item { align-items: start; }
.ir__column { flex-direction: column; gap: 16px; }
.ir__column .ir__photo { aspect-ratio: 1 / 1; }
.ir__bar { position: relative; display: block; block-size: 4px; overflow: hidden; border-radius: 999px; background: color-mix(in srgb, var(--sf-ink) 14%, transparent); }
.ir__fill { position: absolute; inset: 0; background: var(--sf-brand); }
@media (min-width: 768px) {
  .ir--rows .ir__item { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: clamp(32px, 5vw, 72px); }
  .ir--rows.ir--first-start .ir__item:nth-child(even) .ir__photo, .ir--rows.ir--first-end .ir__item:nth-child(odd) .ir__photo { order: 1; }
  .ir--columns .ir__list { grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: clamp(20px, 2.4vw, 32px); }
  .ir__steps[data-sf-steps] { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: clamp(40px, 6vw, 72px); align-items: start; }
  .ir__steps[data-sf-steps] .ir__list { gap: 0; }
  .ir__steps[data-sf-steps] .ir__item { min-block-size: 360px; align-content: center; padding-block: 24px; }
}
@media (min-width: 768px) and (prefers-reduced-motion: reduce) {
  .ir__steps[data-sf-steps] { grid-template-columns: minmax(0, 1fr); }
  .ir__steps[data-sf-steps] .ir__list { grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: clamp(20px, 2.4vw, 32px); }
  .ir__steps[data-sf-steps] .ir__item { min-block-size: 0; align-content: start; padding-block: 0; }
}`;

export function imageRows(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("صور ونص", "Photos with text"),
      settings: [
        choice("layout", ["الترتيب", "Layout"], [["rows", "صفوف متبادلة", "Alternating rows"], ["columns", "أعمدة", "Columns"], ["steps", "خطوات بصورة ثابتة", "Steps beside a photo"]]),
        choice("marker", ["قبل كل عنصر", "Before each item"], [["number", "رقم", "Number"], ["step", "كلمة خطوة ورقم", "Step and number"], ["none", "لا شيء", "Nothing"]]),
        choice("first_side", ["صورة الصف الأول", "First row's photo"], [["start", "في البداية", "At the start"], ["end", "في النهاية", "At the end"]]),
        choice("ratio", ["شكل الصور", "Photo shape"], [["landscape", "عرضية", "Landscape"], ["square", "مربعة", "Square"], ["portrait", "طولية", "Portrait"]]),
        choice("tone", ["الخلفية", "Background"], [["page", "لون الصفحة", "Page"], ["shelf", "لون هادئ", "Soft"]]),
        { id: "eyebrow", type: "text", label: bi("سطر صغير فوق العنوان", "Small line above the heading"), default: bi("", "") },
        { id: "heading", type: "text", label: bi("العنوان", "Heading"), default: bi("", "") },
        { id: "line", type: "text", label: bi("سطر تحت العنوان", "Line under the heading"), default: bi("", "") },
      ],
      blocks: [
        {
          type: "item", name: bi("عنصر", "Item"),
          settings: [
            { id: "image", type: "image_picker", label: bi("الصورة", "Image") },
            { id: "image_alt", type: "text", label: bi("وصف الصورة", "Image description"), default: bi("", "") },
            { id: "title", type: "text", label: bi("العنوان", "Title"), default: bi("", "") },
            { id: "text", type: "textarea", label: bi("النص", "Text"), default: bi("", "") },
          ],
        },
      ],
      max_blocks: 6,
    },
  };
}
