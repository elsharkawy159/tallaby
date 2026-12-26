/**
 * Landing reviews: sample reviews the seller replaces with real ones
 * (references/landing-pages.md §3): every value's label says it is a sample,
 * and `show` hides the whole section in one click. A review with no text is
 * skipped; with none left nothing is drawn.
 *
 * - `layout`: `cards` (beside each other), `quotes` (large, ruled rows) or
 *   `lead` (the first one big, the others beside it).
 */
import type { KitSection } from "../compose";
import { choice } from "../snippets/hero-parts";
import { bi, tr } from "../snippets/i18n";
import { LANDING_CSS, toneSetting } from "../snippets/landing-parts";
import { MO, moWords } from "../snippets/motion-parts";
import { BASE_CSS } from "../styles/base";

const MARKUP = `{%- assign s = section.settings -%}
{%- assign n = 0 -%}{%- for b in section.blocks -%}{%- if b.settings.text != blank -%}{%- assign n = n | plus: 1 -%}{%- endif -%}{%- endfor -%}
{%- if s.show and n > 0 -%}
<section class="lp lp--{{ s.tone }} lr lr--{{ s.layout }}" dir="{{ shop.dir }}" aria-label="${tr("آراء العملاء", "Customer reviews")}">
<div class="wrap lr__wrap">
{%- if s.heading != blank -%}<h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
<div class="lr__list">
{%- for b in section.blocks -%}{%- if b.settings.text != blank -%}<figure class="lr__item"${MO.item}><blockquote data-setting="{{ b.id }}.text">{{ b.settings.text }}</blockquote>{%- if b.settings.by != blank -%}<figcaption data-setting="{{ b.id }}.by">{{ b.settings.by }}</figcaption>{%- endif -%}</figure>{%- endif -%}{%- endfor -%}
</div>
</div>
</section>
{%- endif -%}`;

const CSS = `${BASE_CSS}
${LANDING_CSS}
.lr__wrap { display: grid; gap: clamp(24px, 3vw, 48px); padding-block: clamp(48px, 6vw, 96px); }
.lr__list { display: grid; gap: 16px; }
.lr__item { display: flex; flex-direction: column; justify-content: space-between; gap: 18px; margin: 0; }
.lr blockquote { margin: 0; font-size: clamp(18px, 1.5vw, 22px); line-height: 1.65; }
.lr figcaption { font-size: 15px; color: var(--lp-soft); }
.lr--cards .lr__item, .lr--lead .lr__item { padding: clamp(20px, 2vw, 32px); border: 1px solid var(--lp-line); border-radius: min(calc(var(--sf-radius) * 1.6), 28px); }
.lr--quotes .lr__item { padding-block-start: 22px; border-block-start: 1px solid var(--lp-line); }
.lr--quotes blockquote { font-family: var(--sf-font-heading); font-size: clamp(22px, 2.4vw, 38px); line-height: 1.5; }
@media (min-width: 860px) {
  .lr--cards .lr__list { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 20px; }
  .lr--quotes .lr__item { display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 1fr); align-items: baseline; gap: 32px; }
  .lr--lead .lr__list { grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr); gap: 20px; }
  .lr--lead .lr__item:first-child { grid-row: span 2; background: color-mix(in srgb, var(--lp-fg) 7%, transparent); }
  .lr--lead .lr__item:first-child blockquote { font-family: var(--sf-font-heading); font-size: clamp(26px, 2.8vw, 44px); line-height: 1.45; }
}`;

export function landingReviews(): KitSection {
  return {
    style: false,
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("آراء العملاء (مثال)", "Customer reviews (sample)"),
      settings: [
        { id: "show", type: "checkbox", label: bi("عرض الآراء (مثال)", "Show reviews (sample)"), default: true },
        choice("layout", ["الترتيب", "Layout"], [["cards", "بطاقات", "Cards"], ["quotes", "اقتباسات كبيرة", "Large quotes"], ["lead", "الأول كبير", "First one large"]]),
        toneSetting(),
        { id: "heading", type: "text", label: bi("العنوان", "Heading"), default: bi("", "") },
      ],
      blocks: [
        {
          type: "review", name: bi("رأي (مثال)", "Review (sample)"),
          settings: [
            { id: "text", type: "textarea", label: bi("نص الرأي (مثال)", "Review text (sample)"), default: bi("", "") },
            { id: "by", type: "text", label: bi("الاسم والمدينة (مثال)", "Name and city (sample)"), default: bi("", "") },
          ],
        },
      ],
      max_blocks: 6,
    },
  };
}
