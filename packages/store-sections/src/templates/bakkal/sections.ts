/**
 * Bakkal's own sections: a supermarket aisle. A flyer with the full grocery
 * bag and two price panels, the departments as tags hanging from a rail, one
 * shelf per category with the goods standing on it and a yellow price tag
 * clipped under each (the signature), a printed page of fruit and vegetables,
 * and tag-shaped rows for quick adding. Every list is the store's own; an
 * empty one draws nothing. Logical CSS, no script. No React here.
 */
import {
  ARROW, ARROW_CSS, BASE_CSS, BASKET, bi, buy, BUY_SETTINGS, categoriesSetting, CUTOUT, linkSetting, mix, MO, moWords, PAD, photo, photoSetting, picture, PLUS,
  productsSetting, RAIL, T, tr,
} from "../_flagship";
import type { KitSection } from "../kit/compose";
import { footerBand } from "../kit/sections/footer-band";
import { headerBand } from "../kit/sections/header-band";
import { newsletter } from "../kit/sections/newsletter";

/** Light tints mixed from the theme's own colours, so they follow a change. */
const LEAF = mix("var(--sf-brand)", 15, "var(--sf-shelf)");
const PALE = mix("var(--sf-sun)", 34, "#fff");
const LIP = mix("var(--sf-brand)", 42, "#fff");

/** The shelf edge (the device): a light lip, the coloured face, a dark underside. */
const EDGE = `background: linear-gradient(${LIP} 0 7px, var(--sf-brand) 7px calc(100% - 7px), ${mix("var(--sf-brand)", 74, "#000")} calc(100% - 7px));`;

/** The die-cut price tag (the device): two cut corners and a punched hole that shows what is behind it. */
const TAG = `clip-path: polygon(16px 0, calc(100% - 16px) 0, 100% 16px, 100% 100%, 0 100%, 0 16px);`;
const HOLE = (behind: string) => `radial-gradient(circle at 50% 14px, ${behind} 5px, transparent 5.6px)`;

/** A shelf-label price: the amount large, the currency small beside it. */
const label = (cls: string) =>
  `{%- assign n = p.price | money_without_currency -%}<span class="${cls}"><b>{{ n }}</b> <small>{{ p.price | money | remove: n | strip }}</small>{%- if p.on_sale -%} <s>{{ p.compare_at_price | money_without_currency }}</s>{%- endif -%}</span>`;
const LABEL_CSS = (cls: string, size: string) => `
.${cls} { display: inline-flex; flex-wrap: wrap; align-items: baseline; gap: 0 5px; line-height: 1; }
.${cls} b { font-family: var(--sf-font-heading); font-size: ${size}; font-weight: 800; line-height: 0.95; }
.${cls} small { font-size: 15px; font-weight: 700; }
.${cls} s { font-size: 17px; font-weight: 600; }`;

const PLUS_CSS = (cls: string) => `
.${cls} { display: grid; flex: none; place-items: center; inline-size: 48px; block-size: 48px; border-radius: 50%; background: var(--sf-brand); color: var(--sf-brand-ink); }
.${cls}:hover { background: var(--sf-ink); color: var(--sf-paper); }
.${cls}.is-sold { inline-size: auto; background: none; color: inherit; font-size: 13px; font-weight: 700; }`;

/** The flyer: a green panel the grocery bag stands out of, and price panels beside it. */
export function flyerHero(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
<section class="bh{% if s.items.size == 0 %} bh--alone{% endif %}" dir="{{ shop.dir }}" aria-label="${tr("الرئيسية", "Hero")}"><div class="bh__in">
<div class="bh__main">
<h1 data-setting="heading"${MO.head}>${moWords("s.heading")}</h1>
<div class="bh__bag">${picture("image", "bh__img", "(min-width: 900px) 34vw, 66vw", { eager: true, alt: "image_alt" })}</div>
<div class="bh__copy">
{%- if s.line != blank -%}<p data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
{%- if s.button != blank and s.link != blank -%}<a class="bh__btn" href="{{ s.link }}" data-setting="button">${BASKET}<span>{{ s.button }}</span></a>{%- endif -%}
</div></div>
{%- if s.items.size > 0 -%}<ul class="bh__deals" data-sf-rail>{%- for p in s.items limit: 2 -%}<li class="bh__deal">
<a class="bh__link" href="{{ p.url }}"><span class="bh__name">{{ p.title }}</span><span class="bh__photo">${photo("(min-width: 900px) 24vw, 60vw", { eager: true })}</span>${label("bh__price")}</a>${buy("bh__add", { bare: true, icon: PLUS })}</li>{%- endfor -%}</ul>{%- endif -%}
</div><div class="bh__edge" aria-hidden="true"></div></section>`,
    css: `${BASE_CSS}
.bh { --rise: clamp(44px, 4.4vw, 68px); position: relative; box-sizing: border-box; overflow: hidden; background: var(--sf-shelf); color: var(--sf-ink); }
.bh *, .bh *::before { box-sizing: border-box; }
.bh__in { display: grid; gap: 12px; max-inline-size: 1920px; margin-inline: auto; }
.bh__main { position: relative; isolation: isolate; display: grid; color: var(--sf-brand-ink); }
.bh__main::before { content: ""; position: absolute; z-index: -1; inset: 0; background: radial-gradient(circle at 50% 46%, ${mix("var(--sf-brand)", 84, "#fff")}, transparent 62%), var(--sf-brand); }
.bh h1 { color: inherit; font-weight: 800; }
.bh__img { filter: drop-shadow(0 18px 16px rgb(3 26 14 / 0.42)); }
.bh__copy p { font-size: clamp(18px, 1.5vw, 23px); font-weight: 600; }
.bh__btn { display: inline-flex; align-items: center; justify-content: center; gap: 12px; min-block-size: 62px; padding-inline: 32px; border-radius: var(--sf-radius); background: var(--sf-sun); color: var(--sf-ink); font-size: 21px; font-weight: 800; text-decoration: none; }
.bh__btn:hover { background: var(--sf-paper); }
.bh__deals { margin: 0; padding: 0; list-style: none; }
.bh__deal { position: relative; isolation: isolate; overflow: hidden; min-inline-size: 0; background: #fff; }
.bh__deal:nth-child(2n) { background: var(--sf-sun); }
.bh__link { display: grid; block-size: 100%; text-decoration: none; }
.bh__name { position: relative; z-index: 1; font-family: var(--sf-font-heading); font-size: clamp(25px, 2.4vw, 38px); font-weight: 700; line-height: 1.25; }
.bh__photo { ${CUTOUT} }
.bh__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; transition: transform 0.4s ease; }
.bh__link:hover img { transform: scale(1.06) rotate(-2deg); }
${LABEL_CSS("bh__price", "clamp(72px, 8.4vw, 136px)")}
.bh__price { align-self: end; }
.bh__price small { font-size: 20px; }
${PLUS_CSS("bh__add")}
.bh__add { position: absolute; inset-block-start: 14px; inset-inline-end: 14px; inline-size: 56px; block-size: 56px; }
.bh__edge { position: relative; z-index: 1; block-size: 34px; ${EDGE} }
.bh a:focus-visible { outline-offset: -5px; outline-color: currentColor; }
@media (max-width: 899px) {
  .bh__main { padding: 12px ${PAD} 20px; }
  .bh h1 { font-size: clamp(60px, 19.4vw, 150px); line-height: 1.08; }
  .bh__bag { display: grid; justify-items: center; margin-block: 2px 14px; }
  .bh__img { inline-size: auto; block-size: clamp(312px, 62vw, 500px); }
  .bh__copy p { display: none; }
  .bh__btn { inline-size: 100%; }
  .bh__deals { ${RAIL} gap: 10px; }
  .bh__deals::-webkit-scrollbar { display: none; }
  .bh__deal { flex: 0 0 82%; padding: 16px; scroll-snap-align: start; }
  .bh__deal:only-child { flex-basis: 100%; }
  .bh__link { grid-template-columns: minmax(0, 1fr) 52%; }
  .bh__photo { grid-area: 1 / 2 / 3 / 3; margin-block-start: 44px; }
}
@media (min-width: 900px) {
  .bh__in { grid-template-columns: minmax(0, 2.6fr) minmax(0, 1fr); grid-template-rows: minmax(0, 1fr); block-size: clamp(560px, 48.5vw, 760px); padding-block-start: var(--rise); }
  .bh--alone .bh__in { grid-template-columns: minmax(0, 1fr); }
  .bh__main { grid-template-columns: minmax(0, 1fr) clamp(300px, 35.5vw, 560px); grid-template-rows: 1fr auto; gap: 18px 0; padding-block: 20px 34px; padding-inline: max(${PAD}, calc((min(100vw, 1920px) - var(--sf-max-width)) / 2 + ${PAD})) 18px; }
  .bh h1 { align-self: center; font-size: clamp(78px, 9vw, 142px); line-height: 1.03; }
  .bh__bag { position: relative; z-index: 1; grid-area: 1 / 2 / 3 / 3; }
  .bh__img { position: absolute; inset-block-end: -38px; inset-inline-end: 0; max-inline-size: none; inline-size: auto; block-size: calc(100% + clamp(66px, 5.4vw, 84px)); }
  .bh__copy { display: grid; justify-items: start; gap: 20px; }
  .bh__copy p { max-inline-size: min(19em, 25vw); }
  .bh__deals { display: grid; grid-auto-rows: minmax(0, 1fr); gap: 12px; margin-block-start: calc(-1 * var(--rise)); }
  .bh__link { grid-template-rows: auto minmax(0, 1fr); padding: 20px 26px 22px; }
  .bh__photo { position: absolute; z-index: -1; inset-block: 42px 74px; inset-inline: 40% 2px; }
}`,
    schema: {
      name: bi("هيرو كيس البقالة", "Hero, grocery flyer"),
      settings: [
        T("heading", "العنوان", "Heading", ["كل البقالة هنا", "All your groceries"]),
        T("line", "الوصف", "Description", ["", ""], "textarea"),
        T("button", "نص الزر", "Button text", ["ابدأ التسوق", "Start shopping"]),
        linkSetting(),
        photoSetting("image", "صورة الكيس (بخلفية شفافة)", "Bag photo (transparent background)"),
        T("image_alt", "وصف الصورة", "Photo description"),
        productsSetting(2, { source: "featured", label: ["منتجات لوحات السعر", "Price panel products"] }),
        ...BUY_SETTINGS,
      ],
    },
  };
}

/** The departments: die-cut tags hanging side by side from a rail. */
export function departments(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.categories.size > 0 -%}
<section class="bd" dir="{{ shop.dir }}">
{%- if s.heading != blank -%}<h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
<div class="bd__rail"><ul class="bd__list">{%- for c in s.categories -%}<li class="bd__item"${MO.item}><a href="{{ c.url }}"><span class="bd__photo">{%- if c.image -%}<img src="{{ c.image | image_url }}" alt="" loading="lazy" decoding="async" sizes="(min-width: 900px) 15vw, 30vw">{%- endif -%}</span><b>{{ c.title }}</b></a></li>{%- endfor -%}</ul></div>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.bd { box-sizing: border-box; background: var(--sf-paper); color: var(--sf-ink); padding-block: clamp(26px, 3vw, 46px) clamp(30px, 3.8vw, 60px); }
.bd *, .bd *::before { box-sizing: border-box; }
.bd h2 { max-inline-size: var(--sf-max-width); margin: 0 auto clamp(14px, 1.8vw, 28px); padding-inline: ${PAD}; font-size: clamp(40px, 5.6vw, 88px); font-weight: 800; line-height: 1.1; }
.bd__rail { position: relative; }
.bd__rail::before { content: ""; position: absolute; inset-inline: 0; inset-block-start: 0; block-size: 16px; background: linear-gradient(${LIP} 0 4px, var(--sf-brand) 4px); }
.bd__list { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px 8px; max-inline-size: var(--sf-max-width); margin: 0 auto; padding: 8px ${PAD} 0; list-style: none; }
.bd__item { position: relative; display: grid; }
.bd__item a { isolation: isolate; display: flex; flex-direction: column; background: ${HOLE("var(--sf-brand)")}, #fff; text-align: center; text-decoration: none; ${TAG} transform-origin: 50% 0; transition: transform 0.3s ease; }
.bd__item a:hover { transform: rotate(-2deg); }
.bd__photo { display: block; aspect-ratio: 1; margin: 24px 4px 0; }
.bd__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; ${CUTOUT} }
.bd__item b { display: grid; flex: 1; place-items: center; min-block-size: 50px; padding: 5px 6px 7px; background: var(--sf-sun); font-family: var(--sf-font-heading); font-size: clamp(17px, 1.8vw, 27px); font-weight: 700; line-height: 1.2; }
.bd__item a:hover b { background: var(--sf-ink); color: var(--sf-paper); }
.bd a:focus-visible { outline-offset: -5px; }
@media (min-width: 900px) { .bd__list { display: flex; justify-content: center; gap: 16px; } .bd__item { flex: 1 1 0; max-inline-size: 300px; } .bd__item b { min-block-size: 62px; } }`,
    schema: { name: bi("أقسام على بطاقات معلّقة", "Departments on hanging tags"), settings: [T("heading", "العنوان", "Heading"), categoriesSetting(6)] },
  };
}

const SHELVES = [1, 2, 3] as const;

/** The aisles (the signature): one full-width shelf per category, its sign hanging over it, a yellow tag clipped under every product. */
export function aisles(): KitSection {
  // The sign says its own text, else the category of the same place in the list.
  const shelf = (n: number) => `{%- if s.items_${n}.size > 0 -%}
{%- assign name = s.sign_${n} -%}{%- assign url = "" -%}
{%- for c in s.categories -%}{%- if forloop.index == ${n} -%}{%- assign name = name | default: c.title -%}{%- assign url = c.url -%}{%- endif -%}{%- endfor -%}
<div class="ba__aisle">
{%- if name != blank -%}<div class="ba__top"><h2 class="ba__sign" data-setting="sign_${n}">{%- if url != blank -%}<a href="{{ url }}">{{ name }}${ARROW}</a>{%- else -%}<span>{{ name }}</span>{%- endif -%}</h2></div>{%- endif -%}
<div class="ba__shelf"><ul class="ba__list" data-sf-rail>{%- for p in s.items_${n} -%}<li class="ba__item">
<a class="ba__photo" href="{{ p.url }}" tabindex="-1" aria-hidden="true">${photo("(min-width: 900px) 18vw, 42vw")}</a>
<div class="ba__tag"><a class="ba__name" href="{{ p.url }}">{{ p.title }}</a><span class="ba__row">${label("ba__price")}${buy("ba__add", { bare: true, icon: PLUS })}</span></div></li>{%- endfor -%}</ul></div></div>
{%- endif -%}`;
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if ${SHELVES.map((n) => `s.items_${n}.size > 0`).join(" or ")} -%}
<section class="ba" dir="{{ shop.dir }}">
${SHELVES.map(shelf).join("\n")}
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.ba { --h: clamp(168px, 18.5vw, 280px); box-sizing: border-box; overflow: hidden; background: var(--sf-shelf); color: var(--sf-ink); }
.ba *, .ba *::before, .ba *::after { box-sizing: border-box; }
.ba__aisle { --wall: var(--sf-shelf); position: relative; display: flow-root; isolation: isolate; padding-block-end: clamp(16px, 1.8vw, 28px); background: linear-gradient(var(--wall) 12%, #fff 40% 62%, var(--wall) 76%); }
.ba__aisle:nth-child(2n) { --wall: ${mix("var(--sf-sun)", 46, "#fff")}; }
.ba__top { max-inline-size: var(--sf-max-width); margin-inline: auto; padding-inline: ${PAD}; }
.ba__sign { position: relative; inline-size: fit-content; margin-block-start: clamp(22px, 2.4vw, 36px); font-size: clamp(38px, 4.6vw, 74px); font-weight: 800; line-height: 1.15; }
.ba__sign::before { content: ""; position: absolute; inset-inline: 28px; inset-block: -40px 100%; border-inline: 3px solid var(--sf-ink); }
.ba__sign > * { position: relative; display: inline-flex; align-items: center; gap: 0.4em; padding: 0.08em 0.5em 0.14em; border-radius: var(--sf-radius); background: var(--sf-brand); color: var(--sf-brand-ink); text-decoration: none; box-shadow: 0 10px 16px rgb(5 40 20 / 0.22); }
.ba__sign a:hover { background: var(--sf-ink); color: var(--sf-paper); }
.ba__sign .arrow { inline-size: 0.6em; block-size: 0.6em; }
.ba__shelf { position: relative; margin-block-start: clamp(6px, 0.8vw, 12px); }
.ba__shelf::before { content: ""; position: absolute; z-index: -1; inset-inline: 0; inset-block-start: calc(var(--h) * 0.8); block-size: calc(var(--h) * 0.2); background: linear-gradient(transparent, ${mix("var(--sf-brand)", 34, "#fff")}); }
.ba__shelf::after { content: ""; position: absolute; z-index: -1; inset-inline: 0; inset-block-start: var(--h); block-size: clamp(52px, 5vw, 74px); ${EDGE} box-shadow: 0 16px 20px rgb(5 40 20 / 0.24); }
.ba__list { ${RAIL} gap: 10px; max-inline-size: var(--sf-max-width); margin: 0 auto; padding: 0 ${PAD}; list-style: none; scroll-padding-inline: ${PAD}; }
.ba__list::-webkit-scrollbar { display: none; }
.ba__item { display: flex; flex: 0 0 43%; flex-direction: column; min-inline-size: 0; scroll-snap-align: start; }
.ba__photo { display: block; block-size: var(--h); padding-block-end: calc(var(--h) * 0.03); }
.ba__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; object-position: 50% 100%; ${CUTOUT} transition: transform 0.35s ease; transform-origin: 50% 90%; }
.ba__item:hover .ba__photo img { transform: scale(1.07); }
.ba__tag { display: flex; flex: 1; flex-direction: column; justify-content: space-between; gap: 4px; margin-block-start: 16px; padding: 22px clamp(8px, 0.9vw, 14px) 12px; background: ${HOLE("var(--sf-brand)")}, var(--sf-sun); ${TAG} }
.ba__name { display: flex; align-items: center; min-block-size: 44px; font-size: clamp(17px, 1.4vw, 21px); font-weight: 700; line-height: 1.3; text-decoration: none; }
.ba__name:hover { text-decoration: underline; text-decoration-thickness: 2px; }
.ba__row { display: flex; align-items: end; justify-content: space-between; gap: 4px; }
${LABEL_CSS("ba__price", "clamp(42px, 4.3vw, 66px)")}
${PLUS_CSS("ba__add")}
${ARROW_CSS}
@media (max-width: 899px) { .ba__price { flex-direction: column; } .ba__price small { order: -1; font-size: 13px; } }
@media (min-width: 900px) { .ba__list { justify-content: center; gap: clamp(12px, 1.4vw, 22px); } .ba__item { flex: 1 1 0; max-inline-size: 340px; } }`,
    schema: {
      name: bi("رفوف الأقسام", "Aisle shelves"),
      settings: [
        ...SHELVES.flatMap((n) => [
          productsSetting(5, { id: `items_${n}`, category: n + 1, label: [`منتجات الرف ${n}`, `Shelf ${n} products`] }),
          T(`sign_${n}`, `لافتة الرف ${n} (وإلا اسم القسم)`, `Shelf ${n} sign (else the category's name)`),
        ]),
        { ...categoriesSetting(3), label: bi("أقسام اللافتات بالترتيب", "The signs' categories, in order"), default: { source: "all", limit: 3, offset: 1 } },
        ...BUY_SETTINGS,
      ],
    },
  };
}

/** A printed flyer page of one category: colour cells edge to edge, the first product four cells large, prices in poster size. */
export function producePage(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="bf bf--{% if s.items.size > 6 %}full{% else %}few{% endif %}" dir="{{ shop.dir }}"><ul class="bf__page">
{%- for p in s.items limit: 7 -%}
{%- if forloop.first and s.heading != blank -%}<li class="bf__head"><h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- if s.button != blank and s.link != blank -%}<a class="bf__all" href="{{ s.link }}" data-setting="button">{{ s.button }}${ARROW}</a>{%- endif -%}</li>{%- endif -%}
<li class="bf__cell{% if forloop.first %} bf__cell--big{% endif %}"><a class="bf__link" href="{{ p.url }}"><span class="bf__name">{{ p.title }}</span><span class="bf__photo">${photo("(min-width: 900px) 33vw, 92vw")}</span>${label("bf__price")}</a>${buy("bf__add", { bare: true, icon: PLUS })}</li>{%- endfor -%}
</ul></section>
{%- endif -%}`,
    css: `${BASE_CSS}
.bf { box-sizing: border-box; background: var(--sf-paper); color: var(--sf-ink); }
.bf * { box-sizing: border-box; }
.bf__page { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); margin: 0; padding: 0; list-style: none; }
.bf__head { grid-column: 1 / -1; display: flex; flex-direction: column; align-items: start; justify-content: center; gap: 16px; padding: clamp(24px, 2.6vw, 40px) ${PAD}; background: var(--sf-ink); color: var(--sf-paper); }
.bf__head h2 { color: var(--sf-sun); font-size: clamp(46px, 5.3vw, 86px); font-weight: 800; line-height: 1.05; }
.bf__all { display: inline-flex; align-items: center; gap: 10px; min-block-size: 50px; padding-inline: 20px; border-radius: var(--sf-radius); background: var(--sf-paper); color: var(--sf-ink); font-size: 17px; font-weight: 800; text-decoration: none; }
.bf__all:hover { background: var(--sf-sun); }
.bf__cell { --c: #fff; position: relative; isolation: isolate; overflow: hidden; min-block-size: 270px; background: var(--c); }
.bf__cell:nth-child(4n + 2) { --c: var(--sf-sun); }
.bf__cell:nth-child(4n + 3) { --c: ${LEAF}; }
.bf__cell:nth-child(4n + 1) { --c: ${PALE}; }
.bf__cell--big { grid-column: 1 / -1; min-block-size: 440px; }
.bf__link { display: flex; flex-direction: column; justify-content: space-between; block-size: 100%; padding: 14px clamp(14px, 1.6vw, 24px) 16px; text-decoration: none; }
.bf__name { font-family: var(--sf-font-heading); font-size: clamp(24px, 2.1vw, 34px); font-weight: 700; line-height: 1.2; }
.bf__photo { position: absolute; z-index: -1; inset-block: 60px 56px; inset-inline: 4%; ${CUTOUT} }
.bf__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; transition: transform 0.45s ease; }
.bf__link:hover img { transform: scale(1.08) rotate(-3deg); }
${LABEL_CSS("bf__price", "clamp(56px, 5.4vw, 86px)")}
.bf__cell--big .bf__name { font-size: clamp(44px, 5.4vw, 88px); line-height: 1.05; }
.bf__cell--big .bf__photo { inset-block: 74px 60px; }
.bf__cell--big .bf__price b { font-size: clamp(110px, 13vw, 210px); line-height: 0.85; }
.bf__cell--big .bf__price small { font-size: clamp(20px, 2vw, 32px); }
${PLUS_CSS("bf__add")}
.bf__add { position: absolute; inset-block-end: 16px; inset-inline-end: 14px; }
.bf a:focus-visible { outline-offset: -5px; }
${ARROW_CSS}
@media (min-width: 900px) {
  .bf__page { grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); }
  .bf__cell { min-block-size: clamp(300px, 24vw, 390px); }
  .bf--full .bf__page { grid-template-columns: repeat(6, minmax(0, 1fr)); }
  .bf--full .bf__head { grid-area: 1 / 3 / 2 / 5; padding-inline: clamp(20px, 2.4vw, 40px); }
  .bf--full .bf__cell--big { grid-area: 1 / 1 / 3 / 3; }
  .bf--few .bf__cell--big { grid-column: auto; }
  .bf__cell--big .bf__link { padding-block: 24px 30px; padding-inline: ${PAD} 28px; }
  .bf__cell--big .bf__add { inset-block-end: 30px; inset-inline-end: 30px; inline-size: 68px; block-size: 68px; }
}`,
    schema: {
      name: bi("صفحة الخضار والفاكهة", "Produce flyer page"),
      settings: [T("heading", "العنوان", "Heading"), T("button", "نص رابط عرض الكل", "View-all text", ["عرض الكل", "View all"]), linkSetting(), productsSetting(7, { category: 1 }), ...BUY_SETTINGS],
    },
  };
}

/** Quick rows: each product on a price tag lying on its side, three across. */
export function quickRows(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="bq" dir="{{ shop.dir }}"><div class="bq__in">
<div class="bq__head">{%- if s.heading != blank -%}<h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.button != blank and s.link != blank -%}<a class="bq__all" href="{{ s.link }}" data-setting="button">{{ s.button }}${ARROW}</a>{%- endif -%}</div>
<ul class="bq__list">{%- for p in s.items -%}<li class="bq__row"${MO.item}><a class="bq__link" href="{{ p.url }}"><span class="bq__photo">${photo("110px")}</span><span class="bq__name">{{ p.title }}</span>${label("bq__price")}</a>${buy("bq__add", { bare: true, icon: PLUS })}</li>{%- endfor -%}</ul>
</div></section>
{%- endif -%}`,
    css: `${BASE_CSS}
.bq { box-sizing: border-box; background: var(--sf-brand); color: var(--sf-brand-ink); }
.bq * { box-sizing: border-box; }
.bq__in { max-inline-size: var(--sf-max-width); margin-inline: auto; padding: clamp(34px, 4.6vw, 76px) ${PAD}; }
.bq__head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px 24px; margin-block-end: clamp(18px, 2.2vw, 34px); }
.bq h2 { color: inherit; font-size: clamp(46px, 6.6vw, 106px); font-weight: 800; line-height: 1.05; }
.bq__all { display: inline-flex; align-items: center; gap: 10px; min-block-size: 54px; padding-inline: 22px; border-radius: var(--sf-radius); background: var(--sf-sun); color: var(--sf-ink); font-size: 18px; font-weight: 800; text-decoration: none; }
.bq__all:hover { background: var(--sf-paper); }
.bq__list { display: grid; gap: 8px; margin: 0; padding: 0; list-style: none; }
.bq__row { display: flex; align-items: center; gap: 8px; min-inline-size: 0; padding-block: 6px; padding-inline: 28px 12px; background: radial-gradient(circle at 15px 50%, var(--sf-brand) 5px, transparent 5.6px), #fff; color: var(--sf-ink); clip-path: polygon(16px 0, 100% 0, 100% 100%, 16px 100%, 0 calc(100% - 16px), 0 16px); }
[dir="rtl"] .bq__row { background: radial-gradient(circle at calc(100% - 15px) 50%, var(--sf-brand) 5px, transparent 5.6px), #fff; clip-path: polygon(0 0, calc(100% - 16px) 0, 100% 16px, 100% calc(100% - 16px), calc(100% - 16px) 100%, 0 100%); }
.bq__link { display: grid; flex: 1; grid-template-columns: 78px minmax(0, 1fr) auto; align-items: center; gap: 12px; min-inline-size: 0; text-decoration: none; }
.bq__photo { display: block; aspect-ratio: 1; }
.bq__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; transition: transform 0.3s ease; }
.bq__link:hover img { transform: scale(1.12); }
.bq__name { font-size: clamp(17px, 1.35vw, 20px); font-weight: 700; line-height: 1.3; }
${LABEL_CSS("bq__price", "clamp(34px, 2.7vw, 42px)")}
.bq__price { flex-direction: column; align-items: end; }
.bq__price small { font-size: 13px; }
${PLUS_CSS("bq__add")}
.bq__add { background: var(--sf-sun); color: var(--sf-ink); }
.bq a:focus-visible { outline-offset: -4px; }
${ARROW_CSS}
@media (min-width: 900px) { .bq__list { grid-template-columns: repeat(auto-fit, minmax(350px, 1fr)); gap: 12px; } .bq__link { grid-template-columns: 96px minmax(0, 1fr) auto; } }`,
    schema: {
      name: bi("صفوف الإضافة السريعة", "Quick-add rows"),
      settings: [T("heading", "العنوان", "Heading"), T("button", "نص رابط عرض الكل", "View-all text", ["كل المنتجات", "All products"]), linkSetting(), productsSetting(12), ...BUY_SETTINGS],
    },
  };
}

/** The kit newsletter printed on tag yellow. */
export function tagNewsletter(): KitSection {
  const base = newsletter();
  return {
    ...base,
    css: `${base.css}
.nl.nl--tone-shelf { background: var(--sf-sun); }
.nl .nl__copy { text-align: start; }
.nl .nl__title { font-size: clamp(52px, 8vw, 128px); font-weight: 800; line-height: 1.02; }
.nl.nl--tone-shelf .nl__line { color: var(--sf-ink); font-size: clamp(18px, 1.5vw, 22px); font-weight: 600; }
.nl .nl__inner { padding-block: clamp(34px, 4.6vw, 74px); }`,
  };
}

/** The kit header with the departments always in view on a yellow label strip. */
export function shelfHeader(): KitSection {
  const base = headerBand();
  return {
    ...base,
    css: `${base.css}
.hb .hb__cats { border-block-start: 6px solid var(--sf-brand); background: var(--sf-sun); color: var(--sf-ink); }
.hb .hb__row { gap: 0; padding-block: 0; }
.hb .hb__cat { min-block-size: 48px; border-radius: 0; background: none; font-size: 16px; font-weight: 800; }
.hb .hb__cat:first-child { margin-inline-start: -16px; }
.hb .hb__cat:hover { background: var(--sf-ink); color: var(--sf-paper); }
.hb .hb__name { color: var(--sf-brand); }`,
  };
}

/** The kit footer under a shelf edge. */
export function shelfFooter(): KitSection {
  const base = footerBand();
  return {
    ...base,
    css: `${base.css}
.fb.fb::before { content: ""; display: block; block-size: 34px; ${EDGE} }`,
  };
}
