/**
 * Farfasha's own sections: a floor full of building bricks. The heading is a
 * tower, categories and products are one wall of bricks (the signature), a
 * train pulls toys on brick wagons, plush toys are a stack of plates beside a
 * dinosaur, best sellers are jigsaw pieces and colours are crayons. Bricks are
 * drawn with gradients in the section's own colours. Every list is the store's
 * own; an empty one draws nothing. Logical CSS, no script. No React here.
 */
import {
  ARROW, ARROW_CSS, BASE_CSS, bi, buy, BUY_SETTINGS, categoriesSetting, CUTOUT, GUTTER, linkSetting, mix, MO, moWords, PAD, photo, photoSetting, picture, PLUS,
  productsSetting, RAIL, T, tr,
} from "../_flagship";
import type { KitSection } from "../kit/compose";
import { footerBand } from "../kit/sections/footer-band";
import { headerBand } from "../kit/sections/header-band";
import { newsletter } from "../kit/sections/newsletter";

const INK = "var(--sf-ink)";
const PAPER = "var(--sf-paper)";
const SUN = "var(--sf-sun)";
const BRAND = "var(--sf-brand)";

/** The brick colours no token holds: light enough for ink text. */
const BRICKS = [
  ["brick_1", "لون المكعب الأول", "Brick colour 1", "#ff6a4d"],
  ["brick_2", "لون المكعب الثاني", "Brick colour 2", "#52b9ff"],
  ["brick_3", "لون المكعب الثالث", "Brick colour 3", "#45cc72"],
] as const;
const BRICK_SETTINGS = BRICKS.map(([id, ar, en, value]) => ({ id, type: "color", label: bi(ar, en), default: value }));
const BRICK_VARS = `style="${BRICKS.map(([id], i) => `--c${i + 1}: {{ s.${id} }}`).join("; ")}"`;

/**
 * The top of a brick seen a little from above: whole studs only (`round`)
 * standing on a lit deck. `--b` is the brick's colour, `--u` the studs' step.
 */
const STUDS = `block-size: calc(var(--u) * 0.5); background:
  radial-gradient(ellipse 27% 15% at 50% 25%, ${mix("var(--b)", 74, "#fff")} 92%, transparent) 0 0 / var(--u) 100% round no-repeat,
  radial-gradient(ellipse 34% 21% at 50% 26%, ${mix("var(--b)", 56, "#fff")} 95%, transparent) 0 0 / var(--u) 100% round no-repeat,
  linear-gradient(90deg, transparent 16%, ${mix("var(--b)", 78, "#fff")} 16% 26%, var(--b) 44%, ${mix("var(--b)", 74, "#000")} 84%, transparent 84%) 0 42% / var(--u) 38% round no-repeat,
  radial-gradient(ellipse 34% 21% at 50% 64%, ${mix("var(--b)", 80, "#000")} 95%, transparent) 0 0 / var(--u) 100% round no-repeat,
  linear-gradient(transparent 46%, ${mix("var(--b)", 72, "#fff")} 46%, ${mix("var(--b)", 86, "#fff")}) no-repeat;`;
/** The brick's front: a bright upper rim, a thick dark foot, lit and shaded ends. */
const FACE = (foot: number) =>
  `background: linear-gradient(${mix("var(--b)", 60, "#fff")} 3px, transparent 0), linear-gradient(transparent calc(100% - ${foot}px), ${mix("var(--b)", 70, "#000")} 0), linear-gradient(${mix("var(--b)", 92, "#fff")}, var(--b) 60%); box-shadow: inset 4px 0 rgb(255 255 255 / 0.22), inset -4px 0 rgb(0 0 0 / 0.12); border-radius: 0 0 10px 10px;`;
/** A brick: its front plus the studs above it, which need `--u` / 2 of room. */
const BRICK = (sel: string, foot: number) => `
${sel} { position: relative; ${FACE(foot)} }
${sel}::before { content: ""; position: absolute; inset-inline: 0; inset-block-end: calc(100% - 1px); ${STUDS} }`;

/** Studs seen from straight above: the big plate things are built on. */
const PLATE = (color: string, size = 64, shade = 84) =>
  `radial-gradient(circle at 50% 46%, ${mix(color, 90, "#fff")} 26%, transparent 27%) 50% 0 / ${size}px ${size}px, radial-gradient(circle at 50% 54%, ${mix(color, shade, "#000")} 30%, transparent 32%) 50% 0 / ${size}px ${size}px, ${color}`;

/** Buttons are bricks: a thick lower side that gives way when pressed. */
const KEY_CSS = (cls: string, bg = BRAND, ink = "var(--sf-brand-ink)", edge = 7) => `
.${cls} { --b: ${bg}; margin-block-end: ${edge}px; border-radius: 12px; background: linear-gradient(${mix("var(--b)", 70, "#fff")} 3px, transparent 0), var(--b); box-shadow: 0 ${edge}px ${mix("var(--b)", 62, "#000")}; color: ${ink}; transition: transform 0.12s ease, box-shadow 0.12s ease; }
.${cls}:hover { transform: translateY(${Math.round(edge / 2)}px); box-shadow: 0 ${edge - Math.round(edge / 2)}px ${mix("var(--b)", 62, "#000")}; }
.${cls}:active { transform: translateY(${edge}px); box-shadow: none; }`;
const BTN_CSS = (cls: string, bg?: string, ink?: string) => `${KEY_CSS(cls, bg, ink)}
.${cls} { display: inline-flex; align-items: center; justify-content: center; gap: 12px; min-block-size: 56px; padding-inline: 26px; font-size: 19px; font-weight: 700; text-decoration: none; white-space: nowrap; }`;
const PLUS_CSS = (cls: string, bg?: string, ink?: string) => `${KEY_CSS(cls, bg, ink, 6)}
.${cls} { display: grid; flex: none; place-items: center; inline-size: 50px; block-size: 46px; }
.${cls} svg { stroke-width: 3.4; }
.${cls}.is-sold { inline-size: auto; background: none; box-shadow: none; color: inherit; font-size: 14px; font-weight: 700; transform: none; }`;

/** A price: the amount large, the currency small beside it. */
const amount = (cls: string) =>
  `{%- assign n = p.price | money_without_currency -%}<span class="${cls}"><b>{{ n }}</b> <small>{{ p.price | money | remove: n | strip }}</small>{%- if p.on_sale -%} <s>{{ p.compare_at_price | money_without_currency }}</s>{%- endif -%}</span>`;
const AMOUNT_CSS = (cls: string, size: string) => `
.${cls} { display: inline-flex; flex-wrap: wrap; align-items: baseline; gap: 0 5px; line-height: 1; }
.${cls} b { font-family: var(--sf-font-heading); font-size: ${size}; font-weight: 900; line-height: 1.05; }
.${cls} small { font-size: 14px; font-weight: 700; }
.${cls} s { font-size: 16px; font-weight: 600; }`;

/** A light tint of the brand, the fifth brick colour. */
const LILAC = mix(BRAND, 45, "#fff");

/** What a toy does under the pointer: a small jump. */
const HOP = "transition: transform 0.4s cubic-bezier(0.3, 1.6, 0.5, 1);";
const CALM = (sel: string) => `@media (prefers-reduced-motion: reduce) { ${sel} { transition: none; } }`;

const HEADING = `{%- if s.heading != blank -%}<h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}`;
const MORE = (cls: string) => `{%- if s.button != blank and s.link != blank -%}<a class="${cls}" href="{{ s.link }}" data-setting="button">{{ s.button }}${ARROW}</a>{%- endif -%}`;
const HEAD_SETTINGS = [T("heading", "العنوان", "Heading"), T("button", "نص رابط عرض الكل", "View-all text", ["عرض الكل", "View all"]), linkSetting()];

/** The heading is a tower, a brick per word (or per few words), beside a pile of toys on a green plate; a rocket takes off with scroll. */
export function towerHero(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
<section class="fh" dir="{{ shop.dir }}" data-sf-scroll="track" ${BRICK_VARS} aria-label="${tr("الرئيسية", "Hero")}">
{%- assign words = s.heading | split: " " -%}{%- assign per = words.size | plus: 2 | divided_by: 3 | floor -%}
<div class="fh__in">
<h1 class="{% if per > 1 %}is-long{% endif %}" data-setting="heading"${MO.head}>{%- for row in (0..2) -%}{%- assign from = row | times: per -%}{%- if from < words.size -%}<span class="fh__brick"><span>{%- for w in words limit: per offset: from -%}{{ w }}{% unless forloop.last %} {% endunless %}{%- endfor -%}</span></span> {% endif -%}{%- endfor -%}</h1>
{%- if s.image -%}<div class="fh__pile">${picture("image", "fh__img", "(min-width: 900px) 52vw, 96vw", { eager: true, alt: "image_alt" })}</div>{%- endif -%}
{%- if s.rocket -%}<span class="fh__rocket" aria-hidden="true"><span dir="ltr"><img src="{{ s.rocket | image_url }}" alt="" loading="eager" decoding="async" sizes="(min-width: 900px) 17vw, 34vw"></span></span>{%- endif -%}
</div>
<div class="fh__base"><div class="fh__foot">
{%- if s.line != blank -%}<p data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
{%- if s.button != blank and s.link != blank -%}<a class="fh__btn" href="{{ s.link }}" data-setting="button">{{ s.button }}${ARROW}</a>{%- endif -%}
</div></div></section>`,
    css: `${BASE_CSS}
.fh { --u: clamp(40px, 5vw, 78px); position: relative; isolation: isolate; box-sizing: border-box; overflow: hidden; background: radial-gradient(circle at 50% 40%, ${mix(SUN, 70, "#fff")}, transparent 62%), ${SUN}; color: ${INK}; }
.fh *, .fh *::before, .fh *::after { box-sizing: border-box; }
.fh__in { position: relative; max-inline-size: 1640px; margin-inline: auto; }
.fh h1 { position: relative; z-index: 1; display: flex; flex-direction: column; align-items: start; font-weight: 900; line-height: 1; }
.fh__brick { display: block; padding: 0.2em 0.42em 0.3em; color: ${INK}; white-space: nowrap; }
.fh__brick > span { display: block; line-height: 1.12; }
${BRICK(".fh__brick", 14)}
.fh__brick:nth-child(1) { --b: var(--c1); z-index: 3; }
.fh__brick:nth-child(2) { --b: ${BRAND}; z-index: 2; color: var(--sf-brand-ink); }
.fh__brick:nth-child(3) { --b: var(--c2); z-index: 1; }
.fh__pile { position: relative; z-index: 4; filter: drop-shadow(0 14px 10px rgb(60 30 0 / 0.3)); }
.fh__img { inline-size: 100%; block-size: auto; }
.fh__rocket { position: absolute; z-index: 0; transform: translate(calc((var(--sf-progress, 0.5) - 0.5) * 420px), calc((var(--sf-progress, 0.5) - 0.5) * -320px)); }
.fh__rocket > span { position: relative; display: block; }
.fh__rocket img { inline-size: 100%; }
.fh__rocket > span::before { content: ""; position: absolute; z-index: -1; inset-block-end: -12%; inset-inline-start: -12%; inline-size: 24%; aspect-ratio: 1; border-radius: 50%; background: #fff; box-shadow: -30px 24px 0 6px #fff, -66px 58px 0 0 #fff, -92px 90px 0 -8px #fff; }
.fh__base { --b: var(--c3); margin-block-start: calc(var(--u) * 0.5); padding: 16px ${PAD} 30px; }
${BRICK(".fh__base", 14)}
.fh__base { z-index: 2; border-radius: 0; box-shadow: none; }
.fh__foot { display: flex; align-items: center; justify-content: space-between; gap: 14px 36px; max-inline-size: 1512px; margin-inline: auto; }
.fh__foot p { font-size: clamp(19px, 1.8vw, 27px); font-weight: 700; line-height: 1.4; }
${BTN_CSS("fh__btn")}
.fh__btn { min-block-size: 66px; padding-inline: 38px; font-size: 23px; }
${ARROW_CSS}
@media (max-width: 899px) {
  .fh__in { display: flex; flex-direction: column-reverse; align-items: center; padding: 10px 12px 0; }
  .fh h1 { font-size: clamp(50px, 15.4vw, 118px); }
  .fh[dir="ltr"] h1 { font-size: clamp(54px, 17vw, 128px); }
  .fh h1.is-long, .fh[dir="ltr"] h1.is-long { max-inline-size: 100%; font-size: clamp(24px, 7.4vw, 66px); }
  .fh h1.is-long .fh__brick { max-inline-size: 100%; margin-inline-start: 0; white-space: normal; }
  .fh__brick:nth-child(1) { margin-inline-start: calc(var(--u) * 1.5); }
  .fh__brick:nth-child(3) { margin-inline-start: calc(var(--u) * 0.7); }
  .fh__pile { inline-size: min(90%, 600px); margin-block: clamp(34px, 10vw, 90px) 0; margin-block-end: calc(var(--u) * 0.04); }
  .fh__rocket { inline-size: 36%; inset-block-start: 6px; inset-inline-end: 2%; }
  .fh__foot p { display: none; }
  .fh__btn { inline-size: 100%; }
  .fh__base { padding-block: 12px 24px; }
}
@media (min-width: 900px) {
  .fh__in { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: end; padding: clamp(56px, 5.4vw, 100px) ${PAD} 0; }
  .fh h1 { font-size: clamp(78px, 8.7vw, 154px); }
  .fh h1.is-long, .fh[dir="ltr"] h1.is-long { max-inline-size: 53vw; font-size: clamp(38px, 4.5vw, 80px); }
  .fh h1.is-long .fh__brick { max-inline-size: 100%; white-space: normal; }
  .fh h1:only-child { grid-column: 1 / -1; }
  .fh__brick:nth-child(1) { margin-inline-start: var(--u); }
  .fh__brick:nth-child(3) { margin-inline-start: calc(var(--u) * 0.5); }
  .fh__pile { justify-self: end; inline-size: min(45vw, 760px); margin-inline: -8vw -3vw; margin-block-end: calc(var(--u) * -0.22); }
  .fh[dir="ltr"] .fh__pile { inline-size: min(50vw, 840px); }
  .fh__rocket { inline-size: 19%; inset-block-start: 4%; inset-inline-end: 26%; }
}
@media (prefers-reduced-motion: reduce) { .fh__rocket { transform: none; } }`,
    schema: {
      name: bi("هيرو برج المكعبات", "Hero, brick tower"),
      settings: [
        T("heading", "العنوان (كل كلمة مكعب)", "Heading (each word is a brick)", ["ألعاب فوق ألعاب", "Toys upon toys"]),
        T("line", "الوصف", "Description", ["", ""], "textarea"),
        T("button", "نص الزر", "Button text", ["تسوّق الآن", "Shop now"]),
        linkSetting(),
        photoSetting("image", "صورة المنتجات (بخلفية شفافة)", "Products photo (transparent background)"),
        T("image_alt", "وصف الصورة", "Photo description"),
        photoSetting("rocket", "صورة تطير مع التمرير (بخلفية شفافة)", "Photo that flies with scroll (transparent background)"),
        ...BRICK_SETTINGS,
      ],
    },
  };
}

/** The brick wall (the signature): categories are name bricks, products are photo bricks, laid in rows whose joints never line up. */
export function blockWall(): KitSection {
  const product = (at: string, size: string, cls = "") =>
    `{%- assign p = s.items[${at}] -%}{%- if p -%}<article class="fw__brick${cls}"${MO.item}><a class="fw__window" href="{{ p.url }}" tabindex="-1" aria-hidden="true">${photo(size)}</a><div class="fw__cap"><a class="fw__name" href="{{ p.url }}">{{ p.title }}</a><div class="fw__row">${amount("fw__price")}${buy("fw__add", { bare: true, icon: PLUS })}</div></div></article>{%- endif -%}`;
  const category = (at: string) =>
    `{%- assign c = s.categories[${at}] -%}{%- if c -%}<a class="fw__brick fw__brick--cat" href="{{ c.url }}"${MO.item}><b>{{ c.title }}</b><span class="fw__cat" aria-hidden="true">{%- if c.image -%}<img src="{{ c.image | image_url }}" alt="" loading="lazy" decoding="async" sizes="(min-width: 900px) 18vw, 44vw">{%- endif -%}</span></a>{%- endif -%}`;
  const small = (at: string) => product(at, "(min-width: 900px) 24vw, 46vw");
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 or s.categories.size > 0 -%}
<section class="fw" dir="{{ shop.dir }}" ${BRICK_VARS}><div class="fw__in">
<div class="fw__head">${HEADING}${MORE("fw__all")}</div>
<div class="fw__top">${product("0", "(min-width: 900px) 44vw, 92vw", " fw__brick--big")}
{%- if s.items.size > 1 or s.categories.size > 0 -%}<div class="fw__lay">${category("0")}${small("1")}${small("2")}${category("1")}</div>{%- endif -%}</div>
{%- assign more = s.items.size | minus: 3 -%}{%- assign more_c = s.categories.size | minus: 2 -%}{%- if more_c > more -%}{%- assign more = more_c -%}{%- endif -%}
{%- if more > 0 -%}<div class="fw__lay fw__lay--wide">{%- for i in (1..more) -%}{%- assign pi = i | plus: 2 -%}{%- assign ci = i | plus: 1 -%}{%- assign turn = i | modulo: 4 -%}
{%- if turn == 1 or turn == 2 -%}${small("pi")}${category("ci")}{%- else -%}${category("ci")}${small("pi")}{%- endif -%}{%- endfor -%}</div>{%- endif -%}
</div></section>
{%- endif -%}`,
    css: `${BASE_CSS}
.fw { --u: clamp(34px, 3.5vw, 52px); --gap: 6px; box-sizing: border-box; overflow: hidden; background: ${PLATE("var(--sf-shelf)", 64, 91)}; color: ${INK}; padding-block: clamp(30px, 3.6vw, 60px) clamp(40px, 4.6vw, 76px); }
.fw *, .fw *::before, .fw *::after { box-sizing: border-box; }
.fw__in { max-inline-size: 1560px; margin-inline: auto; padding-inline: clamp(12px, 3vw, 48px); }
.fw__head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px 28px; }
.fw h2 { color: ${BRAND}; font-size: clamp(50px, 8.6vw, 148px); font-weight: 900; line-height: 1.22; }
${BTN_CSS("fw__all")}
.fw__top { display: grid; gap: 0 var(--gap); }
.fw__lay { display: flex; flex-wrap: wrap; gap: 0 var(--gap); min-inline-size: 0; }
.fw__brick { display: flex; flex: 1 1 calc(50% - var(--gap)); flex-direction: column; min-inline-size: 0; margin-block-start: calc(var(--u) * 0.5); padding: 9px 9px 16px; text-decoration: none; }
${BRICK(".fw__brick", 9)}
.fw__brick { --b: ${SUN}; }
.fw__lay .fw__brick:nth-child(4n + 1) { --b: ${BRAND}; }
.fw__lay .fw__brick:nth-child(4n + 2) { --b: var(--c2); }
.fw__lay .fw__brick:nth-child(4n + 3) { --b: var(--c1); }
.fw__lay .fw__brick:nth-child(4n) { --b: var(--c3); }
.fw__lay--wide .fw__brick:nth-child(8n + 1) { --b: ${SUN}; }
.fw__lay--wide .fw__brick:nth-child(8n + 2) { --b: var(--c1); }
.fw__lay--wide .fw__brick:nth-child(8n + 3) { --b: var(--c2); }
.fw__lay--wide .fw__brick:nth-child(8n + 4) { --b: ${BRAND}; }
.fw__lay--wide .fw__brick:nth-child(8n + 5) { --b: var(--c3); }
.fw__lay--wide .fw__brick:nth-child(8n + 6) { --b: ${SUN}; }
.fw__lay--wide .fw__brick:nth-child(8n + 7) { --b: ${LILAC}; }
.fw__lay--wide .fw__brick:nth-child(8n) { --b: var(--c1); }
.fw__lay:not(.fw__lay--wide) .fw__brick:nth-child(4n + 1), .fw__lay--wide .fw__brick:nth-child(8n + 4) { color: var(--sf-brand-ink); }
.fw__window { display: grid; flex: 1; place-items: center; min-block-size: 0; border-radius: 8px; background: #fff; }
.fw__window img { inline-size: 100%; block-size: clamp(160px, 18.4vw, 290px); object-fit: contain; ${HOP} }
.fw__brick:hover img { transform: scale(1.07) rotate(-3deg); }
.fw__cap { padding: 6px 6px 2px; }
.fw__name { display: flex; align-items: center; min-block-size: 44px; font-size: clamp(16px, 1.45vw, 22px); font-weight: 700; line-height: 1.2; text-decoration: none; }
.fw__name:hover { text-decoration: underline; }
.fw__row { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
${AMOUNT_CSS("fw__price", "clamp(30px, 3vw, 48px)")}
${PLUS_CSS("fw__add", INK, PAPER)}
.fw__brick--big .fw__window { position: relative; min-block-size: clamp(300px, 36vw, 560px); }
.fw__brick--big .fw__window img { position: absolute; inset: 0; block-size: 100%; }
.fw__brick--big .fw__name { font-family: var(--sf-font-heading); font-size: clamp(28px, 3vw, 50px); font-weight: 900; }
.fw__brick--big .fw__price b { font-size: clamp(58px, 6.4vw, 108px); }
.fw__brick--big .fw__price small { font-size: 20px; }
.fw__brick--big .fw__add { inline-size: 74px; block-size: 64px; }
.fw__brick--big .fw__add svg { inline-size: 32px; block-size: 32px; }
.fw__brick--cat { padding: 16px 16px 26px; }
.fw__brick--cat b { font-family: var(--sf-font-heading); font-size: clamp(28px, 3.5vw, 58px); font-weight: 900; line-height: 1.16; }
.fw[dir="rtl"] .fw__brick--cat b { font-size: clamp(28px, 3vw, 50px); line-height: 1.35; }
.fw__cat { display: grid; flex: 1; place-items: center; }
.fw__cat img { inline-size: clamp(124px, 13.6vw, 212px); block-size: clamp(124px, 13.6vw, 212px); margin-block-start: 10px; padding: 12px; border-radius: 50%; background: #fff; box-shadow: 0 7px 0 ${mix("var(--b)", 66, "#000")}; object-fit: contain; ${HOP} }
.fw a:focus-visible { outline-color: currentColor; outline-offset: -4px; }
${ARROW_CSS}
@media (min-width: 900px) {
  .fw__in { --gap: 8px; }
  .fw__top { grid-template-columns: minmax(0, 0.92fr) minmax(0, 1fr); }
  .fw__top > :only-child { grid-column: 1 / -1; }
  .fw__top .fw__brick:nth-child(4n + 1), .fw__top .fw__brick:nth-child(4n) { flex-basis: calc(44% - var(--gap)); }
  .fw__top .fw__brick:nth-child(4n + 2) { flex-basis: calc(54% - var(--gap)); }
  .fw__lay--wide .fw__brick { flex-basis: calc(28% - var(--gap)); max-inline-size: 640px; }
  .fw__lay--wide .fw__brick:nth-child(8n + 2), .fw__lay--wide .fw__brick:nth-child(8n + 5) { flex-basis: calc(20% - var(--gap)); }
  .fw__lay--wide .fw__brick:nth-child(8n + 4), .fw__lay--wide .fw__brick:nth-child(8n + 7) { flex-basis: calc(22% - var(--gap)); }
}
${CALM(".fw img")}`,
    schema: { name: bi("جدار المكعبات", "Brick wall"), settings: [...HEAD_SETTINGS, categoriesSetting(6), productsSetting(7), ...BUY_SETTINGS, ...BRICK_SETTINGS] },
  };
}

/** Toys riding a train: the engine carries the heading, every wagon a product; the wheels turn with scroll. */
export function toyTrain(): KitSection {
  const wheels = (n: number) => `<span class="ft__wheels" aria-hidden="true">${"<i></i>".repeat(n)}</span>`;
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="ft" dir="{{ shop.dir }}" data-sf-scroll="track" ${BRICK_VARS}>
<ul class="ft__line" data-sf-rail><li class="ft__engine"><span class="ft__stack" aria-hidden="true"></span><span class="ft__cab" aria-hidden="true"></span><span class="ft__roof" aria-hidden="true"></span><div class="ft__boiler">${HEADING}${MORE("ft__all")}</div>${wheels(3)}</li>
{%- for p in s.items -%}<li class="ft__wagon"><a class="ft__load" href="{{ p.url }}" tabindex="-1" aria-hidden="true">${photo("(min-width: 900px) 22vw, 60vw")}</a><div class="ft__body"><a class="ft__name" href="{{ p.url }}">{{ p.title }}</a><div class="ft__row">${amount("ft__price")}${buy("ft__add", { bare: true, icon: PLUS })}</div></div>${wheels(2)}</li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.ft { --u: 44px; --wheel: 64px; box-sizing: border-box; overflow: hidden; background: ${mix("var(--c2)", 11, "#fff")}; color: ${INK}; }
.ft *, .ft *::before, .ft *::after { box-sizing: border-box; }
.ft__line { ${RAIL} align-items: end; gap: 26px; margin: 0; padding: clamp(24px, 3vw, 48px) ${GUTTER} 78px; list-style: none; scroll-padding-inline: ${PAD}; background: linear-gradient(${INK} 0 0) 0 calc(100% - 69px) / 100% 9px no-repeat, repeating-linear-gradient(90deg, #a8683a 0 26px, transparent 26px 58px) 0 calc(100% - 49px) / 100% 20px no-repeat, linear-gradient(var(--c3) 0 0) 0 100% / 100% 64px no-repeat; }
.ft__line::-webkit-scrollbar { display: none; }
.ft__engine, .ft__wagon { position: relative; flex: none; scroll-snap-align: start; padding-block-end: calc(var(--wheel) * 0.62); }
.ft__wagon { --b: var(--c1); inline-size: min(66vw, 300px); }
.ft__wagon:nth-child(4n + 3) { --b: ${SUN}; }
.ft__wagon:nth-child(4n) { --b: var(--c2); }
.ft__wagon:nth-child(4n + 1) { --b: var(--c3); }
.ft__wagon::before { content: ""; position: absolute; inset-inline-end: 100%; inset-block-end: calc(var(--wheel) * 0.62 + 22px); inline-size: 26px; block-size: 10px; background: ${INK}; }
.ft__load { display: block; aspect-ratio: 1; margin-block-end: calc(var(--u) * -0.1); ${CUTOUT} }
.ft__load img { inline-size: 100%; block-size: 100%; object-fit: contain; object-position: 50% 100%; transform-origin: 50% 92%; ${HOP} }
.ft__wagon:hover .ft__load img { transform: rotate(-4deg) scale(1.04); }
.ft__body { padding: 8px 16px 22px; }
${BRICK(".ft__body", 11)}
.ft__name { display: flex; align-items: center; min-block-size: 46px; font-size: 20px; font-weight: 700; line-height: 1.2; text-decoration: none; }
.ft__name:hover { text-decoration: underline; }
.ft__row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
${AMOUNT_CSS("ft__price", "clamp(44px, 3.8vw, 58px)")}
${PLUS_CSS("ft__add", INK, PAPER)}
.ft__wheels { position: absolute; z-index: 2; inset-inline: 0; inset-block-end: 0; display: flex; justify-content: space-between; padding-inline: 26px; pointer-events: none; }
.ft__wheels i { flex: none; inline-size: var(--wheel); block-size: var(--wheel); border-radius: 50%; background: radial-gradient(circle, ${INK} 13%, transparent 14%), radial-gradient(circle, transparent 47%, ${INK} 48%), conic-gradient(${mix(SUN, 60, "#fff")} 0 25%, ${SUN} 0 50%, ${mix(SUN, 60, "#fff")} 0 75%, ${SUN} 0); transform: rotate(calc(var(--sf-progress, 0.5) * -540deg)); }
[dir="rtl"] .ft__wheels i { transform: rotate(calc(var(--sf-progress, 0.5) * 540deg)); }
.ft__engine { --b: ${BRAND}; --wheel: 88px; inline-size: min(80vw, 600px); padding-block-start: 190px; }
.ft__engine .ft__wheels { justify-content: start; gap: 12px; padding-inline: 34px; }
.ft__engine .ft__wheels i:last-child { inline-size: 118px; block-size: 118px; margin-block-start: -30px; margin-inline-start: auto; }
.ft__boiler { display: grid; justify-items: start; gap: 12px; padding: 22px clamp(20px, 2vw, 32px) 64px; color: var(--sf-brand-ink); }
${BRICK(".ft__boiler", 14)}
.ft h2 { max-inline-size: 6em; color: inherit; font-size: clamp(56px, 6.4vw, 104px); font-weight: 900; line-height: 1.08; }
${BTN_CSS("ft__all", SUN, INK)}
.ft__stack { position: absolute; inset-block-start: 92px; inset-inline-start: 46px; inline-size: 96px; block-size: 104px; background: linear-gradient(90deg, rgb(0 0 0 / 0.22), rgb(255 255 255 / 0.4) 26%, transparent 52%, rgb(0 0 0 / 0.26)), var(--c1); clip-path: polygon(0 0, 100% 0, 100% 34%, 80% 46%, 80% 100%, 20% 100%, 20% 46%, 0 34%); }
.ft__engine::before { content: ""; position: absolute; inset-block-start: 40px; inset-inline-start: 84px; inline-size: 44px; aspect-ratio: 1; border-radius: 50%; background: ${mix("var(--c2)", 42, "#fff")}; box-shadow: 34px -20px 0 10px ${mix("var(--c2)", 42, "#fff")}, 84px -34px 0 -2px ${mix("var(--c2)", 42, "#fff")}; }
[dir="rtl"] .ft__engine::before { box-shadow: -34px -20px 0 10px ${mix("var(--c2)", 42, "#fff")}, -84px -34px 0 -2px ${mix("var(--c2)", 42, "#fff")}; }
.ft__cab { --b: ${SUN}; position: absolute; inset-block-start: 62px; inset-inline-end: 0; inline-size: 44%; block-size: 134px; ${FACE(0)} border-radius: 0; }
.ft__cab::after { content: ""; position: absolute; inset-block-start: 34px; inset-inline: 22%; block-size: 66px; border: 8px solid ${INK}; border-radius: 14px; background: linear-gradient(115deg, #fff 0 24%, transparent 24% 34%, #fff 34% 42%, transparent 42%), var(--c2); }
.ft__roof { --b: var(--c1); position: absolute; inset-block-start: 30px; inset-inline-end: -14px; inline-size: calc(44% + 28px); block-size: 36px; }
${BRICK(".ft__engine .ft__roof", 7)}
.ft__engine .ft__roof { position: absolute; }
${ARROW_CSS}
@media (max-width: 599px) { .ft__engine { --wheel: 56px; inline-size: 60vw; } .ft h2 { font-size: 12vw; } .ft__boiler { padding-inline: 16px; } .ft__stack { inset-inline-start: 18px; inline-size: 72px; } .ft__engine::before { inset-inline-start: 34px; } .ft__engine .ft__wheels { gap: 6px; padding-inline: 14px; } .ft__engine .ft__wheels i:last-child { inline-size: 78px; block-size: 78px; margin-block-start: -22px; } }
@media (min-width: 900px) { .ft__wagon { inline-size: clamp(270px, 21vw, 340px); } }
@media (prefers-reduced-motion: reduce) { .ft__wheels i, [dir="rtl"] .ft__wheels i { transform: none; } .ft__load img { transition: none; } }`,
    schema: { name: bi("قطار الألعاب", "Toy train"), settings: [...HEAD_SETTINGS, productsSetting(6, { category: 5 }), ...BUY_SETTINGS, ...BRICK_SETTINGS] },
  };
}

/** One huge plush toy beside a stack of plates, a product on each. */
export function plushTower(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="fd" dir="{{ shop.dir }}" ${BRICK_VARS}><div class="fd__in"><div class="fd__head">${HEADING}${MORE("fd__all")}</div>
{%- if s.image -%}<div class="fd__toy"${MO.media}>${picture("image", "fd__img", "(min-width: 900px) 46vw, 88vw", { alt: "image_alt" })}</div>{%- endif -%}
<ul class="fd__stack">{%- for p in s.items -%}<li class="fd__plate" style="z-index: {{ forloop.rindex }}"><a class="fd__photo" href="{{ p.url }}" tabindex="-1" aria-hidden="true">${photo("(min-width: 900px) 140px, 100px")}</a><div class="fd__words"><a class="fd__name" href="{{ p.url }}">{{ p.title }}</a>${amount("fd__price")}</div>${buy("fd__add", { bare: true, icon: PLUS })}</li>{%- endfor -%}</ul>
</div></section>
{%- endif -%}`,
    css: `${BASE_CSS}
.fd { --u: clamp(36px, 3.6vw, 54px); box-sizing: border-box; overflow: hidden; background: ${PLATE(BRAND, 72)}; color: var(--sf-brand-ink); }
.fd *, .fd *::before, .fd *::after { box-sizing: border-box; }
.fd__in { display: grid; max-inline-size: 1560px; margin-inline: auto; padding: clamp(34px, 4vw, 64px) ${PAD}; }
.fd__img { inline-size: min(100%, 720px); block-size: auto; margin-inline: auto; filter: drop-shadow(0 18px 0 rgb(0 0 0 / 0.22)); }
.fd__head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px 28px; }
.fd h2 { color: ${SUN}; font-size: clamp(50px, 8.8vw, 152px); font-weight: 900; line-height: 1.16; }
.fd[dir="ltr"] h2 { font-size: clamp(50px, 7.2vw, 124px); }
${BTN_CSS("fd__all", SUN, INK)}
.fd__stack { isolation: isolate; min-inline-size: 0; margin: calc(var(--u) * 0.5 + 10px) 0 0; padding: 0; list-style: none; }
.fd__plate { --b: var(--c1); display: flex; align-items: center; gap: clamp(10px, 1.2vw, 20px); min-block-size: 108px; padding: 10px 12px 18px; color: ${INK}; }
${BRICK(".fd__plate", 9)}
.fd__plate:nth-child(5n + 2) { --b: ${SUN}; }
.fd__plate:nth-child(5n + 3) { --b: var(--c2); }
.fd__plate:nth-child(5n + 4) { --b: ${LILAC}; }
.fd__plate:nth-child(5n) { --b: var(--c3); }
.fd__photo { flex: none; inline-size: clamp(84px, 7vw, 112px); aspect-ratio: 1; border-radius: 10px; background: #fff; }
.fd__photo img { inline-size: 100%; block-size: 100%; padding: 4px; object-fit: contain; ${HOP} }
.fd__plate:hover img { transform: scale(1.16) rotate(-5deg); }
.fd__words { display: flex; flex: 1; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0 14px; min-inline-size: 0; }
.fd__name { display: inline-flex; align-items: center; min-block-size: 44px; font-family: var(--sf-font-heading); font-size: clamp(20px, 1.7vw, 28px); font-weight: 800; line-height: 1.2; text-decoration: none; }
.fd__name:hover { text-decoration: underline; }
${AMOUNT_CSS("fd__price", "clamp(34px, 3.5vw, 56px)")}
${PLUS_CSS("fd__add", INK, PAPER)}
.fd .fd__plate a:focus-visible { outline-color: ${INK}; }
${ARROW_CSS}
@media (max-width: 899px) {
  .fd__img { inline-size: 82%; margin-block-end: 6px; }
  .fd__words { flex-direction: column; align-items: start; }
  .fd__plate:nth-child(2n) { margin-inline-end: calc(var(--u) * 0.6); }
  .fd__plate:nth-child(2n + 1) { margin-inline-start: calc(var(--u) * 0.6); }
}
@media (min-width: 900px) {
  .fd__in { grid-template-columns: minmax(0, 0.86fr) minmax(0, 1fr); align-items: end; gap: 0 clamp(20px, 3vw, 56px); }
  .fd__head, .fd__stack:nth-child(2) { grid-column: 1 / -1; }
  .fd__plate { min-block-size: 122px; padding-inline: 18px; }
  .fd__plate:nth-child(2n) { margin-inline-end: calc(var(--u) * 2); }
  .fd__plate:nth-child(2n + 1) { margin-inline-start: calc(var(--u) * 1.5); }
}
${CALM(".fd img")}`,
    schema: {
      name: bi("لعبة كبيرة وبرج منتجات", "One big toy and a stack"),
      settings: [
        ...HEAD_SETTINGS,
        photoSetting("image", "صورة اللعبة الكبيرة (بخلفية شفافة)", "Big toy photo (transparent background)"),
        T("image_alt", "وصف الصورة", "Photo description"),
        productsSetting(5, { category: 1 }),
        ...BUY_SETTINGS,
        ...BRICK_SETTINGS,
      ],
    },
  };
}

/** The second jigsaw colour: light enough to keep the photos' own colours. */
const PIECE = mix(SUN, 46, "#fff");

/** Best sellers as jigsaw pieces: each piece shows the knobs its two neighbours push into it. */
export function jigsaw(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="fj" dir="{{ shop.dir }}" ${BRICK_VARS}><ul class="fj__board"><li class="fj__piece fj__piece--head">${HEADING}${MORE("fj__all")}</li>
{%- for p in s.items -%}<li class="fj__piece"><a class="fj__photo" href="{{ p.url }}" tabindex="-1" aria-hidden="true">${photo("(min-width: 900px) 19vw, 46vw")}</a><a class="fj__name" href="{{ p.url }}">{{ p.title }}</a><div class="fj__row">${amount("fj__price")}${buy("fj__add", { bare: true, icon: PLUS })}</div></li>{%- endfor -%}</ul></section>
{%- endif -%}`,
    css: `${BASE_CSS}
.fj { box-sizing: border-box; overflow: hidden; background: var(--c2); color: ${INK}; padding: clamp(20px, 3.4vw, 56px) clamp(10px, 3vw, 48px) clamp(34px, 4.4vw, 70px); }
.fj *, .fj *::before, .fj *::after { box-sizing: border-box; }
.fj__board { --k: 46px; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); max-inline-size: 1500px; margin: 0 auto; padding: 0; list-style: none; filter: drop-shadow(0 10px 0 rgb(28 19 64 / 0.24)); }
.fj__piece { --a: #fff; --o: ${PIECE}; position: relative; isolation: isolate; display: flex; flex-direction: column; min-inline-size: 0; padding: clamp(36px, 3vw, 46px) clamp(12px, 1.3vw, 22px) clamp(14px, 1.4vw, 22px); background: var(--a); }
.fj__piece::before, .fj__piece::after { content: ""; position: absolute; z-index: 1; inline-size: var(--k); block-size: var(--k); border-radius: 50%; background: var(--side, var(--o)); }
.fj__piece::before { inset-block-start: 40%; inset-inline-start: calc(var(--k) * -0.24); }
.fj__piece::after { inset-block-start: calc(var(--k) * -0.24); inset-inline-start: calc(50% - var(--k) / 2); background: var(--top, var(--o)); }
.fj__piece--head { grid-column: span 2; align-items: start; justify-content: space-between; gap: 18px; padding: clamp(24px, 2.6vw, 44px); background: ${BRAND}; color: var(--sf-brand-ink); }
.fj__piece--head::before, .fj__piece--head::after { display: none; }
.fj h2 { color: inherit; font-size: clamp(54px, 7vw, 118px); font-weight: 900; line-height: 1.06; }
${BTN_CSS("fj__all", SUN, INK)}
.fj__photo { display: block; flex: 1; min-block-size: 0; margin-inline-start: calc(var(--k) * 0.5); border-radius: 14px; background: #fff; }
.fj__photo img { inline-size: 100%; block-size: 100%; aspect-ratio: 1.06; padding: 4%; object-fit: contain; ${HOP} }
.fj__piece:hover img { transform: scale(1.1) rotate(4deg); }
.fj__name { display: flex; align-items: center; min-block-size: 46px; font-size: clamp(16px, 1.45vw, 22px); font-weight: 700; line-height: 1.2; text-decoration: none; }
.fj__name:hover { text-decoration: underline; }
.fj__row { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
${AMOUNT_CSS("fj__price", "clamp(32px, 3.4vw, 54px)")}
${PLUS_CSS("fj__add")}
${ARROW_CSS}
@media (max-width: 899px) {
  .fj__piece:nth-child(4n + 2), .fj__piece:nth-child(4n + 1) { --a: ${PIECE}; --o: #fff; }
  .fj__piece:nth-child(2n)::before { display: none; }
  .fj__piece:nth-child(2n) .fj__photo { margin-inline-start: 0; }
  .fj__piece:nth-child(-n + 3) { --top: ${BRAND}; }
}
@media (min-width: 900px) {
  .fj__board { --k: 56px; grid-template-columns: repeat(5, minmax(0, 1fr)); }
  .fj__piece:nth-child(2n) { --a: ${PIECE}; --o: #fff; }
  .fj__piece:nth-child(5n)::before { display: none; }
  .fj__piece:nth-child(5n) .fj__photo { margin-inline-start: 0; }
  .fj__piece:nth-child(-n + 4)::after { display: none; }
  .fj__piece:nth-child(2) { --side: ${BRAND}; }
  .fj__piece:nth-child(5), .fj__piece:nth-child(6) { --top: ${BRAND}; }
}
${CALM(".fj img")}`,
    schema: { name: bi("قطع اللغز", "Jigsaw"), settings: [...HEAD_SETTINGS, productsSetting(8, { source: "best-sellers" }), ...BUY_SETTINGS, ...BRICK_SETTINGS] },
  };
}

/** Crayons standing in a row, each with a product on its paper sleeve. */
export function crayons(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="fc" dir="{{ shop.dir }}" ${BRICK_VARS}><div class="fc__head">${HEADING}${MORE("fc__all")}</div>
<ul class="fc__box" data-sf-rail>{%- for p in s.items -%}<li class="fc__crayon"><span class="fc__tip" aria-hidden="true"></span><div class="fc__sleeve"><a class="fc__photo" href="{{ p.url }}" tabindex="-1" aria-hidden="true">${photo("(min-width: 900px) 16vw, 52vw")}</a><a class="fc__name" href="{{ p.url }}">{{ p.title }}</a>${amount("fc__price")}${buy("fc__buy", { icon: PLUS })}</div></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.fc { box-sizing: border-box; overflow: hidden; background: ${INK}; color: ${PAPER}; padding-block-start: clamp(34px, 4vw, 64px); }
.fc *, .fc *::before, .fc *::after { box-sizing: border-box; }
.fc__head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 14px 28px; max-inline-size: 1560px; margin: 0 auto clamp(20px, 2.4vw, 40px); padding-inline: ${PAD}; }
.fc h2 { color: ${SUN}; font-size: clamp(50px, 8vw, 138px); font-weight: 900; line-height: 1.16; }
.fc[dir="ltr"] h2 { font-size: clamp(50px, 7.2vw, 124px); }
${BTN_CSS("fc__all", SUN, INK)}
.fc__box { ${RAIL} align-items: end; gap: 12px; margin: 0; padding: 0 ${PAD}; list-style: none; scroll-padding-inline: ${PAD}; }
.fc__box::-webkit-scrollbar { display: none; }
.fc__crayon { --b: var(--c1); --round: linear-gradient(90deg, rgb(0 0 0 / 0.2), rgb(255 255 255 / 0.34) 22%, transparent 48%, rgb(0 0 0 / 0.26)); display: flex; flex: 0 0 62%; flex-direction: column; min-inline-size: 0; scroll-snap-align: start; }
.fc__crayon:nth-child(6n + 2) { --b: ${SUN}; }
.fc__crayon:nth-child(6n + 3) { --b: var(--c3); }
.fc__crayon:nth-child(6n + 4) { --b: var(--c2); }
.fc__crayon:nth-child(6n + 5) { --b: ${LILAC}; }
.fc__crayon:nth-child(6n) { --b: ${mix(BRAND, 14, "#ff8cc6")}; }
.fc__tip { block-size: 104px; margin-inline: 9%; background: var(--round), var(--b); clip-path: polygon(41% 0, 59% 0, 66% 7%, 100% 88%, 100% 100%, 0 100%, 0 88%, 34% 7%); }
.fc__sleeve { display: flex; flex: 1; flex-direction: column; padding: 50px 12px 26px; background: linear-gradient(transparent 14px, ${INK} 0 20px, transparent 0 26px, ${INK} 0 32px, transparent 0), var(--round), var(--b); color: ${INK}; }
.fc__photo { display: block; overflow: hidden; aspect-ratio: 1; border-radius: 12px; background: #fff; }
.fc__photo img { inline-size: 100%; block-size: 100%; padding: 6%; object-fit: contain; ${HOP} }
.fc__crayon:hover img { transform: scale(1.08) rotate(-4deg); }
.fc__name { display: flex; flex: 1; align-items: center; justify-content: center; min-block-size: 62px; padding-block-start: 8px; font-family: var(--sf-font-heading); font-size: clamp(19px, 1.5vw, 24px); font-weight: 800; line-height: 1.25; text-align: center; text-decoration: none; }
.fc__name:hover { text-decoration: underline; }
${AMOUNT_CSS("fc__price", "clamp(46px, 4.2vw, 68px)")}
.fc__price { justify-content: center; }
${KEY_CSS("fc__buy", INK, PAPER, 6)}
.fc__buy { display: flex; align-items: center; justify-content: center; gap: 7px; min-block-size: 52px; margin-block-start: 12px; padding-inline: 8px; font-size: clamp(15px, 1.15vw, 17px); font-weight: 700; text-decoration: none; white-space: nowrap; }
.fc__buy.is-sold { background: none; box-shadow: none; color: inherit; transform: none; }
${ARROW_CSS}
@media (min-width: 600px) { .fc__crayon { flex-basis: 34%; } }
@media (min-width: 1100px) {
  .fc__box { justify-content: center; max-inline-size: 1560px; margin-inline: auto; }
  .fc__crayon { flex: 1 1 0; max-inline-size: 330px; }
  .fc__crayon:nth-child(3n + 2) .fc__sleeve { padding-block-end: 74px; }
  .fc__crayon:nth-child(3n) .fc__sleeve { padding-block-end: 48px; }
}
${CALM(".fc img")}`,
    schema: { name: bi("أقلام الشمع", "Crayons"), settings: [...HEAD_SETTINGS, productsSetting(6, { category: 6 }), ...BUY_SETTINGS, ...BRICK_SETTINGS] },
  };
}

/** The kit newsletter: a photo and, beside it, the words printed on one big brick. */
export function brickNewsletter(): KitSection {
  const base = newsletter();
  return {
    ...base,
    css: `${base.css}
.nl.nl--tone-page { --u: clamp(44px, 4.8vw, 74px); overflow: hidden; background: ${PLATE(SUN, 72)}; }
.nl.nl--photo .nl__inner { max-inline-size: none; gap: 0; padding: 0; }
.nl .nl__media { border-radius: 0; }
.nl.nl--photo .nl__card { --b: ${PAPER}; align-self: center; gap: 18px; margin: calc(var(--u) * 0.5 + 30px) ${PAD} 44px; padding: clamp(24px, 3vw, 50px); padding-block-end: clamp(40px, 4vw, 62px); }
${BRICK(".nl.nl--photo .nl__card", 18)}
.nl.nl--photo .nl__card { background: linear-gradient(transparent calc(100% - 18px), ${mix(SUN, 66, "#000")} 0), ${PAPER}; box-shadow: none; }
.nl .nl__title { color: ${BRAND}; font-size: clamp(44px, 4.7vw, 84px); font-weight: 900; line-height: 1.26; }
.nl .nl__line { color: ${INK}; font-size: clamp(18px, 1.5vw, 22px); font-weight: 600; }
.nl .nl__form { inline-size: min(100%, 36rem); }
@media (max-width: 899px) { .nl.nl--photo .nl__media, .nl.nl--photo .nl__media img { block-size: auto; max-block-size: none; aspect-ratio: 1; object-position: 50% 82%; } }
@media (min-width: 900px) {
  .nl.nl--photo .nl__media { min-block-size: 600px; }
  .nl.nl--photo .nl__card { margin: calc(var(--u) * 0.5 + 44px) clamp(36px, 4vw, 72px) 60px; }
}`,
  };
}

/** The kit header on yellow, the store's name printed on a brick. */
export function brickHeader(): KitSection {
  const base = headerBand();
  return {
    ...base,
    css: `${base.css}
.hb.hb--paper { --hb-bg: ${SUN}; }
.hb .hb__note { background: ${BRAND}; color: var(--sf-brand-ink); }
.hb .hb__brand { --u: 26px; --b: ${BRAND}; }
.hb .hb__name { display: inline-block; margin-block-start: 16px; padding: 3px 18px 10px; color: var(--sf-brand-ink); font-size: clamp(23px, 2.1vw, 32px); font-weight: 900; line-height: 1.3; }
${BRICK(".hb .hb__name", 6)}
.hb .hb__bar { min-block-size: 72px; }
.hb .hb__link { font-size: 18px; }
.hb .hb__tools { gap: 8px; }
.hb .hb__cart, .hb .hb__icon, .hb .hb__link, .hb summary { border-radius: 12px; }
.hb .hb__count { background: ${PAPER}; }
@media (min-width: 960px) { .hb .hb__bar { min-block-size: 88px; } }`,
  };
}

/** The kit footer: the last big violet brick, the store's name standing on it as a yellow one. */
export function brickFooter(): KitSection {
  const base = footerBand();
  return {
    ...base,
    css: `${base.css}
.fb.fb { --u: clamp(44px, 5vw, 76px); --b: ${BRAND}; }
.fb.fb::before { content: ""; display: block; ${STUDS} background-color: ${SUN}; }
.fb .fb__name { font-weight: 900; }
.fb .fb__big { --b: ${SUN}; inline-size: fit-content; max-inline-size: 100%; margin: calc(var(--u) * 0.5 + 34px) auto 34px; padding: 0.1em 0.32em 0.1em; color: ${INK}; font-size: clamp(72px, 17vw, 270px); font-weight: 900; line-height: 1.25; }
${BRICK(".fb .fb__big", 18)}`,
  };
}
