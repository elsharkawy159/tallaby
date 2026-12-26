/**
 * Landing hero: one product and one promise, with the button that buys it
 * (`buy-now` on the featured product; its page when it has options). On a
 * phone the picture, the heading and the button fit the first screen.
 *
 * - `layout`: `split` (words beside the picture), `center` (words over a wide
 *   picture), `panel` (one rounded colour panel, the picture standing on its
 *   lower edge), `poster` (the heading across the page, the picture and the
 *   rest under it) or `card` (the words on a paper card over the picture).
 * - `tone`: the section's colour (the panel's in `panel`).
 * - `product_photo`: with no image of its own, the product's photo, as a square.
 * - `stars` is sample proof: its label says so, and empty hides it.
 * Every part hides when its setting is empty; with no product the button goes.
 */
import type { KitSection } from "../compose";
import { choice } from "../snippets/hero-parts";
import { bi, tr } from "../snippets/i18n";
import { BUY_LABELS, buyButtons, FEATURED, LANDING_CSS, PRICE, TICK, toneSetting } from "../snippets/landing-parts";
import { MO, moWords } from "../snippets/motion-parts";
import { BASE_CSS } from "../styles/base";

const tick = (n: number) => `{%- if s.tick_${n} != blank -%}<li>${TICK}<span data-setting="tick_${n}">{{ s.tick_${n} }}</span></li>{%- endif -%}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign shot = false -%}{%- if s.image == blank and s.product_photo -%}{%- for item in s.items limit: 1 -%}{%- if item.featured_image -%}{%- assign shot = item -%}{%- endif -%}{%- endfor -%}{%- endif -%}
<section class="lp lp--{{ s.tone }} lh lh--{{ s.layout }}{% if shot %} lh--shot{% elsif s.image == blank %} lh--noimg{% endif %}" dir="{{ shop.dir }}" aria-label="${tr("الرئيسية", "Hero")}">
<div class="lh__in">
{%- if s.image != blank -%}<div class="lh__media"><img data-setting="image" src="{{ s.image | image_url }}" alt="{{ s.image_alt }}" loading="eager" decoding="async" sizes="(min-width: 860px) 60vw, 90vw"></div>
{%- elsif shot -%}<div class="lh__media"><img src="{{ shot.featured_image | image_url }}" alt="{{ shot.title }}" loading="eager" decoding="async" sizes="(min-width: 860px) 50vw, 60vw"></div>{%- endif -%}
<div class="lh__copy">
{%- if s.stars != blank -%}<p class="lh__stars" data-setting="stars">{{ s.stars }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h1 class="lh__title" data-setting="heading"${MO.head}>${moWords("s.heading")}</h1>{%- endif -%}
{%- if s.line != blank -%}<p class="lh__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
{%- for item in s.items limit: 1 -%}<div class="lh__act">${buyButtons()}{%- if s.show_price -%}${PRICE}{%- endif -%}</div>{%- endfor -%}
{%- if s.tick_1 != blank or s.tick_2 != blank or s.tick_3 != blank -%}<ul class="lh__ticks">${[1, 2, 3].map(tick).join("")}</ul>{%- endif -%}
</div>
</div>
</section>`;

const CSS = `${BASE_CSS}
${LANDING_CSS}
.lh__in { display: grid; gap: 18px; max-inline-size: var(--sf-max-width); margin-inline: auto; padding: 18px clamp(20px, 4vw, 64px) clamp(36px, 5vw, 72px); }
.lh__media { min-inline-size: 0; }
.lh__media img { inline-size: 100%; block-size: clamp(190px, 31svh, 270px); object-fit: contain; }
.lh--shot .lh__media img { inline-size: auto; max-inline-size: 100%; aspect-ratio: 1; margin-inline: auto; object-fit: cover; border-radius: min(calc(var(--sf-radius) * 2.4), 40px); }
.lh__copy { display: flex; flex-direction: column; align-items: flex-start; gap: 14px; min-inline-size: 0; }
.lh__stars { font-size: 15px; font-weight: 700; }
.lh__title { font-size: clamp(34px, 5.4vw, 84px); font-weight: 800; line-height: 1.3; }
.lh__line { max-inline-size: 36em; font-size: clamp(17px, 1.45vw, 21px); color: var(--lp-soft); }
.lh__act { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 22px; margin-block-start: 4px; }
.lh__ticks { display: flex; flex-wrap: wrap; gap: 8px 22px; margin-block-start: 4px; }
.lh__ticks li { display: inline-flex; align-items: center; gap: 7px; font-size: 15px; }
.lh__ticks svg { flex: none; }
@media (min-width: 860px) {
  .lh__media img { block-size: auto; max-block-size: min(72svh, 680px); }
  .lh__copy { gap: 22px; }
  .lh--shot .lh__media img { inline-size: 100%; }
  .lh--split .lh__in { grid-template-columns: minmax(0, 1fr) minmax(0, 1.12fr); align-items: center; gap: clamp(32px, 5vw, 88px); padding-block: clamp(40px, 5vw, 80px); }
  .lh--split .lh__media { order: 2; }
  .lh--center .lh__in { gap: 40px; padding-block: clamp(48px, 5vw, 80px) 0; }
  .lh--center .lh__media { order: 2; }
  .lh--center .lh__media img { max-block-size: 560px; object-fit: cover; object-position: top; }
  .lh--center .lh__copy { align-items: center; max-inline-size: 960px; margin-inline: auto; text-align: center; }
  .lh--center .lh__act, .lh--center .lh__ticks { justify-content: center; }
  .lh--panel { background: var(--sf-paper, #fff); }
  .lh--panel .lh__in { grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr); align-items: center; gap: 40px; margin: 20px auto 0; inline-size: calc(min(100%, var(--sf-max-width)) - 2 * clamp(20px, 4vw, 64px)); padding: 0 clamp(32px, 5vw, 84px); border-radius: min(calc(var(--sf-radius) * 2.4), 40px); background: var(--lp-bg); }
  .lh--panel .lh__copy { padding-block: clamp(48px, 5vw, 88px); }
  .lh--panel .lh__media { order: 2; align-self: end; }
  .lh--panel .lh__media img { object-position: bottom; }
  .lh--panel.lh--shot .lh__media { align-self: center; padding-block: clamp(32px, 4vw, 64px); }
  .lh--poster .lh__in { grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr); gap: 22px clamp(32px, 5vw, 80px); align-items: center; padding-block: clamp(36px, 4vw, 64px); }
  .lh--poster .lh__copy { display: contents; }
  .lh--poster .lh__stars { grid-area: 1 / 1 / 2 / -1; }
  .lh--poster .lh__title { grid-area: 2 / 1 / 3 / -1; font-size: clamp(60px, 8.4vw, 148px); line-height: 1.24; }
  .lh--poster .lh__media { grid-area: 3 / 1 / 6 / 2; }
  .lh--poster .lh__line { grid-area: 3 / 2 / 4 / 3; align-self: end; }
  .lh--poster .lh__act { grid-area: 4 / 2 / 5 / 3; }
  .lh--poster .lh__ticks { grid-area: 5 / 2 / 6 / 3; flex-direction: column; align-self: start; }
  .lh--card .lh__in { position: relative; grid-template-columns: repeat(12, minmax(0, 1fr)); align-items: center; padding-block: clamp(32px, 4vw, 64px); }
  .lh--card .lh__media { grid-area: 1 / 6 / 2 / 13; }
  .lh--card .lh__copy { grid-area: 1 / 1 / 2 / 7; position: relative; z-index: 1; padding: clamp(28px, 3.4vw, 56px); border-radius: min(calc(var(--sf-radius) * 2.4), 40px); background: var(--sf-paper, #fff); color: var(--sf-ink); --lp-fg: var(--sf-ink); --lp-soft: var(--sf-muted); box-shadow: 0 24px 60px rgb(0 0 0 / 0.1); }
  .lh--card .lh__title { font-size: clamp(38px, 4.2vw, 68px); }
  .lh--card .lh__copy .lp__buy { background: var(--sf-brand); color: var(--sf-brand-ink); }
  .lh--noimg .lh__in { grid-template-columns: minmax(0, 1fr); }
}`;

const T = (id: string, ar: string, en: string, value: [string, string] = ["", ""]) => ({ id, type: "text", label: bi(ar, en), default: bi(...value) });

export function landingHero(): KitSection {
  return {
    style: false,
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("هيرو منتج واحد", "Hero, one product"),
      settings: [
        choice("layout", ["الترتيب", "Layout"], [
          ["split", "الكلام بجانب الصورة", "Words beside the picture"], ["center", "الكلام فوق صورة عريضة", "Words over a wide picture"],
          ["panel", "لوحة ملونة", "Colour panel"], ["poster", "عنوان بعرض الصفحة", "Heading across the page"], ["card", "بطاقة فوق الصورة", "Card over the picture"],
        ]),
        toneSetting("shelf"),
        T("heading", "العنوان", "Heading", ["منتج واحد، وفكرة واضحة", "One product, one clear idea"]),
        { id: "line", type: "textarea", label: bi("الوصف", "Description"), default: bi("", "") },
        T("stars", "تقييم النجوم (مثال)", "Star rating (sample)"),
        FEATURED,
        ...BUY_LABELS,
        { id: "show_price", type: "checkbox", label: bi("إظهار السعر بجانب الزر", "Show the price beside the button"), default: true },
        { id: "image", type: "image_picker", label: bi("الصورة", "Image") },
        { id: "product_photo", type: "checkbox", label: bi("صورة المنتج إذا لم تضف صورة", "The product's photo when there is no image"), default: false },
        T("image_alt", "وصف الصورة", "Image description"),
        ...[1, 2, 3].map((n) => T(`tick_${n}`, `نقطة قصيرة ${n}`, `Short point ${n}`)),
      ],
    },
  };
}
