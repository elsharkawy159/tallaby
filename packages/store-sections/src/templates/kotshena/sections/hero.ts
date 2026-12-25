/**
 * Kotshena's hero: the shop's promise on the brand colour, and one question
 * card dealt over two card backs. The card is real text (`card_text`), not a
 * photo, so a new shop has a finished hero with no artwork. `tone` puts it on
 * the page or the soft colour instead. With no `card_text` the backs hide too
 * and the copy takes the full width. Logical properties only; the fan is
 * symmetric, so it reads the same in both directions. No script. No React here.
 */
import type { KitSection } from "../../kit/compose";
import { choice } from "../../kit/snippets/hero-parts";
import { bi } from "../../kit/snippets/i18n";
import { MO, moWords } from "../../kit/snippets/motion-parts";
import { BASE_CSS } from "../../kit/styles/base";
import { BACK_CSS, BUBBLES } from "./cards";

const MARKUP = `{%- assign s = section.settings -%}
<section class="kh kh--{{ s.tone }}{% if s.card_text == blank %} kh--solo{% endif %}" dir="{{ shop.dir }}">
<div class="kh__in">
<div class="kh__copy">
<h1 class="kh__title" data-setting="heading"${MO.head}>${moWords("s.heading")}</h1>
{%- if s.line != blank -%}<p class="kh__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
{%- if s.button != blank and s.link != blank -%}<a class="button kh__btn" href="{{ s.link }}" data-setting="button">{{ s.button }}</a>{%- endif -%}
</div>
{%- if s.card_text != blank -%}<div class="kh__fan">
<span class="kh__back kh__back--1" aria-hidden="true"></span>
<span class="kh__back kh__back--2" aria-hidden="true"></span>
<div class="kh__card">
<span class="kh__suit">${BUBBLES}</span>
<p class="kh__q" data-setting="card_text">{{ s.card_text }}</p>
<span class="kh__suit kh__suit--end">${BUBBLES}</span>
</div>
</div>{%- endif -%}
</div>
</section>`;

const SUN = "var(--sf-sun, #f7bd3f)";
const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 6%, var(--sf-paper, #fff)))";

const CSS = `${BASE_CSS}
.kh { --kh-bg: var(--sf-brand); --kh-fg: var(--sf-brand-ink); box-sizing: border-box; overflow: hidden; background: var(--kh-bg); color: var(--kh-fg); }
.kh--page { --kh-bg: var(--sf-paper, #fff); --kh-fg: var(--sf-ink); }
.kh--shelf { --kh-bg: ${SHELF}; --kh-fg: var(--sf-ink); }
.kh *, .kh *::before, .kh *::after { box-sizing: border-box; }
.kh__in { display: grid; gap: clamp(40px, 9vw, 60px); align-items: center; max-inline-size: var(--sf-max-width); margin-inline: auto; padding-inline: clamp(20px, 4vw, 64px); padding-block: clamp(40px, 6vw, 88px) clamp(60px, 7vw, 96px); }
.kh__copy { display: flex; flex-direction: column; align-items: flex-start; gap: 18px; min-inline-size: 0; }
.kh__title { max-inline-size: 13ch; color: var(--kh-fg); font-size: clamp(48px, 6.6vw, 96px); font-weight: 400; line-height: 1.12; }
.kh__line { max-inline-size: 34ch; font-size: clamp(17px, 1.5vw, 21px); color: color-mix(in srgb, var(--kh-fg) 84%, var(--kh-bg)); }
.kh__btn { min-block-size: 54px; margin-block-start: 6px; padding-inline: 30px; border: 3px solid var(--sf-ink); background: ${SUN}; color: var(--sf-ink); font-size: 17px; }
.kh__btn:hover { background: color-mix(in srgb, ${SUN} 82%, #fff); }
.kh a:focus-visible { outline-color: var(--kh-fg); }
.kh__fan { position: relative; justify-self: center; inline-size: min(58vw, 310px); aspect-ratio: 5 / 7; }
.kh__back, .kh__card { position: absolute; inset: 0; border: 5px solid var(--sf-ink); border-radius: 26px; transition: transform 0.45s cubic-bezier(0.2, 0.8, 0.2, 1); }
.kh__back { ${BACK_CSS} }
.kh__back--1 { --back: ${SUN}; --back-ink: color-mix(in srgb, ${SUN} 35%, #fff); transform: translate(-27%, 4%) rotate(-15deg); }
.kh__back--2 { --back: ${SHELF}; --back-ink: color-mix(in srgb, var(--sf-brand) 34%, ${SHELF}); transform: translate(27%, 4%) rotate(15deg); }
.kh__card { display: flex; align-items: center; justify-content: center; padding: 58px 20px; background: #fff; color: #160d0f; transform: rotate(-3deg); }
.kh__q { font-family: var(--sf-font-heading); font-size: clamp(27px, 2.9vw, 42px); line-height: 1.35; text-align: center; text-wrap: balance; }
.kh__suit { position: absolute; inset-block-start: 16px; inset-inline-start: 18px; inline-size: 40px; block-size: 40px; color: var(--sf-brand); }
.kh__suit--end { inset-block: auto 16px; inset-inline: auto 18px; transform: rotate(180deg); }
.kh__suit svg { display: block; inline-size: 100%; block-size: 100%; }
.kh__fan:hover .kh__back--1 { transform: translate(-33%, 5%) rotate(-19deg); }
.kh__fan:hover .kh__back--2 { transform: translate(33%, 5%) rotate(19deg); }
@media (min-width: 860px) {
  .kh:not(.kh--solo) .kh__in { grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr); min-block-size: min(76svh, 680px); }
}
@media (prefers-reduced-motion: reduce) { .kh__back, .kh__card { transition: none; } }`;

const TEXT = (id: string, ar: string, en: string, value: [string, string] = ["", ""], type = "text") => ({ id, type, label: bi(ar, en), default: bi(...value) });

export function cardHero(): KitSection {
  return {
    style: { space: false, width: false },
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("هيرو بطاقات اللعب", "Hero, playing cards"),
      settings: [
        TEXT("heading", "العنوان", "Heading", ["ألعاب تُفتح من هاتفك", "Games that open on your phone"]),
        TEXT("line", "سطر تحت العنوان", "Line under the heading", ["", ""], "textarea"),
        TEXT("button", "نص الزر", "Button text", ["تسوّق الآن", "Shop now"]),
        { id: "link", type: "url", label: bi("رابط الزر", "Button link"), default: "/products" },
        TEXT("card_text", "السؤال على البطاقة", "The question on the card", ["ما أجمل ذكرى بيننا؟", "What is our best memory together?"], "textarea"),
        choice("tone", ["اللون", "Colour"], [["brand", "لون المتجر", "Brand colour"], ["shelf", "لون هادئ", "Soft"], ["page", "لون الصفحة", "Page"]]),
      ],
    },
  };
}
