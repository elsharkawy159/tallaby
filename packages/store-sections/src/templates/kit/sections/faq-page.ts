/**
 * FAQ page: a title and one line beside the questions, each question a native
 * `<details>` and `<summary>` (opens with no script). The seller adds
 * `question` blocks; one with no question or no answer is skipped, and with
 * none left the whole section is hidden.
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { bi, tr } from "../snippets/i18n";
import { HEAD_FLAG, headSettings, pageCss, pageHead, paragraphs } from "../snippets/page-parts";

const SETTINGS = headSettings(["الأسئلة الشائعة", "Frequently asked questions"], ["إجابات سريعة عن الطلب والتوصيل والاستبدال.", "Quick answers about orders, delivery and returns."]);

const BLOCKS = [
  { type: "question", name: bi("سؤال", "Question"), settings: [
    { id: "question", type: "text", label: bi("السؤال", "Question"), default: bi("", "") },
    { id: "answer", type: "textarea", label: bi("الجواب (كل سطر فقرة)", "Answer (one paragraph per line)"), default: bi("", "") },
  ] },
];

const MARKUP = `{%- assign s = section.settings -%}
${HEAD_FLAG}
{%- assign n_q = 0 -%}
{%- for b in section.blocks -%}{%- if b.type == "question" and b.settings.question != blank and b.settings.answer != blank -%}{%- assign n_q = n_q | plus: 1 -%}{%- endif -%}{%- endfor -%}
{%- if n_q > 0 -%}
<section class="fq" dir="{{ shop.dir }}" aria-label="${tr("الأسئلة الشائعة", "Frequently asked questions")}">
<div class="wrap fq__inner">
${pageHead("fq")}
<div class="fq__list">
{%- for b in section.blocks -%}{%- if b.type == "question" and b.settings.question != blank and b.settings.answer != blank -%}
<details class="fq__item" {{ b.attributes }}><summary class="fq__q"><span class="fq__q-text" data-setting="{{ b.id }}.question">{{ b.settings.question }}</span></summary><div class="fq__a" data-setting="{{ b.id }}.answer">${paragraphs("b.settings.answer", "a")}</div></details>
{%- endif -%}{%- endfor -%}
</div>
</div>
</section>
{%- endif -%}`;

const CSS = `${BASE_CSS}
${pageCss("fq")}
.fq__head { border-block-end: 0; padding-block-end: 0; }
.fq__list { display: flex; flex-direction: column; min-inline-size: 0; border-block-start: 1px solid color-mix(in srgb, var(--sf-ink) 16%, transparent); }
.fq__item { border-block-end: 1px solid color-mix(in srgb, var(--sf-ink) 16%, transparent); }
.fq__q { display: flex; align-items: center; justify-content: space-between; gap: 20px; min-block-size: 56px; padding-block: 16px; cursor: pointer; list-style: none; font-family: var(--sf-font-heading); font-size: clamp(18px, 1.5vw, 22px); font-weight: 600; line-height: 1.5; }
.fq__q::-webkit-details-marker { display: none; }
.fq__q::marker { content: ""; }
.fq__q-text { min-inline-size: 0; overflow-wrap: anywhere; }
.fq__q::after { content: "+"; flex: none; display: grid; place-items: center; inline-size: 32px; block-size: 32px; border-radius: 50%; border: 1px solid color-mix(in srgb, var(--sf-ink) 30%, transparent); font-family: inherit; font-size: 20px; line-height: 1; }
.fq__item[open] > .fq__q::after { content: "\\2212"; background: var(--sf-ink); color: var(--sf-paper, #fff); }
.fq__a { display: flex; flex-direction: column; gap: 0.9em; padding-block-end: 22px; max-inline-size: 40em; color: var(--sf-muted); line-height: 1.75; }
@media (min-width: 900px) {
  .fq__inner { grid-template-columns: minmax(0, 4fr) minmax(0, 7fr); align-items: start; }
  .fq__head { position: sticky; inset-block-start: 24px; }
}`;

export function faqPage(): KitSection {
  return { markup: MARKUP, css: CSS, schema: { name: bi("صفحة الأسئلة الشائعة", "FAQ page"), settings: SETTINGS, blocks: BLOCKS } };
}
