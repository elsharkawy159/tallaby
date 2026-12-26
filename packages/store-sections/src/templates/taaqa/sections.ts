/**
 * Taaqa's own sections: the free-weights wall of a gym. A tub bursting in
 * front of a word that runs across the page, products as weight plates on a
 * steel bar (the signature), categories as full-width bars, two categories
 * side by side, a grid with thick black rules, and the shaker beside the
 * gear. Every list is the store's own; an empty one draws nothing. Logical
 * CSS, no script. No React here.
 */
import {
  ARROW, ARROW_CSS, BASE_CSS, bi, buy, BUY_SETTINGS, categoriesSetting, CUTOUT, GUTTER, linkSetting, marqueeCss, mix, MO, moWords, PAD, photo, photoSetting,
  picture, PLUS, productsSetting, RAIL, T, tr,
} from "../_flagship";
import type { KitSection } from "../kit/compose";
import { footerBand } from "../kit/sections/footer-band";
import { headerBand } from "../kit/sections/header-band";
import { newsletter } from "../kit/sections/newsletter";

/** The hazard stripe (the device), a thin edge. */
const HAZARD = `background: repeating-linear-gradient(-45deg, var(--sf-sun) 0 16px, var(--sf-ink) 16px 32px);`;
/** Rubber-floor speckle: three sizes of flecks that never line up. Goes before the band's colour. */
const FLECKS = (a: string, b: string) =>
  `radial-gradient(circle at 20% 30%, ${a} 1.6px, transparent 2.2px) 0 0 / 61px 53px, radial-gradient(circle at 70% 60%, ${b} 1.2px, transparent 1.8px) 0 0 / 37px 43px, radial-gradient(circle at 45% 80%, ${b} 2px, transparent 2.6px) 0 0 / 97px 89px`;
const RUBBER = `${FLECKS(mix("var(--sf-sun)", 30), mix("var(--sf-paper)", 11))}, var(--sf-ink)`;
const ORANGE = `${FLECKS(mix("var(--sf-ink)", 26), mix("#fff", 28))}, var(--sf-sun)`;

/** A weight plate seen from the front: a light face for the photo, then the rim with its two grooves. */
const PLATE = (rim: string, groove: string) =>
  `border-radius: 50%; background: radial-gradient(closest-side, #fff 0 58%, var(--sf-shelf) 77%, ${groove} 77.4% 79%, ${rim} 79.4% 86%, ${groove} 86.4% 88%, ${rim} 88.4% 97%, ${groove} 97.4%);`;
const BLACK_PLATE = PLATE(mix("var(--sf-ink)", 88, "#fff"), "#000");

/** The price: the amount in the heading face, the currency small beside it. */
const amount = (cls: string) =>
  `{%- assign n = p.price | money_without_currency -%}<span class="${cls}"><b>{{ n }}</b> <small>{{ p.price | money | remove: n | strip }}</small>{%- if p.on_sale -%} <s>{{ p.compare_at_price | money_without_currency }}</s>{%- endif -%}</span>`;
const AMOUNT_CSS = (cls: string, size: string) => `
.${cls} { display: inline-flex; flex-wrap: wrap; align-items: baseline; gap: 0 5px; line-height: 1; }
.${cls} b { font-family: var(--sf-font-heading); font-size: ${size}; font-weight: 900; line-height: 1; }
.${cls} small { font-size: 14px; font-weight: 700; }
.${cls} s { font-size: 16px; font-weight: 600; }`;

const ADD_CSS = (cls: string, bg = "var(--sf-ink)", ink = "var(--sf-paper)") => `
.${cls} { display: grid; flex: none; place-items: center; min-inline-size: 52px; min-block-size: 52px; border-radius: var(--sf-radius); background: ${bg}; color: ${ink}; }
.${cls} svg { stroke-width: 3.4; }
.${cls}:hover { background: var(--sf-brand); color: var(--sf-brand-ink); }
.${cls}.is-sold { padding-inline: 8px; background: none; color: inherit; font-size: 13px; font-weight: 700; }`;

/** A square button: `[background, text]`, then the same on hover. */
const BTN_CSS = (cls: string, [bg, ink]: readonly [string, string], [hoverBg, hoverInk]: readonly [string, string]) => `
.${cls} { display: inline-flex; align-items: center; justify-content: center; gap: 14px; min-block-size: 58px; padding-inline: 28px; border-radius: var(--sf-radius); background: ${bg}; color: ${ink}; font-size: 19px; font-weight: 800; text-decoration: none; }
.${cls}:hover { background: ${hoverBg}; color: ${hoverInk}; }`;
const BLACK = ["var(--sf-ink)", "var(--sf-paper)"] as const;
const SIGNAL = ["var(--sf-sun)", "var(--sf-ink)"] as const;
const LIGHT = ["var(--sf-paper)", "var(--sf-ink)"] as const;

const HEADING = T("heading", "العنوان", "Heading");
const ALL = T("button", "نص رابط عرض الكل", "View-all text", ["كل المنتجات", "All products"]);
const allLink = (cls: string) => `{%- if s.button != blank and s.link != blank -%}<a class="${cls}" href="{{ s.link }}" data-setting="button"><span>{{ s.button }}</span>${ARROW}</a>{%- endif -%}`;

/** The tub in front of a word that runs across the page; three products to add from the bar under it. */
export function tubHero(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
<section class="th" dir="{{ shop.dir }}" aria-label="${tr("الرئيسية", "Hero")}">
<div class="th__stage">
{%- if s.word != blank -%}<div class="thw" aria-hidden="true"><div class="thw__run">${`<span>{{ s.word }}</span>`.repeat(6)}</div></div>{%- endif -%}
<div class="th__in">
<div class="th__tub">${picture("image", "th__img", "(min-width: 900px) 52vw, 100vw", { eager: true, alt: "image_alt" })}</div>
<div class="th__copy">
<h1 data-setting="heading"${MO.head}>${moWords("s.heading")}</h1>
<div class="th__act">{%- if s.button != blank and s.link != blank -%}<a class="th__btn" href="{{ s.link }}" data-setting="button"><span>{{ s.button }}</span>${ARROW}</a>{%- endif -%}
{%- if s.line != blank -%}<p data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}</div>
</div></div></div>
{%- if s.items.size > 0 -%}<ul class="th__bar" data-sf-rail>{%- for p in s.items limit: 3 -%}<li class="th__chip"><a class="th__link" href="{{ p.url }}"><span class="th__photo">${photo("120px", { eager: true })}</span><span class="th__text"><span class="th__name">{{ p.title }}</span>${amount("th__price")}</span></a>${buy("th__add", { bare: true, icon: PLUS })}</li>{%- endfor -%}</ul>{%- endif -%}
</section>`,
    css: `${BASE_CSS}
.th { box-sizing: border-box; background: var(--sf-ink); color: var(--sf-paper); }
.th * { box-sizing: border-box; }
.th__stage { position: relative; isolation: isolate; overflow: hidden; background: ${RUBBER}; }
.thw { position: absolute; z-index: -1; inset-inline: 0; inset-block-start: -0.06em; color: var(--sf-sun); font-family: var(--sf-font-heading); font-weight: 900; line-height: 1.14; white-space: nowrap; }
.thw__run > span { padding-inline-end: 0.22em; }
${marqueeCss("thw", 60)}
.th__tub { position: relative; }
.th__copy { position: relative; z-index: 1; }
.th__tub::before { content: ""; position: absolute; z-index: -1; inset: -14%; background: radial-gradient(closest-side, ${mix("var(--sf-sun)", 62)}, ${mix("var(--sf-brand)", 34)} 52%, transparent); }
.th__img { filter: drop-shadow(0 26px 30px rgb(0 0 0 / 0.6)); }
.th h1 { color: inherit; font-weight: 900; line-height: 1.06; }
.th__copy p { font-size: clamp(17px, 1.4vw, 21px); font-weight: 600; }
${BTN_CSS("th__btn", SIGNAL, LIGHT)}
.th__btn { min-block-size: 66px; padding-inline: 34px; font-size: 22px; }
.th__bar { display: grid; gap: 6px; margin: 0; padding: 6px 0; background: var(--sf-ink); list-style: none; }
.th__chip { isolation: isolate; display: flex; align-items: center; gap: 10px; min-inline-size: 0; padding: 10px 14px; background: var(--sf-shelf); color: var(--sf-ink); }
.th__link { display: flex; flex: 1; align-items: center; gap: 12px; min-inline-size: 0; text-decoration: none; }
.th__photo { flex: none; inline-size: clamp(76px, 7.4vw, 112px); aspect-ratio: 1; ${CUTOUT} }
.th__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; transition: transform 0.3s ease; }
.th__link:hover img { transform: scale(1.12) rotate(-4deg); }
.th__text { display: grid; gap: 4px; min-inline-size: 0; }
.th__name { font-size: clamp(16px, 1.3vw, 19px); font-weight: 700; line-height: 1.3; }
${AMOUNT_CSS("th__price", "clamp(28px, 2.6vw, 40px)")}
${ADD_CSS("th__add")}
.th__copy a:focus-visible { outline-color: currentColor; }
${ARROW_CSS}
@media (max-width: 899px) {
  .thw { font-size: 39vw; }
  [dir="ltr"] .thw { font-size: 21.4vw; }
  .th__tub { display: grid; justify-items: center; padding-block-start: 27vw; }
  [dir="ltr"] .th__tub { padding-block-start: 21vw; }
  .th__img { inline-size: auto; block-size: clamp(280px, 78vw, 520px); }
  .th__copy { display: grid; gap: 16px; margin-block-start: -10px; padding: 0 ${PAD} 24px; }
  .th h1 { font-size: clamp(46px, 13.4vw, 110px); }
  .th__copy p { display: none; }
  .th__btn { inline-size: 100%; }
  .th__bar { ${RAIL} gap: 6px; }
  .th__bar::-webkit-scrollbar { display: none; }
  .th__chip { flex: 0 0 84%; scroll-snap-align: start; }
  .th__chip:only-child { flex-basis: 100%; }
}
@media (min-width: 900px) {
  .thw { font-size: min(21.5vw, 356px); }
  [dir="ltr"] .thw { font-size: min(27vw, 450px); }
  .th__in { position: relative; block-size: clamp(600px, 51vw, 860px); max-inline-size: 1720px; margin-inline: auto; }
  .th__tub { position: absolute; inset-block: 3% 2%; inset-inline-end: 1%; inline-size: 52%; }
  .th__img { inline-size: 100%; block-size: 100%; object-fit: contain; }
  .th__copy { position: absolute; inset-block-end: clamp(30px, 3.2vw, 56px); inset-inline-start: 0; inline-size: 60%; padding-inline-start: ${GUTTER}; }
  .th h1 { max-inline-size: 7em; font-size: clamp(64px, 7.8vw, 132px); }
  .th__act { display: flex; align-items: center; gap: 24px; margin-block-start: 26px; }
  .th__btn { flex: none; }
  .th__copy p { max-inline-size: 17em; }
  .th__bar { grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); }
  .th__chip { padding-inline: clamp(16px, 2vw, 32px); }
}`,
    schema: {
      name: bi("هيرو العلبة والكلمة", "Hero, tub over a word"),
      settings: [
        T("heading", "العنوان", "Heading", ["جديد المكملات", "New supplements"]),
        T("word", "كلمة بعرض الصفحة", "Word across the page"),
        T("line", "الوصف", "Description", ["", ""], "textarea"),
        T("button", "نص الزر", "Button text", ["تسوّق الآن", "Shop now"]),
        linkSetting(),
        photoSetting("image", "صورة المنتج (بخلفية شفافة)", "Product photo (transparent background)"),
        T("image_alt", "وصف الصورة", "Photo description"),
        productsSetting(3, { source: "featured", label: ["منتجات الشريط السفلي", "Products of the bottom bar"] }),
        ...BUY_SETTINGS,
      ],
    },
  };
}

/** The rack (the signature): products as weight plates on a steel bar, the largest first, stepping down to the collar. */
export function rack(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="tr" dir="{{ shop.dir }}">
<div class="tr__head">{%- if s.heading != blank -%}<h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}${allLink("tr__all")}</div>
<div class="tr__rack"><span class="tr__steel" aria-hidden="true"></span><ul class="tr__list" data-sf-rail>{%- for p in s.items limit: 5 -%}<li class="tr__item">
<a class="tr__link" href="{{ p.url }}"><span class="tr__slot"><span class="tr__plate">${photo("(min-width: 900px) 20vw, 60vw")}</span></span><span class="tr__name">{{ p.title }}</span></a>
<span class="tr__foot">${amount("tr__price")}${buy("tr__add", { bare: true, icon: PLUS })}</span></li>{%- endfor -%}</ul></div>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.tr { --h: 74vw; box-sizing: border-box; overflow: hidden; padding-block: clamp(32px, 4vw, 64px); background: ${ORANGE}; color: var(--sf-ink); }
.tr * { box-sizing: border-box; }
.tr__head { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: 14px 30px; padding-inline: ${GUTTER}; }
.tr h2 { font-size: clamp(66px, 11.6vw, 196px); font-weight: 900; line-height: 1; }
${BTN_CSS("tr__all", BLACK, LIGHT)}
.tr__rack { position: relative; margin-block-start: clamp(18px, 2.4vw, 38px); }
.tr__steel { position: absolute; inset-inline: 0; inset-block-start: calc(var(--h) / 2 - 15px); block-size: 30px; background: linear-gradient(#5c5d5b, #f4f4f0 26%, #b9bab5 48%, #6b6c69 80%, #3a3b39); box-shadow: 0 14px 14px -6px rgb(20 20 20 / 0.45); }
.tr__steel::after { content: ""; position: absolute; inset-inline-end: 1.4%; inset-block-start: 50%; inline-size: 34px; block-size: 92px; border-radius: 5px; background: linear-gradient(#2c2c2b, #8b8c88 30%, #40403e 62%, #141414); transform: translateY(-50%); }
.tr__list { ${RAIL} position: relative; gap: 12px; margin: 0; padding: 0 ${PAD} 6px; list-style: none; scroll-padding-inline: ${PAD}; }
.tr__list::-webkit-scrollbar { display: none; }
.tr__item { --s: 1; display: flex; flex: 0 0 calc(var(--h) * var(--s)); flex-direction: column; justify-content: space-between; gap: 8px; min-inline-size: 0; scroll-snap-align: start; }
.tr__item:nth-child(2) { --s: 0.93; }
.tr__item:nth-child(3) { --s: 0.86; }
.tr__item:nth-child(4) { --s: 0.79; }
.tr__item:nth-child(5) { --s: 0.72; }
.tr__link { display: block; text-align: center; text-decoration: none; }
.tr__slot { display: grid; place-items: center; block-size: var(--h); }
.tr__plate { isolation: isolate; display: grid; place-items: center; inline-size: calc(var(--h) * var(--s)); aspect-ratio: 1; ${BLACK_PLATE} filter: drop-shadow(0 20px 14px rgb(20 20 20 / 0.42)); transition: transform 0.6s cubic-bezier(0.2, 0.7, 0.2, 1); }
.tr__item:nth-child(3n + 2) .tr__plate { ${PLATE("var(--sf-brand)", mix("var(--sf-brand)", 66, "#000"))} }
.tr__item:nth-child(3n) .tr__plate { ${PLATE("#f1f1ed", "#a2a39e")} }
.tr__plate img { inline-size: 66%; aspect-ratio: 1; object-fit: contain; ${CUTOUT} }
.tr__link:hover .tr__plate { transform: rotate(-14deg) scale(1.03); }
.tr__name { display: block; margin-block-start: 12px; font-size: clamp(19px, 1.6vw, 24px); font-weight: 800; line-height: 1.3; }
.tr__foot { display: flex; align-items: center; justify-content: center; gap: 14px; }
${AMOUNT_CSS("tr__price", "clamp(40px, 3.7vw, 58px)")}
${ADD_CSS("tr__add")}
${ARROW_CSS}
@media (min-width: 900px) {
  .tr { --h: clamp(206px, 21.4vw, 390px); }
  .tr__list { justify-content: space-between; max-inline-size: 1840px; margin-inline: auto; padding-inline: clamp(18px, 2.4vw, 44px) clamp(60px, 6vw, 110px); overflow: visible; }
}
@media (prefers-reduced-motion: reduce) { .tr__plate { transition: none; } }`,
    schema: { name: bi("أقراص أوزان على بار", "Weight plates on a bar"), settings: [HEADING, ALL, linkSetting(), productsSetting(5), ...BUY_SETTINGS] },
  };
}

/** Categories as full-width bars, their names as large as the bar, the photo on a plate that the bar crops. */
export function categoryBars(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.categories.size > 0 -%}
<section class="tg" dir="{{ shop.dir }}">
{%- if s.heading != blank -%}<h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
<ul class="tg__list">{%- for c in s.categories -%}{%- assign n = c.title | size -%}<li class="tg__row"><a href="{{ c.url }}"><b class="tg__name{% if n > 7 %} tg__name--wide{% endif %}{% if n > 24 %} tg__name--long{% elsif n > 11 %} tg__name--mid{% endif %}">{{ c.title }}</b>
{%- if c.products_count > 0 -%}<span class="tg__count">{{ c.products_count }}</span>{%- endif -%}
{%- if c.image -%}<span class="tg__plate"><img src="{{ c.image | image_url }}" alt="" loading="lazy" decoding="async" sizes="(min-width: 900px) 20vw, 36vw"></span>{%- endif -%}</a></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.tg { box-sizing: border-box; background: var(--sf-paper); color: var(--sf-ink); }
.tg * { box-sizing: border-box; }
.tg h2 { padding: clamp(26px, 3vw, 46px) ${GUTTER} clamp(16px, 1.8vw, 28px); font-size: clamp(38px, 5vw, 80px); font-weight: 900; line-height: 1.1; }
.tg__list { margin: 0; padding: 0; list-style: none; }
.tg__row { --bg: var(--sf-ink); --on: var(--sf-paper); --n: var(--sf-sun); }
.tg__row:nth-child(2n) { --bg: var(--sf-shelf); --on: var(--sf-ink); --n: var(--sf-brand); }
.tg__row a { position: relative; overflow: hidden; display: flex; align-items: center; gap: clamp(12px, 1.6vw, 26px); min-block-size: clamp(98px, 13.4vw, 220px); padding-inline: ${GUTTER}; background: var(--bg); color: var(--on); text-decoration: none; transition: background 0.2s ease; }
.tg__name { position: relative; z-index: 1; max-inline-size: 74%; font-family: var(--sf-font-heading); font-size: clamp(42px, 10.6vw, 154px); font-weight: 900; line-height: 1.06; }
.tg__name--mid { font-size: clamp(35px, 7.8vw, 126px); }
[dir="ltr"] .tg__name--mid { font-size: clamp(33px, 6.6vw, 102px); }
.tg__name--long, [dir="ltr"] .tg__name--long { font-size: clamp(26px, 5vw, 80px); }
.tg__count { position: relative; z-index: 1; align-self: start; margin-block-start: clamp(14px, 2vw, 34px); color: var(--n); font-family: var(--sf-font-heading); font-size: clamp(18px, 2.6vw, 42px); font-weight: 900; line-height: 1; }
.tg__plate { position: absolute; inset-block-start: 50%; inset-inline-end: clamp(-34px, 2vw, 60px); isolation: isolate; display: grid; place-items: center; inline-size: clamp(140px, 21vw, 340px); aspect-ratio: 1; ${PLATE("var(--sf-sun)", mix("var(--sf-sun)", 62, "#000"))} transform: translateY(-50%); transition: transform 0.5s cubic-bezier(0.2, 0.7, 0.2, 1); }
.tg__row:nth-child(2n) .tg__plate { ${BLACK_PLATE} }
.tg__plate img { inline-size: 66%; aspect-ratio: 1; object-fit: contain; ${CUTOUT} }
@media (max-width: 899px) { .tg__name { max-inline-size: calc(100% - 118px); } .tg__count { display: none; } }
.tg__row a:hover { background: var(--sf-sun); color: var(--sf-ink); }
.tg__row a:hover .tg__count { color: var(--sf-ink); }
.tg__row a:hover .tg__plate { transform: translateY(-50%) rotate(-20deg) scale(1.1); }
.tg__row a:focus-visible { outline-color: currentColor; outline-offset: -6px; }
@media (prefers-reduced-motion: reduce) { .tg__plate { transition: none; } }`,
    schema: { name: bi("أقسام بعرض الصفحة", "Full-width category bars"), settings: [HEADING, categoriesSetting(5)] },
  };
}

const SIDES = [1, 2] as const;

/** Two categories side by side, a plate on the seam between them, each with its own row of products. */
export function duel(): KitSection {
  // The title says its own text, else the category of the same place in the list.
  const side = (n: number) => `{%- if s.items_${n}.size > 0 -%}
{%- assign name = s.title_${n} -%}{%- assign url = "" -%}
{%- for c in s.categories -%}{%- if forloop.index == ${n} -%}{%- assign name = name | default: c.title -%}{%- assign url = c.url -%}{%- endif -%}{%- endfor -%}
<div class="td__side td__side--${n}">
{%- if name != blank -%}<h2 data-setting="title_${n}"${MO.head}>{%- if url != blank -%}<a href="{{ url }}"><span>{{ name }}</span>${ARROW}</a>{%- else -%}{{ name }}{%- endif -%}</h2>{%- endif -%}
<ul class="td__list" data-sf-rail>{%- for p in s.items_${n} limit: 4 -%}<li class="td__card"><a class="td__link" href="{{ p.url }}"><span class="td__photo">${photo("(min-width: 900px) 24vw, 62vw")}</span><span class="td__name">{{ p.title }}</span></a><span class="td__foot">${amount("td__price")}${buy("td__add", { bare: true, icon: PLUS })}</span></li>{%- endfor -%}</ul></div>
{%- endif -%}`;
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items_1.size > 0 or s.items_2.size > 0 -%}
<section class="td{% if s.items_1.size > 0 and s.items_2.size > 0 %} td--both{% endif %}" dir="{{ shop.dir }}">
${side(1)}
{%- if s.items_1.size > 0 and s.items_2.size > 0 and s.between != blank -%}<span class="td__or" data-setting="between"><b>{{ s.between }}</b></span>{%- endif -%}
${side(2)}
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.td { position: relative; box-sizing: border-box; display: grid; }
.td * { box-sizing: border-box; }
.td::before { content: ""; grid-column: 1 / -1; block-size: 16px; ${HAZARD} }
.td__side { display: flex; flex-direction: column; justify-content: space-between; min-inline-size: 0; padding-block: clamp(34px, 4.4vw, 74px) clamp(28px, 3.4vw, 56px); }
.td__side--1 { background: ${RUBBER}; color: var(--sf-paper); }
.td__side--2 { background: ${ORANGE}; color: var(--sf-ink); }
.td h2 { padding-inline: ${PAD}; color: inherit; font-size: clamp(52px, 6.5vw, 116px); font-weight: 900; line-height: 1.06; }
.td h2 a { display: inline-block; min-block-size: 48px; text-decoration: none; }
[dir="rtl"].td h2 { line-height: 1.2; }
.td__side--1 h2 { color: var(--sf-sun); }
.td h2 a:hover { text-decoration: underline; text-decoration-thickness: 0.07em; text-underline-offset: 0.16em; }
.td h2 .arrow { display: inline-block; margin-inline-start: 0.22em; vertical-align: -0.02em; inline-size: 0.5em; block-size: 0.5em; stroke-width: 3.4; }
.td__list { ${RAIL} gap: 14px; margin: clamp(16px, 2vw, 32px) 0 0; padding: 0 ${PAD}; list-style: none; scroll-padding-inline: ${PAD}; }
.td__list::-webkit-scrollbar { display: none; }
.td__card { display: flex; flex: 0 0 64%; flex-direction: column; justify-content: space-between; gap: 10px; min-inline-size: 0; scroll-snap-align: start; }
.td__link { display: block; text-decoration: none; }
.td__photo { isolation: isolate; display: block; overflow: hidden; aspect-ratio: 4 / 5; border-radius: var(--sf-radius); background: radial-gradient(circle at 50% 46%, #fff 0 38%, var(--sf-shelf) 72%); }
.td__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; ${CUTOUT} transition: transform 0.4s ease; }
.td__link:hover img { transform: scale(1.08); }
.td__name { display: block; margin-block-start: 12px; font-size: clamp(18px, 1.45vw, 22px); font-weight: 700; line-height: 1.35; }
.td__foot { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
${AMOUNT_CSS("td__price", "clamp(34px, 2.5vw, 44px)")}
@media (min-width: 900px) and (max-width: 1500px) { .td__price { flex-direction: column; align-items: start; } .td__price b { font-size: clamp(24px, 2.5vw, 37px); } .td__name { min-block-size: 2.7em; } }
${ADD_CSS("td__add", "var(--sf-sun)", "var(--sf-ink)")}
.td__side--2 .td__add:not(.is-sold) { background: var(--sf-ink); color: var(--sf-paper); }
.td__or { position: relative; z-index: 2; display: grid; place-items: center; justify-self: center; inline-size: 124px; aspect-ratio: 1; margin-block: -62px; ${BLACK_PLATE} filter: drop-shadow(0 8px 12px rgb(0 0 0 / 0.5)); color: var(--sf-ink); }
.td__or b { font-family: var(--sf-font-heading); font-size: 34px; font-weight: 900; line-height: 1.2; }
.td a:focus-visible { outline-color: currentColor; }
${ARROW_CSS}
@media (max-width: 899px) { .td--both .td__side--1 { padding-block-end: 82px; } .td--both .td__side--2 { padding-block-start: 74px; } }
@media (min-width: 900px) {
  .td--both { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .td--both .td__side--1 > * { padding-inline-end: 34px; }
  .td--both .td__side--2 > * { padding-inline-start: 34px; }
  .td--both .td__side--2 h2 { padding-inline-start: 92px; }
  .td__card { flex: 1 1 0; max-inline-size: 380px; }
  .td__or { position: absolute; inset-block-start: clamp(36px, 3.6vw, 60px); inset-inline-start: 50%; margin: 0; margin-inline-start: -70px; inline-size: 140px; }
}`,
    schema: {
      name: bi("قسمان جنبًا إلى جنب", "Two categories side by side"),
      settings: [
        ...SIDES.flatMap((n) => [
          productsSetting(3, { id: `items_${n}`, category: n, label: [`منتجات الجهة ${n}`, `Side ${n} products`] }),
          T(`title_${n}`, `عنوان الجهة ${n} (وإلا اسم القسم)`, `Side ${n} title (else the category's name)`),
        ]),
        { ...categoriesSetting(2), label: bi("أقسام العناوين بالترتيب", "The titles' categories, in order") },
        T("between", "كلمة بين الجهتين", "Word between the sides", ["أو", "or"]),
        ...BUY_SETTINGS,
      ],
    },
  };
}

/** A grid ruled in thick black lines; the heading takes two cells over a gym photo. */
export function ruledGrid(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="ts" dir="{{ shop.dir }}"><ul class="ts__grid">
{%- if s.heading != blank -%}<li class="ts__head">${picture("image", "ts__scene", "(min-width: 900px) 50vw, 100vw", { alt: "image_alt" })}<div class="ts__words"><h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>${allLink("ts__all")}</div></li>{%- endif -%}
{%- for p in s.items -%}<li class="ts__cell"><a class="ts__link" href="{{ p.url }}"><span class="ts__photo">${photo("(min-width: 900px) 25vw, 50vw")}</span><span class="ts__name">{{ p.title }}</span></a>
<span class="ts__foot">${amount("ts__price")}${buy("ts__add", { bare: true, icon: PLUS })}</span></li>{%- endfor -%}
</ul></section>
{%- endif -%}`,
    css: `${BASE_CSS}
.ts { --r: 5px; box-sizing: border-box; overflow: hidden; background: var(--sf-shelf); color: var(--sf-ink); }
.ts * { box-sizing: border-box; }
.ts__grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--r); margin: 0; padding: var(--r) 0; list-style: none; }
.ts__grid > li { outline: var(--r) solid var(--sf-ink); }
.ts__head { position: relative; isolation: isolate; overflow: hidden; grid-column: 1 / -1; display: flex; align-items: end; min-block-size: 380px; background: var(--sf-ink); color: var(--sf-paper); }
.ts__head::after { content: ""; position: absolute; z-index: -1; inset: 0; background: linear-gradient(transparent 6%, ${mix("var(--sf-ink)", 88)} 88%); }
.ts__scene { position: absolute; z-index: -2; inset: 0; inline-size: 100%; block-size: 100%; object-fit: cover; object-position: 50% 30%; }
.ts__words { display: grid; justify-items: start; gap: 18px; padding: clamp(20px, 2.6vw, 44px) ${PAD}; }
.ts h2 { color: inherit; font-size: clamp(56px, 7vw, 120px); font-weight: 900; line-height: 1.02; }
${BTN_CSS("ts__all", SIGNAL, LIGHT)}
.ts__cell { display: flex; flex-direction: column; justify-content: space-between; min-inline-size: 0; background: #fff; }
.ts__link { display: block; text-decoration: none; }
.ts__photo { display: block; overflow: hidden; aspect-ratio: 1; }
.ts__photo img { inline-size: 100%; block-size: 100%; padding: 4%; object-fit: contain; transition: transform 0.4s ease; }
.ts__link:hover img { transform: scale(1.09) rotate(-3deg); }
.ts__name { display: block; padding: 4px clamp(12px, 1.4vw, 22px) 12px; font-family: var(--sf-font-heading); font-size: clamp(18px, 1.7vw, 27px); font-weight: 700; line-height: 1.25; }
.ts__foot { display: flex; align-items: stretch; justify-content: space-between; border-block-start: var(--r) solid var(--sf-ink); transition: background 0.2s ease; }
.ts__cell:hover .ts__foot { background: var(--sf-sun); }
${AMOUNT_CSS("ts__price", "clamp(30px, 3.2vw, 52px)")}
.ts__price { align-content: center; min-block-size: clamp(58px, 5.4vw, 82px); padding: 6px clamp(12px, 1.4vw, 22px); }
${ADD_CSS("ts__add")}
.ts__add { min-inline-size: clamp(54px, 5.4vw, 82px); border-radius: 0; }
.ts a:focus-visible { outline-offset: -5px; }
.ts__words a:focus-visible, .ts__add:focus-visible { outline-color: var(--sf-paper); }
${ARROW_CSS}
@media (min-width: 900px) { .ts__grid { grid-template-columns: repeat(4, minmax(0, 1fr)); } .ts__head { grid-column: span 2; } }`,
    schema: {
      name: bi("شبكة بخطوط سوداء", "Black-ruled grid"),
      settings: [
        HEADING, ALL, linkSetting(),
        photoSetting("image", "صورة خلف العنوان", "Photo behind the heading"),
        T("image_alt", "وصف الصورة", "Photo description"),
        productsSetting(10, { source: "best-sellers" }),
        ...BUY_SETTINGS,
      ],
    },
  };
}

/** The shaker over a plate's rings on burnt orange, beside wide tiles of one category. */
export function shakerBand(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="tk" dir="{{ shop.dir }}"><div class="tk__in">
<div class="tk__art"${MO.media}>${picture("image", "tk__img", "(min-width: 900px) 40vw, 80vw", { alt: "image_alt" })}</div>
<div class="tk__side"><div class="tk__head">{%- if s.heading != blank -%}<h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}${allLink("tk__all")}</div>
<ul class="tk__list">{%- for p in s.items limit: 6 -%}<li class="tk__tile"${MO.item}><a class="tk__link" href="{{ p.url }}"><span class="tk__photo">${photo("(min-width: 900px) 16vw, 40vw")}</span><span class="tk__name">{{ p.title }}</span></a><span class="tk__foot">${amount("tk__price")}${buy("tk__add", { bare: true, icon: PLUS })}</span></li>{%- endfor -%}</ul></div>
</div><div class="tk__edge" aria-hidden="true"></div></section>
{%- endif -%}`,
    css: `${BASE_CSS}
.tk { box-sizing: border-box; overflow: hidden; background: var(--sf-brand); color: var(--sf-brand-ink); }
.tk * { box-sizing: border-box; }
.tk__in { display: grid; max-inline-size: 1720px; margin-inline: auto; }
.tk__art { position: relative; isolation: isolate; display: grid; place-items: center; }
.tk__art::before { content: ""; position: absolute; z-index: -1; inline-size: 130%; aspect-ratio: 1; border-radius: 50%; background: radial-gradient(closest-side, var(--sf-sun) 0 58%, transparent 58.3% 62%, ${mix("var(--sf-sun)", 72)} 62.3% 78%, transparent 78.3% 82%, ${mix("var(--sf-sun)", 38)} 82.3% 99%, transparent); }
.tk__side { position: relative; z-index: 1; }
.tk__img { filter: drop-shadow(0 24px 24px rgb(40 8 0 / 0.5)); }
.tk h2 { color: inherit; font-size: clamp(56px, 7.8vw, 136px); font-weight: 900; line-height: 1.04; }
.tk__head { display: grid; justify-items: start; gap: 18px; }
${BTN_CSS("tk__all", BLACK, LIGHT)}
.tk__list { display: grid; gap: 8px; margin: clamp(20px, 2.4vw, 38px) 0 0; padding: 0; list-style: none; }
.tk__tile { position: relative; isolation: isolate; overflow: hidden; display: flex; flex-direction: column; justify-content: space-between; gap: 8px; min-block-size: 132px; padding: 14px 16px; border-radius: var(--sf-radius); background: var(--sf-paper); color: var(--sf-ink); }
.tk__link { min-block-size: 44px; padding-inline-end: 42%; text-decoration: none; }
.tk__photo { position: absolute; z-index: -1; inset-block: 0; inset-inline-end: 0; inline-size: 40%; background: #fff; }
.tk__photo img { inline-size: 100%; block-size: 100%; padding: 6px; object-fit: contain; transition: transform 0.35s ease; }
.tk__tile:hover img { transform: scale(1.1); }
.tk__name { font-family: var(--sf-font-heading); font-size: clamp(20px, 1.6vw, 25px); font-weight: 700; line-height: 1.25; }
.tk__foot { display: flex; align-items: center; gap: 10px; }
${AMOUNT_CSS("tk__price", "clamp(32px, 2.4vw, 42px)")}
.tk__price { flex: none; order: 2; }
${ADD_CSS("tk__add")}
.tk__head a:focus-visible { outline-color: currentColor; }
.tk__edge { block-size: 16px; ${HAZARD} }
${ARROW_CSS}
@media (max-width: 899px) { .tk__art { padding-block: 22px 14px; } .tk__img { inline-size: auto; block-size: min(98vw, 620px); } .tk__side { padding: 26px ${PAD} 34px; } }
@media (min-width: 900px) {
  .tk__in { grid-template-columns: minmax(0, 0.74fr) minmax(0, 1fr); }
  .tk__img { inline-size: 100%; block-size: 100%; max-block-size: clamp(620px, 58vw, 960px); padding: 22px 0; object-fit: contain; }
  .tk__side { align-self: center; padding-block: clamp(44px, 5vw, 84px); padding-inline: clamp(20px, 2.4vw, 40px) ${PAD}; }
  .tk__list { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .tk__tile { min-block-size: clamp(148px, 11.4vw, 190px); }
}`,
    schema: {
      name: bi("زجاجة الخلط والأدوات", "Shaker and gear"),
      settings: [
        HEADING, ALL, linkSetting(),
        photoSetting("image", "صورة المنتج (بخلفية شفافة)", "Product photo (transparent background)"),
        T("image_alt", "وصف الصورة", "Photo description"),
        productsSetting(6, { category: 5 }),
        ...BUY_SETTINGS,
      ],
    },
  };
}

/** The kit newsletter edge to edge: a gym photo and the words on signal orange. */
export function gymNewsletter(): KitSection {
  const base = newsletter();
  return {
    ...base,
    css: `${base.css}
.nl.nl--tone-page { background: var(--sf-sun); }
.nl.nl--photo .nl__inner { max-inline-size: none; gap: 0; padding: 0; }
.nl .nl__media { border-radius: 0; }
.nl .nl__media img { object-position: 50% 84%; }
.nl.nl--photo .nl__card { gap: 22px; padding: clamp(34px, 5vw, 88px) ${PAD}; }
.nl .nl__title { font-size: clamp(56px, 8vw, 136px); font-weight: 900; line-height: 1.02; }
.nl .nl__line { color: var(--sf-ink); font-size: clamp(18px, 1.5vw, 22px); font-weight: 600; }
.nl .nl__form { inline-size: min(100%, 36rem); padding: 20px; border-radius: var(--sf-radius); background: var(--sf-paper); }`,
  };
}

/** The kit header in rubber black, the store's name on an orange block as tall as the bar. */
export function gymHeader(): KitSection {
  const base = headerBand();
  return {
    ...base,
    css: `${base.css}
.hb .hb__brand { align-self: stretch; justify-self: start; padding-inline: clamp(16px, 1.8vw, 28px); background: var(--sf-sun); color: var(--sf-ink); }
.hb .hb__name { font-weight: 900; line-height: 1.2; }
.hb .hb__note { background: var(--sf-shelf); color: var(--sf-ink); }
.hb .hb__link, .hb .hb__icon, .hb summary { border-radius: var(--sf-radius); }
.hb .hb__link:hover { background: var(--sf-sun); color: var(--sf-ink); }
.hb .hb__cart { background: var(--sf-sun); color: var(--sf-ink); }
.hb .hb__cart:hover { background: var(--sf-paper); }
.hb .hb__count { background: var(--sf-paper); }`,
  };
}

/** The kit footer on the rubber floor, the store's name in signal orange. */
export function gymFooter(): KitSection {
  const base = footerBand();
  return {
    ...base,
    css: `${base.css}
.fb.fb::before { content: ""; display: block; block-size: 16px; ${HAZARD} }
.fb.fb--ink { background: ${RUBBER}; }
.fb .fb__name { font-weight: 900; }
.fb .fb__big { color: var(--sf-sun); font-weight: 900; line-height: 1.3; }`,
  };
}
