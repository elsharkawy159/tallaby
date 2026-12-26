/**
 * Halaba's own sections: an arena, every band another playing surface. The
 * hero is the middle of a pitch from above with the ball on its centre spot,
 * categories stand on a split-flap scoreboard, seven products line up on the
 * pitch as shirts whose number is the price (the signature), shoes wait at the
 * staggered start of a running track, clothes hang in the dressing room,
 * weights fill the boxes of a blue court with a net, and the best sellers are
 * magnets on the coach's board. White packshots are multiplied onto light
 * ground only. Every list is the store's own; an empty one draws nothing.
 * Logical CSS, no script. No React here.
 */
import {
  ARROW, ARROW_CSS, BASE_CSS, bi, buy, BUY_SETTINGS, categoriesSetting, CUTOUT, GUTTER, linkSetting, mix, MO, moWords, photo, photoSetting, picture, PLUS,
  productsSetting, RAIL, T, tr,
} from "../_flagship";
import type { KitSection } from "../kit/compose";
import { footerBand } from "../kit/sections/footer-band";
import { headerBand } from "../kit/sections/header-band";
import { newsletter } from "../kit/sections/newsletter";

const INK = "var(--sf-ink)";
const PAGE = "var(--sf-paper)";
const CLAY = "var(--sf-brand)";
const ON_CLAY = "var(--sf-brand-ink)";
const LAMP = "var(--sf-sun)";
const LINE = "#ffffff";
const NIGHT = "#08110c";
const TURF = "#26803d";
const HARD = "#1d5b9b";

/** The surfaces beside the theme's own colours. */
const COLOR = {
  grass: { id: "grass", type: "color", label: bi("لون العشب", "Grass"), default: TURF },
  court: { id: "court", type: "color", label: bi("لون الملعب الصلب", "Hard court"), default: HARD },
  wood: { id: "wood", type: "color", label: bi("لون الخشب", "Wood"), default: "#c98a4b" },
};
const vars = (id: keyof typeof COLOR) => `style="--${id}: {{ s.${id} }}"`;

/** What every section starts with; `--flip` is 1 in English and -1 in Arabic. */
const ROOT = (cls: string) => `${BASE_CSS}
.${cls} { --flip: 1; position: relative; isolation: isolate; box-sizing: border-box; overflow: hidden; color: ${INK}; }
.${cls}[dir="rtl"] { --flip: -1; }
.${cls} *, .${cls} *::before, .${cls} *::after { box-sizing: border-box; }
.${cls} ul { margin: 0; padding: 0; list-style: none; }
.${cls} a { text-decoration: none; }
.${cls} a:focus-visible { outline: 3px solid currentColor; outline-offset: 3px; }`;

/** Mown grass: blades under stripes, `dir` the way the mower went. */
const GRASS = (dir: string, stripe: string) =>
  `repeating-linear-gradient(87deg, ${mix("#fff", 5)} 0 1px, transparent 1px 3px, ${mix("#000", 5)} 3px 4px, transparent 4px 7px), repeating-linear-gradient(${dir}, ${mix("#000", 13)} 0 ${stripe}, transparent ${stripe} calc(${stripe} * 2)), var(--grass)`;

/** How wide a painted field line is. */
const W = "clamp(4px, 0.45vw, 7px)";

const HEAD = (cls: string) => `{%- if s.heading != blank -%}<div class="${cls}__head"><h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>
{%- if s.button != blank and s.link != blank -%}<a class="${cls}__all" href="{{ s.link }}"><span data-setting="button">{{ s.button }}</span>${ARROW}</a>{%- endif -%}</div>{%- endif -%}`;
const HEAD_CSS = (cls: string, bg = INK, ink = PAGE, hover = LAMP) => `
.${cls} h2 { color: inherit; font-size: clamp(44px, 6.9vw, 128px); font-weight: 900; line-height: 1.4; }
.${cls}[dir="ltr"] h2 { font-size: clamp(44px, 6.6vw, 122px); line-height: 1.02; }
.${cls}__head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px 30px; }
.${cls}__all { display: inline-flex; align-items: center; gap: 12px; min-block-size: 58px; padding-inline: 26px; border-radius: 4px; background: ${bg}; color: ${ink}; font-size: 18px; font-weight: 700; transition: background 0.2s ease, color 0.2s ease; }
.${cls}__all:hover { background: ${hover}; color: ${INK}; }
${ARROW_CSS}`;
const HEAD_SETTINGS = [T("heading", "العنوان", "Heading"), T("button", "نص رابط عرض الكل", "View-all text", ["عرض الكل", "View all"]), linkSetting()];

/** The amount as a shirt number: tall and heavy, its currency small beside it. */
const cost = (cls: string) =>
  `{%- assign n = p.price | money_without_currency -%}<span class="${cls}"><b>{{ n }}</b> <small>{{ p.price | money | remove: n | strip }}</small>{%- if p.on_sale -%} <s>{{ p.compare_at_price | money_without_currency }}</s>{%- endif -%}</span>`;
const COST_CSS = (cls: string, size: string) => `
.${cls} { display: inline-flex; align-items: flex-end; gap: 7px; line-height: 1; }
.${cls} b { display: inline-block; font-family: var(--sf-font-heading); font-size: ${size}; font-weight: 900; line-height: 1; transform: scaleY(1.24); transform-origin: 50% 88%; }
.${cls} small { font-size: 13px; font-weight: 700; }
.${cls} s { font-size: 15px; }`;
const NAME = "display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2;";

/** The round add button. */
const add = (cls: string) => buy(cls, { bare: true, icon: PLUS });
const ADD_CSS = (cls: string, bg = CLAY, ink = ON_CLAY) => `
.${cls} { display: grid; flex: none; place-items: center; min-inline-size: 52px; min-block-size: 52px; border-radius: 50%; background: ${bg}; color: ${ink}; transition: transform 0.25s ease, background 0.2s ease; }
.${cls} svg { inline-size: 24px; block-size: 24px; stroke-width: 3; }
.${cls}:hover { background: ${LAMP}; color: ${INK}; transform: scale(1.08); }
.${cls}.is-sold { padding-inline: 8px; background: none; color: inherit; font-size: 13px; font-weight: 700; text-align: center; transform: none; }`;

/** The middle of a pitch from above: the heading's two halves on both sides of the halfway line, the ball on the centre spot. */
export function pitchHero(): KitSection {
  const run = (part: string) => `{%- for w in words ${part}: half -%}{{ w }}{% unless forloop.last %} {% endunless %}{%- endfor -%}`;
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- assign words = s.heading | split: " " -%}{%- assign half = words.size | plus: 1 | divided_by: 2 -%}
{%- capture first -%}${run("limit")}{%- endcapture -%}{%- capture second -%}${run("offset")}{%- endcapture -%}
{%- assign long = false -%}{%- if first.size > 13 or second.size > 13 -%}{%- assign long = true -%}{%- endif -%}
<section class="hh{% if long %} hh--long{% endif %}" dir="{{ shop.dir }}" ${vars("grass")} data-sf-scroll="track" aria-label="${tr("الرئيسية", "Hero")}">
<div class="hh__in">
<h1 data-setting="heading"><span class="hh__a"${MO.head}>{{ first }}</span> <span class="hh__b"${MO.head}>{{ second }}</span></h1>
<div class="hh__spot"><span class="hh__lines" aria-hidden="true"><i></i></span><span class="hh__shade" aria-hidden="true"><i></i><i></i><i></i><i></i></span>${picture("image", "hh__ball", "(min-width: 900px) 34vw, 68vw", { eager: true, alt: "image_alt" })}</div>
<div class="hh__say">{%- if s.line != blank -%}<p data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
{%- if s.button != blank and s.link != blank -%}<a class="hh__btn" href="{{ s.link }}"><span data-setting="button">{{ s.button }}</span>${ARROW}</a>{%- endif -%}</div>
{%- for p in s.items limit: 1 -%}<div class="hh__piece"><a class="hh__what" href="{{ p.url }}"><span class="hh__name">{{ p.title }}</span>${cost("hh__cost")}</a>${add("hh__add")}</div>{%- endfor -%}
</div>
</section>`,
    css: `${ROOT("hh")}
.hh { --ball: clamp(300px, 28vw, 520px); background: radial-gradient(90% 80% at 50% 46%, ${mix("#fff", 17)}, transparent 70%), ${GRASS("180deg", "clamp(74px, 8vw, 140px)")}; color: ${LINE}; }
.hh::before, .hh::after { content: ""; position: absolute; z-index: -1; inset-block: 0; inset-inline-start: clamp(10px, 1.8vw, 34px); inline-size: ${W}; background: ${LINE}; }
.hh::after { inset-inline: auto clamp(10px, 1.8vw, 34px); }
.hh__in { display: grid; grid-template-columns: minmax(0, 1fr) var(--ball) minmax(0, 1fr); align-items: center; column-gap: clamp(60px, 6.4vw, 118px); padding: clamp(14px, 1.6vw, 34px) clamp(34px, 5vw, 96px) clamp(26px, 2.6vw, 50px); }
.hh h1 { display: contents; }
.hh__a, .hh__b { position: relative; z-index: 1; grid-column: 1 / -1; color: ${LINE}; font-family: var(--sf-font-heading); font-size: clamp(56px, 12.6vw, 240px); font-weight: 900; line-height: 1.36; text-align: center; white-space: nowrap; }
.hh__a { grid-row: 1; }
.hh__b { grid-row: 3; }
.hh[dir="ltr"] .hh__a, .hh[dir="ltr"] .hh__b { font-size: clamp(52px, 12.8vw, 244px); line-height: 1.04; }
.hh--long .hh__a, .hh--long .hh__b, .hh--long[dir="ltr"] .hh__a, .hh--long[dir="ltr"] .hh__b { font-size: clamp(34px, 7vw, 132px); white-space: normal; }
.hh__spot { position: relative; z-index: 2; grid-area: 2 / 2; display: grid; place-items: center; aspect-ratio: 1; margin-block: clamp(-86px, -4.6vw, -30px); }
.hh[dir="rtl"] { --ball: clamp(290px, 26vw, 480px); }
.hh[dir="rtl"] .hh__spot { margin-block: clamp(-74px, -4vw, -26px) clamp(-34px, -1.8vw, -10px); }
.hh[dir="ltr"] .hh__spot { margin-block: clamp(-40px, -1.6vw, -10px); }
.hh__lines { position: absolute; z-index: -2; inset: -24%; border: ${W} solid ${LINE}; border-radius: 50%; }
.hh__lines i { position: absolute; inset-block-start: calc(50% - ${W} / 2); inset-inline: -200vw; block-size: ${W}; background: ${LINE}; }
.hh__shade { position: absolute; z-index: -1; inset: 0; }
.hh__shade i { position: absolute; inset-block-start: 50%; inset-inline-start: 50%; inline-size: 88%; block-size: 62%; border-radius: 50%; background: radial-gradient(closest-side, ${mix("#04180b", 62)}, ${mix("#04180b", 40)} 60%, transparent); transform: translate(calc(var(--flip) * -50%), -50%) rotate(var(--r)) translateX(34%); }
.hh__shade i:nth-child(1) { --r: 28deg; }
.hh__shade i:nth-child(2) { --r: 152deg; }
.hh__shade i:nth-child(3) { --r: 208deg; }
.hh__shade i:nth-child(4) { --r: 332deg; }
.hh__ball { inline-size: 100%; block-size: 100%; object-fit: contain; transform: rotate(calc((var(--sf-progress, 0.5) - 0.5) * 150deg)); }
.hh__say { position: relative; z-index: 3; grid-area: 2 / 1; display: grid; justify-items: start; gap: 40px; }
.hh__say p { max-inline-size: 15em; font-size: clamp(18px, 1.65vw, 27px); font-weight: 700; line-height: 1.5; }
.hh__btn { display: inline-flex; align-items: center; justify-content: center; gap: 14px; min-block-size: 66px; padding-inline: 30px; border-radius: 4px; background: ${LINE}; color: ${INK}; font-size: clamp(18px, 1.5vw, 23px); font-weight: 800; transition: background 0.2s ease; }
.hh__btn:hover { background: ${LAMP}; }
.hh__piece { position: relative; z-index: 3; grid-area: 2 / 3; justify-self: end; display: flex; align-items: center; justify-content: space-between; gap: clamp(14px, 1.6vw, 30px); max-inline-size: 100%; padding: clamp(14px, 1.4vw, 26px) clamp(16px, 1.6vw, 30px); border-radius: 4px; background: ${LINE}; color: ${INK}; }
.hh__what { display: grid; gap: 14px; min-inline-size: 0; }
.hh__name { ${NAME} font-size: clamp(16px, 1.45vw, 23px); font-weight: 700; line-height: 1.4; }
${COST_CSS("hh__cost", "clamp(50px, 5vw, 94px)")}
${ADD_CSS("hh__add")}
.hh .hh__add { min-inline-size: 60px; min-block-size: 60px; }
${ARROW_CSS}
@media (max-width: 899px) {
  .hh, .hh[dir="rtl"] { --ball: min(66vw, 330px); }
  .hh__in { grid-template-columns: minmax(0, 1fr); justify-items: center; padding: 6px 24px 26px; }
  .hh__a, .hh__b { font-size: 13.8vw; }
  .hh[dir="ltr"] .hh__a, .hh[dir="ltr"] .hh__b { font-size: 13.4vw; }
  .hh--long .hh__a, .hh--long .hh__b, .hh--long[dir="ltr"] .hh__a, .hh--long[dir="ltr"] .hh__b { font-size: 10.4vw; }
  .hh__spot { grid-area: 2 / 1; inline-size: var(--ball); margin-block: -20px; }
  .hh[dir="rtl"] .hh__spot { margin-block: -12px 0; }
  .hh[dir="ltr"] .hh__a { padding-block-start: 10px; }
  .hh[dir="ltr"] .hh__spot { margin-block: 2px; }
  .hh__lines { inset: -15%; }
  .hh__say { grid-area: 4 / 1; inline-size: 100%; justify-items: center; gap: 12px; }
  .hh__say p { max-inline-size: 19em; font-size: 17px; text-align: center; }
  .hh__btn { inline-size: 100%; min-block-size: 60px; }
  .hh__piece { grid-area: 5 / 1; justify-content: space-between; inline-size: 100%; margin-block-start: 12px; }
}
@media (prefers-reduced-motion: reduce) { .hh__ball { transform: none; } }`,
    schema: {
      name: bi("هيرو الملعب من أعلى", "Hero, the pitch from above"),
      settings: [
        T("heading", "العنوان", "Heading", ["كرات وأحذية جديدة", "New balls and boots"]),
        T("line", "الوصف", "Description", ["", ""], "textarea"),
        T("button", "نص الزر", "Button text", ["تسوّق الآن", "Shop now"]),
        linkSetting(),
        photoSetting("image", "صورة على نقطة المنتصف (بخلفية شفافة)", "Photo on the centre spot (transparent background)"),
        T("image_alt", "وصف الصورة", "Photo description"),
        productsSetting(1, { source: "featured", label: ["المنتج بجانب الكرة", "Product beside the ball"] }),
        ...BUY_SETTINGS,
        COLOR.grass,
      ],
    },
  };
}

/** The categories on a split-flap scoreboard: a photo flap over a name flap, one seam through each. */
export function flapBoard(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.categories.size > 0 -%}
<section class="hs" dir="{{ shop.dir }}">
<div class="hs__lamps" aria-hidden="true"></div>
<div class="hs__in">
{%- if s.heading != blank -%}<h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
<ul class="hs__list">{%- for c in s.categories -%}<li${MO.item}><a class="hs__item" href="{{ c.url }}"><span class="hs__flap hs__flap--photo">{%- if c.image -%}<img src="{{ c.image | image_url }}" alt="" loading="lazy" decoding="async" sizes="(min-width: 900px) 30vw, 46vw">{%- endif -%}</span><span class="hs__flap hs__flap--name"><b>{{ c.title }}</b></span></a></li>{%- endfor -%}</ul>
</div>
</section>
{%- endif -%}`,
    css: `${ROOT("hs")}
.hs { background: ${NIGHT}; color: ${LAMP}; }
.hs__lamps { block-size: 26px; background: radial-gradient(circle, ${LAMP} 0 5px, transparent 6px) 50% 50% / 26px 26px repeat-x; }
.hs__in { padding: clamp(18px, 2vw, 40px) ${GUTTER} clamp(38px, 4.4vw, 84px); }
.hs h2 { margin-block-end: clamp(12px, 1.6vw, 30px); color: ${LAMP}; font-size: clamp(42px, 7.6vw, 142px); font-weight: 900; line-height: 1.4; text-align: center; }
.hs[dir="ltr"] h2 { margin-block: 16px clamp(24px, 3vw, 54px); line-height: 1.02; }
.hs__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.hs__item { display: grid; gap: 5px; padding: 5px; border-radius: 10px; background: #26332b; }
.hs__flap { position: relative; isolation: isolate; display: grid; place-items: center; overflow: hidden; border-radius: 6px; }
.hs__flap::after { content: ""; position: absolute; inset-inline: 0; inset-block-start: calc(50% - 1px); block-size: 3px; background: ${NIGHT}; }
.hs__flap--name::after { z-index: -1; }
.hs__flap::before { content: ""; position: absolute; z-index: 1; inset-inline: 0; inset-block-start: calc(50% - 8px); block-size: 17px; background: linear-gradient(90deg, #74857b 0 7px, transparent 7px calc(100% - 7px), #74857b calc(100% - 7px)); }
.hs__flap--photo { aspect-ratio: 1.24; background: #fff; }
.hs__flap--photo::after { z-index: -1; }
.hs__flap--photo img { position: absolute; inset: 4%; inline-size: 92%; block-size: 92%; object-fit: contain; transition: transform 0.35s ease; }
.hs__item:hover img { transform: scale(1.07); }
.hs__flap--name { min-block-size: clamp(82px, 8.4vw, 156px); padding: 6px 10px 12px; background: linear-gradient(#2a3830 50%, #1a2620 50%); }
.hs__flap--name b { font-family: var(--sf-font-heading); font-size: clamp(22px, 3.5vw, 66px); font-weight: 900; line-height: 1.3; text-align: center; }
.hs__item:hover .hs__flap--name { background: linear-gradient(${LAMP} 50%, color-mix(in srgb, ${LAMP} 88%, #000) 50%); color: ${INK}; }
@media (max-width: 899px) { .hs__list li:first-child:nth-last-child(odd) { grid-column: 1 / -1; } .hs__in { padding-inline: 14px; } }
@media (min-width: 900px) {
  .hs__list { display: flex; flex-wrap: wrap; justify-content: center; gap: clamp(12px, 1.3vw, 24px); }
  .hs__list li { flex: 1 1 30%; max-inline-size: 640px; }
  .hs__flap--photo { aspect-ratio: 1.62; }
}`,
    schema: { name: bi("الأقسام على لوحة النتائج", "Categories on the scoreboard"), settings: [T("heading", "العنوان", "Heading"), categoriesSetting(6)] },
  };
}

/** A football shirt seen from the back. */
const SHIRT = "polygon(27% 0, 35% 4.6%, 50% 6.4%, 65% 4.6%, 73% 0, 100% 16%, 94% 36%, 85% 32%, 85% 100%, 15% 100%, 15% 32%, 6% 36%, 0 16%)";
const COLLAR = "polygon(27% 0, 35% 4.6%, 50% 6.4%, 65% 4.6%, 73% 0, 69% 6.4%, 50% 10.6%, 31% 6.4%)";

/** The line-up (the signature): seven products in a 1-2-3-1 on the whole pitch, each a shirt with its price as the number. */
export function lineUp(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="hl" dir="{{ shop.dir }}" ${vars("grass")}>
${HEAD("hl")}
<div class="hl__pitch"><span class="hl__lines" aria-hidden="true"><i class="hl__mid"></i><i class="hl__circle"></i><i class="hl__box hl__box--a"></i><i class="hl__box hl__box--b"></i><i class="hl__goal hl__goal--a"></i><i class="hl__goal hl__goal--b"></i><i class="hl__corner"></i><i class="hl__corner"></i><i class="hl__corner"></i><i class="hl__corner"></i></span>
<ul class="hl__team{% if s.items.size < 6 %} hl__team--few{% endif %}">{%- for p in s.items limit: 7 -%}<li class="hl__player"${MO.item}><a class="hl__shirt" href="{{ p.url }}"><span class="hl__photo">${photo("(min-width: 900px) 18vw, 42vw")}</span><span class="hl__name">{{ p.title }}</span>${cost("hl__cost")}</a>${add("hl__add")}</li>{%- endfor -%}</ul></div>
</section>
{%- endif -%}`,
    css: `${ROOT("hl")}
.hl { padding: clamp(22px, 2.6vw, 48px) clamp(10px, 1.8vw, 34px) clamp(26px, 2.6vw, 50px); background: ${GRASS("90deg", "clamp(80px, 8.33vw, 160px)")}; color: ${LINE}; }
${HEAD_CSS("hl", LINE, INK)}
.hl__head { margin-block-end: clamp(12px, 1.6vw, 30px); padding-inline: clamp(8px, 2.2vw, 40px); }
.hl__pitch { position: relative; isolation: isolate; overflow: hidden; border: ${W} solid ${LINE}; }
.hl__lines { position: absolute; z-index: -1; inset: 0; }
.hl__lines i { position: absolute; border: ${W} solid ${LINE}; }
.hl__lines .hl__mid { inset-block: 0; inset-inline-start: calc(50% - ${W} / 2); border-width: 0; border-inline-start-width: ${W}; }
.hl__lines .hl__circle { inset-block-start: 50%; inset-inline-start: 50%; inline-size: 25%; aspect-ratio: 1; border-radius: 50%; transform: translate(calc(var(--flip) * -50%), -50%); }
.hl__box { inset-block: 20%; inline-size: 17%; }
.hl__goal { inset-block: 36%; inline-size: 6.4%; }
.hl__lines .hl__box--a, .hl__lines .hl__goal--a { inset-inline-start: 0; border-inline-start: 0; }
.hl__lines .hl__box--b, .hl__lines .hl__goal--b { inset-inline-end: 0; border-inline-end: 0; }
.hl__lines .hl__corner { inline-size: 74px; block-size: 74px; border-radius: 50%; }
.hl__corner:nth-of-type(7) { inset-block-start: -37px; inset-inline-start: -37px; }
.hl__corner:nth-of-type(8) { inset-block-start: -37px; inset-inline-end: -37px; }
.hl__corner:nth-of-type(9) { inset-block-end: -37px; inset-inline-start: -37px; }
.hl__corner:nth-of-type(10) { inset-block-end: -37px; inset-inline-end: -37px; }
.hl__team { display: grid; }
.hl__player { position: relative; filter: drop-shadow(0 10px 7px ${mix("#04180b", 52)}); }
.hl__shirt { --cloth: #fff; isolation: isolate; position: relative; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; block-size: 100%; padding: 12% 18% 6.5%; background: linear-gradient(90deg, transparent 80%, ${mix("#0b2a18", 13)} 86%, transparent 86%), linear-gradient(90deg, ${mix("#0b2a18", 13)} 14%, transparent 21%), var(--cloth); clip-path: ${SHIRT}; color: ${INK}; text-align: center; transition: transform 0.3s ease; }
.hl__shirt::before { content: ""; position: absolute; inset: 0; background: ${CLAY}; clip-path: ${COLLAR}; }
.hl__player:first-child .hl__shirt { --cloth: #bfe0ff; }
.hl__player:first-child .hl__shirt::before { background: ${INK}; }
.hl__player:hover .hl__shirt { transform: translateY(-6px); }
.hl__photo { display: block; flex: 1; min-block-size: 0; inline-size: 100%; }
.hl__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; ${CUTOUT} transform: scale(1.1); }
.hl__name { ${NAME} font-size: clamp(14px, 1.15vw, 19px); font-weight: 700; line-height: 1.3; }
${COST_CSS("hl__cost", "clamp(36px, 4vw, 72px)")}
.hl .hl__cost { margin-block-start: clamp(8px, 0.9vw, 16px); }
.hl__cost s { display: none; }
${ADD_CSS("hl__add", INK, PAGE)}
.hl .hl__add { position: absolute; inset-block-start: 41%; inset-inline-end: 0; }
.hl .hl__add.is-sold { inset-block-start: 36%; padding: 4px 8px; border-radius: 4px; background: ${INK}; color: ${PAGE}; }
@media (min-width: 900px) {
  .hl__team { grid-template-columns: repeat(4, minmax(0, 1fr)); grid-template-rows: repeat(6, clamp(134px, 10.8vw, 206px)); padding-block: 12px; }
  .hl__player { inline-size: min(100%, clamp(262px, 21.4vw, 410px)); justify-self: center; margin-block: 6px; }
  .hl__player:nth-child(1) { grid-area: 3 / 1 / 5 / 2; }
  .hl__player:nth-child(2) { grid-area: 2 / 2 / 4 / 3; }
  .hl__player:nth-child(3) { grid-area: 4 / 2 / 6 / 3; }
  .hl__player:nth-child(4) { grid-area: 1 / 3 / 3 / 4; }
  .hl__player:nth-child(5) { grid-area: 3 / 3 / 5 / 4; }
  .hl__player:nth-child(6) { grid-area: 5 / 3 / 7 / 4; }
  .hl__player:nth-child(7) { grid-area: 3 / 4 / 5 / 5; }
  .hl__team--few { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-evenly; gap: 20px; padding-block: 60px; }
  .hl__team--few .hl__player { block-size: clamp(300px, 24vw, 440px); }
}
@media (max-width: 899px) {
  .hl { background: ${GRASS("180deg", "92px")}; }
  .hl__team { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px 4px; padding: 22px 4px 26px; }
  .hl__player { block-size: 226px; }
  .hl__player:first-child { grid-column: 1 / -1; justify-self: center; inline-size: 230px; block-size: 262px; }
  .hl .hl__cost { gap: 3px; }
  .hl__player:not(:first-child) .hl__cost b { font-size: 31px; }
  .hl__cost small { font-size: 10px; }
  .hl__shirt { padding-inline: 15.5%; }
  .hl__name { padding-inline: 4px; }
  .hl__player:first-child:last-child { inline-size: 280px; block-size: 320px; }
  .hl__lines .hl__mid { inset-block: calc(50% - 2px) auto; inset-inline: 0; border-width: ${W} 0 0; }
  .hl__lines .hl__circle { inline-size: 62%; }
  .hl__lines .hl__box { inset-inline: 17%; inline-size: auto; block-size: 150px; border: ${W} solid ${LINE}; }
  .hl__lines .hl__goal { inset-inline: 33%; inline-size: auto; block-size: 60px; border: ${W} solid ${LINE}; }
  .hl__lines .hl__box--a, .hl__lines .hl__goal--a { inset-block: 0 auto; border-block-start: 0; }
  .hl__lines .hl__box--b, .hl__lines .hl__goal--b { inset-block: auto 0; border-block-end: 0; }
}`,
    schema: {
      name: bi("تشكيلة المنتجات على الملعب", "The line-up on the pitch"),
      settings: [...HEAD_SETTINGS, productsSetting(7, { source: "newest" }), ...BUY_SETTINGS, COLOR.grass],
    },
  };
}

/** The staggered start of a running track: one lane a product, on a runner's bib. */
export function trackLanes(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="ht" dir="{{ shop.dir }}">
${HEAD("ht")}
<ul class="ht__track">{%- for p in s.items -%}<li class="ht__lane" style="--i: {{ forloop.index0 }}"${MO.item}><span class="ht__no" aria-hidden="true">{{ forloop.index }}</span><div class="ht__bib"><a class="ht__what" href="{{ p.url }}"><span class="ht__photo">${photo("(min-width: 900px) 20vw, 38vw")}</span><span class="ht__name">{{ p.title }}</span>${cost("ht__cost")}</a>${add("ht__add")}</div></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${ROOT("ht")}
.ht { padding-block: clamp(26px, 3vw, 58px) 0; background: radial-gradient(circle, ${mix("#000", 16)} 0 1px, transparent 1.6px) 0 0 / 7px 7px, radial-gradient(circle, ${mix("#fff", 16)} 0 1px, transparent 1.6px) 3px 4px / 9px 9px, ${CLAY}; color: ${ON_CLAY}; }
${HEAD_CSS("ht", LINE, INK)}
.ht__head { margin-block-end: clamp(14px, 1.8vw, 34px); padding-inline: ${GUTTER}; }
.ht__track { border-block-end: ${W} solid ${LINE}; }
.ht__lane { display: flex; align-items: center; gap: 14px; padding: 9px 14px; border-block-start: ${W} solid ${LINE}; }
.ht__no { flex: none; inline-size: 0.95em; font-family: var(--sf-font-heading); font-size: clamp(56px, 7vw, 132px); font-weight: 900; line-height: 1; text-align: center; transform: scaleY(1.3); }
.ht__bib { position: relative; display: flex; flex: 1; align-items: center; gap: 8px; min-inline-size: 0; min-block-size: 122px; padding: 8px 14px; border-radius: 3px; background: ${["0 0", "100% 0", "0 100%", "100% 100%"].map((at) => `radial-gradient(circle, #8b968f 0 4px, transparent 5px) ${at} / 26px 26px no-repeat`).join(", ")}, #fff; color: ${INK}; box-shadow: 0 8px 0 ${mix("#000", 24)}; transition: transform 0.4s cubic-bezier(0.2, 0.7, 0.2, 1); }
.ht__bib:hover { transform: translateX(calc(var(--flip) * 22px)); }
.ht__what { display: grid; flex: 1; grid-template-columns: 42% minmax(0, 1fr); align-items: center; gap: 6px 10px; min-inline-size: 0; }
.ht__photo { display: block; overflow: hidden; grid-row: span 2; aspect-ratio: 1.36; }
.ht__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; transform: scale(1.26); }
.ht__name { ${NAME} -webkit-line-clamp: 3; align-self: end; font-size: clamp(16px, 1.55vw, 26px); font-weight: 700; line-height: 1.35; }
${COST_CSS("ht__cost", "clamp(34px, 4.6vw, 84px)")}
.ht .ht__cost { align-self: start; padding-block-start: 6px; }
${ADD_CSS("ht__add")}
@media (min-width: 900px) {
  .ht__lane { gap: clamp(20px, 2.4vw, 44px); padding: 10px clamp(18px, 2.4vw, 46px); padding-inline-start: calc(clamp(18px, 2.4vw, 46px) + var(--i) * 4vw); }
  .ht__bib { flex: 0 0 64%; min-block-size: clamp(128px, 11vw, 210px); padding: 6px clamp(26px, 2.6vw, 48px); }
  .ht__bib::before { content: ""; position: absolute; inset-block: calc(-10px - ${W}) -10px; inset-inline-end: calc(100% + clamp(8px, 1vw, 18px)); inline-size: ${W}; background: ${LINE}; }
  .ht__what { grid-template-columns: 27% minmax(0, 1fr) auto; gap: clamp(14px, 2vw, 36px); }
  .ht__photo { grid-row: auto; }
  .ht__name { align-self: center; }
  .ht .ht__cost { align-self: center; }
  .ht .ht__add { min-inline-size: 66px; min-block-size: 66px; }
}`,
    schema: { name: bi("مضمار الجري", "The running track"), settings: [...HEAD_SETTINGS, productsSetting(5, { category: 2, offset: 3 }), ...BUY_SETTINGS] },
  };
}

/** The dressing room: wooden bays side by side, a piece of kit hanging in each, its price on the seat. */
export function dressingRoom(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="hd" dir="{{ shop.dir }}" ${vars("wood")}>
${HEAD("hd")}
<ul class="hd__room" data-sf-rail>{%- for p in s.items -%}<li class="hd__bay"${MO.item}><a class="hd__link" href="{{ p.url }}"><span class="hd__plate">{{ p.title }}</span><span class="hd__hang">${photo("(min-width: 900px) 24vw, 66vw")}</span></a><span class="hd__seat">${cost("hd__cost")}${add("hd__add")}</span></li>{%- endfor -%}</ul>
<div class="hd__floor" aria-hidden="true"></div>
</section>
{%- endif -%}`,
    css: `${ROOT("hd")}
.hd { --grain: repeating-linear-gradient(91deg, ${mix("#4a2407", 12)} 0 2px, transparent 2px 9px, ${mix("#fff", 9)} 9px 11px, transparent 11px 23px); background: ${PAGE}; }
${HEAD_CSS("hd")}
.hd h2 { font-size: clamp(44px, 6vw, 112px); }
.hd[dir="ltr"] h2 { font-size: clamp(44px, 6vw, 112px); }
.hd__head { padding: clamp(24px, 2.8vw, 54px) ${GUTTER} clamp(16px, 1.8vw, 34px); }
.hd__room { ${RAIL} border-block-start: clamp(16px, 1.5vw, 26px) solid color-mix(in srgb, var(--wood) 78%, #2b1202); background: var(--grain), var(--wood); }
.hd__room::-webkit-scrollbar { display: none; }
.hd__bay { display: flex; flex: 0 0 66%; flex-direction: column; scroll-snap-align: start; padding-inline: clamp(9px, 0.9vw, 16px); border-inline-end: 3px solid ${mix("#2b1202", 45)}; }
.hd__link { display: flex; flex: 1; flex-direction: column; }
.hd__plate { display: grid; place-content: center; min-block-size: 4.1em; padding: 8px 6px; color: #2b1202; font-size: clamp(17px, 1.45vw, 24px); font-weight: 800; line-height: 1.35; text-align: center; }
.hd__hang { min-block-size: clamp(220px, 18vw, 340px); position: relative; isolation: isolate; display: block; flex: 1; overflow: hidden; padding: 24px 0 0; background: linear-gradient(90deg, ${mix("#2b1202", 26)}, transparent 11%, transparent 89%, ${mix("#2b1202", 26)}), linear-gradient(${mix("#2b1202", 32)}, transparent 16%), #fff; }
.hd__hang::before { content: ""; position: absolute; inset-block-start: 0; inset-inline-start: calc(50% - 7px); inline-size: 14px; block-size: 34px; border: 4px solid ${INK}; border-block-start: 0; border-radius: 0 0 9px 9px; }
.hd__hang img { inline-size: 100%; aspect-ratio: 0.94; object-fit: contain; object-position: 50% 0; ${CUTOUT} transform-origin: 50% 0; transition: transform 0.45s ease; }
.hd__link:hover img { transform: rotate(calc(var(--flip) * 2.5deg)) scale(1.03); }
.hd__seat { position: relative; display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-inline: calc(clamp(9px, 0.9vw, 16px) * -1); padding: clamp(16px, 1.5vw, 26px) clamp(14px, 1.3vw, 24px); border-block-start: 7px solid ${mix("#fff", 26, CLAY)}; background: ${CLAY}; color: ${ON_CLAY}; }
${COST_CSS("hd__cost", "clamp(46px, 3.9vw, 70px)")}
.hd__cost { flex-wrap: wrap; }
${ADD_CSS("hd__add", LINE, INK)}
.hd__floor { block-size: clamp(26px, 2.6vw, 46px); background: linear-gradient(${mix("#000", 46)}, transparent), var(--grain), color-mix(in srgb, var(--wood) 70%, #2b1202); }
@media (min-width: 900px) { .hd__bay { flex: 1 0 19%; min-inline-size: 230px; max-inline-size: 480px; } .hd__bay:last-child { border: 0; } }`,
    schema: { name: bi("غرفة الملابس", "The dressing room"), settings: [...HEAD_SETTINGS, productsSetting(5, { category: 3 }), ...BUY_SETTINGS, COLOR.wood] },
  };
}

/** A blue court from above: the picture and heading on one side of the net, a product in every box of the other. */
export function hardCourt(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="hc" dir="{{ shop.dir }}" ${vars("court")}>
<div class="hc__court">
<div class="hc__side"><span class="hc__arc" aria-hidden="true"></span>${HEAD("hc")}${picture("image", "hc__img", "(min-width: 900px) 50vw, 100vw", { alt: "image_alt" })}</div>
<div class="hc__net" aria-hidden="true"></div>
<ul class="hc__boxes">{%- for p in s.items -%}<li class="hc__box"${MO.item}><a class="hc__link" href="{{ p.url }}"><span class="hc__photo">${photo("(min-width: 900px) 22vw, 46vw")}</span><span class="hc__name">{{ p.title }}</span></a><span class="hc__foot">${cost("hc__cost")}${add("hc__add")}</span></li>{%- endfor -%}</ul>
</div>
</section>
{%- endif -%}`,
    css: `${ROOT("hc")}
.hc { padding: clamp(14px, 1.8vw, 34px); background: color-mix(in srgb, var(--court) 68%, #06182c); color: ${LINE}; }
${HEAD_CSS("hc", LINE, INK)}
.hc h2, .hc[dir="ltr"] h2 { font-size: clamp(46px, 5.6vw, 104px); }
.hc__court { display: grid; border: ${W} solid ${LINE}; background: var(--court); }
.hc__side { position: relative; isolation: isolate; display: flex; flex-direction: column; overflow: hidden; min-inline-size: 0; padding: clamp(18px, 2.4vw, 46px); }
.hc__head { flex-direction: column; align-items: flex-start; }
.hc__arc { position: absolute; z-index: -1; inset-block-end: -20%; inset-inline-start: 50%; inline-size: 104%; aspect-ratio: 1; border: ${W} solid ${LINE}; border-radius: 50%; background: color-mix(in srgb, var(--court) 80%, #fff); transform: translateX(calc(var(--flip) * -50%)); }
.hc__img { inline-size: 100%; margin-block: auto; object-fit: contain; filter: drop-shadow(0 26px 16px ${mix("#031224", 58)}); transform: rotate(-9deg); }
.hc__net { min-block-size: 30px; border: solid ${LINE}; border-width: 9px 0 3px; background: repeating-linear-gradient(45deg, ${mix("#fff", 70)} 0 2px, transparent 2px 9px), repeating-linear-gradient(-45deg, ${mix("#fff", 70)} 0 2px, transparent 2px 9px), ${mix("#031224", 55)}; }
.hc__boxes { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: ${W}; background: ${LINE}; }
.hc__box { isolation: isolate; display: flex; flex-direction: column; padding: 12px 12px 14px; background: color-mix(in srgb, var(--court) 26%, #fff); color: ${INK}; transition: background 0.25s ease; }
.hc__box:nth-child(4n + 2), .hc__box:nth-child(4n) { background: color-mix(in srgb, var(--court) 14%, #fff); }
.hc__boxes li:hover { background: ${LAMP}; }
.hc__box:last-child:nth-child(odd) { grid-column: 1 / -1; }
.hc__link { display: flex; flex: 1; flex-direction: column; gap: 4px; }
.hc__photo { display: block; flex: 1; aspect-ratio: 1.12; max-block-size: 420px; }
.hc__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; ${CUTOUT} transition: transform 0.35s ease; }
.hc__link:hover img { transform: scale(1.06); }
.hc__name { ${NAME} min-block-size: 2.7em; font-size: clamp(16px, 1.3vw, 21px); font-weight: 700; line-height: 1.35; }
.hc__foot { display: flex; align-items: flex-end; justify-content: space-between; gap: 6px; padding-block-start: 8px; }
${COST_CSS("hc__cost", "clamp(33px, 3.3vw, 60px)")}
.hc .hc__cost { padding-block-end: 8px; }
${ADD_CSS("hc__add", INK, PAGE)}
@media (max-width: 899px) { .hc { padding: 10px; } .hc__img { margin-block: 8px 14px; } .hc__arc { inset-block-end: -46%; inline-size: 116%; } .hc__cost { flex-direction: column-reverse; align-items: flex-start; gap: 10px; } .hc__cost small { font-size: 12px; } .hc__cost b { font-size: 30px; } }
@media (min-width: 900px) {
  .hc__court { grid-template-columns: minmax(0, 0.76fr) clamp(26px, 2.4vw, 44px) minmax(0, 1.24fr); }
  .hc__boxes { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .hc__box:last-child:nth-child(odd) { grid-column: auto; }
  .hc__box:last-child:nth-child(3n + 2) { grid-column: span 2; }
  .hc__box:last-child:nth-child(3n + 1) { grid-column: 1 / -1; }
  .hc__net { border-width: 0; border-inline-width: 9px 3px; }
  .hc__box { padding: clamp(14px, 1.4vw, 26px); }
}`,
    schema: {
      name: bi("ملعب صلب بشبكة", "A hard court with a net"),
      settings: [
        ...HEAD_SETTINGS,
        productsSetting(6, { category: 4 }),
        photoSetting("image", "صورة المنتج (بخلفية شفافة)", "Product photo (transparent background)"),
        T("image_alt", "وصف الصورة", "Photo description"),
        ...BUY_SETTINGS,
        COLOR.court,
      ],
    },
  };
}

/** The coach's board: eight products as magnets over a drawn pitch, beside a photo from the side of the grass. */
export function coachBoard(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="hm{% if s.image == blank %} hm--plain{% endif %}" dir="{{ shop.dir }}">
{%- if s.image != blank -%}<div class="hm__photo"${MO.media}>${picture("image", "hm__img", "(min-width: 900px) 38vw, 100vw", { alt: "image_alt" })}</div>{%- endif -%}
<div class="hm__board">
<svg class="hm__plan" viewBox="0 0 900 900" preserveAspectRatio="none" fill="none" stroke="currentColor" stroke-width="5" aria-hidden="true"><path vector-effect="non-scaling-stroke" d="M450 0V900M340 450a110 160 0 1 0 220 0a110 160 0 1 0-220 0M0 230H130V670H0M900 230H770V670H900"/></svg>
${HEAD("hm")}
<ul class="hm__list">{%- for p in s.items -%}<li class="hm__item"${MO.item}><a class="hm__link" href="{{ p.url }}"><span class="hm__magnet">${photo("150px")}</span><span class="hm__name">{{ p.title }}</span>${cost("hm__cost")}</a>${add("hm__add")}</li>{%- endfor -%}</ul>
</div>
</section>
{%- endif -%}`,
    css: `${ROOT("hm")}
.hm { display: grid; background: ${PAGE}; }
.hm__photo { aspect-ratio: 1.12; }
.hm__img { inline-size: 100%; block-size: 100%; object-fit: cover; object-position: 50% 62%; }
.hm__board { position: relative; isolation: isolate; min-inline-size: 0; padding: clamp(20px, 2.6vw, 52px) clamp(14px, 3vw, 60px) clamp(26px, 3vw, 58px); border: clamp(10px, 1vw, 18px) solid #aeb9b1; border-block-end-width: clamp(18px, 1.8vw, 30px); background: linear-gradient(115deg, transparent 30%, #fff 42%, transparent 54%), ${PAGE}; }
.hm__plan { position: absolute; z-index: -1; inset: 18px; inline-size: calc(100% - 36px); block-size: calc(100% - 36px); color: ${mix(TURF, 24)}; }
${HEAD_CSS("hm", CLAY, ON_CLAY)}
.hm h2 { font-size: clamp(44px, 5.8vw, 108px); }
.hm[dir="ltr"] h2 { font-size: clamp(42px, 4.8vw, 92px); }
.hm__list { display: grid; }
.hm .hm__list { margin-block-start: clamp(10px, 1.6vw, 28px); }
.hm__item { --team: ${CLAY}; position: relative; display: flex; align-items: center; gap: 8px; padding-block: 9px; }
.hm__item:nth-child(4n + 2), .hm__item:nth-child(4n + 3) { --team: ${HARD}; }
.hm__link { display: grid; flex: 1; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 8px 16px; min-inline-size: 0; }
.hm__magnet { display: grid; grid-row: span 2; place-items: center; overflow: hidden; inline-size: clamp(92px, 9vw, 164px); aspect-ratio: 1; border: clamp(6px, 0.6vw, 11px) solid var(--team); border-radius: 50%; background: #fff; box-shadow: 0 7px 9px ${mix(INK, 36)}, inset 0 0 0 2px ${mix(INK, 14)}; transition: transform 0.3s ease; }
.hm__link:hover .hm__magnet { transform: translate(calc(var(--flip) * 6px), -4px); }
.hm__magnet img { inline-size: 92%; block-size: 92%; object-fit: contain; }
.hm__name { ${NAME} align-self: end; font-size: clamp(17px, 1.45vw, 24px); font-weight: 700; line-height: 1.35; }
${COST_CSS("hm__cost", "clamp(36px, 3.4vw, 60px)")}
.hm .hm__cost { align-self: start; padding-block-start: 6px; }
${ADD_CSS("hm__add", INK, PAGE)}
@media (max-width: 899px) { .hm__plan { display: none; } }
@media (min-width: 900px) {
  .hm { grid-template-columns: minmax(0, 0.72fr) minmax(0, 1.28fr); }
  .hm--plain { grid-template-columns: minmax(0, 1fr); }
  .hm__photo { position: relative; aspect-ratio: auto; }
  .hm__img { position: absolute; inset: 0; object-position: 50% 80%; }
  .hm__list { grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: clamp(24px, 3.4vw, 64px); }
}`,
    schema: {
      name: bi("لوحة المدرب", "The coach's board"),
      settings: [
        ...HEAD_SETTINGS,
        productsSetting(8, { source: "best-sellers" }),
        photoSetting("image", "صورة طولية", "Tall photo"),
        T("image_alt", "وصف الصورة", "Photo description"),
        ...BUY_SETTINGS,
      ],
    },
  };
}

/** The kit newsletter as the referee's card held over a floodlit pitch. */
export function refereeCard(): KitSection {
  const base = newsletter();
  return {
    ...base,
    css: `${base.css}
.nl.nl--banner { position: relative; isolation: isolate; overflow: hidden; background: ${NIGHT}; }
.nl.nl--banner .nl__card { gap: 10px; border-radius: 22px; background: linear-gradient(120deg, ${mix("#fff", 34)}, transparent 36%), ${LAMP}; box-shadow: 0 26px 50px ${mix(NIGHT, 72)}; }
.nl.nl--banner .nl__title { color: ${INK}; font-size: clamp(48px, 5vw, 92px); font-weight: 900; line-height: 1.34; }
.nl.nl--banner[dir="ltr"] .nl__title { line-height: 1.02; }
.nl.nl--banner .nl__line { color: ${INK}; font-size: clamp(17px, 1.4vw, 21px); font-weight: 600; }
.nl.nl--banner .nl__form { padding: 16px; border-radius: 10px; background: #fff; }
@media (max-width: 699px) { .nl.nl--banner .nl__inner { padding: 0 0 34px; } .nl.nl--banner .nl__media { border-radius: 0; } .nl.nl--banner .nl__card { position: relative; margin: -70px 18px 0; padding: 28px 20px; } }
@media (min-width: 700px) {
  .nl.nl--banner .nl__inner { max-inline-size: none; justify-items: center; min-block-size: clamp(700px, 56vw, 980px); padding: 44px clamp(40px, 8vw, 150px); }
  .nl.nl--banner .nl__media { inset: 0; border-radius: 0; }
  .nl.nl--banner .nl__card { align-self: center; inline-size: min(100%, 520px); padding: clamp(34px, 3.4vw, 58px) clamp(26px, 2.8vw, 48px); transform: rotate(-4deg); transition: transform 0.4s ease; }
  .nl.nl--banner .nl__card:hover, .nl.nl--banner .nl__card:focus-within { transform: rotate(0); }
}`,
  };
}

/** The kit header with its line running along a lamp board. */
export function touchlineHeader(): KitSection {
  const base = headerBand();
  return {
    ...base,
    css: `${base.css}
.hb .hb__note { background: ${NIGHT}; color: ${LAMP}; font-weight: 700; }
.hb .hb__set > *::after { inline-size: 9px; block-size: 9px; border-radius: 50%; background: ${LAMP}; }
.hb .hb__shell { background: #fff; }
.hb .hb__brand { min-inline-size: 48px; }
.hb .hb__name { font-size: clamp(30px, 3.1vw, 52px); font-weight: 900; line-height: 1.45; }
.hb .hb__link { border-radius: 4px; font-size: 17px; font-weight: 700; }
.hb .hb__link:hover { background: var(--sf-shelf); }
.hb .hb__cart { min-inline-size: 52px; min-block-size: 52px; background: ${CLAY}; color: ${ON_CLAY}; }
.hb .hb__cart:hover { background: ${INK}; }
@media (min-width: 960px) { .hb .hb__bar { min-block-size: 88px; } .hb .hb__nav { flex-wrap: nowrap; } }`,
  };
}

/** The kit footer as the goal end of the pitch, the store's name painted inside the penalty box. */
export function goalFooter(): KitSection {
  const base = footerBand();
  return {
    ...base,
    css: `${base.css}
.fb { --grass: ${TURF}; background: ${GRASS("180deg", "clamp(90px, 9vw, 150px)")}; color: ${LINE}; border-block-start: ${W} solid ${LINE}; }
.fb .fb__in { max-inline-size: none; padding-inline: ${GUTTER}; padding-block-end: 0; }
.fb .fb__name, .fb .fb__h { font-weight: 900; }
.fb .fb__name { font-size: clamp(36px, 3.4vw, 56px); }
.fb .fb__h { font-size: 24px; }
.fb .fb__about, .fb .fb__link { font-weight: 600; }
.fb .fb__big { inline-size: min(100%, 1180px); margin-inline: auto; margin-block: clamp(24px, 3vw, 48px) 0; border: solid ${LINE}; border-width: ${W} ${W} 0; color: ${LINE}; font-size: clamp(100px, 19vw, 330px); font-weight: 900; line-height: 1.46; }
.fb[dir="ltr"] .fb__big { padding-block: 0.16em 0.1em; font-size: clamp(74px, 18vw, 310px); line-height: 1.1; }
.fb .fb__base { margin-inline: calc(${GUTTER} * -1); padding: 18px ${GUTTER} 22px; border-block-start: clamp(8px, 0.9vw, 14px) solid ${LINE}; background: ${NIGHT}; }`,
  };
}
