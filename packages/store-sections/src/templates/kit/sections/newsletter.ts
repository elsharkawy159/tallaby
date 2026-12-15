/**
 * Newsletter: a heading, a line and the store's own newsletter form, drawn by
 * the platform (`{% store_element 'form' %}`), never by markup. The `form`
 * setting holds the form kind `newsletter`; `prepareTemplateForStore` swaps it
 * for the store's own form id, and `templateFormNeeds` reports it so the
 * store gets that form made. Without a usable form the whole section is
 * hidden, since a heading with nothing to fill in would be a dead end.
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { bi, tr } from "../snippets/i18n";

const SETTINGS = [
  { id: "heading", type: "text", label: bi("العنوان", "Heading"), default: bi("ابقَ على اطّلاع", "Stay in the loop") },
  { id: "line", type: "text", label: bi("الوصف", "Description"), default: bi("اشترك ليصلك جديدنا على بريدك.", "Subscribe and we will send you what is new.") },
  { id: "form", type: "form", label: bi("نموذج النشرة", "Newsletter form") },
];

const MARKUP = `{%- assign s = section.settings -%}
{%- if s.form != blank -%}
<section class="nl" dir="{{ shop.dir }}" aria-label="${tr("النشرة البريدية", "Newsletter")}">
<div class="wrap nl__inner">
{%- if s.heading != blank -%}<h2 class="nl__title" data-setting="heading">{{ s.heading }}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="nl__line" data-setting="line">{{ s.line }}</p>{%- endif -%}
<div class="nl__form">{% store_element 'form', form: s.form, layout: 'inline' %}</div>
</div>
</section>
{%- endif -%}`;

const CSS = `${BASE_CSS}
.nl { box-sizing: border-box; background: color-mix(in srgb, var(--sf-brand) 8%, var(--sf-paper, #fff)); color: var(--sf-ink); }
.nl *, .nl *::before, .nl *::after { box-sizing: border-box; }
.nl__inner { display: flex; flex-direction: column; align-items: center; gap: 12px; text-align: center; padding-block: clamp(48px, 6vw, 96px); }
.nl__title { font-size: clamp(28px, 3.2vw, 52px); max-inline-size: 18em; }
.nl__line { max-inline-size: 34em; color: var(--sf-muted); }
.nl__form { inline-size: min(100%, 32rem); margin-block-start: clamp(8px, 1.4vw, 16px); text-align: start; }`;

export function newsletter(): KitSection {
  return { markup: MARKUP, css: CSS, schema: { name: bi("النشرة البريدية", "Newsletter"), settings: SETTINGS } };
}
