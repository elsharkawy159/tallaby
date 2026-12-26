/**
 * Warraq's hero is an open book: the shop's promise set on one page like a
 * title page, a sample passage on the facing page. All of it is text, so it
 * needs no photo. On a phone the passage page sits under the title page; with
 * no passage the title page stands alone. No script. No React here.
 */
import { textSetting as T } from "../../_digital";
import type { KitSection } from "../../kit/compose";
import { bi, tr } from "../../kit/snippets/i18n";
import { MO, moWords } from "../../kit/snippets/motion-parts";
import { BASE_CSS } from "../../kit/styles/base";

const MARKUP = `{%- assign s = section.settings -%}
<section class="wh{% if s.passage == blank %} wh--solo{% endif %}" dir="{{ shop.dir }}" aria-label="${tr("الرئيسية", "Hero")}">
<div class="wh__book">
<div class="wh__page wh__page--title">
<h1 class="wh__title" data-setting="heading"${MO.head}>${moWords("s.heading")}</h1>
{%- if s.line != blank -%}<p class="wh__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
{%- if s.button != blank and s.link != blank -%}<a class="button wh__btn" href="{{ s.link }}" data-setting="button">{{ s.button }}</a>{%- endif -%}
</div>
{%- if s.passage != blank -%}<div class="wh__page wh__page--text">
{%- if s.chapter != blank -%}<p class="wh__chapter" data-setting="chapter">{{ s.chapter }}</p>{%- endif -%}
<p class="wh__passage" data-setting="passage">{{ s.passage }}</p>
<span class="wh__folio" aria-hidden="true">${tr("٧", "7")}</span>
</div>{%- endif -%}
</div>
</section>`;

const EDGE = "color-mix(in srgb, var(--sf-ink) 26%, #fff)";

const CSS = `${BASE_CSS}
.wh { box-sizing: border-box; overflow: hidden; padding: clamp(24px, 4vw, 64px) clamp(16px, 4vw, 64px) clamp(40px, 5vw, 80px); background: var(--sf-shelf); color: var(--sf-ink); }
.wh *, .wh *::before { box-sizing: border-box; }
.wh__book { position: relative; display: grid; max-inline-size: 1240px; margin-inline: auto; background: #fff; box-shadow: 0 3px 0 #fff, 0 4px 0 ${EDGE}, 0 7px 0 #fff, 0 8px 0 ${EDGE}, 0 11px 0 #fff, 0 12px 0 ${EDGE}, 0 34px 60px rgb(0 0 0 / 0.14); }
.wh__page { position: relative; min-inline-size: 0; padding: clamp(32px, 5vw, 84px) clamp(22px, 4.6vw, 76px); }
.wh__page--title { display: flex; flex-direction: column; align-items: flex-start; justify-content: center; gap: 22px; }
.wh__title { font-size: clamp(42px, 5.4vw, 84px); font-weight: 700; line-height: 1.38; }
.wh__line { max-inline-size: 30em; font-size: clamp(17px, 1.4vw, 20px); color: var(--sf-muted); }
.wh__btn { min-block-size: 54px; padding-inline: 34px; font-size: 17px; }
.wh__btn:hover { background: color-mix(in srgb, var(--sf-brand) 82%, #fff); }
.wh__page--text { padding-block-end: 72px; border-block-start: 1px solid color-mix(in srgb, var(--sf-ink) 14%, #fff); }
.wh__chapter { margin-block-end: 18px; color: var(--sf-sun); font-family: var(--sf-font-heading); font-size: 22px; font-weight: 700; }
.wh__passage { white-space: pre-line; font-family: var(--sf-font-heading); font-size: clamp(18px, 1.55vw, 23px); line-height: 2; }
.wh__folio { position: absolute; inset-block-end: 28px; inset-inline-end: clamp(22px, 4.6vw, 76px); font-family: var(--sf-font-heading); }
@media (min-width: 900px) {
  .wh:not(.wh--solo) .wh__book { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .wh__page--text { border: 0; }
  .wh:not(.wh--solo) .wh__book::before { content: ""; position: absolute; z-index: 1; inset-block: 0; inset-inline-start: calc(50% - 50px); inline-size: 100px; background: linear-gradient(90deg, transparent, rgb(0 0 0 / 0.1) 48%, rgb(0 0 0 / 0.2) 50%, rgb(0 0 0 / 0.1) 52%, transparent); pointer-events: none; }
}`;

export function bookHero(): KitSection {
  return {
    style: false,
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("هيرو كتاب مفتوح", "Hero, open book"),
      settings: [
        T("heading", "العنوان", "Heading", ["كتب تُقرأ من أي جهاز", "Books for any screen"]),
        T("line", "الوصف", "Description", ["", ""], "textarea"),
        T("button", "نص الزر", "Button text", ["تصفّح الكتب", "Browse books"]),
        { id: "link", type: "url", label: bi("رابط الزر", "Button link"), default: "/products" },
        T("chapter", "عنوان الفصل", "Chapter title"),
        T("passage", "مقطع من كتاب", "A passage from a book", ["", ""], "textarea"),
      ],
    },
  };
}
