/**
 * Mastara's hero is a design canvas: a dotted artboard with rulers, the
 * heading inside a selection box with its handles, and four drawn artboards
 * (post, story, reel, card) around it. Everything is CSS shapes, no photo and
 * no lettering; the shapes are decoration (`aria-hidden`). No script. No React
 * here.
 */
import { textSetting as T } from "../../_digital";
import type { KitSection } from "../../kit/compose";
import { bi, tr } from "../../kit/snippets/i18n";
import { MO, moWords } from "../../kit/snippets/motion-parts";
import { BASE_CSS } from "../../kit/styles/base";

const art = (name: string) => `<div class="mh__art mh__art--${name}" aria-hidden="true"><i></i><i></i><i></i></div>`;

const MARKUP = `{%- assign s = section.settings -%}
<section class="mh" dir="{{ shop.dir }}" aria-label="${tr("الرئيسية", "Hero")}">
<div class="mh__rule" aria-hidden="true"></div>
<div class="mh__in">
${art("post")}${art("story")}
<div class="mh__copy">
<div class="mh__select"><h1 class="mh__title" data-setting="heading"${MO.head}>${moWords("s.heading")}</h1><b aria-hidden="true"></b><b aria-hidden="true"></b><b aria-hidden="true"></b><b aria-hidden="true"></b></div>
{%- if s.line != blank -%}<p class="mh__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
{%- if s.button != blank and s.link != blank -%}<a class="button mh__btn" href="{{ s.link }}" data-setting="button">{{ s.button }}</a>{%- endif -%}
</div>
${art("reel")}${art("card")}
</div>
</section>`;

const BRAND = "var(--sf-brand)";
const PINK = "var(--sf-sun, #ffb3e0)";

const CSS = `${BASE_CSS}
.mh { position: relative; box-sizing: border-box; overflow: hidden; background: radial-gradient(color-mix(in srgb, ${BRAND} 30%, var(--sf-paper, #fff)) 1.2px, transparent 1.6px) 0 0 / 24px 24px, var(--sf-paper, #fff); color: var(--sf-ink); }
.mh *, .mh *::before { box-sizing: border-box; }
.mh__rule { block-size: 18px; border-block-end: 1px solid var(--sf-line); background: repeating-linear-gradient(90deg, var(--sf-muted) 0 1px, transparent 1px 60px), repeating-linear-gradient(90deg, var(--sf-muted) 0 1px, transparent 1px 12px) 0 100% / 100% 6px no-repeat, var(--sf-paper, #fff); }
.mh__in { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; align-items: center; max-inline-size: 1560px; margin-inline: auto; padding: clamp(28px, 4vw, 60px) clamp(20px, 3vw, 48px) clamp(36px, 5vw, 72px); }
.mh__copy { grid-column: 1 / -1; order: -1; display: flex; flex-direction: column; align-items: center; gap: 22px; margin-block-end: 18px; text-align: center; }
.mh__select { position: relative; padding: clamp(10px, 1.6vw, 24px) clamp(14px, 2.4vw, 36px); border: 2px solid ${BRAND}; }
.mh__select b { position: absolute; inline-size: 13px; aspect-ratio: 1; border: 2px solid ${BRAND}; background: #fff; }
.mh__select b:nth-of-type(1) { inset-block-start: -7px; inset-inline-start: -7px; }
.mh__select b:nth-of-type(2) { inset-block-start: -7px; inset-inline-end: -7px; }
.mh__select b:nth-of-type(3) { inset-block-end: -7px; inset-inline-start: -7px; }
.mh__select b:nth-of-type(4) { inset-block-end: -7px; inset-inline-end: -7px; }
.mh__title { font-size: clamp(38px, 5.2vw, 82px); font-weight: 800; line-height: 1.3; }
.mh__line { max-inline-size: 32em; font-size: clamp(17px, 1.4vw, 20px); color: var(--sf-muted); }
.mh__btn { min-block-size: 54px; padding-inline: 34px; font-size: 17px; }
.mh__btn:hover { filter: brightness(1.12); }
.mh__art { position: relative; overflow: hidden; box-shadow: 0 0 0 1px color-mix(in srgb, var(--sf-ink) 14%, transparent), 0 14px 34px rgb(20 10 60 / 0.12); }
.mh__art i { position: absolute; display: block; }
.mh__art--post { aspect-ratio: 1; background: ${PINK}; }
.mh__art--post i:nth-child(1) { inset-block-start: 14%; inset-inline-start: 14%; inline-size: 54%; aspect-ratio: 1; border-radius: 50%; background: ${BRAND}; }
.mh__art--post i:nth-child(2) { inset-block-end: 14%; inset-inline-end: 12%; inline-size: 44%; aspect-ratio: 1; border-radius: 50%; background: #ff6a3d; }
.mh__art--post i:nth-child(3) { inset-block-end: 12%; inset-inline-start: 12%; inline-size: 26%; block-size: 5%; background: var(--sf-ink); }
.mh__art--story { aspect-ratio: 9 / 16; background: ${BRAND}; }
.mh__art--story i:nth-child(1) { inset-block-start: 0; inset-inline: 0; block-size: 46%; border-radius: 0 0 999px 999px; background: #ffd34d; }
.mh__art--story i:nth-child(2) { inset-block-end: 26%; inset-inline: 14%; block-size: 6%; background: #fff; }
.mh__art--story i:nth-child(3) { inset-block-end: 14%; inset-inline: 14% 42%; block-size: 6%; background: ${PINK}; }
.mh__art--reel { aspect-ratio: 9 / 16; background: #ffd34d; }
.mh__art--reel i:nth-child(1) { inset-block: 0; inset-inline-end: 0; inline-size: 42%; background: #ff6a3d; }
.mh__art--reel i:nth-child(2) { inset-block-start: 24%; inset-inline: 12% 30%; aspect-ratio: 1; border-radius: 50% 50% 0 50%; background: var(--sf-ink); }
.mh__art--reel i:nth-child(3) { inset-block-end: 12%; inset-inline: 12% 50%; block-size: 6%; background: #fff; }
.mh__art--card { aspect-ratio: 1; background: #fff; }
.mh__art--card i:nth-child(1) { inset: 0 0 50% 0; background: repeating-linear-gradient(45deg, ${BRAND} 0 14px, ${PINK} 14px 28px); }
.mh__art--card i:nth-child(2) { inset-block-end: 26%; inset-inline: 12% 26%; block-size: 8%; background: var(--sf-ink); }
.mh__art--card i:nth-child(3) { inset-block-end: 12%; inset-inline: 12% 52%; block-size: 6%; background: #ff6a3d; }
@media (min-width: 960px) {
  .mh__in { grid-template-columns: minmax(0, 1fr) minmax(0, 3fr) minmax(0, 1fr); gap: 36px clamp(28px, 4vw, 72px); }
  .mh__copy { grid-area: 1 / 2 / 3 / 3; order: 0; margin: 0; }
  .mh__art--post { grid-area: 1 / 1 / 2 / 2; transform: rotate(-3deg); }
  .mh__art--story { grid-area: 2 / 1 / 3 / 2; inline-size: 62%; justify-self: end; }
  .mh__art--reel { grid-area: 1 / 3 / 2 / 4; inline-size: 62%; }
  .mh__art--card { grid-area: 2 / 3 / 3 / 4; transform: rotate(3deg); }
}`;

export function canvasHero(): KitSection {
  return {
    style: false,
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("هيرو لوحة التصميم", "Hero, design canvas"),
      settings: [
        T("heading", "العنوان", "Heading", ["تصاميم جاهزة للتعديل", "Designs ready to edit"]),
        T("line", "الوصف", "Description", ["", ""], "textarea"),
        T("button", "نص الزر", "Button text", ["تصفّح القوالب", "Browse templates"]),
        { id: "link", type: "url", label: bi("رابط الزر", "Button link"), default: "/products" },
      ],
    },
  };
}
