/**
 * Khizana's own sections: an open wardrobe. The newest dresses hang from a
 * brass rail over the page's heading, categories are the wardrobe's
 * compartments, one outfit hangs in tags beside its mirror door (the
 * signature), bags hang on hooks over shoes on a shelf. The rail, the hanger
 * and the paper tag are drawn once here. Brass is mixed from the accent, so
 * it follows a seller's colours. No script. No React here.
 */
import {
  ARROW, ARROW_CSS, BASE_CSS, bi, buy, BUY_SETTINGS, categoriesSetting, CUTOUT, linkSetting, mix, MO, moWords, PAD, photo, photoSetting, picture, PLUS,
  productsSetting, RAIL, T, tr,
} from "../_flagship";
import type { KitSection } from "../kit/compose";
import { footerBand } from "../kit/sections/footer-band";
import { headerBand } from "../kit/sections/header-band";
import { newsletter } from "../kit/sections/newsletter";

/** Brass: the accent darkened with the ink. */
const BRASS = mix("var(--sf-sun)", 62, "var(--sf-ink)");
const WIRE = mix("var(--sf-sun)", 34, "var(--sf-ink)");
/** The rail (the device): a round brass bar. */
const bar = (angle = "180deg") =>
  `linear-gradient(${angle}, ${mix("var(--sf-sun)", 78, "var(--sf-ink)")}, ${mix("var(--sf-sun)", 72, "#fff")} 32%, ${BRASS} 62%, ${mix("var(--sf-sun)", 38, "var(--sf-ink)")})`;
/** How a hanging thing swings and settles. */
const SWING = "transition: transform 0.7s cubic-bezier(0.3, 1.6, 0.5, 1);";

/** A wire hanger; its hook closes over the rail. */
const HANGER = (cls: string) =>
  `<svg class="${cls}" viewBox="0 0 200 96" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M100 46V34c0-7 12-8 12-19a12 12 0 0 0-24-1"/><path d="M100 46C88 58 66 66 50 78M100 46c12 12 34 20 50 32"/></svg>`;

/** The amount large, the currency small beside it. */
const amount = (cls: string) =>
  `{%- assign n = p.price | money_without_currency -%}<span class="${cls}"><b>{{ n }}</b> <small>{{ p.price | money | remove: n | strip }}</small>{%- if p.on_sale -%} <s>{{ p.compare_at_price | money_without_currency }}</s>{%- endif -%}</span>`;
const AMOUNT_CSS = (cls: string, size: string) => `
.${cls} { display: inline-flex; flex-wrap: wrap; align-items: baseline; gap: 0 5px; line-height: 1; }
.${cls} b { font-family: var(--sf-font-heading); font-size: ${size}; font-weight: 600; line-height: 0.9; }
.${cls} small { font-size: 13px; font-weight: 700; }
.${cls} s { color: var(--sf-muted); font-size: 15px; }`;

/** The paper tag's punched hole with its brass ring; `behind` shows through it. */
const EYELET = (sel: string, behind: string, top = 10) =>
  `${sel}::before { content: ""; position: absolute; inset-block-start: ${top}px; inset-inline-start: calc(50% - 7px); inline-size: 14px; block-size: 14px; border: 3px solid ${BRASS}; border-radius: 50%; background: ${behind}; }`;

const ROUND = (cls: string) => `
.${cls} { display: grid; flex: none; place-items: center; inline-size: 48px; block-size: 48px; border-radius: 50%; background: var(--sf-ink); color: var(--sf-paper); transition: background 0.25s ease; }
.${cls}:hover { background: var(--sf-brand); color: var(--sf-brand-ink); }
.${cls}.is-sold { inline-size: auto; background: none; color: var(--sf-muted); font-size: 13px; font-weight: 700; }`;

const HEAD = (cls: string) => `<div class="${cls}__head">{%- if s.heading != blank -%}<h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.button != blank and s.link != blank -%}<a class="${cls}__all" href="{{ s.link }}" data-setting="button"><span>{{ s.button }}</span>${ARROW}</a>{%- endif -%}</div>`;
const HEAD_CSS = (cls: string) => `
.${cls}__head { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: 6px 28px; }
.${cls}__head h2 { max-inline-size: 9em; color: inherit; font-size: clamp(58px, 9vw, 148px); font-weight: 500; line-height: 0.86; }
.${cls}__all { display: inline-flex; align-items: center; gap: 12px; min-block-size: 48px; border-block-end: 1px solid currentColor; font-size: 17px; font-weight: 700; text-decoration: none; }
.${cls}__all .arrow { transition: translate 0.25s ease; }
.${cls}__all:hover .arrow { translate: 6px 0; }
[dir="rtl"] .${cls}__all:hover .arrow { translate: -6px 0; }
${ARROW_CSS}`;
const HEAD_SETTINGS = [T("heading", "العنوان", "Heading"), T("button", "نص رابط عرض الكل", "View-all text", ["كل القطع", "All pieces"]), linkSetting()];

/** The rail: the store's newest garments on hangers, and the heading as wide as the page under their hems. */
export function railHero(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}{%- assign long = s.heading | size -%}
<section class="kr{% if s.items.size == 0 %} kr--bare{% endif %}{% if long > 16 %} kr--long{% endif %}" dir="{{ shop.dir }}" aria-label="${tr("الرئيسية", "Hero")}">
{%- if s.items.size > 0 -%}<div class="kr__hang"><span class="kr__bar" aria-hidden="true"></span>
<ul class="kr__list">{%- for p in s.items limit: 5 -%}<li class="kr__item"><a class="kr__link" href="{{ p.url }}">${HANGER("kr__hanger")}<span class="kr__photo">${photo("(min-width: 900px) 24vw, 52vw", { eager: true })}</span><span class="kr__tag"><span class="kr__name">{{ p.title }}</span>${amount("kr__price")}</span></a></li>{%- endfor -%}</ul></div>{%- endif -%}
<div class="kr__copy">
<h1 data-setting="heading"${MO.head}>${moWords("s.heading")}</h1>
<div class="kr__foot">
{%- if s.line != blank -%}<p data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
{%- if s.button != blank and s.link != blank -%}<a class="kr__btn" href="{{ s.link }}" data-setting="button"><span>{{ s.button }}</span>${ARROW}</a>{%- endif -%}
</div></div>
</section>`,
    css: `${BASE_CSS}
.kr { position: relative; box-sizing: border-box; overflow: hidden; background: linear-gradient(100deg, transparent 14%, rgb(255 255 255 / 0.4) 17% 30%, transparent 32% 34%, rgb(255 255 255 / 0.4) 36% 50%, transparent 54%), var(--sf-shelf); color: var(--sf-ink); }
.kr *, .kr *::before { box-sizing: border-box; }
.kr__hang { position: relative; padding-block-start: 20px; }
.kr__bar { position: absolute; inset-inline: 0; inset-block-start: 24px; block-size: 11px; background: ${bar()}; box-shadow: 0 9px 10px -5px rgb(40 20 10 / 0.35); }
.kr__list { position: relative; ${RAIL} margin: 0; padding: 0 10px; list-style: none; scroll-padding-inline: 10px; }
.kr__list::-webkit-scrollbar { display: none; }
.kr__item { flex: 0 0 57%; scroll-snap-align: start; }
.kr__link { position: relative; display: block; inline-size: var(--w, 100%); margin-inline: auto; text-decoration: none; }
.kr__item:nth-child(5n + 2) { --w: 93%; }
.kr__item:nth-child(5n + 4) { --w: 90%; }
.kr__item:nth-child(5n) { --w: 97%; }
.kr__hanger { position: relative; display: block; inline-size: 50%; margin-inline: auto; transform-origin: 50% 12%; ${SWING} color: ${WIRE}; }
.kr__photo { display: block; aspect-ratio: 2 / 3; margin-block-start: -17%; transform-origin: 50% -6%; ${CUTOUT} ${SWING} }
.kr__photo img { inline-size: 100%; block-size: 100%; object-fit: cover; }
.kr__tag { position: absolute; z-index: 3; inset-block-end: 24%; inset-inline-end: 1%; display: grid; justify-items: center; padding: 28px 9px 8px; border-radius: 3px; background: var(--sf-sun); color: var(--sf-ink); box-shadow: 0 8px 16px -8px rgb(40 20 10 / 0.5); transform: rotate(5deg); }
${EYELET(".kr__tag", "var(--sf-shelf)", 9)}
.kr__name { position: absolute; overflow: hidden; inline-size: 1px; block-size: 1px; clip-path: inset(50%); }
${AMOUNT_CSS("kr__price", "clamp(24px, 2.5vw, 38px)")}
.kr__price { flex-direction: column; align-items: center; }
.kr__price small { font-size: 11px; }
.kr__price s { font-size: 13px; }
.kr__copy { position: relative; z-index: 3; padding: 0 ${PAD} clamp(24px, 2.6vw, 40px); }
.kr h1 { margin-block-start: -0.16em; color: var(--sf-brand); font-size: clamp(88px, 21.5vw, 350px); font-weight: 500; line-height: 0.84; text-align: center; }
.kr--long h1 { font-size: clamp(60px, 11vw, 176px); line-height: 0.9; }
.kr--bare .kr__copy { padding-block-start: clamp(60px, 10vw, 140px); }
.kr--bare h1 { margin-block-start: 0; }
.kr__foot { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 14px 30px; margin-block-start: clamp(12px, 1.6vw, 26px); }
.kr__foot p { font-size: clamp(17px, 1.45vw, 22px); line-height: 1.6; }
.kr__btn { display: inline-flex; align-items: center; justify-content: center; gap: 14px; min-block-size: 60px; padding-inline: 34px; background: var(--sf-ink); color: var(--sf-paper); font-size: 19px; font-weight: 700; text-decoration: none; transition: background 0.25s ease; }
.kr__btn:hover { background: var(--sf-brand); color: var(--sf-brand-ink); }
${ARROW_CSS}
@media (max-width: 599px) { .kr__foot { justify-content: center; text-align: center; } .kr__btn { inline-size: 100%; order: -1; } }
@media (min-width: 900px) {
  .kr__list { overflow: visible; justify-content: center; max-inline-size: 1680px; margin-inline: auto; padding-inline: 1.5vw; }
  .kr__item { flex: 0 1 20%; }
  .kr__tag { padding: 32px 14px 10px; }
}
@media (hover: hover) and (prefers-reduced-motion: no-preference) { .kr__link:hover :is(.kr__hanger, .kr__photo) { transform: rotate(2.6deg); } .kr__item:nth-child(2n) .kr__link:hover :is(.kr__hanger, .kr__photo) { transform: rotate(-2.6deg); } }`,
    schema: {
      name: bi("هيرو القضيب والشمّاعات", "Hero, garments on a rail"),
      settings: [
        T("heading", "العنوان", "Heading", ["جديدنا هنا", "New in"]),
        T("line", "الوصف", "Description", ["", ""], "textarea"),
        T("button", "نص الزر", "Button text", ["تسوّق الآن", "Shop now"]),
        linkSetting(),
        productsSetting(5, { label: ["القطع المعلّقة", "Pieces on the rail"] }),
      ],
    },
  };
}

/** The open wardrobe: up to six categories in its compartments (four hang, the rest stand), any others in its drawers. */
export function wardrobe(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.categories.size > 0 -%}
<section class="kw" dir="{{ shop.dir }}"><div class="kw__in">
{%- if s.heading != blank -%}<h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
<div class="kw__case">
<span class="kw__door" aria-hidden="true"></span><span class="kw__door kw__door--end" aria-hidden="true"></span>
<ul class="kw__cells kw__cells--{{ s.categories.size | at_most: 6 }}">{%- for c in s.categories limit: 6 -%}<li class="kw__cell{% if forloop.index > 4 %} kw__cell--shelf{% endif %}"${MO.item}><a href="{{ c.url }}">
{%- if forloop.index < 5 -%}<span class="kw__bar" aria-hidden="true"></span>${HANGER("kw__hanger")}{%- endif -%}
<span class="kw__photo">{%- if c.image -%}<img src="{{ c.image | image_url }}" alt="" loading="lazy" decoding="async" sizes="(min-width: 900px) 26vw, 48vw">{%- endif -%}</span><b>{{ c.title }}</b></a></li>{%- endfor -%}</ul>
<div class="kw__drawers">{%- for c in s.categories offset: 6 -%}<a class="kw__drawer" href="{{ c.url }}">{{ c.title }}</a>{%- endfor -%}
{%- if s.button != blank and s.link != blank -%}<a class="kw__drawer" href="{{ s.link }}" data-setting="button">{{ s.button }}</a>{%- endif -%}</div>
</div></div></section>
{%- endif -%}`,
    css: `${BASE_CSS}
.kw { --wood: ${mix("var(--sf-brand)", 84, "#000")}; box-sizing: border-box; overflow: hidden; background: var(--sf-brand); color: var(--sf-ink); }
.kw *, .kw *::before, .kw *::after { box-sizing: border-box; }
.kw__in { max-inline-size: var(--sf-max-width); margin-inline: auto; padding: clamp(44px, 5.4vw, 88px) clamp(12px, 4vw, 64px) clamp(44px, 5vw, 80px); }
.kw h2 { margin-block-end: clamp(20px, 2.6vw, 40px); color: var(--sf-brand-ink); font-size: clamp(58px, 9vw, 148px); font-weight: 500; line-height: 0.86; text-align: center; }
.kw__case { position: relative; padding: clamp(8px, 1vw, 16px); border-radius: 4px; background: var(--wood); box-shadow: 0 30px 50px -28px rgb(20 4 0 / 0.75); }
.kw__door { display: none; }
.kw__cells { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(8px, 1vw, 16px); margin: 0; padding: 0; list-style: none; }
.kw__cell:last-child:nth-child(odd) { grid-column: 1 / -1; }
.kw__cell a { position: relative; isolation: isolate; display: flex; flex-direction: column; overflow: hidden; block-size: 100%; min-block-size: 268px; padding-block-start: 14px; background: linear-gradient(rgb(60 20 10 / 0.3), transparent 34px), linear-gradient(90deg, rgb(60 20 10 / 0.14), transparent 24px calc(100% - 24px), rgb(60 20 10 / 0.14)), var(--sf-shelf); text-decoration: none; }
.kw__bar { position: absolute; inset-inline: 0; inset-block-start: 17px; block-size: 8px; background: ${bar()}; }
.kw__hanger { position: relative; display: block; flex: none; inline-size: clamp(76px, 8vw, 128px); margin-inline: auto; color: ${WIRE}; }
.kw__photo { position: relative; display: block; flex: 1; min-block-size: 0; margin-block-start: clamp(-40px, -2.4vw, -22px); transform-origin: 50% 0; ${CUTOUT} ${SWING} }
.kw__photo img { position: absolute; inset: 0; inline-size: 100%; block-size: 100%; object-fit: contain; object-position: 50% 0; }
.kw__cell a:hover .kw__photo { transform: rotate(-2deg); }
.kw__cell--shelf .kw__photo { margin: 8px 8% 0; }
.kw__cell--shelf .kw__photo img { object-position: 50% 100%; }
.kw__cell--shelf a:hover .kw__photo { transform: translateY(-6px); }
.kw__cell b { position: relative; flex: none; padding: 9px 12px 8px; border-block-start: 6px solid var(--wood); background: var(--sf-paper); font-family: var(--sf-font-heading); font-size: clamp(25px, 2.7vw, 42px); font-weight: 600; line-height: 1.05; text-align: center; transition: background 0.25s ease; }
.kw__cell a:hover b { background: var(--sf-sun); }
.kw__drawers { display: flex; flex-wrap: wrap; gap: clamp(8px, 1vw, 16px); margin-block-start: clamp(8px, 1vw, 16px); }
.kw__drawer { position: relative; display: grid; flex: 1 1 240px; place-items: center; min-block-size: clamp(74px, 7vw, 104px); padding-inline: 84px; background: linear-gradient(rgb(255 255 255 / 0.12), transparent 5px), var(--sf-brand); color: var(--sf-brand-ink); font-family: var(--sf-font-heading); font-size: clamp(26px, 2.8vw, 44px); font-weight: 500; line-height: 1.1; text-align: center; text-decoration: none; transition: background 0.25s ease; }
.kw__drawer::before, .kw__drawer::after { content: ""; position: absolute; inset-block-start: calc(50% - 11px); inline-size: 22px; block-size: 22px; border-radius: 50%; background: radial-gradient(circle at 36% 30%, ${mix("var(--sf-sun)", 60, "#fff")}, ${BRASS} 70%); box-shadow: 0 4px 6px rgb(20 4 0 / 0.5); }
.kw__drawer::before { inset-inline-start: 34px; }
.kw__drawer::after { inset-inline-end: 34px; }
.kw__drawer:hover { background: var(--sf-ink); color: var(--sf-paper); }
@media (min-width: 900px) {
  .kw__cells { grid-template-columns: repeat(4, minmax(0, 1fr)); grid-auto-rows: clamp(290px, 25vw, 370px); grid-auto-flow: dense; }
  .kw__cells--1 { grid-template-columns: minmax(0, 1fr); }
  .kw__cells--2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .kw__cells--3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .kw__cell { grid-row: span 2; }
  .kw__cell:last-child:nth-child(odd) { grid-column: auto; }
  .kw__cells--5 .kw__cell:nth-child(n + 4), .kw__cells--6 .kw__cell:nth-child(2n), .kw__cells--6 .kw__cell:nth-child(5) { grid-row: span 1; }
  .kw__cell a { min-block-size: 0; }
  .kw__cells--6 { grid-template-columns: minmax(0, 1.24fr) minmax(0, 1fr) minmax(0, 1.24fr) minmax(0, 1fr); }
  .kw__hanger { inline-size: 58%; max-inline-size: 190px; }
  .kw__cell .kw__photo { margin-block: -84px 17%; }
  .kw__cell .kw__photo img { object-fit: cover; }
  .kw__cells--1 .kw__cell .kw__photo img, .kw__cells--2 .kw__cell .kw__photo img, .kw__cells--5 .kw__cell:nth-child(n + 4) img, .kw__cells--6 .kw__cell:nth-child(2n) img, .kw__cells--6 .kw__cell:nth-child(5) img { object-fit: contain; }
  .kw__cells--5 .kw__cell:nth-child(n + 4) .kw__hanger, .kw__cells--6 .kw__cell:nth-child(2n) .kw__hanger { inline-size: 116px; }
  .kw__cells--5 .kw__cell:nth-child(n + 4) .kw__photo, .kw__cells--6 .kw__cell:nth-child(2n) .kw__photo { margin-block: -36px 4%; }
  .kw__cells .kw__cell.kw__cell--shelf .kw__photo { margin-block: 8px 0; }
}
@media (min-width: 1240px) {
  .kw__in { padding-inline: 128px; }
  .kw__door { position: absolute; inset-block: 0; inset-inline-end: 100%; display: block; inline-size: 104px; background: linear-gradient(90deg, rgb(255 255 255 / 0.1), transparent), ${mix("var(--sf-brand)", 66, "#000")}; clip-path: polygon(0 5%, 100% 0, 100% 100%, 0 95%); }
  [dir="rtl"] .kw__door, .kw__door--end { clip-path: polygon(0 0, 100% 5%, 100% 95%, 0 100%); }
  [dir="rtl"] .kw__door--end { clip-path: polygon(0 5%, 100% 0, 100% 100%, 0 95%); }
  .kw__door--end { inset-inline: 100% auto; }
  .kw__door::before { content: ""; position: absolute; inset: 9% 18px; border: 1px solid ${BRASS}; }
  .kw__door::after { content: ""; position: absolute; inset-block-start: 46%; inset-inline-start: 6px; inline-size: 7px; block-size: 86px; border-radius: 9px; background: ${bar("90deg")}; }
  .kw__door--end::after { inset-inline: auto 6px; }
}
@media (prefers-reduced-motion: reduce) { .kw__photo { transition: none; } .kw__cell a:hover .kw__photo { transform: none; } }`,
    schema: {
      name: bi("خزانة الأقسام", "Category wardrobe"),
      settings: [T("heading", "العنوان", "Heading"), T("button", "نص الدرج السفلي", "Bottom drawer text", ["كل القطع", "All pieces"]), linkSetting(), categoriesSetting(6)],
    },
  };
}

/** The newest pieces as tall photos in staggered columns. */
export function newPieces(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="kn" dir="{{ shop.dir }}"><div class="kn__in">${HEAD("kn")}
<ul class="kn__list{% if s.items.size > 1 %} kn__list--step{% endif %}">{%- for p in s.items -%}<li class="kn__card"${MO.item}><a class="kn__link" href="{{ p.url }}"><span class="kn__photo">${photo("(min-width: 900px) 24vw, 48vw")}</span><b>{{ p.title }}</b></a><span class="kn__foot">${amount("kn__price")}${buy("kn__add", { bare: true, icon: PLUS })}</span></li>{%- endfor -%}</ul>
</div></section>
{%- endif -%}`,
    css: `${BASE_CSS}
.kn { box-sizing: border-box; background: var(--sf-paper); color: var(--sf-ink); }
.kn * { box-sizing: border-box; }
.kn__in { max-inline-size: 1600px; margin-inline: auto; padding: clamp(48px, 6vw, 100px) ${PAD} clamp(48px, 5vw, 84px); }
${HEAD_CSS("kn")}
.kn__list { --step: 26px; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 26px 12px; margin: clamp(22px, 2.8vw, 44px) 0 0; padding: 0; list-style: none; }
.kn__list--step { padding-block-end: var(--step); }
.kn__card { min-inline-size: 0; }
.kn__card:nth-child(2n) { position: relative; inset-block-start: var(--step); }
.kn__link { display: block; text-decoration: none; }
.kn__photo { isolation: isolate; display: block; overflow: hidden; aspect-ratio: 5 / 6; background: var(--sf-shelf); }
.kn__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; ${CUTOUT} transition: transform 0.9s cubic-bezier(0.2, 0.7, 0.2, 1); }
.kn__link:hover img { transform: scale(1.06); }
.kn__link b { display: block; margin-block-start: 14px; font-family: var(--sf-font-heading); font-size: clamp(23px, 1.9vw, 30px); font-weight: 500; line-height: 1.1; }
.kn__foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-block-start: 6px; }
${AMOUNT_CSS("kn__price", "clamp(32px, 2.9vw, 46px)")}
.kn__price { color: var(--sf-brand); }
${ROUND("kn__add")}
@media (min-width: 900px) { .kn__list { --step: 72px; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 40px 22px; } }`,
    schema: { name: bi("القطع الجديدة", "New pieces"), settings: [...HEAD_SETTINGS, productsSetting(8, { offset: 5 }), ...BUY_SETTINGS] },
  };
}

/** The outfit (the signature): one look in the mirror door, and its pieces as tags on strings from the rail beside it. */
export function mirrorOutfit(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="ko" dir="{{ shop.dir }}"><div class="ko__in{% unless s.image %} ko__in--solo{% endunless %}">
{%- if s.image -%}<div class="ko__door"${MO.media}><span class="ko__glass">${picture("image", "ko__img", "(min-width: 900px) 46vw, 92vw", { alt: "image_alt" })}</span></div>{%- endif -%}
<div class="ko__side">${HEAD("ko")}
<div class="ko__hang"><span class="ko__bar" aria-hidden="true"></span>
<ul class="ko__list" data-sf-rail>{%- for p in s.items limit: 4 -%}<li class="ko__item"${MO.item}><div class="ko__tag"><a class="ko__link" href="{{ p.url }}"><span class="ko__photo">${photo("(min-width: 900px) 14vw, 60vw")}</span><b>{{ p.title }}</b></a><span class="ko__foot">${amount("ko__price")}${buy("ko__add", { bare: true, icon: PLUS })}</span></div></li>{%- endfor -%}</ul></div>
</div></div></section>
{%- endif -%}`,
    css: `${BASE_CSS}
.ko { box-sizing: border-box; overflow: hidden; background: var(--sf-ink); color: var(--sf-paper); }
.ko *, .ko *::before, .ko *::after { box-sizing: border-box; }
.ko__in { display: grid; }
.ko__door { position: relative; padding: 14px; background: ${bar("115deg")}; }
.ko__glass { position: relative; display: block; overflow: hidden; block-size: 100%; }
.ko__glass::after { content: ""; position: absolute; inset: 0; background: linear-gradient(112deg, transparent 30%, rgb(255 255 255 / 0.2) 30.3% 41%, transparent 41.3% 45%, rgb(255 255 255 / 0.13) 45.3% 49%, transparent 49.3%); pointer-events: none; }
.ko__img { inline-size: 100%; block-size: 100%; min-block-size: 440px; object-fit: cover; }
.ko__side { min-inline-size: 0; padding-block: clamp(36px, 5vw, 84px) clamp(40px, 5vw, 80px); }
${HEAD_CSS("ko")}
.ko__head { padding-inline: ${PAD}; }
.ko__head h2 { color: var(--sf-sun); }
.ko__hang { position: relative; margin-block-start: clamp(24px, 3vw, 48px); }
.ko__bar { position: absolute; inset-inline: 0; inset-block-start: 0; block-size: 11px; background: ${bar()}; }
.ko__list { ${RAIL} gap: 14px; margin: 0; padding: 0 ${PAD} 10px; list-style: none; scroll-padding-inline: ${PAD}; }
.ko__list::-webkit-scrollbar { display: none; }
.ko__item { --string: 46px; position: relative; flex: 0 0 62%; padding-block-start: var(--string); scroll-snap-align: start; }
.ko__item:nth-child(2n) { --string: 82px; }
.ko__item::before { content: ""; position: absolute; inset-block-start: 4px; inset-inline-start: 50%; inline-size: 2px; block-size: calc(var(--string) + 10px); background: var(--sf-sun); }
.ko__tag { position: relative; display: flex; flex-direction: column; padding: 36px 14px 14px; border-radius: 5px; background: #fff; color: var(--sf-ink); transform-origin: 50% 0; ${SWING} }
${EYELET(".ko__tag", "var(--sf-ink)", 11)}
.ko__link { display: grid; flex: 1; align-content: start; text-decoration: none; }
.ko__photo { display: block; overflow: hidden; aspect-ratio: 3 / 4; }
.ko__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; scale: 1.14; }
.ko__link b { margin-block-start: 12px; font-family: var(--sf-font-heading); font-size: clamp(23px, 1.8vw, 28px); font-weight: 500; line-height: 1.1; }
.ko__foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-block-start: 8px; }
${AMOUNT_CSS("ko__price", "clamp(32px, 2.5vw, 40px)")}
.ko__price { color: var(--sf-brand); }
${ROUND("ko__add")}
@media (hover: hover) { .ko__item:hover .ko__tag { transform: rotate(1.6deg); } .ko__item:nth-child(2n):hover .ko__tag { transform: rotate(-1.6deg); } }
@media (min-width: 900px) {
  .ko__in { grid-template-columns: minmax(0, 0.7fr) minmax(0, 1.3fr); }
  .ko__in--solo { grid-template-columns: minmax(0, 1fr); }
  .ko__img { position: absolute; inset: 0; min-block-size: 0; }
  .ko__door { min-block-size: 860px; }
  .ko__side { display: flex; flex-direction: column; justify-content: center; }
  .ko__item { flex: 1 1 0; min-inline-size: 176px; max-inline-size: 300px; }
}
@media (prefers-reduced-motion: reduce) { .ko__tag { transition: none; } .ko__item:hover .ko__tag { transform: none; } }`,
    schema: {
      name: bi("الإطلالة والمرآة", "The outfit and the mirror"),
      settings: [
        ...HEAD_SETTINGS,
        photoSetting("image", "صورة الإطلالة (طولية)", "Outfit photo (tall)"),
        T("image_alt", "وصف الصورة", "Photo description"),
        productsSetting(4, { source: "featured", label: ["قطع الإطلالة", "The outfit's pieces"] }),
        ...BUY_SETTINGS,
      ],
    },
  };
}

/** One butter wall: the first list hangs from S-hooks on the rail, the second stands on the shelf under it. */
export function hookWall(): KitSection {
  const cell = (mark: string) =>
    `<li class="kb__item"${MO.item}><a class="kb__link" href="{{ p.url }}">${mark}<span class="kb__photo">${photo("(min-width: 900px) 24vw, 56vw")}</span></a><span class="kb__label"><a class="kb__name" href="{{ p.url }}">{{ p.title }}</a><span class="kb__foot">${amount("kb__price")}${buy("kb__add", { bare: true, icon: PLUS })}</span></span></li>`;
  const hook = `<svg class="kb__hook" viewBox="0 0 30 64" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" aria-hidden="true"><path d="M5 15a10 10 0 0 1 20 0c0 12-19 18-19 33a9.500 9.500 0 0 0 19 2"/></svg>`;
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- assign all = s.items.size | plus: s.shelf.size -%}{%- if all > 0 -%}
<section class="kb" dir="{{ shop.dir }}"><div class="kb__in">${HEAD("kb")}</div>
{%- if s.items.size > 0 -%}<div class="kb__row kb__row--hang"><span class="kb__bar" aria-hidden="true"></span><ul class="kb__list">{%- for p in s.items limit: 4 -%}${cell(hook)}{%- endfor -%}</ul></div>{%- endif -%}
{%- if s.shelf.size > 0 -%}<div class="kb__row kb__row--shelf"><ul class="kb__list">{%- for p in s.shelf limit: 4 -%}${cell("")}{%- endfor -%}</ul></div>{%- endif -%}
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.kb { box-sizing: border-box; overflow: hidden; background: var(--sf-sun); color: var(--sf-ink); }
.kb * { box-sizing: border-box; }
.kb__in { max-inline-size: 1600px; margin-inline: auto; padding: clamp(48px, 5.6vw, 92px) ${PAD} clamp(22px, 2.6vw, 40px); }
${HEAD_CSS("kb")}
.kb__row { position: relative; }
.kb__bar { position: absolute; inset-inline: 0; inset-block-start: 5px; block-size: 11px; background: var(--sf-brand); }
.kb__list { position: relative; ${RAIL} max-inline-size: 1600px; margin: 0 auto; padding: 0 ${PAD}; list-style: none; scroll-padding-inline: ${PAD}; }
.kb__list::-webkit-scrollbar { display: none; }
.kb__item { isolation: isolate; display: flex; flex: 0 0 60%; flex-direction: column; scroll-snap-align: start; background: var(--sf-sun); }
.kb__row--hang .kb__item { background: linear-gradient(var(--sf-sun), var(--sf-sun)) 0 16px / 100% calc(100% - 16px) no-repeat; }
.kb__link { display: block; padding-inline: 7%; text-decoration: none; }
.kb__hook { position: relative; z-index: 2; display: block; inline-size: 26px; margin-inline: auto; color: var(--sf-ink); }
.kb__photo { display: block; aspect-ratio: 1; transform-origin: 50% 0; ${CUTOUT} ${SWING} }
.kb__row--hang .kb__photo { margin-block-start: max(-7% - 13px, -37px); }
.kb__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; }
.kb__row--hang .kb__link:hover .kb__photo { transform: rotate(-3deg); }
.kb__label { display: flex; flex: 1; flex-direction: column; justify-content: space-between; gap: 6px; padding: 16px 14px 18px; }
.kb__name { display: flex; align-items: center; min-block-size: 44px; font-family: var(--sf-font-heading); font-size: clamp(24px, 2.1vw, 33px); font-weight: 500; line-height: 1.1; text-decoration: none; }
.kb__foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
${AMOUNT_CSS("kb__price", "clamp(38px, 3.8vw, 60px)")}
.kb__price { color: var(--sf-brand); }
.kb__price small, .kb__price s { color: var(--sf-ink); }
${ROUND("kb__add")}
.kb__add.is-sold { color: var(--sf-ink); }
.kb__row--shelf, .kb__row--shelf .kb__item { background: color-mix(in srgb, var(--sf-sun) 14%, #fff); }
.kb__row--shelf { margin-block-start: clamp(10px, 2vw, 30px); padding-block-start: clamp(10px, 1.4vw, 22px); }
.kb__row--shelf .kb__link { padding: 0 6%; }
.kb__row--shelf .kb__photo { margin-block-end: -9%; }
.kb__row--shelf .kb__label { border-block-start: 13px solid var(--sf-brand); border-image: linear-gradient(var(--sf-brand), var(--sf-brand)) 1 / 13px 0 0 / 0 100vw; padding-block: 18px 30px; }
@media (min-width: 900px) { .kb__item { flex: 1 1 0; min-inline-size: 0; max-inline-size: 420px; } .kb__label { padding-inline: 26px; } .kb__row--shelf .kb__link { padding-inline: 15%; } }
@media (prefers-reduced-motion: reduce) { .kb__photo { transition: none; } .kb__row--hang .kb__link:hover .kb__photo { transform: none; } }`,
    schema: {
      name: bi("منتجات معلّقة ورفّ تحتها", "Hooks over a shelf"),
      settings: [
        ...HEAD_SETTINGS,
        productsSetting(4, { category: 5, label: ["المنتجات المعلّقة", "Products on the hooks"] }),
        productsSetting(4, { id: "shelf", category: 6, label: ["منتجات الرفّ", "Products on the shelf"] }),
        ...BUY_SETTINGS,
      ],
    },
  };
}

/** Two tall photos like open pages, and four pieces of one category between them. */
export function fabricPages(): KitSection {
  const page = (n: number) =>
    `{%- if s.image_${n} -%}<div class="kl__page"${MO.media}>${picture(`image_${n}`, "kl__img", "(min-width: 900px) 30vw, 100vw", { alt: `image_${n}_alt` })}</div>{%- endif -%}`;
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="kl" dir="{{ shop.dir }}">
${page(1)}<div class="kl__mid">${HEAD("kl")}
<ul class="kl__list">{%- for p in s.items limit: 4 -%}<li class="kl__item"${MO.item}><a class="kl__link" href="{{ p.url }}"><span class="kl__photo">${photo("(min-width: 900px) 20vw, 50vw")}</span><b>{{ p.title }}</b>${amount("kl__price")}</a>${buy("kl__buy")}</li>{%- endfor -%}</ul></div>
${page(2)}</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.kl { box-sizing: border-box; display: flex; flex-direction: column; background: #fff; color: var(--sf-ink); }
.kl * { box-sizing: border-box; }
.kl__page { position: relative; overflow: hidden; aspect-ratio: 1; }
.kl__img { inline-size: 100%; block-size: 100%; object-fit: cover; }
.kl__mid { min-inline-size: 0; }
${HEAD_CSS("kl")}
.kl__head { flex-direction: column; align-items: center; justify-content: center; padding: clamp(36px, 4vw, 66px) 18px clamp(18px, 2vw, 30px); text-align: center; }
.kl__head h2 { color: var(--sf-brand); font-size: clamp(58px, 7.4vw, 124px); }
.kl__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1px; margin: 0; padding: 1px 0; background: var(--sf-shelf); list-style: none; }
.kl__item { display: flex; flex-direction: column; padding: 16px 14px; background: #fff; text-align: center; }
.kl__item:last-child:nth-child(odd) { grid-column: 1 / -1; }
.kl__link { display: grid; flex: 1; align-content: start; justify-items: center; text-decoration: none; }
.kl__photo { display: block; inline-size: min(100%, 320px); aspect-ratio: 1; }
.kl__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; transition: transform 0.6s ease; }
.kl__link:hover img { transform: scale(1.05); }
.kl__link b { margin-block: 12px 8px; font-family: var(--sf-font-heading); font-size: clamp(23px, 1.9vw, 29px); font-weight: 500; line-height: 1.1; }
${AMOUNT_CSS("kl__price", "clamp(32px, 2.6vw, 42px)")}
.kl__price { justify-content: center; color: var(--sf-brand); }
.kl__buy { display: grid; place-items: center; min-block-size: 48px; margin-block-start: 12px; padding-inline: 10px; border: 1px solid var(--sf-ink); font-size: 15px; font-weight: 700; text-decoration: none; transition: background 0.25s ease; }
.kl__buy:hover { background: var(--sf-ink); color: var(--sf-paper); }
.kl__buy.is-sold { border-color: transparent; color: var(--sf-muted); }
@media (min-width: 900px) {
  .kl { flex-direction: row; }
  .kl__page { flex: 1 1 0; aspect-ratio: auto; }
  .kl__mid { flex: 1.5 1 0; }
  .kl__img { position: absolute; inset: 0; }
}`,
    schema: {
      name: bi("صورتان وأربع قطع", "Two photos and four pieces"),
      settings: [
        ...HEAD_SETTINGS,
        photoSetting("image_1", "الصورة الأولى (طولية)", "First photo (tall)"),
        T("image_1_alt", "وصف الصورة الأولى", "First photo's description"),
        photoSetting("image_2", "الصورة الثانية (طولية)", "Second photo (tall)"),
        T("image_2_alt", "وصف الصورة الثانية", "Second photo's description"),
        productsSetting(4, { category: 3 }),
        ...BUY_SETTINGS,
      ],
    },
  };
}

/** The kit newsletter as a large garment tag lying on the photo. */
export function tagNewsletter(): KitSection {
  const base = newsletter();
  return {
    ...base,
    css: `${base.css}
.nl.nl--tone-page { overflow: hidden; background: var(--sf-brand); }
.nl.nl--banner .nl__inner { position: relative; display: grid; place-items: center; max-inline-size: none; min-block-size: clamp(560px, 50vw, 760px); padding: clamp(70px, 7vw, 110px) 18px clamp(40px, 5vw, 80px); }
.nl.nl--banner .nl__media { position: absolute; inset: 0; aspect-ratio: auto; border-radius: 0; }
.nl.nl--banner .nl__card { position: relative; align-items: stretch; gap: 18px; inline-size: min(100%, 50rem); margin: 0; padding: clamp(68px, 6vw, 92px) clamp(20px, 4.4vw, 68px) clamp(26px, 3.6vw, 52px); border-radius: 8px; box-shadow: 0 34px 60px -26px rgb(40 4 8 / 0.7); }
.nl.nl--banner .nl__card::before { content: ""; position: absolute; inset-block-start: 22px; inset-inline-start: calc(50% - 15px); inline-size: 30px; block-size: 30px; border: 6px solid ${BRASS}; border-radius: 50%; background: ${mix("var(--sf-brand)", 80, "#000")}; }
.nl.nl--banner .nl__card::after { content: ""; position: absolute; inset-block-end: calc(100% - 37px); inset-inline-start: 50%; inline-size: 2px; block-size: 260px; background: var(--sf-sun); }
.nl.nl--banner .nl__title { color: var(--sf-brand); font-size: clamp(54px, 7vw, 108px); font-weight: 500; line-height: 0.9; }
.nl.nl--banner .nl__line { color: var(--sf-ink); font-size: clamp(17px, 1.4vw, 20px); }
.nl .nl__form { inline-size: 100%; margin: 0; }
.nl .nl__form button[type="submit"] { inline-size: 100%; min-block-size: 56px; font-size: 18px; }`,
  };
}

/** The kit header on the wall's colour, the store's name in the heading's letters. */
export function railHeader(): KitSection {
  const base = headerBand();
  return {
    ...base,
    css: `${base.css}
.hb .hb__note { background: var(--sf-ink); color: var(--sf-paper); font-weight: 400; }
.hb .hb__name { color: var(--sf-ink); font-size: clamp(38px, 3.8vw, 58px); font-weight: 600; line-height: 1.1; }
.hb .hb__link { border-radius: 0; font-weight: 400; padding-inline: 12px; }
.hb .hb__link:hover { background: none; text-decoration: underline; text-underline-offset: 0.5em; }
.hb .hb__cart { background: var(--sf-brand); color: var(--sf-brand-ink); }
.hb .hb__mcat { font-size: 27px; font-weight: 500; }`,
  };
}

/** The kit footer under the rail, the store's name in butter. */
export function railFooter(): KitSection {
  const base = footerBand();
  return {
    ...base,
    css: `${base.css}
.fb.fb::before { content: ""; display: block; block-size: 13px; background: ${bar()}; }
.fb .fb__name { font-size: clamp(44px, 4vw, 62px); font-weight: 600; line-height: 1.1; }
.fb .fb__h { color: var(--sf-sun); font-size: 27px; font-weight: 500; }
.fb .fb__big { margin-block: clamp(10px, 2vw, 30px); color: var(--sf-sun); font-size: clamp(110px, 29vw, 480px); font-weight: 500; line-height: 0.95; }`,
  };
}
