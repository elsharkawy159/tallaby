/**
 * Payment and delivery notes the seller writes: steps, a two-column table or
 * large figures, one `item` block each (title, value, line) (F-146f). Every
 * time, fee, area and policy here is the seller's own text (labels say so);
 * the section types none. `require: cod` draws it only while the store's
 * checkout offers cash on delivery (`shop.payment_methods`), so a "pay on
 * delivery" explainer never shows in a store that doesn't take cash.
 *
 * - `layout`: `steps` (a soft panel split into numbered steps by rules),
 *   `table` (ruled rows: the title, then the value) or `figures` (very large
 *   values under a heavy rule, the title as their unit, the line under).
 * - `note` (a line with an info icon under the items), `button` + `link`,
 *   `tone`, `align`. An item needs a title or a value; with none left the
 *   section draws nothing.
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { choice } from "../snippets/hero-parts";
import { bi, tr } from "../snippets/i18n";
import { MO, moWords } from "../snippets/motion-parts";

const INFO = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/></svg>`;

const DRAWN = `{%- assign d = false -%}{%- if b.type == "item" -%}{%- assign f = b.settings -%}{%- if f.title != blank or f.value != blank -%}{%- assign d = true -%}{%- endif -%}{%- endif -%}`;

const T = (cls: string, tag = "h3") => `{%- if f.title != blank -%}<${tag} class="${cls}" data-setting="{{ b.id }}.title">{{ f.title }}</${tag}>{%- endif -%}`;
const V = (cls: string) => `{%- if f.value != blank -%}<span class="${cls}" data-setting="{{ b.id }}.value">{{ f.value }}</span>{%- endif -%}`;
const L = `{%- if f.line != blank -%}<p class="pi__line" data-setting="{{ b.id }}.line">{{ f.line }}</p>{%- endif -%}`;

const ITEM = `{%- case s.layout -%}
{%- when "table" -%}<li class="pi__item pi__row"><div class="pi__text">${T("pi__title")}${L}</div>${V("pi__value")}</li>
{%- when "figures" -%}<li class="pi__item pi__fig">${V("pi__big")}${T("pi__unit", "p")}${L}</li>
{%- else -%}<li class="pi__item pi__step"><span class="pi__num" aria-hidden="true"></span><div class="pi__text">${T("pi__title")}${V("pi__chip")}${L}</div></li>
{%- endcase -%}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign ok = true -%}{%- if s.require == "cod" -%}{%- assign ok = false -%}{%- for m in shop.payment_methods -%}{%- if m.type == "cash_on_delivery" -%}{%- assign ok = true -%}{%- endif -%}{%- endfor -%}{%- endif -%}
{%- assign n = 0 -%}{%- if ok -%}{%- for b in section.blocks -%}${DRAWN}{%- if d -%}{%- assign n = n | plus: 1 -%}{%- endif -%}{%- endfor -%}{%- endif -%}
{%- if n > 0 -%}
{%- assign has_btn = false -%}{%- if s.button != blank and s.link != blank -%}{%- assign has_btn = true -%}{%- endif -%}
<section class="pi pi--{{ s.layout }} pi--tone-{{ s.tone }} pi--align-{{ s.align }}" dir="{{ shop.dir }}" aria-label="${tr("الدفع والتوصيل", "Payment and delivery")}">
<div class="wrap pi__wrap">
{%- if s.eyebrow != blank or s.heading != blank or s.line != blank -%}<header class="pi__head">
{%- if s.eyebrow != blank -%}<p class="pi__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="pi__heading" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="pi__intro" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
</header>{%- endif -%}
<ol class="pi__list" role="list">{%- for b in section.blocks -%}${DRAWN}{%- if d -%}${ITEM}{%- endif -%}{%- endfor -%}</ol>
{%- if s.note != blank or has_btn -%}<div class="pi__foot">
{%- if s.note != blank -%}<p class="pi__note">${INFO}<span data-setting="note">{{ s.note }}</span></p>{%- endif -%}
{%- if has_btn -%}<a class="link pi__btn" href="{{ s.link }}" data-setting="button">{{ s.button }}</a>{%- endif -%}
</div>{%- endif -%}
</div>
</section>
{%- endif -%}`;

const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 5%, var(--sf-paper, #fff)))";
const PAPER = "var(--sf-paper, #fff)";
const RULE = "color-mix(in srgb, var(--sf-ink) 12%, transparent)";
const RADIUS = "max(14px, calc(var(--sf-radius, 8px) * 1.5))";

const CSS = `${BASE_CSS}
.pi { --pi-bg: ${PAPER}; --pi-soft: ${SHELF}; box-sizing: border-box; background: var(--pi-bg); color: var(--sf-ink); }
.pi *, .pi *::before, .pi *::after { box-sizing: border-box; }
.pi--tone-shelf { --pi-bg: ${SHELF}; --pi-soft: ${PAPER}; }
.pi__wrap { display: grid; gap: clamp(22px, 3vw, 40px); }
.pi__head { display: grid; gap: 8px; max-inline-size: 44rem; }
.pi--align-center .pi__head, .pi--align-center .pi__foot { margin-inline: auto; text-align: center; justify-items: center; justify-content: center; }
.pi__eyebrow { font-size: 14px; font-weight: 600; color: var(--sf-brand); }
.pi__intro, .pi__line { color: var(--sf-muted); }
.pi__list { display: grid; margin: 0; padding: 0; list-style: none; counter-reset: pi; }
.pi__item { counter-increment: pi; min-inline-size: 0; }
.pi__text { display: flex; flex-direction: column; gap: 4px; min-inline-size: 0; }
.pi__title { font-size: clamp(17px, 1.5vw, 21px); }
.pi__line { font-size: 15px; }
.pi__foot { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 24px; }
.pi__note { display: flex; align-items: flex-start; gap: 8px; }
.pi__note svg { flex: none; margin-block-start: 4px; color: var(--sf-brand); }
.pi__btn { font-weight: 600; }
/* Steps */
.pi--steps .pi__list { overflow: hidden; border-radius: calc(${RADIUS} + 6px); background: var(--pi-soft); }
.pi__step { display: flex; align-items: flex-start; gap: 16px; padding: clamp(20px, 2.8vw, 36px); }
.pi__step + .pi__step { border-block-start: 1px solid ${RULE}; }
.pi__num { flex: none; font-family: var(--sf-font-heading); font-size: clamp(32px, 3.4vw, 52px); font-weight: 700; line-height: 1; color: var(--sf-brand); }
.pi__num::before { content: counter(pi); }
.pi[dir="rtl"] .pi__num::before { content: counter(pi, arabic-indic); }
.pi__chip { align-self: flex-start; padding: 4px 12px; border-radius: 999px; background: var(--pi-bg); font-size: 13px; font-weight: 600; }
/* Table */
.pi--table .pi__list { border-block-start: 2px solid var(--sf-ink); }
.pi__row { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 6px 24px; padding-block: 16px; border-block-end: 1px solid ${RULE}; }
.pi__row .pi__text { flex: 1 1 16rem; }
.pi__row:first-child { padding-inline: 14px; background: var(--pi-soft); }
.pi__value { font-weight: 700; font-variant-numeric: tabular-nums; }
/* Figures */
.pi--figures .pi__list { gap: 24px; padding-block-start: clamp(18px, 2.4vw, 28px); border-block-start: 2px solid var(--sf-ink); }
.pi__fig { display: grid; gap: 4px; align-content: start; }
.pi__big { font-family: var(--sf-font-heading); font-size: clamp(48px, 7vw, 104px); font-weight: 700; line-height: 1; font-variant-numeric: tabular-nums; }
.pi__unit { font-weight: 600; }
@media (min-width: 800px) {
  .pi--steps .pi__list { grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); }
  .pi__step { flex-direction: column; }
  .pi__step + .pi__step { border-block-start: 0; border-inline-start: 1px solid ${RULE}; }
  .pi--figures .pi__list { grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: clamp(24px, 4vw, 64px); }
}`;

const TEXT = (id: string, ar: string, en: string, def: [string, string] = ["", ""]) => ({ id, type: "text", label: bi(ar, en), default: bi(...def) });

export function paymentInfo(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("الدفع والتوصيل", "Payment and delivery"),
      settings: [
        choice("layout", ["الترتيب", "Layout"], [["steps", "خطوات مرقمة", "Numbered steps"], ["table", "جدول", "Table"], ["figures", "أرقام كبيرة", "Big figures"]]),
        choice("require", ["يظهر", "Shows"], [["always", "دائمًا", "Always"], ["cod", "فقط إن كان الدفع عند الاستلام مفعّلًا", "Only while cash on delivery is on"]]),
        choice("tone", ["الخلفية", "Background"], [["page", "لون الصفحة", "Page"], ["shelf", "لون هادئ", "Soft"]]),
        choice("align", ["مكان العنوان", "Heading position"], [["start", "في البداية", "Start"], ["center", "في المنتصف", "Centre"]]),
        TEXT("eyebrow", "سطر صغير فوق العنوان", "Small line above the heading"),
        TEXT("heading", "العنوان", "Heading"),
        { id: "line", type: "textarea", label: bi("الوصف", "Description"), default: bi("", "") },
        TEXT("note", "ملاحظة تحت القائمة (اكتب ما هو صحيح فقط)", "Note under the list (only what is true)"),
        TEXT("button", "نص الرابط", "Link text"),
        { id: "link", type: "url", label: bi("الرابط", "Link"), default: "/contact" },
      ],
      blocks: [
        {
          type: "item", name: bi("سطر", "Item"),
          settings: [
            TEXT("title", "العنوان (في الأرقام الكبيرة: الوحدة)", "Title (big figures: the unit)"),
            TEXT("value", "المدة أو المصاريف أو الرقم (تكتبه أنت)", "Time, fee or figure (you write it)"),
            { id: "line", type: "textarea", label: bi("الوصف", "Description"), default: bi("", "") },
          ],
        },
      ],
      max_blocks: 12,
    },
  };
}
