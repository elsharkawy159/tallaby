/**
 * Aleef's own sections: a pet shop where every animal has its door. A dog and
 * a cat lean over the shop's half door, categories are a street of houses with
 * dutch doors that open on hover (the signature), food cards are food bags,
 * toys stick out of a toy box, products hang from the parrot's perch, and a
 * short list is made of bones. Names and prices speak in bubbles. Every list
 * is the store's own; an empty one draws nothing. Logical CSS, no script. No
 * React here.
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
const SUN = "var(--sf-sun)";
const BRAND = "var(--sf-brand)";
const SKY = "var(--sf-shelf)";
const WOOD = "#c98a4b";

/** The house colours no token holds: light enough for ink text and white packshots. */
const FIELDS = [
  ["field_1", "اللون الأول", "Colour 1", "#ff9a5c"],
  ["field_2", "اللون الثاني", "Colour 2", "#8fdc97"],
  ["field_3", "اللون الثالث", "Colour 3", "#ffb3cf"],
] as const;
const FIELD_SETTINGS = FIELDS.map(([id, ar, en, value]) => ({ id, type: "color", label: bi(ar, en), default: value }));
const FIELD_VARS = `style="${FIELDS.map(([id], i) => `--c${i + 1}: {{ s.${id} }}`).join("; ")}"`;
const bandColour = (value: string) => ({ id: "field", type: "color", label: bi("لون الشريط", "Band colour"), default: value });
const FIELD_VAR = `style="--field: {{ s.field }}"`;

/** A paw print. */
const PAW = (cls: string) =>
  `<svg class="${cls}" viewBox="0 0 100 100" aria-hidden="true"><g fill="currentColor"><path d="M50 48c-15 0-29 16-29 30 0 9 7 13 15 13 6 0 9-3 14-3s8 3 14 3c8 0 15-4 15-13 0-14-14-30-29-30Z"/><ellipse cx="14" cy="45" rx="10" ry="14" transform="rotate(-24 14 45)"/><ellipse cx="36" cy="24" rx="11" ry="16" transform="rotate(-7 36 24)"/><ellipse cx="64" cy="24" rx="11" ry="16" transform="rotate(7 64 24)"/><ellipse cx="86" cy="45" rx="10" ry="14" transform="rotate(24 86 45)"/></g></svg>`;
/** The same paw as a CSS picture filling its box. */
const PAW_BG = (color: string) => {
  const pad = (x: number, y: number, rx: number, ry: number) => `radial-gradient(ellipse ${rx}% ${ry}% at ${x}% ${y}%, ${color} 96%, transparent)`;
  return [pad(50, 70, 27, 23), pad(13, 45, 11, 15), pad(36, 23, 12, 17), pad(64, 23, 12, 17), pad(87, 45, 11, 15)].join(", ");
};

/** Two outlines a hand would draw, never a clean circle. */
const BLOB_A = "border-radius: 58% 42% 47% 53% / 46% 57% 43% 54%;";
const BLOB_B = "border-radius: 44% 56% 58% 42% / 55% 43% 57% 45%;";

/** A price: the amount large, the currency small beside it. */
const amount = (cls: string) =>
  `{%- assign n = p.price | money_without_currency -%}<span class="${cls}"><b>{{ n }}</b> <small>{{ p.price | money | remove: n | strip }}</small>{%- if p.on_sale -%} <s>{{ p.compare_at_price | money_without_currency }}</s>{%- endif -%}</span>`;
const AMOUNT_CSS = (cls: string, size: string) => `
.${cls} { display: inline-flex; flex-wrap: wrap; align-items: baseline; gap: 0 5px; line-height: 1.1; }
.${cls} b { font-family: var(--sf-font-heading); font-size: ${size}; font-weight: 700; line-height: 1.15; }
.${cls} small { font-size: 14px; font-weight: 800; }
.${cls} s { font-size: 16px; font-weight: 700; }`;

/** The small add button: a wobbly pebble. */
const PLUS_CSS = (cls: string) => `
.${cls} { display: grid; flex: none; place-items: center; inline-size: 50px; block-size: 50px; ${BLOB_A} background: ${INK}; color: var(--sf-paper); transition: transform 0.25s ease; }
.${cls}:hover { background: ${BRAND}; color: var(--sf-brand-ink); transform: rotate(14deg) scale(1.08); }
.${cls}.is-sold { inline-size: auto; background: none; color: inherit; font-size: 13px; font-weight: 800; transform: none; }`;

const BTN_CSS = (cls: string, bg = INK, ink = "var(--sf-paper)") => `
.${cls} { display: inline-flex; align-items: center; justify-content: center; gap: 12px; min-block-size: 58px; padding-inline: 30px; border-radius: 30px 26px 32px 24px; background: ${bg}; color: ${ink}; font-size: 19px; font-weight: 800; text-decoration: none; white-space: nowrap; }
.${cls}:hover { background: #fff; color: ${INK}; }`;

const HEADING = `{%- if s.heading != blank -%}<h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}`;
const MORE = (cls: string) => `{%- if s.button != blank and s.link != blank -%}<a class="${cls}" href="{{ s.link }}" data-setting="button">{{ s.button }}${ARROW}</a>{%- endif -%}`;
const HEAD_SETTINGS = [T("heading", "العنوان", "Heading"), T("button", "نص رابط عرض الكل", "View-all text", ["عرض الكل", "View all"]), linkSetting()];

/** The shop's half door: the lower leaf is shut, and a dog and a cat lean over it from both sides. */
export function halfDoorHero(): KitSection {
  // The pets keep their sides in both languages (`dir="ltr"`), so each looks at the heading.
  const bubble = (n: number) => `{%- for c in s.categories offset: ${n} limit: 1 -%}<a class="ah__bubble" href="{{ c.url }}"><span dir="{{ shop.dir }}">{{ c.title }}</span></a>{%- endfor -%}`;
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
<section class="ah" dir="{{ shop.dir }}" aria-label="${tr("الرئيسية", "Hero")}">
<div class="ah__scene"><span class="ah__sun" aria-hidden="true"></span>
{%- assign words = s.heading | split: " " -%}
<h1 class="{% if words.size > 3 %}is-long{% endif %}" data-setting="heading"${MO.head}>${moWords("s.heading")}</h1>
<div class="ah__pets" dir="ltr">
{%- if s.second -%}<div class="ah__pet ah__pet--2">${picture("second", "ah__img", "(min-width: 900px) 36vw, 60vw", { eager: true, alt: "second_alt" })}${bubble(1)}</div>{%- endif -%}
{%- if s.image -%}<div class="ah__pet ah__pet--1">${picture("image", "ah__img", "(min-width: 900px) 36vw, 62vw", { eager: true, alt: "image_alt" })}${bubble(0)}</div>{%- endif -%}
</div></div>
<div class="ah__door"><div class="ah__foot">
{%- if s.line != blank -%}<p data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
{%- if s.button != blank and s.link != blank -%}<a class="ah__btn" href="{{ s.link }}" data-setting="button">${PAW("ah__paw")}{{ s.button }}</a>{%- endif -%}
</div></div></section>`,
    css: `${BASE_CSS}
.ah { position: relative; box-sizing: border-box; overflow: hidden; background: ${SKY}; color: ${INK}; }
.ah *, .ah *::before, .ah *::after { box-sizing: border-box; }
.ah__scene { position: relative; isolation: isolate; display: flex; justify-content: center; }
.ah__sun { position: absolute; z-index: -1; background: ${SUN}; border-radius: 47% 53% 42% 58% / 55% 44% 56% 45%; }
.ah h1 { position: relative; z-index: 1; font-weight: 700; line-height: 1.16; overflow-wrap: break-word; text-align: center; }
.ah__pet { position: absolute; }
.ah__img { inline-size: 100%; max-inline-size: none; block-size: auto; }
.ah__bubble { position: absolute; z-index: 3; display: inline-flex; align-items: center; min-block-size: 52px; padding: 6px 24px; border-radius: 28px 30px 26px 32px; background: #fff; font-family: var(--sf-font-heading); font-size: clamp(22px, 2.3vw, 38px); font-weight: 700; line-height: 1.4; text-decoration: none; white-space: nowrap; }
.ah__bubble::after { content: ""; position: absolute; inset-block-start: calc(100% - 5px); inline-size: 26px; block-size: 24px; background: inherit; }
.ah__pet--1 .ah__bubble::after { inset-inline-end: 22px; clip-path: polygon(0 0, 100% 0, 100% 100%); }
.ah__pet--2 .ah__bubble::after { inset-inline-start: 22px; clip-path: polygon(0 0, 100% 0, 0 100%); }
.ah__bubble:hover { background: ${INK}; color: var(--sf-paper); }
.ah__door { position: relative; z-index: 2; background: linear-gradient(${mix(BRAND, 76, "#ff9a5c")} 18px, ${mix(BRAND, 78, "#000")} 0 24px, transparent 0), ${BRAND}; color: var(--sf-brand-ink); padding: 44px ${PAD} 26px; }
.ah__door::before, .ah__door::after { content: ""; position: absolute; inset-block: 42px 18px; inline-size: 3px; background: ${mix(BRAND, 76, "#000")}; }
.ah__door::before { inset-inline-start: 12%; }
.ah__door::after { inset-inline-end: 12%; }
.ah__foot { position: relative; z-index: 1; display: flex; align-items: center; justify-content: center; gap: 16px 38px; }
.ah__foot p { font-size: clamp(18px, 1.6vw, 24px); font-weight: 700; }
${BTN_CSS("ah__btn", SUN, INK)}
.ah__btn { min-block-size: 68px; padding-inline: 36px; font-size: 23px; }
.ah__paw { inline-size: 32px; block-size: 32px; transform: rotate(-14deg); transition: transform 0.3s ease; }
.ah__btn:hover .ah__paw { transform: rotate(14deg) scale(1.16); }
@media (max-width: 899px) {
  .ah__scene { block-size: clamp(510px, 140vw, 900px); padding: 10px ${PAD}; }
  .ah h1 { font-size: clamp(66px, 21vw, 136px); inline-size: min-content; line-height: 1.2; }
  .ah[dir="ltr"] h1 { font-size: clamp(54px, 17.4vw, 112px); inline-size: 6.4em; line-height: 1.08; }
  .ah h1.is-long { inline-size: auto; font-size: clamp(42px, 12vw, 96px); }
  .ah__sun { inline-size: 88%; aspect-ratio: 1; inset-block-end: -18%; }
  .ah__pet--1 { inset-inline-end: -13%; inset-block-end: -4%; inline-size: 65%; }
  .ah__pet--2 { inset-inline-start: -7%; inset-block-end: -46%; inline-size: 57%; }
  .ah__bubble { inset-block-end: calc(100% + 2px); padding-inline: 18px; }
  .ah__pet--1 .ah__bubble { inset-inline-end: 26%; }
  .ah__pet--2 .ah__bubble { inset-inline-start: 26%; }
  .ah__foot p { display: none; }
  .ah__door { padding-block: 38px 20px; }
  .ah__door::before, .ah__door::after { display: none; }
  .ah__btn { inline-size: 100%; }
}
@media (min-width: 900px) {
  .ah__scene { block-size: clamp(500px, 43.5vw, 780px); padding-block-start: clamp(10px, 1.6vw, 30px); }
  .ah__sun { inline-size: 56vw; block-size: 52vw; inset-block-start: 9%; }
  .ah h1 { inline-size: min-content; font-size: clamp(110px, 14.6vw, 270px); line-height: 1.14; }
  .ah[dir="ltr"] h1 { font-size: clamp(72px, 8.2vw, 152px); line-height: 1.1; margin-block-start: 5.4vw; }
  .ah h1.is-long { inline-size: 7.4em; font-size: clamp(60px, 7vw, 130px); }
  .ah__pet--1 { inset-inline-end: 1.5%; inset-block-end: -11%; inline-size: 31.5%; }
  .ah__pet--2 { inset-inline-start: 1.5%; inset-block-end: -52%; inline-size: 34%; }
  .ah__pet--1 .ah__bubble { inset-block-end: calc(100% + 4px); inset-inline-end: 46%; }
  .ah__pet--2 .ah__bubble { inset-block-end: calc(100% + 4px); inset-inline-start: 30%; }
}`,
    schema: {
      name: bi("هيرو نصف الباب", "Hero, half door"),
      settings: [
        T("heading", "العنوان (كلمتان أو ثلاث)", "Heading (two or three words)", ["للكلاب والقطط", "Pets welcome"]),
        T("line", "الوصف", "Description", ["", ""], "textarea"),
        T("button", "نص الزر", "Button text", ["تسوّق الآن", "Shop now"]),
        linkSetting(),
        photoSetting("image", "صورة الحيوان الأول (بخلفية شفافة)", "First pet photo (transparent background)"),
        T("image_alt", "وصف الصورة الأولى", "First photo description"),
        photoSetting("second", "صورة الحيوان الثاني (بخلفية شفافة)", "Second pet photo (transparent background)"),
        T("second_alt", "وصف الصورة الثانية", "Second photo description"),
        categoriesSetting(2),
      ],
    },
  };
}

/** The street (the signature): a house per category, its dutch door with a round window the picture looks through; the upper leaf swings open. */
export function doorStreet(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.categories.size > 0 -%}
<section class="ad" dir="{{ shop.dir }}" ${FIELD_VARS}>${HEADING}
<ul class="ad__street">{%- for c in s.categories -%}<li class="ad__house"${MO.item}><a href="{{ c.url }}"><b class="ad__name">{{ c.title }}</b>
<span class="ad__door" aria-hidden="true"><span class="ad__room">{%- if c.image -%}<img src="{{ c.image | image_url }}" alt="" loading="lazy" decoding="async" sizes="(min-width: 900px) 15vw, 40vw">{%- endif -%}</span><span class="ad__leaf"></span><span class="ad__low">${PAW("ad__paw")}<span class="ad__knob"></span></span></span><span class="ad__step" aria-hidden="true"></span></a></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.ad { box-sizing: border-box; overflow: hidden; background: var(--sf-paper); color: ${INK}; padding-block-start: clamp(28px, 3.4vw, 56px); }
.ad *, .ad *::before, .ad *::after { box-sizing: border-box; }
.ad h2 { margin-block-end: clamp(16px, 1.6vw, 28px); padding-inline: ${PAD}; font-size: clamp(42px, 6.6vw, 110px); font-weight: 700; line-height: 1.26; text-align: center; }
.ad__street { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: end; row-gap: 26px; margin: 0; padding: 0; list-style: none; }
.ad__house { --w: ${SUN}; --d: ${BRAND}; --roof: polygon(50% 0, 100% 76px, 100% 100%, 0 100%, 0 76px); }
.ad__house:nth-child(6n + 2) { --w: var(--c1); --d: ${INK}; --roof: polygon(0 46px, 24% 46px, 24% 22px, 40% 22px, 40% 0, 60% 0, 60% 22px, 76% 22px, 76% 46px, 100% 46px, 100% 100%, 0 100%); }
.ad__house:nth-child(6n + 3) { --w: var(--c2); --d: ${SUN}; --roof: polygon(0 60px, 14% 30px, 32% 9px, 50% 0, 68% 9px, 86% 30px, 100% 60px, 100% 100%, 0 100%); }
.ad__house:nth-child(6n + 4) { --w: var(--c3); --d: ${BRAND}; --roof: polygon(0 0, 16% 0, 16% 22px, 34% 22px, 34% 0, 66% 0, 66% 22px, 84% 22px, 84% 0, 100% 0, 100% 100%, 0 100%); }
.ad__house:nth-child(6n + 5) { --w: ${SKY}; --d: var(--c1); --roof: polygon(0 70px, 100% 8px, 100% 100%, 0 100%); }
.ad__house:nth-child(6n) { --w: ${INK}; --d: var(--c3); --roof: polygon(16% 0, 84% 0, 100% 64px, 100% 100%, 0 100%, 0 64px); color: var(--sf-paper); }
.ad__house a { display: flex; flex-direction: column; align-items: center; overflow: hidden; padding: 82px 8px 0; background: var(--w); clip-path: var(--roof); text-decoration: none; }
.ad__name { display: grid; place-items: center; min-block-size: 2.5em; font-family: var(--sf-font-heading); font-size: clamp(28px, 2.8vw, 48px); font-weight: 700; line-height: 1.22; text-align: center; }
.ad__door { position: relative; display: block; inline-size: min(76%, 260px); aspect-ratio: 1 / 1.72; border: solid #fff; border-width: 9px 9px 0; border-radius: 14px 14px 0 0; background: #fff; perspective: 900px; }
.ad__room, .ad__leaf { position: absolute; inset-inline: 0; inset-block-start: 0; aspect-ratio: 1; }
.ad__room { overflow: hidden; border-radius: 6px 6px 0 0; background: radial-gradient(circle at 50% 60%, #fff 40%, ${mix("var(--w)", 34, "#fff")}); }
.ad__room img { inline-size: 100%; block-size: 100%; padding: 13% 13% 0; object-fit: contain; object-position: 50% 100%; ${CUTOUT} transition: transform 0.5s ease, padding 0.5s ease; }
.ad__leaf { background: radial-gradient(circle closest-side, #fff 91%, transparent 92%), var(--d); mask: radial-gradient(circle closest-side, transparent 80%, #000 81%); transform-origin: 0 50%; transition: transform 0.6s cubic-bezier(0.3, 0.8, 0.3, 1); }
[dir="rtl"] .ad__leaf { transform-origin: 100% 50%; }
.ad__low { position: absolute; inset-inline: 0; inset-block-end: 0; display: grid; place-items: center; block-size: calc(100% - 100% / 1.72 + 4px); background: linear-gradient(#fff 8px, rgb(0 0 0 / 0.26) 0 13px, transparent 0), var(--d); color: #fff; }
.ad__paw { inline-size: 40%; margin-block-start: 10px; transform: rotate(-12deg); }
.ad__house:nth-child(3n) .ad__paw { color: ${INK}; }
.ad__knob { position: absolute; inset-block-start: 28px; inset-inline-end: 12px; inline-size: 15px; block-size: 15px; border-radius: 50%; background: ${SUN}; box-shadow: 0 0 0 3px ${INK}; }
.ad__step { inline-size: min(92%, 320px); block-size: 20px; border-radius: 8px 8px 0 0; background: #fff; }
.ad__house:nth-child(3n + 2) .ad__leaf { transform: rotateY(-46deg); }
[dir="rtl"] .ad__house:nth-child(3n + 2) .ad__leaf { transform: rotateY(46deg); }
.ad__house:nth-child(3n + 2) img, .ad a:hover img { padding: 3% 3% 0; }
.ad a:hover .ad__leaf, .ad a:focus-visible .ad__leaf { transform: rotateY(-74deg); }
[dir="rtl"] .ad a:hover .ad__leaf, [dir="rtl"] .ad a:focus-visible .ad__leaf { transform: rotateY(74deg); }
.ad a:focus-visible { outline: none; }
.ad a:focus-visible .ad__name { text-decoration: underline; text-decoration-thickness: 4px; }
.ad__street::after { content: ""; grid-column: 1 / -1; block-size: 30px; margin-block-start: -26px; background: repeating-linear-gradient(90deg, #fff 0 46px, transparent 46px 92px) 0 50% / 100% 5px no-repeat, ${INK}; }
@media (max-width: 899px) { .ad__house:only-child { grid-column: 1 / -1; } }
@media (min-width: 600px) and (max-width: 899px) { .ad__street { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (min-width: 900px) {
  .ad__street { display: flex; flex-wrap: wrap; justify-content: center; }
  .ad__house { flex: 1 1 0; min-inline-size: 144px; max-inline-size: 460px; }
  .ad__street::after { flex: 1 0 100%; }
  .ad__house:nth-child(2n) a { padding-block-start: clamp(84px, 7vw, 116px); }
  .ad__house:nth-child(3n + 1) a { padding-block-start: clamp(84px, 6vw, 96px); }
}
@media (prefers-reduced-motion: reduce) { .ad__leaf, .ad__room img { transition: none; } }`,
    schema: { name: bi("شارع الأبواب", "Street of doors"), settings: [T("heading", "العنوان", "Heading"), categoriesSetting(6), ...FIELD_SETTINGS] },
  };
}

/** The newest products as food bags: a crimped seal, a white label, a price as big as a weight. */
export function foodBags(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="ab" dir="{{ shop.dir }}" ${FIELD_VARS}><div class="ab__head">${HEADING}${MORE("ab__all")}</div>
<ul class="ab__list" data-sf-rail>{%- for p in s.items -%}<li class="ab__bag"${MO.item}><span class="ab__seal" aria-hidden="true"></span>
<a class="ab__link" href="{{ p.url }}"><b class="ab__name">{{ p.title }}</b><span class="ab__label">${photo("(min-width: 900px) 22vw, 70vw")}</span></a>
<div class="ab__foot">${amount("ab__price")}${buy("ab__buy", { icon: PLUS })}</div></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.ab { box-sizing: border-box; overflow: hidden; background: ${SKY}; color: ${INK}; padding-block: clamp(34px, 4vw, 66px) clamp(38px, 4.6vw, 76px); }
.ab *, .ab *::before { box-sizing: border-box; }
.ab__head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px 28px; max-inline-size: var(--sf-max-width); margin: 0 auto clamp(18px, 2vw, 32px); padding-inline: ${PAD}; }
.ab h2 { max-inline-size: 12em; font-size: clamp(42px, 5.8vw, 96px); font-weight: 700; line-height: 1.26; }
${BTN_CSS("ab__all")}
.ab__list { ${RAIL} gap: clamp(12px, 1.5vw, 24px); margin: 0; padding: 0 ${GUTTER}; list-style: none; scroll-padding-inline: ${PAD}; }
.ab__list::-webkit-scrollbar { display: none; }
.ab__bag { --f: ${SUN}; display: flex; flex: 0 0 76%; flex-direction: column; min-inline-size: 0; background: linear-gradient(90deg, rgb(20 33 61 / 0.1), transparent 9% 91%, rgb(20 33 61 / 0.1)), var(--f); clip-path: polygon(5% 0, 95% 0, 95% 50px, 100% 92px, 100% 97%, 98% 100%, 2% 100%, 0 97%, 0 92px, 5% 50px); scroll-snap-align: start; }
.ab__bag:nth-child(4n + 2) { --f: var(--c1); }
.ab__bag:nth-child(4n + 3) { --f: var(--c2); }
.ab__bag:nth-child(4n) { --f: var(--c3); }
.ab__seal { block-size: 50px; background: linear-gradient(transparent 44px, rgb(20 33 61 / 0.34) 0), repeating-linear-gradient(90deg, rgb(20 33 61 / 0.2) 0 5px, transparent 5px 12px); }
.ab__link { display: flex; flex: 1; flex-direction: column; padding: 22px clamp(18px, 1.7vw, 28px) 0; text-decoration: none; }
.ab__name { display: flex; flex: 1; align-items: center; justify-content: center; min-block-size: 2.6em; font-family: var(--sf-font-heading); font-size: clamp(28px, 2.3vw, 38px); font-weight: 700; line-height: 1.26; text-align: center; }
.ab__label { display: block; overflow: hidden; aspect-ratio: 1; margin-block-start: 12px; background: #fff; ${BLOB_A} }
.ab__bag:nth-child(2n) .ab__label { ${BLOB_B} }
.ab__label img { inline-size: 100%; block-size: 100%; padding: 9%; object-fit: contain; filter: brightness(1.03); transition: transform 0.45s ease; }
.ab__link:hover img { transform: scale(1.09) rotate(-4deg); }
.ab__foot { display: grid; justify-items: center; gap: 12px; padding: 14px clamp(18px, 1.7vw, 28px) 28px; }
${AMOUNT_CSS("ab__price", "clamp(56px, 4.9vw, 82px)")}
.ab__price small { font-size: 18px; }
.ab__buy { display: flex; align-items: center; justify-content: center; gap: 8px; inline-size: 100%; min-block-size: 58px; padding-inline: 10px; border-radius: 26px 30px 24px 32px; background: ${INK}; color: var(--sf-paper); font-size: clamp(16px, 1.3vw, 19px); font-weight: 800; text-decoration: none; white-space: nowrap; }
.ab__buy:hover { background: #fff; color: ${INK}; }
.ab__buy.is-sold { background: transparent; color: inherit; }
${ARROW_CSS}
@media (min-width: 600px) { .ab__bag { flex-basis: 40%; } }
@media (min-width: 900px) {
  .ab__list { justify-content: center; padding-block-end: 14px; }
  .ab__bag { flex: 1 1 0; min-inline-size: 220px; max-inline-size: 420px; }
  .ab__bag:nth-child(2n) { margin-block: 26px -10px; }
}`,
    schema: { name: bi("أكياس الطعام", "Food bags"), settings: [...HEAD_SETTINGS, productsSetting(4), ...BUY_SETTINGS, ...FIELD_SETTINGS] },
  };
}

/** Toys sticking out of a big box, each with its name in a bubble. */
export function toyBox(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="at" dir="{{ shop.dir }}" ${FIELD_VARS}>
<ul class="at__toys">{%- for p in s.items -%}<li class="at__toy"><div class="at__bubble"><a class="at__name" href="{{ p.url }}">{{ p.title }}</a><span class="at__row">${amount("at__price")}${buy("at__add", { bare: true, icon: PLUS })}</span></div>
<a class="at__photo" href="{{ p.url }}" tabindex="-1" aria-hidden="true">${photo("(min-width: 900px) 20vw, 50vw")}</a></li>{%- endfor -%}</ul>
<div class="at__box">${PAW("at__paw at__paw--1")}${HEADING}${MORE("at__all")}${PAW("at__paw at__paw--2")}</div>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.at { isolation: isolate; box-sizing: border-box; overflow: hidden; background: #fff; color: ${INK}; padding-block-start: clamp(30px, 3.4vw, 54px); }
.at *, .at *::before, .at *::after { box-sizing: border-box; }
.at__toys { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px 6px; margin: 0; padding: 0 10px; list-style: none; }
.at__toy { --f: ${SUN}; --r: -9deg; display: flex; flex-direction: column; align-items: center; justify-content: end; min-inline-size: 0; }
.at__toy:nth-child(4n + 2) { --f: var(--c3); }
.at__toy:nth-child(4n + 3) { --f: var(--c2); }
.at__toy:nth-child(3n + 2) { --r: 7deg; }
.at__toy:nth-child(3n) { --r: -4deg; }
.at__toy:nth-child(4n) { --f: var(--c1); --r: 12deg; }
.at__bubble { position: relative; z-index: 1; display: grid; inline-size: min(100%, 236px); padding: 8px 16px 10px; border-radius: 28px 32px 26px 34px; background: var(--f); }
.at__toy:nth-child(2n) .at__bubble { border-radius: 34px 26px 32px 24px; }
.at__bubble::after { content: ""; position: absolute; inset-block-start: calc(100% - 2px); inset-inline-start: 34%; inline-size: 30px; block-size: 24px; background: inherit; clip-path: polygon(0 0, 100% 0, 60% 100%); }
.at__name { display: flex; align-items: center; min-block-size: 44px; font-size: clamp(17px, 1.35vw, 21px); font-weight: 800; line-height: 1.25; text-decoration: none; }
.at__name:hover { color: ${BRAND}; }
.at__row { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
${AMOUNT_CSS("at__price", "clamp(28px, 2.7vw, 44px)")}
${PLUS_CSS("at__add")}
.at__photo { display: block; inline-size: 112%; aspect-ratio: 1; margin-block-start: 0; ${CUTOUT} transform: rotate(var(--r)); }
.at__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; filter: brightness(1.03); transition: transform 0.5s cubic-bezier(0.3, 1.6, 0.5, 1); }
.at__toy:hover img { transform: translateY(-6%) rotate(8deg); }
.at__box { position: relative; z-index: 1; display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 14px 44px; margin-block-start: -34px; padding: clamp(44px, 4vw, 64px) ${PAD} clamp(30px, 3vw, 48px); background: linear-gradient(${mix(SUN, 55, "#fff")} 20px, ${mix(SUN, 72, WOOD)} 0 26px, transparent 0), ${SUN}; }
.at h2 { color: ${BRAND}; font-size: clamp(52px, 8vw, 138px); font-weight: 700; line-height: 1.16; text-align: center; }
${BTN_CSS("at__all")}
.at__paw { flex: none; inline-size: clamp(60px, 7vw, 112px); color: ${mix(SUN, 70, "#ff9a5c")}; }
.at__paw--1 { transform: rotate(-22deg); }
.at__paw--2 { transform: rotate(18deg); }
${ARROW_CSS}
@media (max-width: 1199px) { .at__paw { display: none; } }
@media (max-width: 899px) {
  .at__box { flex-direction: column; }
  .at__all { inline-size: 100%; }
  .at__toy:nth-child(2n) { margin-block-start: 22px; }
}
@media (min-width: 900px) {
  .at__toys { display: flex; align-items: end; justify-content: center; gap: 0; max-inline-size: 1640px; margin-inline: auto; padding-inline: 20px; }
  .at__toy { flex: 0 1 270px; }
  .at__toy:nth-child(2n) { padding-block-end: clamp(40px, 6vw, 96px); }
  .at__toy:nth-child(2n + 1) { padding-block-start: clamp(60px, 7vw, 110px); }
  .at__box { margin-block-start: clamp(-90px, -5vw, -50px); }
}`,
    schema: { name: bi("صندوق الألعاب", "Toy box"), settings: [...HEAD_SETTINGS, productsSetting(6, { category: 4 }), ...BUY_SETTINGS, ...FIELD_SETTINGS] },
  };
}

/** The parrot's perch runs across the page, and products hang from it. */
export function perch(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="af" dir="{{ shop.dir }}" ${FIELD_VAR}><div class="af__in">
<div class="af__head">${HEADING}${MORE("af__all")}</div>
<div class="af__perch"><span class="af__bar" aria-hidden="true"></span>${picture("image", "af__bird", "(min-width: 900px) 26vw, 46vw", { alt: "image_alt" })}
<ul class="af__list" data-sf-rail>{%- for p in s.items -%}<li class="af__swing"><a class="af__photo" href="{{ p.url }}" tabindex="-1" aria-hidden="true">${photo("(min-width: 900px) 20vw, 56vw")}</a><a class="af__name" href="{{ p.url }}">{{ p.title }}</a><span class="af__row">${amount("af__price")}${buy("af__add", { bare: true, icon: PLUS })}</span></li>{%- endfor -%}</ul></div>
</div></section>
{%- endif -%}`,
    css: `${BASE_CSS}
.af { --bird: clamp(330px, 92vw, 420px); position: relative; box-sizing: border-box; overflow: hidden; background: var(--field); color: ${INK}; }
.af *, .af *::before, .af *::after { box-sizing: border-box; }
.af__in { position: relative; max-inline-size: var(--sf-max-width); margin-inline: auto; padding-block-end: clamp(36px, 4vw, 64px); }
.af__head { display: flex; flex-direction: column; align-items: start; justify-content: center; gap: 16px; padding: 26px ${PAD}; }
.af h2 { font-size: clamp(50px, 8vw, 134px); font-weight: 700; line-height: 1.2; }
${BTN_CSS("af__all")}
.af__perch { position: relative; }
.af__bar { position: absolute; z-index: 1; inset-inline: -50vw; inset-block-start: 0; block-size: 24px; background: linear-gradient(${mix(WOOD, 70, "#fff")} 7px, transparent 0), linear-gradient(transparent 17px, ${mix(WOOD, 76, "#000")} 0), ${WOOD}; }
.af__bird { position: absolute; z-index: 2; inset-inline-end: 0; inset-block-start: calc(var(--bird) * -0.527 + 12px); block-size: var(--bird); inline-size: auto; max-inline-size: none; }
[dir="ltr"] .af__bird { transform: scaleX(-1); }
.af__list { ${RAIL} gap: 16px; margin: 0; padding: 20px ${PAD} 12px; list-style: none; scroll-padding-inline: ${PAD}; }
.af__list::-webkit-scrollbar { display: none; }
.af__swing { --line: 74px; position: relative; display: flex; flex: 0 0 62%; flex-direction: column; min-inline-size: 0; margin-block-start: var(--line); padding: 14px 18px 18px; border-radius: 40px 34px 44px 32px; background: #fff; scroll-snap-align: start; transform-origin: 50% calc(var(--line) * -1); animation: af-swing 5s ease-in-out infinite alternate; }
.af__swing:nth-child(2n) { --line: 116px; animation-duration: 6.2s; animation-direction: alternate-reverse; }
.af__swing::before { content: ""; position: absolute; inset-inline: 22%; inset-block: calc(var(--line) * -1) 100%; border-inline: 5px solid ${INK}; }
@keyframes af-swing { from { transform: rotate(-1.8deg); } to { transform: rotate(1.8deg); } }
.af__photo { display: block; aspect-ratio: 1.12; }
.af__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; filter: brightness(1.03); transition: transform 0.4s ease; }
.af__swing:hover img { transform: scale(1.06); }
.af__name { display: flex; flex: 1; align-items: center; min-block-size: 48px; font-family: var(--sf-font-heading); font-size: clamp(21px, 1.8vw, 29px); font-weight: 700; line-height: 1.3; text-decoration: none; }
.af__name:hover { color: ${BRAND}; }
.af__row { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
${AMOUNT_CSS("af__price", "clamp(38px, 3.4vw, 56px)")}
${PLUS_CSS("af__add")}
${ARROW_CSS}
@media (max-width: 899px) {
  .af__head { max-inline-size: 66%; min-block-size: calc(var(--bird) * 0.527 + 6px); padding-inline-end: 0; }
  .af__bird { inset-inline-end: -4%; }
  .af__swing { --line: 150px; }
  .af__swing:nth-child(2n) { --line: 190px; }
}
@media (min-width: 900px) {
  .af { --bird: clamp(520px, 43vw, 680px); }
  .af__head { flex-direction: row; flex-wrap: wrap; align-items: center; justify-content: start; gap: 14px 40px; min-block-size: calc(var(--bird) * 0.527 + 4px); max-inline-size: 74%; padding-block: clamp(24px, 3vw, 44px); }
  .af__list { gap: clamp(18px, 2.4vw, 40px); overflow: visible; padding-inline-end: calc(var(--bird) * 0.5); }
  .af__swing { flex: 1 1 0; max-inline-size: 400px; }
}
@media (prefers-reduced-motion: reduce) { .af__swing { animation: none; } }`,
    schema: {
      name: bi("منتجات على الغصن", "Products on the perch"),
      settings: [...HEAD_SETTINGS, photoSetting("image", "صورة الطائر (بخلفية شفافة)", "Bird photo (transparent background)"), T("image_alt", "وصف الصورة", "Photo description"), productsSetting(3, { category: 3 }), ...BUY_SETTINGS, bandColour("#8fdc97")],
    },
  };
}

/** Beds: one wobbly photo, and products that sit on wobbly cushions. */
export function cosyCorner(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="ac" dir="{{ shop.dir }}" ${FIELD_VAR}><div class="ac__in">
{%- if s.image -%}<div class="ac__media"${MO.media}>${picture("image", "ac__img", "(min-width: 900px) 46vw, 100vw", { alt: "image_alt" })}</div>{%- endif -%}
<div class="ac__side"><div class="ac__head">${HEADING}${MORE("ac__all")}</div>
<ul class="ac__list">{%- for p in s.items -%}<li class="ac__item"${MO.item}><a class="ac__pad" href="{{ p.url }}" tabindex="-1" aria-hidden="true">${photo("(min-width: 900px) 18vw, 44vw")}</a><div class="ac__words"><a class="ac__name" href="{{ p.url }}">{{ p.title }}</a><span class="ac__row">${amount("ac__price")}${buy("ac__add", { bare: true, icon: PLUS })}</span></div></li>{%- endfor -%}</ul></div>
</div></section>
{%- endif -%}`,
    css: `${BASE_CSS}
.ac { box-sizing: border-box; overflow: hidden; background: var(--field); color: ${INK}; }
.ac * { box-sizing: border-box; }
.ac__in { display: grid; gap: 26px; padding-block-end: clamp(34px, 4vw, 60px); }
.ac__media { overflow: hidden; block-size: 104vw; max-block-size: 640px; margin-block-start: -30px; margin-inline: -6%; border-radius: 0 0 48% 52% / 0 0 24% 34%; }
.ac__img { inline-size: 100%; block-size: 100%; object-fit: cover; object-position: 50% 78%; }
.ac__side { min-inline-size: 0; padding-inline: ${PAD}; }
.ac__head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 14px 28px; }
.ac h2 { font-size: clamp(46px, 5.4vw, 90px); font-weight: 700; line-height: 1.26; }
${BTN_CSS("ac__all")}
.ac__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px 16px; margin: 22px 0 0; padding: 0; list-style: none; }
.ac__item { display: flex; flex-direction: column; min-inline-size: 0; }
.ac__pad { display: block; overflow: hidden; aspect-ratio: 1.08; background: #fff; ${BLOB_A} }
.ac__item:nth-child(3n + 2) .ac__pad { ${BLOB_B} }
.ac__item:nth-child(3n) .ac__pad { border-radius: 52% 48% 60% 40% / 40% 58% 42% 60%; }
.ac__pad img { inline-size: 100%; block-size: 100%; padding: 8%; object-fit: contain; filter: brightness(1.03); transition: transform 0.45s ease; }
.ac__item:hover img { transform: scale(1.07) rotate(3deg); }
.ac__words { display: flex; flex: 1; flex-direction: column; padding: 8px 6px 0; }
.ac__name { display: flex; flex: 1; align-items: center; min-block-size: 46px; font-size: clamp(18px, 1.5vw, 23px); font-weight: 800; line-height: 1.3; text-decoration: none; }
.ac__name:hover { text-decoration: underline; }
.ac__row { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
${AMOUNT_CSS("ac__price", "clamp(28px, 3vw, 50px)")}
${PLUS_CSS("ac__add")}
${ARROW_CSS}
@media (min-width: 900px) {
  .ac__in { grid-template-columns: minmax(0, 0.92fr) minmax(0, 1fr); align-items: stretch; gap: 0; padding-block-end: 0; }
  .ac__in > :only-child { grid-column: 1 / -1; }
  .ac__media { position: relative; block-size: auto; max-block-size: none; min-block-size: 560px; margin-block: -40px; margin-inline: -4% 0; border-radius: 0 40% 54% 0 / 0 46% 52% 0; }
  [dir="rtl"] .ac__media { border-radius: 40% 0 0 54% / 46% 0 0 52%; }
  .ac__img { position: absolute; inset: 0; }
  .ac__side { align-self: center; padding: clamp(34px, 3.4vw, 56px) ${PAD} clamp(34px, 3.4vw, 56px) clamp(28px, 3.6vw, 60px); }
  .ac__list { gap: 24px clamp(22px, 2.6vw, 44px); }
  .ac__pad { aspect-ratio: 1.4; }
  .ac__pad img { padding: 4%; }
}`,
    schema: {
      name: bi("ركن الأسرّة", "Beds corner"),
      settings: [...HEAD_SETTINGS, photoSetting("image", "صورة جانبية", "Side photo"), T("image_alt", "وصف الصورة", "Photo description"), productsSetting(4, { category: 5 }), ...BUY_SETTINGS, bandColour("#ffb3cf")],
    },
  };
}

/** A compact list where every row is a bone. */
export function boneList(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="ao" dir="{{ shop.dir }}"><div class="ao__in"><div class="ao__head">${HEADING}${MORE("ao__all")}</div>
<ul class="ao__list">{%- for p in s.items -%}<li class="ao__bone"${MO.item}><a class="ao__link" href="{{ p.url }}"><span class="ao__photo">${photo("120px")}</span><b class="ao__name">{{ p.title }}</b>${amount("ao__price")}</a>${buy("ao__add", { bare: true, icon: PLUS })}</li>{%- endfor -%}</ul>
</div></section>
{%- endif -%}`,
    css: `${BASE_CSS}
.ao { box-sizing: border-box; overflow: hidden; background: ${INK}; color: var(--sf-paper); }
.ao *, .ao *::before, .ao *::after { box-sizing: border-box; }
.ao__in { max-inline-size: var(--sf-max-width); margin-inline: auto; padding: clamp(34px, 4vw, 66px) ${PAD} clamp(42px, 4.8vw, 78px); }
.ao__head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 14px 28px; }
.ao h2 { color: ${SUN}; font-size: clamp(50px, 7.4vw, 124px); font-weight: 700; line-height: 1.24; }
${BTN_CSS("ao__all", SUN, INK)}
.ao__list { display: grid; gap: 26px; margin: clamp(24px, 2.6vw, 42px) 0 0; padding: 0; list-style: none; }
.ao__bone { --end: 58px; position: relative; display: flex; align-items: center; gap: 10px; min-block-size: 92px; margin-inline: 24px; padding: 6px 10px; background: #fff; color: ${INK}; }
.ao__bone::before, .ao__bone::after { content: ""; position: absolute; inset-block: -8px; inline-size: var(--end); background: radial-gradient(circle closest-side, #fff 98%, transparent) 0 0 / 100% 50% no-repeat, radial-gradient(circle closest-side, #fff 98%, transparent) 0 100% / 100% 50% no-repeat; }
.ao__bone::before { inset-inline-start: calc(var(--end) / -2); }
.ao__bone::after { inset-inline-end: calc(var(--end) / -2); }
.ao__link { position: relative; z-index: 1; display: flex; flex: 1; align-items: center; gap: 0 14px; min-inline-size: 0; text-decoration: none; }
.ao__photo { flex: none; inline-size: 78px; aspect-ratio: 1; }
.ao__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; filter: brightness(1.03); transition: transform 0.35s ease; }
.ao__link:hover img { transform: scale(1.14) rotate(-6deg); }
.ao__name { flex: 1; font-size: clamp(18px, 1.5vw, 23px); font-weight: 800; line-height: 1.3; }
.ao__link:hover .ao__name { color: ${BRAND}; }
${AMOUNT_CSS("ao__price", "clamp(32px, 3vw, 48px)")}
.ao__price { color: ${BRAND}; }
${PLUS_CSS("ao__add")}
.ao__add { position: relative; z-index: 1; background: ${SUN}; color: ${INK}; }
.ao a:focus-visible { outline-color: currentColor; }
${ARROW_CSS}
@media (max-width: 599px) {
  .ao__link { display: grid; grid-template-columns: 74px minmax(0, 1fr); gap: 0 12px; }
  .ao__photo { grid-row: span 2; inline-size: 74px; }
  .ao__name { align-self: end; }
  .ao__price { align-self: start; }
}
@media (min-width: 900px) {
  .ao__list { grid-template-columns: repeat(auto-fit, minmax(420px, 1fr)); gap: 34px clamp(30px, 4vw, 64px); }
  .ao__bone { --end: 68px; min-block-size: 104px; margin-inline: 34px; }
  .ao__photo { inline-size: 92px; }
}`,
    schema: { name: bi("قائمة العظام", "List of bones"), settings: [...HEAD_SETTINGS, productsSetting(8, { source: "best-sellers" }), ...BUY_SETTINGS] },
  };
}

/** The kit newsletter: a photo on one side, the words in a speech bubble that comes out of it. */
export function bubbleNewsletter(): KitSection {
  const base = newsletter();
  return {
    ...base,
    css: `${base.css}
.nl.nl--tone-page { overflow: hidden; background: ${SUN}; }
.nl.nl--photo .nl__inner { max-inline-size: none; gap: 0; padding: 0; }
.nl .nl__media { border-radius: 0; }
.nl.nl--photo .nl__card { position: relative; align-self: center; gap: 18px; margin: 34px ${PAD} 58px; padding: clamp(28px, 3.4vw, 56px); border-radius: 60px 48px 66px 52px; background: #fff; }
.nl .nl__card::before { content: ""; position: absolute; inset-block-end: calc(100% - 4px); inset-inline-start: 52px; inline-size: 54px; block-size: 46px; background: #fff; clip-path: polygon(0 100%, 100% 100%, 20% 0); }
.nl .nl__title { font-size: clamp(42px, 5vw, 86px); font-weight: 700; line-height: 1.26; }
.nl .nl__line { color: ${INK}; font-size: clamp(18px, 1.5vw, 22px); font-weight: 700; }
.nl .nl__form { inline-size: min(100%, 36rem); }
@media (min-width: 900px) {
  .nl.nl--photo .nl__media { min-block-size: 560px; }
  .nl.nl--photo .nl__card { margin: 48px clamp(56px, 5vw, 90px); }
  .nl.nl--has-media .nl__card::before { inset-block: auto 90px; inset-inline-start: -46px; inline-size: 54px; block-size: 60px; clip-path: polygon(100% 0, 100% 100%, 0 70%); }
  .nl.nl--has-media[dir="rtl"] .nl__card::before { clip-path: polygon(0 0, 0 100%, 100% 70%); }
}`,
  };
}

/** The kit header in the hero's sky, a paw before the name. */
export function skyHeader(): KitSection {
  const base = headerBand();
  return {
    ...base,
    css: `${base.css}
.hb .hb__name { display: inline-flex; align-items: center; gap: 10px; font-size: clamp(30px, 3vw, 46px); font-weight: 700; line-height: 1.35; }
.hb .hb__name::before { content: ""; flex: none; inline-size: 0.86em; aspect-ratio: 1; background: ${PAW_BG(BRAND)}; transform: rotate(-14deg); }
.hb .hb__link:hover { background: #fff; }`,
  };
}

/** The kit footer in sky blue behind a white picket fence on the grass, a paw beside the store's name. */
export function fenceFooter(): KitSection {
  const base = footerBand();
  return {
    ...base,
    css: `${base.css}
.fb.fb::before { --p: clamp(34px, 3.6vw, 54px); content: ""; display: block; block-size: calc(var(--p) * 2.5); background: linear-gradient(#fff 0 0) 0 38% / 100% 12px no-repeat, linear-gradient(#fff 0 0) 0 78% / 100% 12px no-repeat, linear-gradient(90deg, #fff 72%, transparent 0) 0 100% / var(--p) calc(100% - var(--p) * 0.36) repeat-x, conic-gradient(from 135deg at 50% 0, #fff 90deg, transparent 0) calc(var(--p) * -0.14) 0 / var(--p) calc(var(--p) * 0.36 + 1px) repeat-x, linear-gradient(${SUN} calc(100% - 44px), #8fdc97 0); }
.fb .fb__in { padding-block-start: clamp(30px, 3.2vw, 52px); }
.fb .fb__name { font-weight: 700; }
.fb .fb__big { color: ${INK}; font-size: clamp(90px, 25vw, 400px); font-weight: 700; line-height: 1.3; }
.fb .fb__big::before { content: ""; display: inline-block; inline-size: 0.5em; aspect-ratio: 1; margin-inline-end: 0.12em; background: ${PAW_BG(BRAND)}; transform: rotate(-14deg); }`,
  };
}
