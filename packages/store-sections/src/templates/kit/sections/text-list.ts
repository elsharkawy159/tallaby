/**
 * Text list: a heading and a list of parts, one `item` block each (a title and
 * its text, one paragraph per line). For a policy, how-to steps or terms. An
 * item with no title and no text is skipped; with none left the section draws
 * nothing, so a heading never stands alone.
 *
 * - `layout`: `policy` (a list of the parts at the start that jumps to each,
 *   from 900px, and the article beside it), `steps` (numbered circles joined
 *   by a line, Arabic-Indic digits on an Arabic page) or `terms` (ruled rows:
 *   the title at the start, its text beside it).
 * - `tone`: `page` or `shelf`. `updated`: a line over the parts ("Last
 *   updated: ..."), the seller's own date; empty by default.
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { choice } from "../snippets/hero-parts";
import { paragraphs } from "../snippets/page-parts";
import { bi, tr } from "../snippets/i18n";
import { MO, moWords } from "../snippets/motion-parts";

const DRAWN = `{%- assign d = false -%}{%- if b.type == "item" -%}{%- if b.settings.title != blank or b.settings.text != blank -%}{%- assign d = true -%}{%- endif -%}{%- endif -%}`;

const BODY = `{%- if f.text != blank -%}<div class="tl__body" data-setting="{{ b.id }}.text">${paragraphs("f.text", "tl")}</div>{%- endif -%}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign n = 0 -%}{%- assign titled = 0 -%}{%- for b in section.blocks -%}${DRAWN}{%- if d -%}{%- assign n = n | plus: 1 -%}{%- if b.settings.title != blank -%}{%- assign titled = titled | plus: 1 -%}{%- endif -%}{%- endif -%}{%- endfor -%}
{%- if n > 0 -%}
{%- assign toc = false -%}{%- if s.layout == "policy" and titled > 1 -%}{%- assign toc = true -%}{%- endif -%}
<section class="tl tl--{{ s.layout }} tl--tone-{{ s.tone }}{% if toc %} tl--toc{% endif %}" dir="{{ shop.dir }}" aria-label="${tr("نص بأجزاء", "Text list")}">
<div class="wrap tl__wrap">
{%- if s.heading != blank or s.line != blank -%}<header class="tl__head">
{%- if s.heading != blank -%}<h2 class="tl__heading" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="tl__intro" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
</header>{%- endif -%}
<div class="tl__frame">
{%- if toc -%}<nav class="tl__toc" aria-label="{%- if s.contents_label != blank -%}{{ s.contents_label }}{%- else -%}${tr("المحتوى", "Contents")}{%- endif -%}">
{%- if s.contents_label != blank -%}<p class="tl__toc-label" data-setting="contents_label">{{ s.contents_label }}</p>{%- endif -%}
<ol>{%- assign k = 0 -%}{%- for b in section.blocks -%}${DRAWN}{%- if d -%}{%- assign k = k | plus: 1 -%}{%- if b.settings.title != blank -%}<li><a href="#c-{{ section.id }}-tl-{{ k }}" data-setting="{{ b.id }}.title">{{ b.settings.title }}</a></li>{%- endif -%}{%- endif -%}{%- endfor -%}</ol>
</nav>{%- endif -%}
<div class="tl__main">
{%- if s.updated != blank -%}<p class="tl__updated" data-setting="updated">{{ s.updated }}</p>{%- endif -%}
{%- if s.layout == "terms" -%}<dl class="tl__list">{%- else -%}<ol class="tl__list">{%- endif -%}
{%- assign k = 0 -%}{%- for b in section.blocks -%}${DRAWN}{%- if d -%}{%- assign k = k | plus: 1 -%}{%- assign f = b.settings -%}
{%- if s.layout == "terms" -%}<div class="tl__item">{%- if f.title != blank -%}<dt class="tl__title" data-setting="{{ b.id }}.title">{{ f.title }}</dt>{%- else -%}<dt class="tl__title"></dt>{%- endif -%}<dd class="tl__text">${BODY}</dd></div>
{%- else -%}<li class="tl__item"${MO.item} id="tl-{{ k }}">{%- if s.layout == "steps" -%}<span class="tl__num" aria-hidden="true"></span>{%- endif -%}<div class="tl__text">{%- if f.title != blank -%}<h3 class="tl__title" data-setting="{{ b.id }}.title">{{ f.title }}</h3>{%- endif -%}${BODY}</div></li>
{%- endif -%}
{%- endif -%}{%- endfor -%}
{%- if s.layout == "terms" -%}</dl>{%- else -%}</ol>{%- endif -%}
</div>
</div>
</div>
</section>
{%- endif -%}`;

const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 5%, var(--sf-paper, #fff)))";
const PAPER = "var(--sf-paper, #fff)";
const LINE = "color-mix(in srgb, var(--sf-ink) 14%, transparent)";

const CSS = `${BASE_CSS}
.tl { --tl-bg: ${PAPER}; box-sizing: border-box; background: var(--tl-bg); color: var(--sf-ink); }
.tl *, .tl *::before, .tl *::after { box-sizing: border-box; }
.tl--tone-shelf { --tl-bg: ${SHELF}; }
.tl__wrap { display: grid; gap: clamp(20px, 3vw, 40px); padding-block: clamp(40px, 5vw, 88px); }
.tl__head { display: flex; flex-direction: column; gap: 10px; max-inline-size: 46rem; }
.tl__intro { color: var(--sf-muted); font-size: clamp(16px, 1.2vw, 18px); }
.tl__frame { display: grid; gap: clamp(24px, 4vw, 56px); align-items: start; }
.tl__main { display: flex; flex-direction: column; gap: 12px; min-inline-size: 0; max-inline-size: 48rem; }
.tl__updated { font-size: 14px; color: var(--sf-muted); }
.tl__list { margin: 0; padding: 0; list-style: none; counter-reset: tl; }
.tl__item { min-inline-size: 0; counter-increment: tl; }
.tl__text { display: flex; flex-direction: column; gap: 6px; min-inline-size: 0; }
.tl__body { display: flex; flex-direction: column; gap: 10px; color: color-mix(in srgb, var(--sf-ink) 86%, transparent); }
.tl__title { font-size: clamp(18px, 1.6vw, 24px); }
/* Policy */
.tl--policy .tl__list { display: flex; flex-direction: column; gap: clamp(20px, 2.4vw, 32px); }
.tl--policy .tl__item { scroll-margin-block-start: 96px; }
.tl__toc { display: none; }
.tl__toc-label { margin-block-end: 6px; font-size: 14px; font-weight: 600; color: var(--sf-muted); }
.tl__toc ol { display: flex; flex-direction: column; margin: 0; padding: 0; list-style: none; }
.tl__toc a { display: flex; align-items: center; min-block-size: 40px; font-weight: 500; color: inherit; text-decoration: none; }
.tl__toc a:hover { color: var(--sf-brand); }
/* Steps: numbered circles joined by a line */
.tl--steps .tl__item { position: relative; display: grid; grid-template-columns: 48px minmax(0, 1fr); gap: 18px; padding-block-end: 28px; }
.tl--steps .tl__item:last-child { padding-block-end: 0; }
.tl--steps .tl__item:not(:last-child)::after { content: ""; position: absolute; inset-block: 54px 6px; inset-inline-start: 23px; inline-size: 2px; background: ${LINE}; }
.tl__num { display: grid; place-items: center; inline-size: 48px; block-size: 48px; border-radius: 50%; background: var(--sf-brand); color: var(--sf-brand-ink); }
.tl__num::before { content: counter(tl); font-family: var(--sf-font-heading); font-size: 18px; font-weight: 700; line-height: 1; }
.tl[dir="rtl"] .tl__num::before { content: counter(tl, arabic-indic); }
.tl--steps .tl__text { padding-block-start: 10px; }
.tl--steps .tl__title { font-size: clamp(18px, 1.5vw, 22px); }
/* Terms: ruled rows */
.tl--terms .tl__main { max-inline-size: 56rem; }
.tl--terms .tl__list { display: grid; gap: 1px; padding-block: 1px; background: ${LINE}; }
.tl--terms .tl__item { display: grid; gap: 4px; padding-block: 18px; background: var(--tl-bg); }
.tl--terms .tl__title { font-family: inherit; font-size: 16px; font-weight: 700; }
.tl--terms .tl__text { margin: 0; }
@media (min-width: 700px) {
  .tl--terms .tl__item { grid-template-columns: minmax(0, 1fr) minmax(0, 2fr); gap: 24px; }
}
@media (min-width: 900px) {
  .tl--toc .tl__frame { grid-template-columns: minmax(0, 1fr) minmax(0, 3fr); }
  .tl--toc .tl__toc { display: block; position: sticky; inset-block-start: 96px; }
}`;

const TEXT = (id: string, ar: string, en: string) => ({ id, type: "text", label: bi(ar, en), default: bi("", "") });

export function textList(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("نص بأجزاء", "Text list"),
      settings: [
        choice("layout", ["الترتيب", "Layout"], [["policy", "سياسة بقائمة أجزاء", "Policy with a parts list"], ["steps", "خطوات مرقمة", "Numbered steps"], ["terms", "بنود في صفوف", "Terms in rows"]]),
        choice("tone", ["الخلفية", "Background"], [["page", "لون الصفحة", "Page"], ["shelf", "لون هادئ", "Soft"]]),
        TEXT("heading", "العنوان", "Heading"),
        { id: "line", type: "textarea", label: bi("سطر تحت العنوان", "Line under the heading"), default: bi("", "") },
        TEXT("updated", "سطر آخر تحديث", "Last updated line"),
        TEXT("contents_label", "عنوان قائمة الأجزاء", "Parts list title"),
      ],
      blocks: [
        {
          type: "item", name: bi("جزء", "Part"),
          settings: [
            TEXT("title", "العنوان", "Title"),
            { id: "text", type: "textarea", label: bi("النص (فقرة لكل سطر)", "Text (one paragraph per line)"), default: bi("", "") },
          ],
        },
      ],
      max_blocks: 20,
    },
  };
}
