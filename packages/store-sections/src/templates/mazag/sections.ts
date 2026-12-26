/**
 * Mazag's own sections: a coffee bar behind a cobalt tiled counter. A tall
 * glass standing on the counter between the two halves of the heading, the
 * categories as glazed tiles, a glass pastry case, the newest products on a
 * printed order ticket (the signature), coffee bags beside their details and
 * the bar itself. Every list is the store's own; an empty one draws nothing.
 * Logical CSS, no script. No React here.
 */
import {
  ARROW, ARROW_CSS, BASE_CSS, bi, buy, BUY_SETTINGS, categoriesSetting, CUTOUT, edge, linkSetting, mix, MO, moWords, PAD, photo, photoSetting, picture, PLUS, price,
  productsSetting, T, tr,
} from "../_flagship";
import type { KitSection } from "../kit/compose";
import { footerBand } from "../kit/sections/footer-band";
import { newsletter } from "../kit/sections/newsletter";

/** Ticket and price-card paper. */
const PAPER = "#fffdf8";
/** One tile of the wall. */
const TILE = "clamp(64px, 6vw, 92px)";

/** Softens the end and the foot of a packshot, where a photo often cuts its own shadow. */
const SOFT_END = "linear-gradient(270deg, transparent 5%, #000 13%)";
const SOFT = `mask-image: ${SOFT_END}, linear-gradient(0deg, transparent 4%, #000 8%); mask-composite: intersect;`;

/** The glazed tile wall (the device): light grout, a sheen on every tile, and a few tiles a shade off, as hand-glazed ones are. */
const TILES = (() => {
  const grout = mix("var(--sf-paper)", 42, "var(--sf-brand)");
  /** One odd tile in every `cols` x `rows` tiles, the grid shifted by `x`, `y` tiles. */
  const odd = (cols: number, rows: number, x: number, y: number, tone: string) =>
    `conic-gradient(from 0deg at calc(var(--t) * ${cols - 1}) var(--t), ${tone} 90deg, transparent 0) calc(var(--t) * ${x}) calc(var(--t) * ${y}) / calc(var(--t) * ${cols}) calc(var(--t) * ${rows})`;
  const [dark, light] = ["rgb(0 0 20 / 0.17)", "rgb(255 255 255 / 0.09)"];
  return `--t: ${TILE}; background: linear-gradient(${grout} 0 2px, transparent 0) 0 0 / var(--t) var(--t), linear-gradient(90deg, ${grout} 0 2px, transparent 0) 0 0 / var(--t) var(--t), linear-gradient(140deg, rgb(255 255 255 / 0.14), transparent 46%) 0 0 / var(--t) var(--t), ${odd(5, 4, 0, 0, dark)}, ${odd(7, 3, 0, 2, light)}, ${odd(9, 5, 3, 1, dark)}, var(--sf-brand);`;
})();

const HEAD = (cls: string) => `{%- if s.heading != blank -%}<div class="${cls}__head"><h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>
{%- if s.button != blank and s.link != blank -%}<a class="${cls}__all" href="{{ s.link }}" data-setting="button">{{ s.button }}${ARROW}</a>{%- endif -%}</div>{%- endif -%}`;
const HEAD_CSS = (cls: string) => `
.${cls}__head { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: 6px 28px; margin-block-end: clamp(20px, 2.6vw, 40px); }
.${cls}__head h2 { color: inherit; font-size: clamp(46px, 7vw, 112px); font-weight: 700; line-height: 1.02; }
.${cls}__all { display: inline-flex; align-items: center; gap: 10px; min-block-size: 48px; border-block-end: 3px solid currentColor; font-size: 18px; font-weight: 700; text-decoration: none; }
.${cls}__all:hover { color: var(--sf-brand); }
${ARROW_CSS}`;
const HEAD_SETTINGS = [T("heading", "العنوان", "Heading"), T("button", "نص رابط عرض الكل", "View-all text", ["كل المنتجات", "All products"]), linkSetting()];

/** The glass standing on the counter in front of the tiled wall, one half of the heading on each side of it. */
export function counterHero(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
<section class="mh" dir="{{ shop.dir }}" aria-label="${tr("الرئيسية", "Hero")}">
<div class="mh__in">
<h1 class="mh__title"${MO.head}><span class="mh__a" data-setting="heading">{{ s.heading }}</span>{%- if s.heading_end != blank %} <span class="mh__b" data-setting="heading_end">{{ s.heading_end }}</span>{%- endif -%}</h1>
<div class="mh__glass">${picture("image", "mh__img", "(min-width: 900px) 34vw, 66vw", { eager: true, alt: "image_alt" })}</div>
<div class="mh__copy">
{%- if s.line != blank -%}<p data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
{%- if s.button != blank and s.link != blank -%}<a class="mh__btn" href="{{ s.link }}" data-setting="button"><span>{{ s.button }}</span>${ARROW}</a>{%- endif -%}
</div>
{%- for p in s.items limit: 1 -%}<a class="mh__sign" href="{{ p.url }}"><span>{{ p.title }}</span><b><bdi>{{ p.price | money }}</bdi></b></a>{%- endfor -%}
</div>
</section>`,
    css: `${BASE_CSS}
.mh { --slab: clamp(96px, 8vw, 122px); position: relative; box-sizing: border-box; overflow: hidden; color: var(--sf-brand-ink); ${TILES} }
.mh *, .mh *::before, .mh *::after { box-sizing: border-box; }
.mh::before { content: ""; position: absolute; inset-inline: 0; inset-block-end: 0; block-size: var(--slab); border-block-start: 10px solid ${PAPER}; background: linear-gradient(rgb(18 26 58 / 0.16), transparent 26px), var(--sf-paper); }
.mh__in { position: relative; display: grid; max-inline-size: 1560px; margin-inline: auto; padding-inline: ${PAD}; }
.mh__title { color: inherit; font-size: clamp(66px, 19.6vw, 150px); font-weight: 700; line-height: 1; text-wrap: initial; overflow-wrap: break-word; }
.mh__title span { display: block; }
.mh__b { text-align: end; }
.mh__glass { position: relative; z-index: 1; display: grid; justify-items: center; }
.mh__img { inline-size: auto; filter: drop-shadow(0 16px 14px rgb(8 12 40 / 0.42)); }
.mh__copy { position: relative; z-index: 2; display: grid; }
.mh__copy p { font-size: clamp(18px, 1.5vw, 23px); font-weight: 500; }
.mh__btn { display: inline-flex; align-items: center; justify-content: center; gap: 12px; min-block-size: 62px; padding-inline: 30px; border-radius: var(--sf-radius); background: var(--sf-sun); color: var(--sf-ink); font-size: 20px; font-weight: 700; text-decoration: none; transition: background 0.2s ease; }
.mh__btn:hover { background: ${PAPER}; }
.mh__sign { position: absolute; z-index: 2; display: grid; gap: 2px; padding: 12px 18px 14px; border-radius: 6px; background: ${PAPER}; color: var(--sf-ink); font-size: 16px; font-weight: 600; line-height: 1.4; text-align: center; text-decoration: none; box-shadow: 0 14px 18px rgb(8 12 40 / 0.3); }
.mh__sign b { font-family: var(--sf-font-heading); font-size: clamp(26px, 2.6vw, 40px); font-weight: 700; line-height: 1.1; }
.mh a:focus-visible { outline-color: currentColor; }
${ARROW_CSS}
@media (max-width: 899px) {
  .mh { --slab: 118px; }
  .mh__in { padding-block: 16px 20px; }
  .mh__glass { margin-block: -22px 10px; }
  .mh__img { block-size: 396px; }
  .mh__copy p { display: none; }
  .mh__btn { background: var(--sf-brand); color: var(--sf-brand-ink); }
  .mh__sign { inset-block-end: 118px; inset-inline-start: 14px; max-inline-size: 116px; padding: 8px 12px 10px; font-size: 14px; }
}
@media (min-width: 900px) {
  .mh__in { grid-template-columns: minmax(0, 1fr) clamp(300px, 27vw, 420px) minmax(0, 1fr); grid-template-rows: 1fr auto; block-size: clamp(620px, 51vw, 800px); }
  .mh__title { display: grid; grid-area: 1 / 1 / 2 / -1; grid-template-columns: subgrid; align-content: center; padding-block-end: 40px; font-size: clamp(104px, 12.2vw, 204px); line-height: 1; }
  .mh[dir="rtl"] .mh__title { font-size: clamp(92px, 11vw, 184px); }
  .mh__a { grid-column: 1; align-self: center; margin-inline-end: -60px; }
  .mh__b { grid-column: 3; justify-self: end; max-inline-size: 2.6em; text-align: start; }
  .mh__glass { grid-area: 1 / 2 / 3 / 3; align-self: end; margin-inline: -60px; padding-block-end: calc(var(--slab) * 0.34); }
  .mh__img { block-size: clamp(540px, 45vw, 706px); }
  .mh__copy { grid-area: 1 / 1 / 2 / 2; align-self: end; justify-items: start; gap: 54px; padding-block-end: 22px; }
  .mh__copy p { max-inline-size: 19em; }
  .mh__sign { inset-inline-end: ${PAD}; inset-block-end: calc(var(--slab) * 0.62); min-inline-size: 190px; }
}`,
    schema: {
      name: bi("هيرو المنضدة", "Hero, glass on the counter"),
      settings: [
        T("heading", "العنوان (قبل الكوب)", "Heading (before the glass)", ["قهوة", "Coffee"]),
        T("heading_end", "بقية العنوان (بعد الكوب)", "Rest of the heading (after the glass)"),
        T("line", "الوصف", "Description", ["", ""], "textarea"),
        T("button", "نص الزر", "Button text", ["اطلب الآن", "Order now"]),
        linkSetting(),
        photoSetting("image", "صورة المشروب (بخلفية شفافة)", "Drink photo (transparent background)"),
        T("image_alt", "وصف الصورة", "Photo description"),
        productsSetting(1, { source: "featured", label: ["منتج بطاقة السعر", "Price card product"] }),
      ],
    },
  };
}

/** The categories as a wall of big glazed tiles with cobalt grout: the first is four tiles large. */
export function categoryTiles(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.categories.size > 0 -%}
<section class="mc" dir="{{ shop.dir }}">
{%- if s.heading != blank -%}<h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
<ul class="mc__wall mc__wall--{% if s.categories.size < 6 %}{{ s.categories.size }}{% else %}many{% endif %}">{%- for c in s.categories -%}<li class="mc__tile"><a href="{{ c.url }}"><b>{{ c.title }}</b>{%- if c.image -%}<span class="mc__photo"><img src="{{ c.image | image_url }}" alt="" loading="lazy" decoding="async" sizes="(min-width: 900px) 48vw, 92vw"></span>{%- endif -%}<span class="mc__go">${ARROW}</span></a></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.mc { box-sizing: border-box; background: var(--sf-paper); color: var(--sf-ink); }
.mc * { box-sizing: border-box; }
.mc h2 { max-inline-size: var(--sf-max-width); margin-inline: auto; padding: clamp(34px, 4vw, 64px) ${PAD} clamp(20px, 2.6vw, 40px); font-size: clamp(46px, 7vw, 112px); font-weight: 700; line-height: 1.02; }
.mc__wall { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; margin: 0; padding: 6px; background: var(--sf-brand); list-style: none; }
.mc__tile { --c: #fff; }
.mc__tile:nth-child(4n + 1) { --c: ${mix("var(--sf-brand)", 27, "#fff")}; }
.mc__tile:nth-child(4n + 2) { --c: ${mix("var(--sf-sun)", 58, "#fff")}; }
.mc__tile:nth-child(4n + 3) { --c: var(--sf-shelf); }
.mc__wall > :first-child { grid-column: 1 / -1; }
.mc__tile a { position: relative; isolation: isolate; display: flex; flex-direction: column; justify-content: space-between; overflow: hidden; block-size: 100%; min-block-size: 210px; border-radius: 4px; background: linear-gradient(140deg, rgb(255 255 255 / 0.42), transparent 42%), var(--c); text-decoration: none; }
.mc__tile b { padding: 14px 16px 0; font-family: var(--sf-font-heading); font-size: clamp(28px, 3.1vw, 50px); font-weight: 700; line-height: 1.05; }
.mc__wall > :first-child b { font-size: clamp(46px, 7vw, 112px); line-height: 1.04; }
.mc__photo { display: block; block-size: clamp(140px, 19vw, 300px); margin-block-start: -8px; }
.mc__wall > :first-child .mc__photo { block-size: clamp(270px, 38vw, 600px); margin-block-start: -34px; }
.mc__photo img { inline-size: auto; block-size: 100%; aspect-ratio: 1; margin-inline: auto; object-fit: contain; ${SOFT} ${CUTOUT} transition: transform 0.45s ease; transform-origin: 50% 100%; }
.mc__tile a:hover img { transform: scale(1.07); }
.mc__go { position: absolute; inset-block-end: 12px; inset-inline-start: 14px; display: grid; place-items: center; inline-size: 46px; block-size: 46px; border-radius: 4px; background: var(--sf-ink); color: var(--sf-paper); }
.mc__tile a:hover .mc__go { background: var(--sf-brand); color: var(--sf-brand-ink); }
.mc a:focus-visible { outline-offset: -6px; }
${ARROW_CSS}
@media (max-width: 899px) { .mc__tile:not(:first-child) .mc__go { display: none; } .mc__wall--2 > :last-child, .mc__wall--4 > :last-child { grid-column: 1 / -1; } }
@media (min-width: 900px) {
  .mc__wall { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; padding: 8px; }
  .mc__tile b { padding: 22px 24px 0; }
  .mc__wall > :first-child { grid-column: span 2; grid-row: span 2; }
  .mc__wall--1 > :first-child { grid-column: 1 / -1; }
  .mc__wall--2 > :last-child, .mc__wall--3 > :not(:first-child), .mc__wall--4 > :nth-child(2) { grid-column: span 2; }
}`,
    schema: { name: bi("أقسام على بلاط", "Categories on tiles"), settings: [T("heading", "العنوان", "Heading"), categoriesSetting(5)] },
  };
}

/** The glass pastry case: products standing on glass shelves, a small price card in front of each. */
export function pastryCase(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="mp" dir="{{ shop.dir }}"><div class="mp__in">
${HEAD("mp")}
<div class="mp__case"><ul class="mp__shelf">{%- for p in s.items -%}<li class="mp__item"${MO.item}>
<a class="mp__photo" href="{{ p.url }}" tabindex="-1" aria-hidden="true">${photo("(min-width: 900px) 23vw, 44vw")}</a>
<div class="mp__card"><a class="mp__name" href="{{ p.url }}">{{ p.title }}</a><span class="mp__row">${price("mp__price")}${buy("mp__buy", { bare: true, icon: PLUS })}</span></div></li>{%- endfor -%}</ul></div>
</div></section>
{%- endif -%}`,
    css: `${BASE_CSS}
.mp { box-sizing: border-box; background: var(--sf-paper); color: var(--sf-ink); }
.mp *, .mp *::before { box-sizing: border-box; }
.mp__in { max-inline-size: var(--sf-max-width); margin-inline: auto; padding: clamp(44px, 6vw, 104px) ${PAD}; }
${HEAD_CSS("mp")}
.mp__case { overflow: hidden; border: clamp(7px, 0.9vw, 14px) solid var(--sf-brand); border-block-end-width: clamp(26px, 3vw, 46px); border-radius: clamp(26px, 4vw, 64px) clamp(26px, 4vw, 64px) 8px 8px; background: linear-gradient(115deg, transparent 0 12%, rgb(255 255 255 / 0.5) 12% 19%, transparent 19% 22%, rgb(255 255 255 / 0.38) 22% 25%, transparent 25%), linear-gradient(#fff3da, ${mix("var(--sf-sun)", 34, "#fff")}); }
.mp__shelf { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); margin: 0; padding: 0; list-style: none; }
.mp__item { display: grid; grid-row: span 2; grid-template-rows: subgrid; min-inline-size: 0; }
.mp__photo { display: block; padding-block-start: clamp(8px, 1.4vw, 24px); }
.mp__photo img { inline-size: 108%; max-inline-size: none; margin-inline: -4%; aspect-ratio: 1 / 0.86; object-fit: cover; object-position: 50% 58%; margin-block-end: -6px; mask-image: ${SOFT_END}; ${CUTOUT} transition: transform 0.4s ease; }
.mp__item:hover .mp__photo img { transform: translateY(-8px); }
.mp__card { position: relative; display: flex; flex-direction: column; justify-content: space-between; padding: 16px clamp(8px, 1.3vw, 20px) clamp(14px, 1.6vw, 24px); }
.mp__card::before { content: ""; position: absolute; inset-inline: 0; inset-block-start: 0; block-size: 9px; border-block: 2px solid #fff; background: ${mix("var(--sf-brand)", 34, "#fff")}; box-shadow: 0 8px 14px rgb(18 26 58 / 0.13); }
.mp__name { display: flex; align-items: center; min-block-size: 44px; margin-block-start: 6px; font-family: var(--sf-font-heading); font-size: clamp(23px, 2.2vw, 34px); font-weight: 700; line-height: 1.08; text-decoration: none; }
.mp__row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.mp__price { font-size: clamp(18px, 1.5vw, 22px); font-weight: 700; }
.mp__price s { color: var(--sf-muted); font-size: 0.72em; font-weight: 400; }
.mp__buy { display: grid; flex: none; place-items: center; inline-size: 48px; block-size: 48px; border-radius: var(--sf-radius); background: var(--sf-brand); color: var(--sf-brand-ink); }
.mp__buy:hover { background: var(--sf-ink); }
.mp__buy.is-sold { inline-size: auto; background: none; color: var(--sf-muted); font-size: 13px; }
@media (min-width: 900px) { .mp__shelf { grid-template-columns: repeat(4, minmax(0, 1fr)); } }`,
    schema: { name: bi("واجهة المخبوزات", "Pastry case"), settings: [...HEAD_SETTINGS, productsSetting(4, { category: 2 }), ...BUY_SETTINGS] },
  };
}

/** The order ticket (the signature): the newest products printed on a strip of paper lying on the tiles, the store's categories stamped under them. */
export function orderTicket(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="mt" dir="{{ shop.dir }}"><div class="mt__in">
<div class="mt__side">
{%- if s.heading != blank -%}<h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.image -%}<div class="mt__photo"${MO.media}>${picture("image", "mt__img", "(min-width: 900px) 42vw, 92vw", { alt: "image_alt" })}</div>{%- endif -%}
</div>
<div class="mt__ticket"><div class="mt__tear mt__tear--top" aria-hidden="true"></div>
<div class="mt__paper">
<p class="mt__shop">{{ shop.name }}</p>
<div class="mt__cols" aria-hidden="true"><span>${tr("الصنف", "Item")}</span><span>${tr("السعر", "Price")}</span></div>
<ul class="mt__list">{%- for p in s.items -%}<li class="mt__row"><a class="mt__link" href="{{ p.url }}"><span class="mt__name">{{ p.title }}</span>${price("mt__price")}</a>${buy("mt__buy", { bare: true, icon: PLUS })}</li>{%- endfor -%}</ul>
{%- if s.categories.size > 0 -%}<nav class="mt__kinds" aria-label="${tr("الأقسام", "Categories")}">{%- for c in s.categories -%}<a href="{{ c.url }}"><span>{{ c.title }}</span></a>{%- endfor -%}</nav>{%- endif -%}
{%- if s.button != blank and s.link != blank -%}<a class="mt__all" href="{{ s.link }}" data-setting="button">{{ s.button }}${ARROW}</a>{%- endif -%}
<div class="mt__bars" aria-hidden="true"></div>
</div>
<div class="mt__tear" aria-hidden="true"></div></div>
</div></section>
{%- endif -%}`,
    css: `${BASE_CSS}
.mt { box-sizing: border-box; overflow: hidden; color: var(--sf-brand-ink); ${TILES} }
.mt * { box-sizing: border-box; }
.mt__in { display: grid; gap: 26px; max-inline-size: var(--sf-max-width); margin-inline: auto; padding: clamp(40px, 6vw, 100px) ${PAD}; }
.mt h2 { color: inherit; font-size: clamp(76px, 11.4vw, 184px); font-weight: 700; line-height: 1; }
.mt__side { min-inline-size: 0; }
.mt__photo { overflow: hidden; margin-block-start: clamp(16px, 2.6vw, 40px); border: clamp(8px, 0.9vw, 14px) solid ${PAPER}; box-shadow: 0 20px 30px rgb(8 12 40 / 0.34); }
.mt__img { inline-size: 100%; aspect-ratio: 4 / 3; object-fit: cover; object-position: 50% 42%; }
.mt__ticket { min-inline-size: 0; align-self: center; color: var(--sf-ink); filter: drop-shadow(0 22px 22px rgb(8 12 40 / 0.38)); }
.mt__tear { ${edge("zigzag", PAPER, 24)} }
.mt__tear--top { margin-block-end: -1px; }
.mt__tear:not(.mt__tear--top) { margin-block-start: -1px; transform: none; }
.mt__paper { padding: clamp(18px, 2vw, 34px) clamp(18px, 2.8vw, 48px); background: ${PAPER}; font-variant-numeric: tabular-nums; }
.mt__shop { font-family: var(--sf-font-heading); font-size: clamp(38px, 3.6vw, 58px); font-weight: 700; line-height: 1.1; text-align: center; }
.mt__cols { display: flex; justify-content: space-between; margin-block-start: 12px; padding-block: 8px; padding-inline-end: 62px; border-block: 2px dashed var(--sf-ink); font-size: 15px; font-weight: 600; }
.mt__list { margin: 0; padding: 12px 0; list-style: none; }
.mt__kinds { display: flex; flex-wrap: wrap; gap: 0 8px; padding-block: 8px; border-block: 2px dashed var(--sf-ink); }
.mt__kinds a { display: inline-flex; align-items: center; min-block-size: 44px; text-decoration: none; }
.mt__kinds span { padding-inline: 12px; background: var(--sf-ink); color: ${PAPER}; font-size: 16px; font-weight: 600; line-height: 1.9; }
.mt__kinds a:hover span { background: var(--sf-brand); color: var(--sf-brand-ink); }
.mt__row { display: flex; align-items: center; gap: 14px; }
.mt__link { display: flex; flex: 1; align-items: center; justify-content: space-between; gap: 14px; min-block-size: 56px; min-inline-size: 0; text-decoration: none; }
.mt__name { min-inline-size: 0; font-size: clamp(18px, 1.6vw, 23px); font-weight: 600; line-height: 1.35; }
.mt__link:hover .mt__name { text-decoration: underline; text-decoration-thickness: 2px; }
.mt__price { flex: none; font-size: clamp(18px, 1.6vw, 23px); font-weight: 700; white-space: nowrap; }
.mt__price s { color: var(--sf-muted); font-size: 0.72em; font-weight: 400; }
.mt__buy { display: grid; flex: none; place-items: center; inline-size: 48px; block-size: 48px; border: 2px solid var(--sf-ink); border-radius: 50%; }
.mt__buy:hover { background: var(--sf-brand); border-color: var(--sf-brand); color: var(--sf-brand-ink); }
.mt__buy.is-sold { inline-size: auto; border: 0; color: var(--sf-muted); font-size: 13px; }
.mt__all { display: flex; align-items: center; justify-content: center; gap: 10px; min-block-size: 60px; margin-block-start: 20px; border-radius: var(--sf-radius); background: var(--sf-sun); font-size: 19px; font-weight: 700; text-decoration: none; }
.mt__all:hover { background: var(--sf-ink); color: ${PAPER}; }
.mt__bars { block-size: 58px; margin-block: 22px 6px; background: repeating-linear-gradient(90deg, var(--sf-ink) 0 3px, transparent 0 5px, var(--sf-ink) 0 6px, transparent 0 10px, var(--sf-ink) 0 15px, transparent 0 18px, var(--sf-ink) 0 20px, transparent 0 26px, var(--sf-ink) 0 30px, transparent 0 33px); }
${ARROW_CSS}
@media (min-width: 900px) {
  .mt__in { grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr); gap: clamp(36px, 5vw, 88px); }
  .mt__side { display: flex; flex-direction: column; justify-content: center; }
  .mt__img { aspect-ratio: 1; }
  .mt__link { min-block-size: 64px; }
  .mt__ticket { transform: rotate(-1.4deg); margin-block: -30px; }
}`,
    schema: {
      name: bi("ورقة الطلب", "Order ticket"),
      settings: [
        ...HEAD_SETTINGS,
        photoSetting("image", "الصورة بجانب الورقة", "Photo beside the ticket"),
        T("image_alt", "وصف الصورة", "Photo description"),
        productsSetting(8, { source: "newest" }),
        categoriesSetting(5),
        ...BUY_SETTINGS,
      ],
    },
  };
}

/** Coffee bags, two across: the bag on its colour, its name, price and button beside it. */
export function beanBags(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="mb" dir="{{ shop.dir }}"><div class="mb__in">
${HEAD("mb")}
<ul class="mb__list">{%- for p in s.items -%}<li class="mb__bag"${MO.item}>
<a class="mb__photo" href="{{ p.url }}" tabindex="-1" aria-hidden="true">${photo("(min-width: 900px) 24vw, 44vw")}</a>
<div class="mb__text"><a class="mb__name" href="{{ p.url }}">{{ p.title }}</a>${price("mb__price")}${buy("mb__buy")}</div></li>{%- endfor -%}</ul>
</div></section>
{%- endif -%}`,
    css: `${BASE_CSS}
.mb { box-sizing: border-box; background: var(--sf-shelf); color: var(--sf-ink); }
.mb * { box-sizing: border-box; }
.mb__in { max-inline-size: var(--sf-max-width); margin-inline: auto; padding: clamp(44px, 6vw, 104px) ${PAD}; }
${HEAD_CSS("mb")}
.mb__list { display: grid; gap: 12px; margin: 0; padding: 0; list-style: none; }
.mb__bag { display: grid; grid-template-columns: 46% minmax(0, 1fr); overflow: hidden; border-radius: var(--sf-radius); background: ${PAPER}; }
.mb__photo { isolation: isolate; display: block; background: ${mix("var(--sf-sun)", 30, "#fff")}; }
.mb__bag:nth-child(4n + 2) .mb__photo, .mb__bag:nth-child(4n + 3) .mb__photo { background: ${mix("var(--sf-brand)", 26, "#fff")}; }
.mb__photo img { inline-size: 100%; block-size: 100%; aspect-ratio: 1 / 1.08; object-fit: contain; ${CUTOUT} transition: transform 0.45s ease; }
.mb__bag:hover img { transform: scale(1.06) rotate(-2deg); }
.mb__text { display: flex; flex-direction: column; justify-content: center; gap: clamp(8px, 1vw, 16px); min-inline-size: 0; padding: clamp(14px, 2.4vw, 40px); }
.mb__name { display: flex; align-items: end; min-block-size: 44px; font-family: var(--sf-font-heading); font-size: clamp(29px, 3.6vw, 58px); font-weight: 700; line-height: 1; text-decoration: none; }
.mb__name:hover { color: var(--sf-brand); }
.mb__price { font-size: clamp(19px, 1.8vw, 27px); font-weight: 700; }
.mb__price s { color: var(--sf-muted); font-size: 0.72em; font-weight: 400; }
.mb__buy { display: flex; align-items: center; justify-content: center; min-block-size: 52px; margin-block-start: 4px; padding-inline: 12px; border-radius: var(--sf-radius); background: var(--sf-brand); color: var(--sf-brand-ink); font-weight: 700; text-align: center; text-decoration: none; }
.mb__buy:hover { background: var(--sf-ink); }
.mb__buy.is-sold { justify-content: start; padding: 0; background: none; color: var(--sf-muted); }
@media (min-width: 900px) { .mb__list { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px; } .mb__buy { inline-size: fit-content; padding-inline: 28px; } }`,
    schema: { name: bi("أكياس البن", "Coffee bags"), settings: [...HEAD_SETTINGS, productsSetting(4, { category: 3 }), ...BUY_SETTINGS] },
  };
}

/** The bar itself, wall to wall: a heading, one category's products as small price rows, and its link. */
export function theBar(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- assign url = s.link -%}{%- for c in s.categories limit: 1 -%}{%- assign url = c.url -%}{%- endfor -%}
{%- if s.items.size > 0 -%}
<section class="mr" dir="{{ shop.dir }}">${picture("image", "mr__img", "100vw", { alt: "image_alt" })}
<div class="mr__in">
{%- if s.heading != blank -%}<h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
<ul class="mr__list">{%- for p in s.items -%}<li${MO.item}><a href="{{ p.url }}"><span>{{ p.title }}</span>${price("mr__price")}</a></li>{%- endfor -%}</ul>
{%- if s.button != blank and url != blank -%}<a class="mr__btn" href="{{ url }}" data-setting="button">{{ s.button }}${ARROW}</a>{%- endif -%}
</div></section>
{%- endif -%}`,
    css: `${BASE_CSS}
.mr { position: relative; box-sizing: border-box; overflow: hidden; background: #dfcbb4; color: var(--sf-ink); }
.mr * { box-sizing: border-box; }
.mr__img { inline-size: 100%; aspect-ratio: 4 / 3; object-fit: cover; object-position: 88% 60%; }
.mr__in { position: relative; display: grid; justify-items: start; gap: clamp(16px, 1.8vw, 28px); max-inline-size: var(--sf-max-width); margin-inline: auto; padding: 26px ${PAD} 40px; }
.mr h2 { max-inline-size: 5.4em; font-size: clamp(56px, 7.8vw, 126px); font-weight: 700; line-height: 1.04; }
.mr__list { display: flex; flex-wrap: wrap; gap: 10px; margin: 0; padding: 0; list-style: none; }
.mr__list a { display: inline-flex; align-items: center; gap: 12px; min-block-size: 50px; padding-inline: 16px; border-radius: var(--sf-radius); background: ${PAPER}; font-weight: 600; text-decoration: none; }
.mr__list a:hover { background: var(--sf-sun); }
.mr__price { font-weight: 700; }
.mr__price s { display: none; }
.mr__btn { display: inline-flex; align-items: center; gap: 12px; min-block-size: 60px; padding-inline: 30px; border-radius: var(--sf-radius); background: var(--sf-brand); color: var(--sf-brand-ink); font-size: 19px; font-weight: 700; text-decoration: none; }
.mr__btn:hover { background: var(--sf-ink); }
${ARROW_CSS}
@media (min-width: 900px) {
  .mr { display: grid; }
  .mr__img { position: absolute; inset: 0; block-size: 100%; aspect-ratio: auto; object-position: 50% 100%; }
  [dir="rtl"] .mr__img { transform: scaleX(-1); }
  .mr__in { inline-size: 100%; align-content: start; min-block-size: clamp(620px, 56vw, 860px); padding-block: clamp(52px, 5.4vw, 92px); }
  .mr__list { max-inline-size: 420px; }
}`,
    schema: {
      name: bi("صورة المقهى وقسم منه", "The bar and one category"),
      settings: [
        T("heading", "العنوان", "Heading"),
        T("button", "نص الزر", "Button text", ["تصفّح القسم", "Browse"]),
        linkSetting(),
        { id: "categories", type: "collection_list", label: bi("القسم الذي يفتحه الزر", "Category the button opens"), limit: 1, default: { source: "all", limit: 1 } },
        productsSetting(4, { category: 1 }),
        photoSetting("image", "صورة واسعة، فيها مساحة فارغة في اليسار", "Wide photo with free space on the left"),
        T("image_alt", "وصف الصورة", "Photo description"),
      ],
    },
  };
}

/** The kit newsletter on the crema colour, its heading as large as the theme's others. */
export function cremaNewsletter(): KitSection {
  const base = newsletter();
  return {
    ...base,
    css: `${base.css}
.nl.nl--tone-shelf { background: var(--sf-sun); }
.nl .nl__title { font-size: clamp(50px, 6.6vw, 106px); font-weight: 700; line-height: 1.06; }
.nl.nl--tone-shelf .nl__line { color: var(--sf-ink); font-size: clamp(18px, 1.5vw, 22px); }`,
  };
}

/** The kit footer under a tiled counter front. */
export function counterFooter(): KitSection {
  const base = footerBand();
  return {
    ...base,
    css: `${base.css}
.fb.fb::before { content: ""; display: block; box-sizing: content-box; block-size: calc(var(--t) * 2 + 2px); border-block-start: 12px solid ${PAPER}; ${TILES} }
.fb .fb__big { padding-block-end: 0.14em; }`,
  };
}
