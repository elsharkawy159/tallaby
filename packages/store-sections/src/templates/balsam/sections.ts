/**
 * Balsam's own sections: a bright pharmacy counter where everything comes in
 * a two-tone capsule. One capsule across the page as the hero, the categories
 * as labelled drawers (the signature), products in standing capsules, a
 * morning and an evening panel, pill-shaped rows beside a capsule-framed
 * photo, and one category laid out as a plus sign. Every list is the store's
 * own; an empty one draws nothing. Logical CSS, no script. No React here.
 */
import {
  ARROW, ARROW_CSS, BASE_CSS, bi, buy, BUY_SETTINGS, categoriesSetting, CUTOUT, linkSetting, mix, MO, moWords, PAD, photo, photoSetting, picture, PLUS,
  productsSetting, RAIL, T, tr,
} from "../_flagship";
import type { KitSection } from "../kit/compose";
import { footerBand } from "../kit/sections/footer-band";
import { headerBand } from "../kit/sections/header-band";
import { newsletter } from "../kit/sections/newsletter";

/** Tints mixed from the theme's own colours, so they follow a change. */
const PEACH = mix("var(--sf-sun)", 52, "#fff");
const DEEP = mix("var(--sf-brand)", 82, "#000");
const LIT = mix("var(--sf-brand)", 86, "#fff");

/** A field of soft plus signs (the pattern), every other row shifted by half a step. */
const pluses = (cls: string, cols = 16, rows = 14) => {
  const step = 60;
  const d = Array.from({ length: rows * cols }, (_, i) => {
    const row = Math.floor(i / cols);
    return `M${(i % cols) * step + (row % 2 ? 40 : 10)} ${row * step + 30}h20m-10-10v20`;
  }).join("");
  return `<svg class="${cls}" viewBox="0 0 ${cols * step} ${rows * step}" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" aria-hidden="true"><path d="${d}"/></svg>`;
};

const PLUSES_CSS = (cls: string, least = 1400) => `.${cls} { position: absolute; z-index: -1; inset-block-start: 0; inset-inline-start: 0; inline-size: max(100%, ${least}px); max-inline-size: none; block-size: auto; }`;

/** The two-tone button (the device): the words in one half, the arrow in the other. */
const capsule = (cls: string) =>
  `{%- if s.button != blank and s.link != blank -%}<a class="${cls}" href="{{ s.link }}"><span data-setting="button">{{ s.button }}</span><i>${ARROW}</i></a>{%- endif -%}`;
const CAPSULE_CSS = (cls: string, word: string, wordInk: string) => `
.${cls} { display: inline-flex; overflow: hidden; min-block-size: 60px; border-radius: 999px; background: ${word}; color: ${wordInk}; font-size: 20px; font-weight: 700; line-height: 1.3; text-decoration: none; }
.${cls} span { display: grid; flex: 1; place-items: center; padding-inline: 32px 24px; }
.${cls} i { display: grid; place-items: center; padding-inline: 20px 24px; background: var(--sf-sun); color: var(--sf-ink); transition: padding 0.25s ease; }
.${cls}:hover i { padding-inline-start: 34px; }
${ARROW_CSS}`;

/** A price: the amount large, the currency small beside it. */
const amount = (cls: string) =>
  `{%- assign n = p.price | money_without_currency -%}<span class="${cls}"><b>{{ n }}</b> <small>{{ p.price | money | remove: n | strip }}</small>{%- if p.on_sale -%} <s>{{ p.compare_at_price | money_without_currency }}</s>{%- endif -%}</span>`;
const AMOUNT_CSS = (cls: string, size: string) => `
.${cls} { display: inline-flex; flex-wrap: wrap; align-items: baseline; gap: 0 5px; line-height: 1.1; }
.${cls} b { font-family: var(--sf-font-heading); font-size: ${size}; font-weight: 700; line-height: 1; }
.${cls} small { font-size: 14px; font-weight: 700; }
.${cls} s { font-size: 16px; font-weight: 600; }`;

const ADD_CSS = (cls: string, size = 50) => `
.${cls} { display: grid; flex: none; place-items: center; inline-size: ${size}px; block-size: ${size}px; border-radius: 50%; background: var(--sf-brand); color: var(--sf-brand-ink); transition: transform 0.25s ease; }
.${cls} svg { inline-size: 45%; block-size: auto; stroke-width: 3; }
.${cls}:hover { transform: rotate(90deg); }
.${cls}.is-sold { inline-size: auto; background: none; color: inherit; font-size: 14px; font-weight: 700; transform: none; }`;

const TITLE = `{%- if s.heading != blank -%}<h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}`;
const H2 = "font-size: clamp(46px, 6.6vw, 104px); font-weight: 700; line-height: 1.14;";
const HEADING = T("heading", "العنوان", "Heading");
const ALL = T("button", "نص رابط عرض الكل", "View-all text", ["عرض الكل", "View all"]);

/** One enormous capsule: the words in the teal half, the products standing in the coral half; on a phone it stands up. */
export function capsuleHero(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
<section class="lh" dir="{{ shop.dir }}" data-sf-scroll="track" aria-label="${tr("الرئيسية", "Hero")}">${pluses("lh__plus")}
<div class="lh__in"><div class="lh__caps">
<div class="lh__copy"><h1 data-setting="heading"${MO.head}>${moWords("s.heading")}</h1>
{%- if s.line != blank -%}<p data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
${capsule("lh__btn")}</div>
<div class="lh__half">${picture("pill", "lh__pill", "(min-width: 900px) 24vw, 36vw", { eager: true })}${picture("image", "lh__img", "(min-width: 900px) 42vw, 80vw", { eager: true, alt: "image_alt" })}</div>
</div>
{%- if s.items.size > 0 -%}<ul class="lh__list" data-sf-rail>{%- for p in s.items limit: 3 -%}<li class="lh__item"><a class="lh__link" href="{{ p.url }}"><span class="lh__photo">${photo("72px", { eager: true })}</span><span class="lh__name">{{ p.title }}</span>${amount("lh__price")}</a>${buy("lh__add", { bare: true, icon: PLUS })}</li>{%- endfor -%}</ul>{%- endif -%}
</div></section>`,
    css: `${BASE_CSS}
.lh { position: relative; isolation: isolate; box-sizing: border-box; overflow: hidden; background: var(--sf-shelf); color: var(--sf-ink); }
.lh * { box-sizing: border-box; }
${PLUSES_CSS("lh__plus")}
.lh__plus { color: var(--sf-paper); opacity: 0.6; }
.lh__in { max-inline-size: 1640px; margin-inline: auto; }
.lh__caps { display: grid; }
.lh__copy { position: relative; z-index: 1; display: grid; align-content: center; background: linear-gradient(${LIT}, var(--sf-brand) 34% 70%, ${DEEP}); color: var(--sf-brand-ink); }
.lh h1 { color: inherit; font-weight: 700; }
.lh__copy p { font-weight: 500; }
.lh__half { position: relative; background: linear-gradient(${mix("var(--sf-sun)", 76, "#fff")}, var(--sf-sun) 40% 72%, ${mix("var(--sf-sun)", 94, "#a0301c")}); }
.lh__img { position: absolute; z-index: 2; max-inline-size: none; }
.lh__pill { position: absolute; z-index: 1; block-size: auto; transform: translateY(calc((var(--sf-progress, 0.5) - 0.5) * -180px)) rotate(calc((var(--sf-progress, 0.5) - 0.5) * 70deg)); }
${CAPSULE_CSS("lh__btn", "var(--sf-paper)", "var(--sf-ink)")}
.lh__list { margin: 0; padding: 0; list-style: none; }
.lh__item { display: flex; align-items: center; gap: 10px; min-inline-size: 0; padding: 8px; border-radius: 999px; background: #fff; }
.lh__link { display: grid; flex: 1; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 14px; min-inline-size: 0; text-decoration: none; }
.lh__photo { isolation: isolate; display: block; overflow: hidden; inline-size: 68px; aspect-ratio: 1; border-radius: 50%; background: var(--sf-paper); }
.lh__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; ${CUTOUT} }
.lh__name { font-family: var(--sf-font-heading); font-size: clamp(18px, 1.5vw, 23px); font-weight: 600; line-height: 1.3; }
${AMOUNT_CSS("lh__price", "clamp(30px, 2.6vw, 40px)")}
${ADD_CSS("lh__add", 60)}
.lh__add { background: var(--sf-sun); color: var(--sf-ink); }
@media (max-width: 899px) {
  .lh__in { padding: 14px 16px 22px; }
  .lh__caps { grid-template-rows: auto clamp(300px, 86vw, 620px); }
  .lh__copy { justify-items: center; gap: 12px; padding: clamp(64px, 18vw, 130px) 24px 40px; border-radius: 50vw 50vw 0 0; text-align: center; }
  .lh h1 { max-inline-size: 5em; font-size: clamp(54px, 15.6vw, 130px); line-height: 1.1; }
  .lh__copy p { display: none; }
  .lh__btn { margin-block-start: 4px; }
  .lh__half { border-radius: 0 0 50vw 50vw; }
  .lh__img { inset-block-start: -22px; inset-inline-start: 50%; inline-size: 82%; block-size: auto; transform: translateX(-50%); }
  [dir="rtl"] .lh__img { transform: translateX(50%); }
  .lh__pill { inset-block-end: 16px; inset-inline-end: -10px; inline-size: 34%; }
  .lh__list { ${RAIL} gap: 10px; margin-block-start: 18px; margin-inline: -16px; padding-inline: 16px; scroll-padding-inline: 16px; }
  .lh__list::-webkit-scrollbar { display: none; }
  .lh__item { flex: 0 0 88%; scroll-snap-align: start; }
}
@media (min-width: 900px) {
  .lh__in { padding: clamp(56px, 5.4vw, 92px) clamp(24px, 2.4vw, 44px) 28px; }
  .lh__caps { grid-template-columns: repeat(2, minmax(0, 1fr)); block-size: clamp(420px, 36.5vw, 600px); }
  .lh__copy { justify-items: start; gap: clamp(14px, 1.5vw, 24px); padding-inline: clamp(80px, 8.4vw, 150px) 12px; border-start-start-radius: 999px; border-end-start-radius: 999px; }
  .lh h1 { font-size: clamp(66px, 7.7vw, 134px); line-height: 1.08; }
  .lh__copy p { max-inline-size: 24em; font-size: clamp(18px, 1.45vw, 23px); }
  .lh__half { border-start-end-radius: 999px; border-end-end-radius: 999px; }
  .lh__img { inset-block-end: 16px; inset-inline-start: -1%; inline-size: auto; block-size: 108%; }
  .lh__pill { inset-block-start: -46px; inset-inline-end: -14px; inline-size: clamp(200px, 21vw, 340px); }
  .lh__list { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 14px; margin-block-start: 22px; }
}
@media (prefers-reduced-motion: reduce) { .lh__pill { transform: none; } }`,
    schema: {
      name: bi("هيرو الكبسولة", "Hero, one big capsule"),
      settings: [
        T("heading", "العنوان", "Heading", ["العناية اليومية", "Everyday care"]),
        T("line", "الوصف", "Description", ["", ""], "textarea"),
        T("button", "نص الزر", "Button text", ["تسوّق الآن", "Shop now"]),
        linkSetting(),
        photoSetting("image", "صورة المنتجات (بخلفية شفافة)", "Products photo (transparent background)"),
        T("image_alt", "وصف الصورة", "Photo description"),
        photoSetting("pill", "صورة تتحرك خلف المنتجات (بخلفية شفافة)", "Photo that moves behind the products (transparent background)"),
        productsSetting(3, { source: "featured", label: ["منتجات تحت الكبسولة", "Products under the capsule"] }),
        ...BUY_SETTINGS,
      ],
    },
  };
}

/** The counter drawers (the signature): a cabinet with one open drawer per category, its goods peeking over the labelled front. */
export function drawers(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.categories.size > 0 -%}
<section class="ld" dir="{{ shop.dir }}"><ul class="ld__cabinet">
{%- if s.heading != blank -%}<li class="ld__head">${pluses("ld__plus", 8, 8)}${TITLE}</li>{%- endif -%}
{%- for c in s.categories -%}<li class="ld__cell"${MO.item}><a class="ld__drawer" href="{{ c.url }}"><span class="ld__photo">{%- if c.image -%}<img src="{{ c.image | image_url }}" alt="" loading="lazy" decoding="async" sizes="(min-width: 900px) 26vw, 46vw">{%- endif -%}</span><span class="ld__front"><b>{{ c.title }}</b><i aria-hidden="true"></i></span></a></li>{%- endfor -%}
</ul></section>
{%- endif -%}`,
    css: `${BASE_CSS}
.ld { box-sizing: border-box; background: ${DEEP}; color: var(--sf-brand-ink); padding: clamp(10px, 1.2vw, 20px); }
.ld * { box-sizing: border-box; }
.ld__cabinet { display: flex; flex-wrap: wrap; gap: clamp(10px, 1.2vw, 20px); max-inline-size: 1640px; margin: 0 auto; padding: 0; list-style: none; }
.ld__head { position: relative; isolation: isolate; display: grid; flex: 1 1 100%; align-content: end; overflow: hidden; padding: 30px 20px 36px; border-radius: 18px; background: var(--sf-brand); }
${PLUSES_CSS("ld__plus", 540)}
.ld__plus { color: ${mix("var(--sf-brand)", 91, "#fff")}; }
.ld h2 { color: inherit; font-size: clamp(52px, 7vw, 112px); font-weight: 700; line-height: 1.1; }
.ld__cell { display: grid; flex: 1 1 calc(50% - 10px); min-inline-size: 0; }
.ld__drawer { position: relative; isolation: isolate; display: flex; flex-direction: column; min-block-size: clamp(264px, 27.5vw, 430px); color: var(--sf-ink); text-decoration: none; }
.ld__photo { position: relative; flex: 1; overflow: hidden; margin-inline: clamp(8px, 1vw, 16px); border-radius: 18px 18px 0 0; background: linear-gradient(${mix("var(--sf-brand)", 30, "var(--sf-shelf)")}, ${mix("var(--sf-shelf)", 34, "#fff")} 26px, #fff 70%); }
.ld__photo img { position: absolute; inset-block-start: 14px; inset-inline-start: 12px; inline-size: calc(100% - 24px); block-size: calc(100% + clamp(46px, 5.4vw, 90px)); max-block-size: none; object-fit: contain; ${CUTOUT} transition: transform 0.45s cubic-bezier(0.2, 0.7, 0.2, 1); }
.ld__front { position: relative; z-index: 1; display: grid; justify-items: center; align-content: center; gap: clamp(10px, 1.1vw, 18px); min-block-size: 41%; padding: 12px 10px; border-radius: 14px; background: linear-gradient(${mix("var(--sf-shelf)", 60, "#fff")} 0 6px, var(--sf-shelf) 6px calc(100% - 7px), ${mix("var(--sf-shelf)", 74, "var(--sf-brand)")} calc(100% - 7px)); box-shadow: 0 -6px 12px rgb(4 60 62 / 0.16), 0 12px 18px rgb(2 30 32 / 0.34); transition: transform 0.45s cubic-bezier(0.2, 0.7, 0.2, 1); }
.ld__front b { display: grid; place-items: center; inline-size: min(100%, 320px); min-block-size: clamp(52px, 5vw, 78px); padding: 4px 12px 6px; border: 4px solid var(--sf-brand); border-radius: 10px; background: #fff; font-family: var(--sf-font-heading); font-size: clamp(19px, 2.3vw, 36px); font-weight: 700; line-height: 1.25; text-align: center; }
.ld__front i { inline-size: clamp(64px, 7vw, 108px); block-size: clamp(20px, 2vw, 30px); border-radius: 999px; background: linear-gradient(90deg, var(--sf-sun) 50%, #fff 50%); box-shadow: 0 6px 8px rgb(4 50 52 / 0.3); }
.ld__drawer:hover .ld__front { transform: translateY(7%); }
.ld__drawer:hover .ld__photo img { transform: translateY(-4%) scale(1.04); }
.ld a:focus-visible { outline-color: var(--sf-sun); }
@media (min-width: 900px) { .ld__head { flex: 1 1 30%; padding: 40px clamp(24px, 2.6vw, 44px) 52px; } .ld__cell { flex: 1 1 30%; } }
@media (prefers-reduced-motion: reduce) { .ld__front, .ld__photo img { transition: none; } }`,
    schema: { name: bi("أدراج الأقسام", "Category drawers"), settings: [HEADING, categoriesSetting(8)] },
  };
}

/** Standing capsules: the product in the white half, its name, price and plus in the coloured half. */
export function standingCapsules(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="lc" dir="{{ shop.dir }}"><div class="lc__in">
<div class="lc__head">${TITLE}${capsule("lc__all")}</div>
<ul class="lc__list" data-sf-rail>{%- for p in s.items -%}<li class="lc__card"${MO.item}><a class="lc__link" href="{{ p.url }}"><span class="lc__photo">${photo("(min-width: 900px) 20vw, 64vw")}</span><span class="lc__name">{{ p.title }}</span>${amount("lc__price")}</a>${buy("lc__add", { bare: true, icon: PLUS })}</li>{%- endfor -%}</ul>
</div></section>
{%- endif -%}`,
    css: `${BASE_CSS}
.lc { box-sizing: border-box; overflow: hidden; background: var(--sf-paper); color: var(--sf-ink); }
.lc * { box-sizing: border-box; }
.lc__in { max-inline-size: 1560px; margin-inline: auto; padding-block: clamp(36px, 4.6vw, 76px) clamp(40px, 6vw, 100px); }
.lc__head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px 24px; margin-block-end: clamp(20px, 2.6vw, 42px); padding-inline: ${PAD}; }
.lc h2 { ${H2} }
${CAPSULE_CSS("lc__all", "var(--sf-brand)", "var(--sf-brand-ink)")}
.lc__list { ${RAIL} gap: 14px; margin: 0; padding: 0 ${PAD}; list-style: none; scroll-padding-inline: ${PAD}; }
.lc__list::-webkit-scrollbar { display: none; }
.lc__card { --c: var(--sf-brand); --t: var(--sf-brand-ink); --b: var(--sf-sun); --i: var(--sf-ink); position: relative; display: flex; flex: 0 0 64%; flex-direction: column; align-items: center; overflow: hidden; padding-block-end: 22px; border-radius: 999px; background: linear-gradient(#fff 45%, var(--c) 45%); color: var(--t); scroll-snap-align: start; }
.lc__card:nth-child(4n + 2) { --c: var(--sf-sun); --t: var(--sf-ink); --b: var(--sf-ink); --i: var(--sf-paper); }
.lc__card:nth-child(4n + 3) { --c: var(--sf-shelf); --t: var(--sf-ink); --b: var(--sf-brand); --i: var(--sf-brand-ink); }
.lc__card:nth-child(4n) { --c: var(--sf-ink); --t: var(--sf-paper); }
.lc__link { display: flex; flex: 1; flex-direction: column; align-items: center; inline-size: 100%; text-align: center; text-decoration: none; }
.lc__photo { display: block; inline-size: 100%; aspect-ratio: 1 / 1.12; padding: 13% 6% 5%; background: #fff; }
.lc__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; transition: transform 0.45s ease; }
.lc__link:hover img { transform: scale(1.07) rotate(-3deg); }
.lc__name { display: grid; flex: 1; inline-size: 100%; place-items: center; min-block-size: 92px; padding: 16px 16px 4px; font-family: var(--sf-font-heading); font-size: clamp(23px, 1.85vw, 30px); font-weight: 600; line-height: 1.3; }
${AMOUNT_CSS("lc__price", "clamp(50px, 4.2vw, 68px)")}
.lc__price { justify-content: center; margin-block: 4px 16px; }
${ADD_CSS("lc__add", 66)}
.lc__add { background: var(--b); color: var(--i); }
.lc__add.is-sold { display: grid; background: none; color: inherit; }
.lc__card a:focus-visible { outline-offset: -6px; }
@media (min-width: 900px) { .lc__list { justify-content: center; gap: clamp(12px, 1.4vw, 24px); overflow: visible; } .lc__card { flex: 1 1 0; max-inline-size: 330px; } .lc__card:nth-child(2n) { inset-block-start: clamp(20px, 2.6vw, 44px); } }`,
    schema: { name: bi("كبسولات المنتجات", "Product capsules"), settings: [HEADING, ALL, linkSetting(), productsSetting(5), ...BUY_SETTINGS] },
  };
}

const HALVES = [
  ["day", "الصباح", "morning", ["للصباح", "Morning"]],
  ["night", "المساء", "evening", ["للمساء", "Evening"]],
] as const;

/** Morning and evening: a sun panel and a moon panel, each with its own short list of products. */
export function routine(): KitSection {
  const half = (id: string) => `{%- if s.${id}_items.size > 0 -%}<div class="lr__half lr__half--${id}"><span class="lr__disc" aria-hidden="true"></span>
{%- if s.${id} != blank -%}<h2 data-setting="${id}"${MO.head}>${moWords(`s.${id}`)}</h2>{%- endif -%}
<ul class="lr__list">{%- for p in s.${id}_items -%}<li class="lr__item"${MO.item}><a class="lr__link" href="{{ p.url }}"><span class="lr__photo">${photo("(min-width: 900px) 15vw, 30vw")}</span><span class="lr__name">{{ p.title }}</span>${amount("lr__price")}</a>${buy("lr__add", { bare: true, icon: PLUS })}</li>{%- endfor -%}</ul></div>{%- endif -%}`;
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.day_items.size > 0 or s.night_items.size > 0 -%}
<section class="lr" dir="{{ shop.dir }}">${HALVES.map(([id]) => half(id)).join("\n")}</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.lr { box-sizing: border-box; display: flex; flex-wrap: wrap; }
.lr * { box-sizing: border-box; }
.lr__half { position: relative; isolation: isolate; flex: 1 1 100%; min-inline-size: 0; overflow: hidden; padding: clamp(32px, 4.4vw, 74px) clamp(16px, 3vw, 52px) clamp(34px, 4.4vw, 70px); background: ${PEACH}; color: var(--sf-ink); }
.lr__half--night { background: var(--sf-ink); color: var(--sf-paper); }
.lr h2 { color: inherit; font-size: clamp(60px, 7.4vw, 124px); font-weight: 700; line-height: 1.1; }
.lr__disc { position: absolute; z-index: -1; inset-block-start: clamp(-90px, -5vw, -40px); inset-inline-end: clamp(-70px, -3vw, -20px); inline-size: clamp(230px, 28vw, 440px); aspect-ratio: 1; border-radius: 50%; background: var(--sf-sun); box-shadow: 0 0 0 clamp(26px, 3.4vw, 54px) ${mix("var(--sf-sun)", 34)}, 0 0 0 clamp(56px, 7.4vw, 116px) ${mix("var(--sf-sun)", 22)}; }
.lr__half--night .lr__disc { inset-block-start: clamp(16px, 2.6vw, 44px); inset-inline-end: clamp(12px, 2.6vw, 44px); inline-size: clamp(94px, 11.6vw, 196px); background: none; box-shadow: inset 26px -14px 0 var(--sf-shelf); }
.lr__list { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: clamp(8px, 1.4vw, 22px); margin: clamp(30px, 5vw, 84px) 0 0; padding: 0; list-style: none; }
.lr__item { display: flex; flex-direction: column; align-items: center; gap: 12px; min-inline-size: 0; }
.lr__link { display: flex; flex: 1; flex-direction: column; align-items: center; gap: 4px; inline-size: 100%; text-align: center; text-decoration: none; }
.lr__photo { display: block; overflow: hidden; inline-size: 100%; aspect-ratio: 1 / 1.3; padding: 12% 4%; border-radius: 999px; background: #fff; }
.lr__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; transition: transform 0.45s ease; }
.lr__link:hover img { transform: translateY(-6px) scale(1.06); }
.lr__name { display: grid; flex: 1; place-items: center; min-block-size: 56px; margin-block-start: 10px; font-family: var(--sf-font-heading); font-size: clamp(17px, 1.55vw, 24px); font-weight: 600; line-height: 1.3; }
${AMOUNT_CSS("lr__price", "clamp(34px, 3.2vw, 50px)")}
.lr__price { justify-content: center; }
${ADD_CSS("lr__add", 54)}
.lr__half--night .lr__add { background: var(--sf-shelf); color: var(--sf-ink); }
.lr__half--night .lr__add.is-sold { background: none; color: inherit; }
.lr__half--night a:focus-visible { outline-color: currentColor; }
@media (min-width: 900px) { .lr__half { flex: 1 1 0; } }`,
    schema: {
      name: bi("للصباح وللمساء", "Morning and evening"),
      settings: [
        ...HALVES.flatMap(([id, ar, en, title], i) => [
          T(id, `عنوان لوحة ${ar}`, `Heading of the ${en} panel`, [title[0], title[1]]),
          productsSetting(3, { id: `${id}_items`, category: 2, offset: 2 + i * 4, label: [`منتجات ${ar}`, `Products for the ${en}`] }),
        ]),
        ...BUY_SETTINGS,
      ],
    },
  };
}

/** A shelf of pills: a photo in a capsule frame beside slim rows, each row a two-tone pill. */
export function pillRows(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="lp{% if s.image == blank %} lp--plain{% endif %}" dir="{{ shop.dir }}"><div class="lp__in">
{%- if s.image -%}<div class="lp__frame"${MO.media}>${picture("image", "lp__img", "(min-width: 900px) 40vw, 92vw", { alt: "image_alt" })}</div>{%- endif -%}
<div class="lp__side">${TITLE}
<ul class="lp__list">{%- for p in s.items -%}<li class="lp__row"${MO.item}><a class="lp__link" href="{{ p.url }}"><span class="lp__photo">${photo("110px")}</span><span class="lp__name">{{ p.title }}</span>${amount("lp__price")}</a>${buy("lp__add", { bare: true, icon: PLUS })}</li>{%- endfor -%}</ul>
${capsule("lp__all")}</div>
</div></section>
{%- endif -%}`,
    css: `${BASE_CSS}
.lp { box-sizing: border-box; background: var(--sf-shelf); color: var(--sf-ink); }
.lp * { box-sizing: border-box; }
.lp__in { display: grid; gap: 24px; max-inline-size: 1560px; margin-inline: auto; padding: clamp(28px, 4.4vw, 72px) ${PAD}; }
.lp h2 { ${H2} }
.lp__frame { overflow: hidden; border: clamp(8px, 1vw, 16px) solid #fff; border-radius: 999px; background: var(--sf-brand); }
.lp__img { inline-size: 100%; block-size: 100%; object-fit: cover; }
.lp__side { display: grid; align-content: center; justify-items: start; gap: clamp(16px, 2vw, 30px); min-inline-size: 0; }
.lp__list { display: grid; gap: 10px; inline-size: 100%; margin: 0; padding: 0; list-style: none; }
.lp__row { display: flex; overflow: hidden; min-inline-size: 0; border-radius: 999px; background: #fff; }
.lp__link { display: grid; flex: 1; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: clamp(10px, 1.4vw, 22px); min-inline-size: 0; padding-block: 6px; padding-inline: 8px clamp(10px, 1.6vw, 26px); text-decoration: none; }
.lp__photo { isolation: isolate; display: block; overflow: hidden; inline-size: clamp(74px, 6.6vw, 100px); aspect-ratio: 1; border-radius: 50%; background: var(--sf-paper); }
.lp__photo img { inline-size: 100%; block-size: 100%; padding: 5px; object-fit: contain; ${CUTOUT} transition: transform 0.35s ease; }
.lp__link:hover img { transform: scale(1.14); }
.lp__name { font-family: var(--sf-font-heading); font-size: clamp(18px, 2vw, 32px); font-weight: 600; line-height: 1.3; }
${AMOUNT_CSS("lp__price", "clamp(30px, 3.4vw, 54px)")}
.lp__add { display: grid; flex: none; place-items: center; inline-size: clamp(62px, 8vw, 124px); background: var(--sf-brand); color: var(--sf-brand-ink); text-decoration: none; }
.lp__add svg { inline-size: 26px; block-size: 26px; stroke-width: 3; }
.lp__add:hover { background: var(--sf-sun); color: var(--sf-ink); }
.lp__add.is-sold { padding: 6px; background: none; color: var(--sf-muted); font-size: 13px; font-weight: 700; text-align: center; }
.lp__row a:focus-visible { outline-offset: -6px; }
${CAPSULE_CSS("lp__all", "var(--sf-ink)", "var(--sf-paper)")}
@media (max-width: 899px) { .lp__frame { block-size: 190px; } .lp__img { object-position: 50% 62%; } .lp__price { flex-direction: column; align-items: end; } }
@media (min-width: 900px) { .lp__in { grid-template-columns: minmax(0, 0.62fr) minmax(0, 1fr); gap: clamp(36px, 5vw, 90px); } .lp--plain .lp__in { grid-template-columns: minmax(0, 1fr); } .lp__frame { block-size: clamp(560px, 56vw, 860px); } }`,
    schema: {
      name: bi("صفوف الكبسولات", "Pill rows"),
      settings: [
        HEADING, ALL, linkSetting(),
        photoSetting("image", "صورة في إطار كبسولة", "Photo in the capsule frame"),
        T("image_alt", "وصف الصورة", "Photo description"),
        productsSetting(5, { category: 1 }),
        ...BUY_SETTINGS,
      ],
    },
  };
}

/** One category as a plus sign: its first product in the middle, four around it. */
export function plusBoard(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="lx" dir="{{ shop.dir }}">${pluses("lx__bg")}<div class="lx__in">
<div class="lx__copy">${TITLE}
{%- if s.line != blank -%}<p data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}${capsule("lx__btn")}</div>
<ul class="lx__board lx__board--{% if s.items.size > 4 %}plus{% else %}grid{% endif %}">{%- for p in s.items limit: 5 -%}<li class="lx__cell"${MO.item}><a class="lx__link" href="{{ p.url }}"><span class="lx__photo">${photo("(min-width: 900px) 18vw, 88vw")}</span><span class="lx__name">{{ p.title }}</span></a><span class="lx__foot">${amount("lx__price")}${buy("lx__add", { bare: true, icon: PLUS })}</span></li>{%- endfor -%}</ul>
</div></section>
{%- endif -%}`,
    css: `${BASE_CSS}
.lx { position: relative; isolation: isolate; box-sizing: border-box; overflow: hidden; background: var(--sf-brand); color: var(--sf-brand-ink); }
.lx * { box-sizing: border-box; }
${PLUSES_CSS("lx__bg")}
.lx__bg { color: ${mix("var(--sf-brand)", 94, "#fff")}; }
.lx__in { display: grid; align-items: center; gap: clamp(24px, 3vw, 56px); max-inline-size: 1560px; margin-inline: auto; padding: clamp(40px, 4.6vw, 78px) ${PAD}; }
.lx__copy { display: grid; justify-items: start; gap: 18px; }
.lx h2 { color: inherit; font-size: clamp(56px, 8.4vw, 136px); font-weight: 700; line-height: 1.08; }
.lx__copy p { max-inline-size: 22em; font-size: clamp(18px, 1.6vw, 25px); font-weight: 500; }
${CAPSULE_CSS("lx__btn", "var(--sf-paper)", "var(--sf-ink)")}
.lx__board { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin: 0; padding: 0; list-style: none; }
.lx__cell { --c: #fff; isolation: isolate; display: flex; flex-direction: column; justify-content: space-between; min-inline-size: 0; padding: 14px; border-radius: var(--sf-radius); background: var(--c); color: var(--sf-ink); }
.lx__cell:first-child { --c: var(--sf-sun); }
.lx__link { display: flex; flex: 1; flex-direction: column; min-block-size: 0; text-decoration: none; }
.lx__photo { display: block; aspect-ratio: 1.15; }
.lx__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; ${CUTOUT} transition: transform 0.4s ease; }
.lx__link:hover img { transform: scale(1.08); }
.lx__name { font-family: var(--sf-font-heading); font-size: clamp(18px, 1.5vw, 23px); font-weight: 600; line-height: 1.3; }
.lx__foot { display: flex; align-items: end; justify-content: space-between; gap: 6px; margin-block-start: 6px; }
${AMOUNT_CSS("lx__price", "clamp(34px, 3vw, 48px)")}
${ADD_CSS("lx__add", 48)}
.lx__copy a:focus-visible { outline-color: currentColor; }
@media (max-width: 899px) { .lx__cell:first-child { grid-column: 1 / -1; } .lx__cell:first-child .lx__photo { aspect-ratio: 1.6; } .lx__cell:first-child .lx__name { font-size: 28px; } .lx__cell:first-child b { font-size: 60px; } .lx__cell:not(:first-child) .lx__price { flex-direction: column; } }
@media (min-width: 900px) {
  .lx__in { grid-template-columns: minmax(0, 0.72fr) minmax(0, 1fr); }
  .lx__board--plus { grid-template-columns: repeat(3, minmax(0, 1fr)); grid-auto-rows: clamp(240px, 19.4vw, 316px); gap: 0; filter: drop-shadow(0 24px 30px rgb(2 40 42 / 0.32)); }
  .lx__board--plus .lx__cell { padding: 18px 20px; border-radius: 0; }
  .lx__board--plus .lx__photo { flex: 1; min-block-size: 0; aspect-ratio: auto; }
  .lx__board--plus .lx__cell:nth-child(1) { grid-area: 2 / 2; }
  .lx__board--plus .lx__cell:nth-child(2) { grid-area: 1 / 2; border-start-start-radius: 64px; border-start-end-radius: 64px; }
  .lx__board--plus .lx__cell:nth-child(3) { grid-area: 2 / 1; border-start-start-radius: 64px; border-end-start-radius: 64px; }
  .lx__board--plus .lx__cell:nth-child(4) { grid-area: 2 / 3; border-start-end-radius: 64px; border-end-end-radius: 64px; }
  .lx__board--plus .lx__cell:nth-child(5) { grid-area: 3 / 2; border-end-start-radius: 64px; border-end-end-radius: 64px; }
}`,
    schema: {
      name: bi("منتجات على شكل علامة زائد", "Products as a plus sign"),
      settings: [HEADING, T("line", "الوصف", "Description", ["", ""], "textarea"), ALL, linkSetting(), productsSetting(5, { category: 3 }), ...BUY_SETTINGS],
    },
  };
}

/** The kit newsletter as one capsule: the words in the teal half, the form in the white half. */
export function capsuleNewsletter(): KitSection {
  const base = newsletter();
  const seam = (deg: number) => `linear-gradient(${deg}deg, var(--sf-brand) 50%, #fff 50%)`;
  return {
    ...base,
    css: `${base.css}
.nl.nl--tone-page { background: var(--sf-sun); }
.nl .nl__inner { max-inline-size: 1640px; padding-block: clamp(28px, 4.4vw, 70px); padding-inline: clamp(16px, 2.4vw, 44px); }
.nl .nl__card { overflow: hidden; gap: 0; border-radius: 60px; background: #fff; }
.nl .nl__copy { gap: 22px; inline-size: 100%; padding: 44px 24px 34px; background: var(--sf-brand); color: var(--sf-brand-ink); }
.nl .nl__title { color: inherit; font-size: clamp(48px, 6vw, 100px); font-weight: 700; line-height: 1.12; }
.nl .nl__line { color: inherit; font-size: clamp(18px, 1.5vw, 22px); }
.nl .nl__form { margin: 0; padding: 26px 24px 34px; }
@media (min-width: 900px) {
  .nl.nl--split .nl__card { min-block-size: clamp(360px, 30vw, 480px); border-radius: 999px; background: ${seam(90)}; }
  [dir="rtl"].nl.nl--split .nl__card { background: ${seam(270)}; }
  .nl.nl--split .nl__copy { padding-block: 40px; padding-inline: clamp(80px, 8.4vw, 150px) 20px; background: none; }
  .nl.nl--split .nl__form { padding-inline: 44px clamp(80px, 8.4vw, 150px); }
}`,
  };
}

/** The kit header with room for five categories beside a centred logo. */
export function counterHeader(): KitSection {
  const base = headerBand();
  return { ...base, css: `${base.css}
.hb .hb__link { padding-inline: 9px; }
.hb .hb__nav { margin-inline-start: -9px; }` };
}

/** The kit footer under a line of two-tone capsules. */
export function capsuleFooter(): KitSection {
  const base = footerBand();
  return {
    ...base,
    css: `${base.css}
.fb.fb::before { content: ""; display: block; block-size: 74px; background: radial-gradient(circle at 15px 50%, var(--sf-sun) 14.4px, transparent 15px) 0 100% / 96px 30px repeat-x, radial-gradient(circle at 65px 50%, var(--sf-shelf) 14.4px, transparent 15px) 0 100% / 96px 30px repeat-x, linear-gradient(90deg, transparent 15px, var(--sf-sun) 15px 40px, var(--sf-shelf) 40px 65px, transparent 65px) 0 100% / 96px 30px repeat-x; }
.fb .fb__big { margin-block-start: -0.12em; padding-block-end: 0.2em; line-height: 1.5; }`,
  };
}
