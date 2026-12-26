/**
 * Landing buy panel: the featured product, what is in it, its price and the
 * two buttons that buy it. Place it with the anchor `buy`, so every other
 * button on the page can lead here. No product draws nothing.
 *
 * - `layout`: `split` (its picture beside the offer), `panel` (both on one
 *   rounded panel) or `receipt` (a paper list of what is included, the total
 *   and the buttons at its foot, the picture beside it).
 * - `include` blocks: what the buyer gets, one line each, with an optional
 *   amount at the end ("12 files").
 */
import type { KitSection } from "../compose";
import { choice } from "../snippets/hero-parts";
import { bi } from "../snippets/i18n";
import { ADD_LABEL, BUY_LABELS, buyButtons, FEATURED, LANDING_CSS, PRICE, TICK, toneSetting } from "../snippets/landing-parts";
import { MO } from "../snippets/motion-parts";
import { BASE_CSS } from "../styles/base";

const MARKUP = `{%- assign s = section.settings -%}
{%- for item in s.items limit: 1 -%}
<section class="lp lp--{{ s.tone }} lb lb--{{ s.layout }}" dir="{{ shop.dir }}" aria-label="{{ item.title }}">
<div class="wrap"><div class="lb__in">
{%- if item.featured_image -%}<div class="lb__media"${MO.media}><img src="{{ item.featured_image | image_url }}" alt="{{ item.title }}" loading="lazy" decoding="async" sizes="(min-width: 860px) 44vw, 90vw"></div>{%- endif -%}
<div class="lb__offer">
<h2 class="lb__title"${MO.head}><a href="{{ item.url }}">{{ item.title }}</a></h2>
{%- if s.line != blank -%}<p class="lb__line" data-setting="line">{{ s.line }}</p>{%- endif -%}
{%- if section.blocks.size > 0 -%}<ul class="lb__list">
{%- for b in section.blocks -%}{%- if b.settings.text != blank -%}<li><span class="lb__tick">${TICK}</span><span class="lb__what" data-setting="{{ b.id }}.text">{{ b.settings.text }}</span>{%- if b.settings.amount != blank -%}<b data-setting="{{ b.id }}.amount">{{ b.settings.amount }}</b>{%- endif -%}</li>{%- endif -%}{%- endfor -%}
</ul>{%- endif -%}
<div class="lb__pay">${PRICE}<div class="lb__acts">${buyButtons({ add: true })}</div></div>
{%- if s.note != blank -%}<p class="lb__note" data-setting="note">{{ s.note }}</p>{%- endif -%}
</div>
</div></div>
</section>
{%- endfor -%}`;

const CSS = `${BASE_CSS}
${LANDING_CSS}
.lb .wrap { padding-block: clamp(48px, 6vw, 104px); }
.lb__in { display: grid; gap: 28px; }
.lb__media { overflow: hidden; border-radius: min(calc(var(--sf-radius) * 2.4), 40px); }
.lb__media img { inline-size: 100%; aspect-ratio: 1; object-fit: cover; }
.lb__offer { display: flex; flex-direction: column; gap: 18px; min-inline-size: 0; }
.lb__title { font-size: clamp(30px, 3.6vw, 56px); font-weight: 800; }
.lb__title a { display: inline-block; min-block-size: 44px; text-decoration: none; }
.lb__line { max-inline-size: 38em; font-size: 18px; color: var(--lp-soft); }
.lb__list li { display: flex; align-items: baseline; gap: 10px; padding-block: 12px; border-block-end: 1px solid var(--lp-line); }
.lb__tick { flex: none; align-self: center; line-height: 0; }
.lb__what { flex: 1; min-inline-size: 0; }
.lb__list b { flex: none; font-variant-numeric: tabular-nums; }
.lb__pay { display: flex; flex-direction: column; gap: 14px; }
.lb__pay .lp__price { font-size: clamp(28px, 2.8vw, 42px); }
.lb__acts { display: flex; flex-wrap: wrap; gap: 12px; }
.lb__acts > a { flex: 1 1 180px; }
.lb__note { font-size: 15px; color: var(--lp-soft); }
.lb--panel { background: var(--sf-paper, #fff); }
.lb--panel .lb__in { padding: clamp(18px, 3vw, 48px); border-radius: min(calc(var(--sf-radius) * 2.4), 40px); background: var(--lp-bg); }
.lb--receipt .lb__offer { padding: clamp(22px, 3vw, 48px); background: var(--sf-paper, #fff); color: var(--sf-ink); --lp-fg: var(--sf-ink); --lp-soft: var(--sf-muted); border-block-start: 8px solid var(--sf-brand); box-shadow: 0 18px 50px rgb(0 0 0 / 0.08); }
.lb--receipt .lb__tick { display: none; }
.lb--receipt .lb__list li { border-block-end-style: dashed; }
.lb--receipt .lb__pay { padding-block-start: 6px; }
.lb--receipt .lb__offer .lp__buy { background: var(--sf-brand); color: var(--sf-brand-ink); }
@media (min-width: 860px) {
  .lb__in { grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: center; gap: clamp(32px, 5vw, 88px); }
  .lb--receipt .lb__in { grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr); gap: clamp(24px, 3vw, 48px); }
}`;

export function landingBuy(): KitSection {
  return {
    style: false,
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("لوحة الشراء", "Buy panel"),
      settings: [
        choice("layout", ["الترتيب", "Layout"], [["split", "صورة بجانب التفاصيل", "Picture beside the details"], ["panel", "لوحة واحدة", "One panel"], ["receipt", "قائمة مثل الفاتورة", "A list like a receipt"]]),
        toneSetting(),
        FEATURED,
        { id: "line", type: "textarea", label: bi("الوصف", "Description"), default: bi("", "") },
        ...BUY_LABELS,
        ADD_LABEL,
        { id: "note", type: "text", label: bi("سطر تحت الأزرار", "Line under the buttons"), default: bi("", "") },
      ],
      blocks: [
        {
          type: "include", name: bi("ما يحصل عليه المشتري", "What the buyer gets"),
          settings: [
            { id: "text", type: "text", label: bi("المحتوى", "Item"), default: bi("", "") },
            { id: "amount", type: "text", label: bi("العدد أو الصيغة", "Amount or format"), default: bi("", "") },
          ],
        },
      ],
      max_blocks: 8,
    },
  };
}
