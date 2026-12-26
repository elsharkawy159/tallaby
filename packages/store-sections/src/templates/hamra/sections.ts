/**
 * Hamra's own sections: a make-up artist's palette. A lipstick draws the
 * stroke the heading stands in; products are pressed into the pans of an open
 * case (the signature); categories are smears, each in its own shade; a fan of
 * shade cards, an open compact, brushes on loose powder, cards with polish
 * running down them. One photo of a red smear is every smear: CSS filters mix
 * its shade. White packshots are multiplied onto light powders only. Every
 * list is the store's own; an empty one draws nothing. Logical CSS, no script.
 * No React here.
 */
import {
  ARROW, ARROW_CSS, BASE_CSS, bi, buy, BUY_SETTINGS, categoriesSetting, CUTOUT, linkSetting, mix, MO, moWords, PAD, photo, photoSetting, picture, PLUS,
  productsSetting, RAIL, T, tr,
} from "../_flagship";
import type { KitSection } from "../kit/compose";
import { footerBand } from "../kit/sections/footer-band";
import { headerBand } from "../kit/sections/header-band";
import { newsletter } from "../kit/sections/newsletter";

const INK = "var(--sf-ink)";
const NUDE = "var(--sf-paper)";
const ROSE = "var(--sf-shelf)";
const CORAL = "var(--sf-sun)";
const RED = "var(--sf-brand)";
const ON_RED = "var(--sf-brand-ink)";

/** The powders beside the theme's own colours, light enough for a multiplied packshot and ink text. */
const COLORS = [
  { id: "pink", type: "color", label: bi("بودرة وردية", "Pink powder"), default: "#f792ad" },
  { id: "gold", type: "color", label: bi("بودرة ذهبية", "Gold powder"), default: "#f1bf62" },
  { id: "mauve", type: "color", label: bi("بودرة بنفسجية", "Mauve powder"), default: "#cf9cc0" },
  { id: "sand", type: "color", label: bi("بودرة بيج", "Sand powder"), default: "#e3ad86" },
];
const VARS = `style="--pink: {{ s.pink }}; --gold: {{ s.gold }}; --mauve: {{ s.mauve }}; --sand: {{ s.sand }}"`;
/** Gives the children of a list a shade each, in turn. */
const SHADES = (item: string) =>
  ["var(--sand)", "var(--pink)", CORAL, "var(--gold)", "var(--mauve)", ROSE].map((color, i) => `${item}:nth-child(6n + ${i + 1}) { --c: ${color}; }`).join("\n");

/** `--u` is one unit of a computer layout: a hundredth of the page, up to a wide screen. `--flip` is 1 when the page reads from the right. */
const ROOT = (cls: string) => `
.${cls} { --u: min(1vw, 18.4px); --flip: -1; position: relative; isolation: isolate; box-sizing: border-box; overflow: hidden; color: ${INK}; }
[dir="rtl"].${cls} { --flip: 1; }
.${cls} *, .${cls} *::before, .${cls} *::after { box-sizing: border-box; }
ul { margin: 0; padding: 0; list-style: none; }`;

/** The smear's thick end lies where reading starts. */
const SMEAR = (cls: string, sizes: string, eager = false) => `<span class="${cls}" aria-hidden="true">${picture("smear", `${cls}-img`, sizes, { eager })}</span>`;
const SMEAR_CSS = (cls: string) => `
.${cls} { position: absolute; z-index: -1; pointer-events: none; }
.${cls}-img { inline-size: 100%; block-size: 100%; max-inline-size: none; object-fit: fill; transform: scaleX(calc(var(--flip) * -1)); }`;
const SMEAR_SETTING = photoSetting("smear", "صورة مسحة اللون الحمراء (بخلفية شفافة)", "The red smear (transparent background)");
/** A drawn stroke for a store that removed the photo. */
const DRY = `border-radius: 40% 60% 70% 30% / 60% 50% 50% 40%; background: ${RED};`;

/** Pressed powder in its well: light from above, a sunk edge. */
const PRESSED = (color: string) => `radial-gradient(110% 80% at 26% 0, ${mix("#fff", 44)}, transparent 62%), radial-gradient(90% 60% at 90% 108%, ${mix(INK, 14)}, transparent 70%), ${color}`;
const SUNK = `inset 0 7px 9px -3px ${mix(INK, 62)}, inset 0 -2px 3px ${mix("#fff", 70)}, inset 4px 0 6px -4px ${mix(INK, 40)}, inset -4px 0 6px -4px ${mix(INK, 40)}`;
/** The reflections of a lamp on black lacquer. */
const LACQUER = `linear-gradient(114deg, transparent 12%, ${mix("#fff", 15)} 12.2% 21%, transparent 21.2% 24%, ${mix("#fff", 9)} 24.2% 26%, transparent 26.2%), ${INK}`;
/** Polished gold metal: hinges and clasps. */
const METAL = (angle: string) => `linear-gradient(${angle}, ${mix("#fff", 42, "var(--gold)")}, var(--gold) 45%, ${mix("var(--gold)", 60, INK)})`;
/** Loose grains of powder. */
const GRAINS = (color: string) =>
  [["22% 31%", 1.3, "23px 29px"], ["71% 64%", 1.7, "41px 37px"], ["48% 52%", 2.4, "83px 71px"]]
    .map(([at, r, tile]) => `radial-gradient(circle at ${at}, ${color} 0 ${r}px, transparent ${Number(r) + 0.6}px) 0 0 / ${tile}`)
    .join(", ");

/** A line of polish that runs down in drops of the given lengths; takes `currentColor`. */
const DRIPS = (cls: string, lengths: readonly number[], o: { drop?: number; gap?: number } = {}) => {
  const [d, r, top] = [o.drop ?? 44, o.gap ?? 15, 14];
  const step = d + 2 * r;
  const run = lengths
    .map((long, i) => {
      const x = i * step;
      const [neck, end] = [top + r, top + r + long];
      return `A${r} ${r} 0 0 1 ${x + r} ${neck}V${end}A${d / 2} ${d / 2} 0 0 0 ${x + r + d} ${end}V${neck}A${r} ${r} 0 0 1 ${x + step} ${top}`;
    })
    .join("");
  const shine = lengths.map((long, i) => (long > 16 ? `M${(i * step + r + d * 0.27).toFixed(0)} ${top + r + 4}v${(long * 0.62).toFixed(0)}` : "")).join("");
  return `<svg class="${cls}" viewBox="0 0 ${lengths.length * step} ${Math.max(...lengths) + top + r + d / 2}" aria-hidden="true"><path fill="currentColor" d="M0 -40V${top}${run}V-40Z"/><path fill="none" stroke="#fff" stroke-opacity="0.6" stroke-width="5" stroke-linecap="round" d="${shine}"/></svg>`;
};
const EDGE_DRIPS = [18, 64, 30, 6, 92, 44, 12, 58, 26, 78, 8, 36, 104, 22, 50, 10, 70, 34, 14, 86, 40, 20];
const CARD_DRIPS = [[20, 62, 8, 38], [44, 10, 70, 24], [12, 34, 58, 6]].map((lengths) => DRIPS("hd__run", lengths, { drop: 42, gap: 12 }));

/** The amount alone in very large figures, its currency small beside it. */
const cost = (cls: string) =>
  `{%- assign n = p.price | money_without_currency -%}<span class="${cls}"><b>{{ n }}</b> <small>{{ p.price | money | remove: n | strip }}</small>{%- if p.on_sale -%} <s>{{ p.compare_at_price | money_without_currency }}</s>{%- endif -%}</span>`;
const COST_CSS = (cls: string, size: string) => `
.${cls} { display: inline-flex; flex-wrap: wrap; align-items: baseline; gap: 0 5px; line-height: 1; }
.${cls} b { font-family: var(--sf-font-heading); font-size: ${size}; font-weight: 900; line-height: 1.05; font-variant-numeric: lining-nums; }
.${cls} small { font-size: 13px; font-weight: 700; }
.${cls} s { font-size: 14px; }`;

/** Two colours of a control: its background and its text. */
type Pair = readonly [bg: string, ink: string];
const ON_INK: Pair = [INK, "#fff"];
const HOT: Pair = [RED, ON_RED];
const ON_CORAL: Pair = [CORAL, INK];
const ON_WHITE: Pair = ["#fff", INK];

/** A round drop of gloss that adds to the cart. */
const ADD_CSS = (cls: string, [bg, ink]: Pair, [hoverBg, hoverInk]: Pair) => `
.${cls} { display: grid; flex: none; place-items: center; min-inline-size: 48px; min-block-size: 48px; border-radius: 50%; background: radial-gradient(circle at 34% 22%, ${mix("#fff", 60)} 0 7%, transparent 22%), ${bg}; color: ${ink}; }
.${cls} svg { stroke-width: 3; }
.${cls}:hover { background: ${hoverBg}; color: ${hoverInk}; }
.${cls}.is-sold { border-radius: 0; background: none; color: inherit; font-size: 13px; font-weight: 700; }`;
/** A button lit from above, like a wet stroke. */
const BTN_CSS = (cls: string, [bg, ink]: Pair, [hoverBg, hoverInk]: Pair) => `
.${cls} { display: inline-flex; flex: none; align-items: center; justify-content: center; gap: 14px; min-block-size: 56px; padding-inline: 30px; border-radius: 99px; background: radial-gradient(70% 58% at 50% 0, ${mix("#fff", 34)}, transparent), ${bg}; color: ${ink}; font-size: 18px; font-weight: 800; text-decoration: none; }
.${cls}:hover { background: ${hoverBg}; color: ${hoverInk}; }`;

const HEADING = T("heading", "العنوان", "Heading");
const ALL = T("button", "نص رابط عرض الكل", "View-all text", ["كل المنتجات", "All products"]);
const title = `{%- if s.heading != blank -%}<h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}`;
const allLink = (cls: string) => `{%- if s.button != blank and s.link != blank -%}<a class="${cls}" href="{{ s.link }}" data-setting="button"><span>{{ s.button }}</span>${ARROW}</a>{%- endif -%}`;
const TITLE_CSS = (cls: string, size = "clamp(48px, 8vw, 148px)", latin = "clamp(46px, 7.4vw, 136px)") => `
.${cls} h2 { color: inherit; font-size: ${size}; font-weight: 900; line-height: 1.12; }
[dir="ltr"].${cls} h2 { font-size: ${latin}; line-height: 1; }`;
const EASE = "transition: transform 0.45s cubic-bezier(0.2, 0.8, 0.2, 1);";
const STILL = (sel: string) => `@media (prefers-reduced-motion: reduce) { ${sel} { transition: none; } }`;

/** A lipstick has just drawn a stroke across the page: the heading stands in its thick end, the bullet rests on its thin one, and five products wait in round pans. */
export function strokeHero(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}{%- assign long = s.heading | size -%}
<section class="hs{% if long > 24 %} hs--long{% endif %}{% unless s.smear %} hs--dry{% endunless %}" dir="{{ shop.dir }}" aria-label="${tr("الرئيسية", "Hero")}" ${VARS}><div class="hs__in">
<div class="hs__stroke">${SMEAR("hs__smear", "(min-width: 900px) 108vw, 170vw", true)}<h1 data-setting="heading"${MO.head}>${moWords("s.heading")}</h1>${allLink("hs__btn")}</div>
{%- if s.image -%}<div class="hs__stick">${picture("image", "hs__img", "(min-width: 900px) 15vw, 36vw", { eager: true, alt: "image_alt" })}</div>{%- endif -%}
{%- if s.line != blank -%}<p class="hs__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
{%- if s.items.size > 0 -%}<ul class="hs__pans">{%- for p in s.items limit: 5 -%}<li class="hs__pan"><a href="{{ p.url }}"><span class="hs__well">${photo("(min-width: 900px) 13vw, 34vw", { eager: true })}</span><span class="hs__name">{{ p.title }}</span>${cost("hs__price")}</a></li>{%- endfor -%}</ul>{%- endif -%}
</div></section>`,
    css: `${BASE_CSS}
${ROOT("hs")}
.hs { background: radial-gradient(70% 60% at 50% 0, ${mix("#fff", 30)}, transparent), ${CORAL}; }
.hs__in { position: relative; }
.hs__stroke { position: relative; z-index: 1; color: #fff; }
.hs h1 { color: inherit; font-weight: 900; text-wrap: wrap; }
${SMEAR_CSS("hs__smear")}
.hs__smear-img { filter: drop-shadow(0 18px 16px ${mix(INK, 30)}); }
.hs--dry .hs__smear { ${DRY} }
.hs__stick { position: absolute; z-index: 2; pointer-events: none; transform-origin: 50% 0; }
.hs__img { inline-size: auto; max-inline-size: none; block-size: 100%; margin-inline: auto; filter: drop-shadow(calc(var(--flip) * -26px) 20px 16px ${mix(INK, 40)}); }
${BTN_CSS("hs__btn", ON_INK, ON_WHITE)}
.hs__line { font-weight: 700; }
.hs__pans { position: relative; z-index: 3; display: flex; }
${SHADES(".hs__pan")}
.hs__pan a { display: grid; justify-items: center; text-align: center; text-decoration: none; }
.hs__well { position: relative; isolation: isolate; display: grid; overflow: hidden; place-items: center; inline-size: 100%; aspect-ratio: 1; border: clamp(5px, calc(var(--u) * 0.55), 10px) solid ${INK}; border-radius: 50%; background: ${PRESSED("var(--c)")}; box-shadow: ${SUNK}, 0 12px 18px -8px ${mix(INK, 60)}; }
.hs__well img { inline-size: 84%; aspect-ratio: 1; object-fit: contain; ${CUTOUT} ${EASE} }
.hs__pan a:hover img { transform: scale(1.12) rotate(-6deg); }
.hs__name { font-weight: 700; line-height: 1.3; }
${COST_CSS("hs__price", "clamp(24px, calc(var(--u) * 2.3), 42px)")}
${ARROW_CSS}
@media (max-width: 899px) {
  .hs__stroke { display: flex; flex-direction: column; align-items: start; justify-content: center; gap: 18px; min-block-size: 92vw; padding: 34px ${PAD} 12px; }
  .hs h1 { max-inline-size: 5.6em; font-size: clamp(58px, 18.5vw, 150px); line-height: 1.06; }
  [dir="ltr"].hs h1 { font-size: clamp(50px, 15.8vw, 132px); line-height: 0.98; }
  .hs.hs--long h1 { font-size: clamp(42px, 12vw, 96px); }
  .hs__smear { inset-block: 1vw 3vw; inset-inline: -14vw -52vw; }
  .hs__stick { block-size: 132vw; inset-block-start: 53vw; inset-inline-end: 5vw; inline-size: 27vw; transform: rotate(calc(var(--flip) * 17deg)); }
  .hs__btn { min-block-size: 58px; }
  .hs__line { max-inline-size: 62%; min-block-size: 24vw; padding-inline-start: ${PAD}; font-size: 17px; line-height: 1.55; }
  .hs__pans { ${RAIL} gap: 12px; padding: 10px ${PAD} 26px; scroll-padding-inline: ${PAD}; }
  .hs__pans::-webkit-scrollbar { display: none; }
  .hs__pan { flex: 0 0 30vw; scroll-snap-align: start; }
  .hs__name { margin-block-start: 8px; font-size: 14px; }
}
@media (min-width: 900px) {
  .hs__in { block-size: calc(var(--u) * 52); max-inline-size: 1840px; margin-inline: auto; }
  .hs__stroke { block-size: calc(var(--u) * 35); padding-block-start: calc(var(--u) * 5); padding-inline-start: calc(var(--u) * 8.5); }
  .hs__smear { inset-block: calc(var(--u) * -1.6); inset-inline: calc(var(--u) * -4) calc(var(--u) * 17); }
  .hs h1 { max-inline-size: calc(var(--u) * 58); font-size: calc(var(--u) * 11.4); line-height: 1; }
  [dir="ltr"].hs h1 { font-size: calc(var(--u) * 10.2); line-height: 0.94; }
  .hs.hs--long h1 { font-size: calc(var(--u) * 7); }
  .hs__btn { min-block-size: calc(var(--u) * 4.6); margin-block-start: calc(var(--u) * 1.6); padding-inline: calc(var(--u) * 2.6); font-size: clamp(16px, calc(var(--u) * 1.4), 25px); }
  .hs__stick { inset-block-start: calc(var(--u) * 13); inset-inline-end: calc(var(--u) * 14); inline-size: calc(var(--u) * 12); block-size: calc(var(--u) * 58); transform: rotate(calc(var(--flip) * 24deg)); }
  .hs__line { position: absolute; inset-block-start: calc(var(--u) * 3); inset-inline-end: calc(var(--u) * 3.4); max-inline-size: calc(var(--u) * 21); font-size: clamp(15px, calc(var(--u) * 1.45), 26px); line-height: 1.5; }
  .hs__pans { position: absolute; inset-block-end: calc(var(--u) * 1.6); inset-inline-start: ${PAD}; gap: calc(var(--u) * 1.8); }
  .hs__pan { inline-size: calc(var(--u) * 10.6); }
  .hs__name { margin-block-start: calc(var(--u) * 0.6); font-size: clamp(13px, calc(var(--u) * 1.05), 18px); }
}
${STILL(".hs__well img")}`,
    schema: {
      name: bi("هيرو مسحة أحمر الشفاه", "Hero, a lipstick stroke"),
      settings: [
        T("heading", "العنوان (كلمتان إلى أربع)", "Heading (two to four words)", ["مكياج بكل لون", "Makeup in colour"]),
        T("line", "الوصف", "Description", ["", ""], "textarea"),
        T("button", "نص الزر", "Button text", ["تسوّق الآن", "Shop now"]),
        linkSetting(),
        photoSetting("image", "صورة أحمر الشفاه واقفًا (بخلفية شفافة)", "Photo of an upright lipstick (transparent background)"),
        T("image_alt", "وصف الصورة", "Photo description"),
        SMEAR_SETTING,
        productsSetting(5, { source: "featured", label: ["الخانات المستديرة", "The round pans"] }),
        ...COLORS,
      ],
    },
  };
}

/** The open palette (the signature): a lacquered case whose mirror carries the heading and whose pans are the products, pressed side by side. */
export function openPalette(): KitSection {
  const wide = (rest = "") => `.hp__pan:nth-child(1)${rest}, .hp--full .hp__pan:nth-child(8)${rest}`;
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="hp{% if s.items.size > 7 %} hp--full{% endif %}" dir="{{ shop.dir }}" ${VARS}>
<div class="hp__lid"><div class="hp__mirror">${title}${allLink("hp__all")}</div></div>
<span class="hp__hinge" aria-hidden="true"></span>
<div class="hp__case"><ul class="hp__pans">{%- for p in s.items limit: 12 -%}<li class="hp__pan"><a class="hp__photo" href="{{ p.url }}" tabindex="-1" aria-hidden="true">${photo("(min-width: 900px) 30vw, 88vw")}</a>
<a class="hp__name" href="{{ p.url }}">{{ p.title }}</a><span class="hp__row">${cost("hp__price")}${buy("hp__add", { bare: true, icon: PLUS })}</span></li>{%- endfor -%}</ul><span class="hp__clasp" aria-hidden="true"></span></div>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
${ROOT("hp")}
.hp { --edge: clamp(9px, 1.5vw, 26px); --round: clamp(24px, 3vw, 54px); padding: clamp(30px, 4.6vw, 84px) clamp(8px, 4vw, 64px) clamp(40px, 5.4vw, 100px); background: linear-gradient(${ROSE}, ${NUDE}); }
${TITLE_CSS("hp", "clamp(50px, 9vw, 166px)", "clamp(50px, 8.6vw, 158px)")}
.hp__lid, .hp__case { position: relative; max-inline-size: 1720px; margin-inline: auto; padding: var(--edge); background: ${LACQUER}; }
.hp__lid { padding-block-end: 0; border-radius: var(--round) var(--round) 0 0; }
.hp__mirror { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: 14px 32px; padding: clamp(24px, 3.6vw, 64px) clamp(18px, 3vw, 54px); border-radius: calc(var(--round) * 0.7) calc(var(--round) * 0.7) 6px 6px; background: linear-gradient(112deg, transparent 0 18%, ${mix("#fff", 62)} 18.2% 33%, transparent 33.2% 38%, ${mix("#fff", 48)} 38.2% 42%, transparent 42.2% 70%, ${mix("#fff", 40)} 70.2% 76%, transparent 76.2%), linear-gradient(160deg, ${mix("#fff", 74, ROSE)}, ${mix(CORAL, 46, ROSE)}); box-shadow: inset 0 0 0 2px ${mix("#fff", 60)}, inset 0 10px 18px -8px ${mix(INK, 40)}; color: ${RED}; }
${BTN_CSS("hp__all", ON_INK, HOT)}
.hp__hinge { position: relative; z-index: 1; display: block; max-inline-size: 1720px; block-size: clamp(16px, 1.8vw, 32px); margin-inline: auto; background: ${METAL("180deg")} 50% 50% / 62% 100% no-repeat, linear-gradient(${mix("#000", 45, INK)}, ${INK}); }
.hp__case { border-radius: 0 0 var(--round) var(--round); box-shadow: 0 34px 44px -22px ${mix(INK, 70)}; }
.hp__pans { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(6px, 0.6vw, 11px); }
.hp__pan { position: relative; isolation: isolate; display: flex; flex-direction: column; min-inline-size: 0; padding: 12px 12px 10px; border-radius: 9px; background: ${PRESSED("var(--c)")}; box-shadow: ${SUNK}; }
${SHADES(".hp__pan")}
.hp__pan:nth-child(8) { --c: ${mix(RED, 50, "#fff")}; }
.hp__pan:nth-child(3n + 2)::before { content: ""; position: absolute; z-index: -1; inset-block-start: 7%; inset-inline: 14%; aspect-ratio: 1; border-radius: 50%; background: ${mix("#fff", 22)}; box-shadow: inset 0 5px 8px -2px ${mix(INK, 34)}, inset 0 -3px 5px ${mix("#fff", 50)}; }
.hp__photo { display: flex; flex: 1; align-items: center; justify-content: center; min-block-size: 0; ${CUTOUT} }
.hp__photo img { inline-size: 100%; aspect-ratio: 1.14; object-fit: contain; ${EASE} }
.hp__pan:hover .hp__photo img { transform: scale(1.09) rotate(-4deg); }
.hp__name { display: flex; align-items: center; min-block-size: 44px; font-size: clamp(15px, calc(var(--u) * 1.15), 20px); font-weight: 800; line-height: 1.25; text-decoration: none; }
.hp__name:hover { text-decoration: underline; }
.hp__row { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
${COST_CSS("hp__price", "clamp(29px, calc(var(--u) * 2.7), 50px)")}
${ADD_CSS("hp__add", ON_INK, HOT)}
${wide()} { grid-column: span 2; }
${wide(" b")} { font-size: clamp(52px, calc(var(--u) * 6.6), 122px); }
${wide(" .hp__name")} { font-size: clamp(20px, calc(var(--u) * 2), 36px); }
.hp__clasp { position: absolute; inset-block-start: calc(100% - 9px); inset-inline-start: 43%; inline-size: 14%; block-size: clamp(16px, 1.8vw, 30px); border-radius: 0 0 14px 14px; background: ${METAL("180deg")}; }
${ARROW_CSS}
@media (max-width: 899px) {
  .hp__mirror { padding-block: 34px 26px; }
  .hp__pan:nth-child(n + 11) { display: none; }
  ${wide(" .hp__photo img")} { aspect-ratio: 1.5; }
}
@media (min-width: 900px) {
  .hp__pans { grid-template-columns: repeat(6, minmax(0, 1fr)); grid-auto-flow: dense; }
  ${wide()} { grid-row: span 2; padding: calc(var(--u) * 1.6); }
  .hp--full .hp__pan:nth-child(8) { grid-column: 5 / span 2; }
  ${wide(" .hp__photo")} { flex: 1 1 0; }
  ${wide(" .hp__photo img")} { block-size: 100%; aspect-ratio: auto; }
}
${STILL(".hp__photo img")}`,
    schema: { name: bi("علبة الألوان المفتوحة", "The open palette"), settings: [HEADING, ALL, linkSetting(), productsSetting(12), ...COLORS, ...BUY_SETTINGS] },
  };
}

/** One red smear, six shades, each dark enough for white words. */
const MIXES = [
  "none",
  "hue-rotate(-62deg) saturate(0.5) brightness(0.78)",
  "hue-rotate(22deg) saturate(0.36) brightness(1.75)",
  "hue-rotate(-18deg) saturate(0.7) brightness(1.5)",
  "hue-rotate(-30deg) saturate(0.9) brightness(0.86)",
  "hue-rotate(34deg) saturate(0.62) brightness(1.7)",
] as const;

/** Categories as smears on paper, each in its own shade, its product lying in the thick end. */
export function smearStrips(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.categories.size > 0 -%}
<section class="hm{% unless s.smear %} hm--dry{% endunless %}" dir="{{ shop.dir }}"><div class="hm__head">${title}</div>
<ul class="hm__list">{%- for c in s.categories -%}<li class="hm__item"${MO.item}><a href="{{ c.url }}">${SMEAR("hm__smear", "(min-width: 900px) 52vw, 104vw")}
{%- if c.image -%}<span class="hm__disc"><img src="{{ c.image | image_url }}" alt="" loading="lazy" decoding="async" sizes="(min-width: 900px) 16vw, 32vw"></span>{%- endif -%}<b class="hm__name">{{ c.title }}</b></a></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
${ROOT("hm")}
.hm { padding-block: clamp(36px, 5vw, 92px) clamp(30px, 4.6vw, 84px); background: #fff; }
.hm__head { padding-inline: ${PAD}; }
${TITLE_CSS("hm")}
${SMEAR_CSS("hm__smear")}
.hm__item { min-inline-size: 0; }
.hm__item a { position: relative; isolation: isolate; display: flex; align-items: center; text-decoration: none; }
${MIXES.map((filter, i) => `.hm__item:nth-child(6n + ${i + 1}) .hm__smear { filter: ${filter}; }`).join("\n")}
.hm--dry .hm__smear { ${DRY} }
.hm__smear { ${EASE} }
.hm__item a:hover .hm__smear { transform: scaleX(1.05); }
.hm__disc { flex: none; overflow: hidden; border-radius: 50%; background: #fff; box-shadow: 0 10px 16px -8px ${mix(INK, 60)}; }
.hm__disc img { inline-size: 100%; aspect-ratio: 1; padding: 11%; object-fit: contain; ${EASE} }
.hm__item a:hover .hm__disc img { transform: scale(1.12) rotate(-6deg); }
.hm__name { color: #fff; font-family: var(--sf-font-heading); font-weight: 900; line-height: 1.1; }
@media (max-width: 899px) {
  .hm__list { display: grid; gap: 2px; margin-block-start: 14px; }
  .hm__item a { gap: 16px; block-size: 33vw; padding-inline: 13vw 8vw; }
  .hm__item:nth-child(even) a { margin-inline: 7vw -7vw; }
  .hm__smear { inset-block: 0; inset-inline: 2vw -4vw; }
  .hm__disc { inline-size: 23vw; }
  .hm__name { max-inline-size: 6em; font-size: clamp(30px, 8.4vw, 64px); }
}
@media (min-width: 900px) {
  .hm__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: calc(var(--u) * 0.4) 0; max-inline-size: 1840px; margin: calc(var(--u) * 1.5) auto 0; padding-inline: calc(var(--u) * 1.5) 0; }
  .hm__item a { gap: calc(var(--u) * 2); block-size: calc(var(--u) * 17.5); padding-inline-start: calc(var(--u) * 4.6); }
  .hm__item:nth-child(4n + 3) a, .hm__item:nth-child(4n + 4) a { margin-inline: calc(var(--u) * 3) calc(var(--u) * -3); }
  .hm__smear { inset-block: 0; inset-inline: 0 calc(var(--u) * 0.5); }
  .hm__disc { inline-size: calc(var(--u) * 11.6); }
  .hm__name { max-inline-size: calc(var(--u) * 24); font-size: calc(var(--u) * 4.4); }
}
${STILL(".hm__smear, .hm__disc img")}`,
    schema: { name: bi("أقسام بمسحات لون", "Categories as smears"), settings: [HEADING, categoriesSetting(6), SMEAR_SETTING] },
  };
}

/** A fan of shade cards, opened like a paint deck, with the heading in its hollow. */
export function shadeFan(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="hf hf--{{ s.items.size | at_most: 7 }}" dir="{{ shop.dir }}" ${VARS}>
<ul class="hf__fan">{%- for p in s.items limit: 7 -%}<li class="hf__card"><a class="hf__name" href="{{ p.url }}">{{ p.title }}</a>${cost("hf__price")}${buy("hf__add", { bare: true, icon: PLUS })}<a class="hf__chip" href="{{ p.url }}" tabindex="-1" aria-hidden="true">${photo("(min-width: 900px) 15vw, 58vw")}</a></li>{%- endfor -%}</ul>
<div class="hf__head">${title}${allLink("hf__all")}</div>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
${ROOT("hf")}
.hf { background: radial-gradient(60% 70% at 50% 108%, ${mix("#000", 34)}, transparent), ${RED}; color: ${ON_RED}; }
${TITLE_CSS("hf", "clamp(48px, 6.8vw, 125px)", "clamp(46px, 6.6vw, 121px)")}
.hf a:focus-visible { outline-color: ${CORAL}; }
${BTN_CSS("hf__all", ON_CORAL, ON_WHITE)}
.hf__card { position: relative; display: flex; flex-direction: column; align-items: center; border-radius: 18px; background: #fff; color: ${INK}; text-align: center; box-shadow: 0 16px 26px -12px ${mix("#000", 70)}; }
${SHADES(".hf__card")}
.hf__chip { isolation: isolate; display: block; inline-size: 100%; overflow: hidden; border-radius: 0 0 18px 18px; background: linear-gradient(var(--c) 0 34%, ${mix("var(--c)", 78, "#fff")} 34% 67%, ${mix("var(--c)", 56, "#fff")} 67%); }
.hf__chip img { inline-size: 100%; block-size: 100%; object-fit: contain; ${CUTOUT} ${EASE} }
.hf__card:hover .hf__chip img { transform: scale(1.08); }
.hf__name { display: flex; align-items: center; justify-content: center; min-block-size: 48px; padding-inline: 8px; font-weight: 800; line-height: 1.25; text-decoration: none; }
.hf__name:hover { color: ${RED}; }
${COST_CSS("hf__price", "clamp(38px, calc(var(--u) * 3.3), 62px)")}
.hf__price { justify-content: center; }
${ADD_CSS("hf__add", HOT, ON_INK)}
${ARROW_CSS}
@media (max-width: 899px) {
  .hf { display: flex; flex-direction: column-reverse; padding-block: 38px 34px; }
  .hf__head { display: grid; justify-items: start; gap: 14px; padding-inline: ${PAD}; }
  .hf__fan { ${RAIL} gap: 10px; padding: 34px ${PAD} 26px; scroll-padding-inline: ${PAD}; }
  .hf__fan::-webkit-scrollbar { display: none; }
  .hf__card { flex: 0 0 56%; padding-block-start: 6px; scroll-snap-align: start; transform: rotate(-2.5deg); }
  .hf__card:nth-child(even) { transform: translateY(10px) rotate(2.5deg); }
  .hf__chip { aspect-ratio: 0.9; }
  .hf__name { font-size: 17px; }
  .hf__add { margin-block: 8px 14px; }
}
@media (min-width: 900px) {
  .hf { block-size: calc(var(--u) * 60); }
  .hf__fan { position: absolute; inset-block-start: calc(var(--u) * 4.6); inset-inline-start: 50%; }
  .hf__card { --turn: calc((var(--at) - (var(--many) - 1) / 2) * 9.3deg * var(--flip) * -1); position: absolute; inset-block-start: 0; inset-inline-start: calc(var(--u) * -7.5); inline-size: calc(var(--u) * 15); block-size: calc(var(--u) * 32); padding-block-start: calc(var(--u) * 0.8); transform-origin: 50% calc(var(--u) * 91); transform: rotate(var(--turn)); ${EASE} }
  .hf__card:hover, .hf__card:focus-within { z-index: 2; transform: rotate(var(--turn)) translateY(calc(var(--u) * -2)); }
  ${Array.from({ length: 7 }, (_, i) => `.hf__card:nth-child(${i + 1}) { --at: ${i}; } .hf--${i + 1} { --many: ${i + 1}; }`).join("\n  ")}
  .hf__chip { flex: 1; min-block-size: 0; }
  .hf__name { inline-size: 100%; min-block-size: max(46px, calc(var(--u) * 3.6)); font-size: clamp(13px, calc(var(--u) * 1.15), 20px); }
  .hf__add { margin-block: calc(var(--u) * 0.5) calc(var(--u) * 1); }
  .hf__chip img { padding: 6% 0; }
  .hf__head { position: absolute; inset-block-end: calc(var(--u) * 2.6); inset-inline: calc(var(--u) * 8); display: grid; justify-items: center; gap: calc(var(--u) * 1.2); text-align: center; }
}
${STILL(".hf__card, .hf__chip img")}`,
    schema: { name: bi("مروحة درجات اللون", "A fan of shade cards"), settings: [HEADING, ALL, linkSetting(), productsSetting(7, { category: 1 }), ...COLORS, ...BUY_SETTINGS] },
  };
}

/** An open compact seen from above: a photo in its round mirror, and products pressed into its round pan. */
export function compactMirror(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="hc" dir="{{ shop.dir }}" ${VARS}><div class="hc__in">
<div class="hc__lid"><div class="hc__mirror">${picture("image", "hc__img", "(min-width: 900px) 44vw, 92vw", { alt: "image_alt" })}</div></div>
<span class="hc__hinge" aria-hidden="true"></span>
<div class="hc__base"><div class="hc__pan">${title}
<ul class="hc__list">{%- for p in s.items limit: 4 -%}<li class="hc__item"><a class="hc__photo" href="{{ p.url }}" tabindex="-1" aria-hidden="true">${photo("(min-width: 900px) 8vw, 22vw")}</a><a class="hc__name" href="{{ p.url }}">{{ p.title }}</a>${cost("hc__price")}${buy("hc__add", { bare: true, icon: PLUS })}</li>{%- endfor -%}</ul>${allLink("hc__all")}</div></div>
</div></section>
{%- endif -%}`,
    css: `${BASE_CSS}
${ROOT("hc")}
.hc { background: linear-gradient(${ROSE} 50%, var(--pink) 50%); }
.hc__lid, .hc__base { background: ${LACQUER}; box-shadow: 0 30px 34px -18px ${mix(INK, 66)}; }
.hc__mirror { position: relative; overflow: hidden; background: linear-gradient(150deg, #fff, ${ROSE}); box-shadow: 0 0 0 4px var(--gold); }
.hc__mirror::after { content: ""; position: absolute; inset: 0; background: linear-gradient(118deg, transparent 0 24%, ${mix("#fff", 34)} 24.2% 36%, transparent 36.2% 41%, ${mix("#fff", 24)} 41.2% 44%, transparent 44.2%); }
.hc__img { inline-size: 100%; block-size: 100%; object-fit: cover; }
.hc__pan { background: ${PRESSED("var(--sand)")}; box-shadow: ${SUNK}, 0 0 0 4px var(--gold); }
${TITLE_CSS("hc", "clamp(48px, calc(var(--u) * 5.4), 100px)", "clamp(44px, calc(var(--u) * 4), 74px)")}
.hc__item { display: grid; grid-template-columns: auto minmax(0, 1fr) auto auto; align-items: center; border-block-start: 2px solid ${mix(INK, 26)}; }
.hc__photo { ${CUTOUT} }
.hc__photo img { inline-size: 100%; aspect-ratio: 1; object-fit: contain; ${EASE} }
.hc__item:hover img { transform: scale(1.14) rotate(-6deg); }
.hc__name { display: flex; align-items: center; min-block-size: 48px; font-weight: 800; line-height: 1.25; text-decoration: none; }
.hc__name:hover { text-decoration: underline; }
${COST_CSS("hc__price", "clamp(30px, calc(var(--u) * 2.9), 52px)")}
${ADD_CSS("hc__add", ON_INK, HOT)}
${BTN_CSS("hc__all", ON_INK, HOT)}
${ARROW_CSS}
@media (max-width: 899px) {
  .hc { background: ${ROSE}; }
  .hc__in { padding: 34px 12px 40px; }
  .hc__lid { padding: 14px; border-radius: 50vw; }
  .hc__mirror { aspect-ratio: 1; border-radius: 50%; }
  .hc__hinge { position: relative; z-index: 1; display: block; inline-size: 130px; block-size: 26px; margin: -10px auto; border-radius: 9px; background: ${METAL("180deg")}; }
  .hc__base { padding: 14px; border-radius: 48px; }
  .hc__pan { padding: 26px 16px 22px; border-radius: 36px; text-align: center; }
  .hc__list { margin-block: 14px 18px; text-align: start; }
  .hc__item { grid-template-columns: 19vw minmax(0, 1fr) auto; gap: 0 10px; padding-block: 8px; }
  .hc__photo { grid-row: span 2; }
  .hc__name { grid-column: 2 / -1; font-size: 17px; }
}
@media (min-width: 900px) {
  .hc__in { display: flex; align-items: center; justify-content: center; block-size: calc(var(--u) * 56); }
  .hc__lid, .hc__base { flex: none; inline-size: calc(var(--u) * 47); block-size: calc(var(--u) * 47); padding: calc(var(--u) * 1.7); border-radius: 50%; }
  .hc__mirror, .hc__pan { block-size: 100%; border-radius: 50%; }
  .hc__hinge { position: relative; z-index: 1; inline-size: calc(var(--u) * 3); block-size: calc(var(--u) * 11); margin-inline: calc(var(--u) * -1.8); border-radius: 12px; background: ${METAL("90deg")}; }
  .hc__pan { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: calc(var(--u) * 0.7); text-align: center; }
  .hc__list { inline-size: calc(var(--u) * 35); text-align: start; }
  .hc__item { grid-template-columns: calc(var(--u) * 5) minmax(0, 1fr) auto auto; gap: calc(var(--u) * 1); block-size: calc(var(--u) * 5.7); }
  .hc__item:first-child { border: 0; }
  .hc__photo img { block-size: calc(var(--u) * 5.2); }
  .hc__name { font-size: clamp(15px, calc(var(--u) * 1.55), 28px); }
  .hc__all { min-block-size: 46px; font-size: clamp(14px, calc(var(--u) * 1.15), 20px); }
}
${STILL(".hc__photo img")}`,
    schema: {
      name: bi("علبة بودرة مفتوحة", "An open compact"),
      settings: [HEADING, ALL, linkSetting(), photoSetting("image", "صورة داخل المرآة", "Photo in the mirror"), T("image_alt", "وصف الصورة", "Photo description"), productsSetting(4, { category: 3 }), ...COLORS, ...BUY_SETTINGS],
    },
  };
}

/** Brushes on loose powder: the first is as large as the band, each of the others lies on a puff of its own shade. */
export function loosePowder(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="hw" dir="{{ shop.dir }}" ${VARS}>
<div class="hw__top"><div class="hw__head">${title}${allLink("hw__all")}</div>
{%- for p in s.items limit: 1 -%}<div class="hw__big"><a class="hw__set" href="{{ p.url }}" tabindex="-1" aria-hidden="true">${photo("(min-width: 900px) 58vw, 108vw")}</a><div class="hw__tag"><a class="hw__name" href="{{ p.url }}">{{ p.title }}</a>${cost("hw__sum")}${buy("hw__buy", { icon: PLUS })}</div></div>{%- endfor -%}</div>
{%- if s.items.size > 1 -%}<ul class="hw__list">{%- for p in s.items offset: 1 limit: 4 -%}<li class="hw__item"><a class="hw__puff" href="{{ p.url }}" tabindex="-1" aria-hidden="true">${photo("(min-width: 900px) 22vw, 46vw")}</a><a class="hw__name" href="{{ p.url }}">{{ p.title }}</a><span class="hw__row">${cost("hw__price")}${buy("hw__add", { bare: true, icon: PLUS })}</span></li>{%- endfor -%}</ul>{%- endif -%}
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
${ROOT("hw")}
.hw { background: ${GRAINS(mix("#fff", 42))}, radial-gradient(60% 50% at 20% 30%, ${mix("#fff", 46)}, transparent), var(--gold); }
${TITLE_CSS("hw", "clamp(56px, 9.4vw, 172px)", "clamp(52px, 8.4vw, 154px)")}
${BTN_CSS("hw__all", ON_INK, HOT)}
.hw__set { display: block; ${CUTOUT} }
.hw__set img { inline-size: 100%; object-fit: contain; ${EASE} }
.hw__big:hover .hw__set img { transform: rotate(-3deg) scale(1.03); }
.hw__name { display: flex; align-items: center; min-block-size: 46px; font-weight: 800; line-height: 1.25; text-decoration: none; }
.hw__name:hover { text-decoration: underline; }
${COST_CSS("hw__sum", "clamp(68px, calc(var(--u) * 8), 148px)")}
${BTN_CSS("hw__buy", HOT, ON_INK)}
.hw__buy.is-sold { padding: 0; background: none; color: inherit; }
.hw__item { display: flex; flex-direction: column; min-inline-size: 0; }
${SHADES(".hw__item")}
.hw__item:nth-child(4) { --c: ${mix(RED, 58, "#fff")}; }
.hw__puff { position: relative; display: block; }
.hw__puff::before { content: ""; position: absolute; z-index: -1; inset: -4%; border-radius: 47% 53% 44% 56% / 55% 46% 54% 45%; background: radial-gradient(closest-side, var(--c) 72%, ${mix("var(--c)", 60)} 88%, transparent); }
.hw__puff img { inline-size: 100%; aspect-ratio: 1; padding: 13%; object-fit: contain; ${CUTOUT} ${EASE} }
.hw__item:hover .hw__puff img { transform: scale(1.1) rotate(-7deg); }
.hw__row { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
${COST_CSS("hw__price", "clamp(34px, calc(var(--u) * 3.6), 66px)")}
${ADD_CSS("hw__add", ON_INK, HOT)}
${ARROW_CSS}
@media (max-width: 899px) {
  .hw { padding-block: 38px 40px; }
  .hw__head { display: grid; justify-items: start; gap: 14px; padding-inline: ${PAD}; }
  .hw__set { margin: 4px -4vw -14px; }
  .hw__set img { aspect-ratio: 1.24; }
  .hw__tag { display: grid; justify-items: start; gap: 6px; padding-inline: ${PAD}; }
  .hw__tag .hw__name { font-size: 21px; }
  .hw__buy { inline-size: 100%; margin-block-start: 6px; }
  .hw__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 26px 18px; margin-block-start: 34px; padding-inline: ${PAD}; }
}
@media (min-width: 900px) {
  .hw { padding-block: calc(var(--u) * 4); }
  .hw__top { position: relative; display: flex; flex-direction: column; justify-content: space-between; gap: calc(var(--u) * 2.4); max-inline-size: 1840px; min-block-size: calc(var(--u) * 43); margin-inline: auto; padding-inline: ${PAD}; }
  .hw__head { position: relative; z-index: 1; display: grid; justify-items: start; gap: calc(var(--u) * 1.6); max-inline-size: calc(var(--u) * 42); }
  .hw__set { position: absolute; inset-block-start: calc(var(--u) * -3); inset-inline-end: calc(var(--u) * -1); inline-size: calc(var(--u) * 58); }
  .hw__set img { aspect-ratio: 1.26; }
  .hw__tag { position: relative; z-index: 1; display: grid; justify-items: start; gap: calc(var(--u) * 0.6); }
  .hw__tag .hw__name { font-size: calc(var(--u) * 2); }
  .hw__list { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: calc(var(--u) * 3); max-inline-size: 1840px; margin: calc(var(--u) * 3) auto 0; padding-inline: ${PAD}; }
  .hw__item .hw__name { font-size: clamp(15px, calc(var(--u) * 1.35), 22px); }
}
${STILL(".hw__set img, .hw__puff img")}`,
    schema: { name: bi("فُرش على بودرة", "Brushes on loose powder"), settings: [HEADING, ALL, linkSetting(), productsSetting(5, { category: 6 }), ...COLORS, ...BUY_SETTINGS] },
  };
}

/** Best sellers on tall cards: polish runs down from the top of each, over the product's white. */
export function dripCards(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="hd" dir="{{ shop.dir }}" ${VARS}>${DRIPS("hd__edge", EDGE_DRIPS)}
<div class="hd__head">${title}${allLink("hd__all")}</div>
<ul class="hd__list">{%- for p in s.items limit: 8 -%}<li class="hd__card"${MO.item}><div class="hd__cap"><a class="hd__name" href="{{ p.url }}">{{ p.title }}</a>${cost("hd__price")}</div>
{%- assign run = forloop.index0 | modulo: 3 -%}{%- if run == 0 -%}${CARD_DRIPS[0]}{%- elsif run == 1 -%}${CARD_DRIPS[1]}{%- else -%}${CARD_DRIPS[2]}{%- endif -%}
<a class="hd__photo" href="{{ p.url }}" tabindex="-1" aria-hidden="true">${photo("(min-width: 900px) 21vw, 46vw")}</a>${buy("hd__buy", { icon: PLUS })}</li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
${ROOT("hd")}
.hd { padding-block-end: clamp(44px, 5.4vw, 100px); background: ${INK}; color: ${NUDE}; }
.hd__edge { display: block; inline-size: max(100%, 860px); max-inline-size: none; block-size: auto; margin-block-start: -1px; color: var(--gold); }
.hd__head { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: 14px 32px; padding: clamp(10px, 1.4vw, 26px) ${PAD} 0; }
${TITLE_CSS("hd")}
.hd a:focus-visible { outline-color: ${CORAL}; }
${BTN_CSS("hd__all", ON_CORAL, ON_WHITE)}
.hd .hd__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; max-inline-size: 1840px; margin: clamp(20px, 2.6vw, 48px) auto 0; padding-inline: 12px; }
.hd__card { display: flex; flex-direction: column; min-inline-size: 0; overflow: hidden; border-radius: 16px; background: #fff; color: ${INK}; }
${SHADES(".hd__card")}
.hd__card:nth-child(4n + 1) { --c: ${RED}; --on: ${ON_RED}; }
.hd__cap { display: flex; flex-direction: column; gap: 2px; padding: 10px 14px 0; background: var(--c); color: var(--on, ${INK}); }
.hd__name { display: flex; align-items: center; min-block-size: 50px; font-size: clamp(15px, calc(var(--u) * 1.3), 22px); font-weight: 800; line-height: 1.25; text-decoration: none; }
.hd__name:hover { text-decoration: underline; }
${COST_CSS("hd__price", "clamp(38px, calc(var(--u) * 5), 92px)")}
.hd__run { position: relative; z-index: 1; display: block; flex: none; inline-size: 100%; block-size: auto; margin-block: -1px -17%; color: var(--c); pointer-events: none; }
.hd__photo { display: block; flex: 1; }
.hd__photo img { inline-size: 100%; aspect-ratio: 1; padding: 6%; object-fit: contain; filter: brightness(1.03); ${EASE} }
.hd__card:hover .hd__photo img { transform: translateY(3%) scale(1.06); }
${BTN_CSS("hd__buy", ON_INK, HOT)}
.hd__buy { min-block-size: 50px; margin: 0 10px 10px; padding-inline: 8px; gap: 8px; border-radius: 10px; font-size: 16px; }
.hd__buy.is-sold { background: none; color: inherit; }
${ARROW_CSS}
@media (max-width: 899px) { .hd__card:last-child:nth-child(odd) { grid-column: 1 / -1; } }
@media (min-width: 900px) {
  .hd .hd__list { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: calc(var(--u) * 1.4); padding-inline: ${PAD}; }
  .hd__cap { padding: calc(var(--u) * 1) calc(var(--u) * 1.4) 0; }
}
${STILL(".hd__photo img")}`,
    schema: { name: bi("كروت بلون سائل", "Dripping cards"), settings: [HEADING, ALL, linkSetting(), productsSetting(8, { source: "best-sellers" }), ...COLORS, ...BUY_SETTINGS] },
  };
}

/** The kit newsletter in a round pan, on paper covered with swatches. */
export function swatchNewsletter(): KitSection {
  const base = newsletter();
  return {
    ...base,
    css: `${base.css}
.nl { overflow: hidden; }
.nl.nl--tone-page { background: #fff; }
.nl.nl--banner .nl__inner { max-inline-size: none; padding: 0; }
.nl.nl--banner .nl__media { inset: 0; border-radius: 0; background: #fff; }
.nl.nl--banner .nl__card { background: radial-gradient(110% 80% at 26% 0, ${mix("#fff", 60)}, transparent 62%), ${CORAL}; box-shadow: none; }
.nl.nl--banner .nl__copy { gap: 6px; }
.nl.nl--banner .nl__title { font-size: clamp(48px, 5.8vw, 104px); font-weight: 900; line-height: 1.1; }
.nl.nl--banner[dir="ltr"] .nl__title { font-size: clamp(44px, 4.8vw, 86px); line-height: 1; }
.nl.nl--banner .nl__line { color: ${INK}; font-size: clamp(17px, 1.4vw, 23px); font-weight: 700; }
.nl.nl--banner .nl__form { padding: 20px 22px; border-radius: 26px; background: #fff; }
@media (max-width: 699px) { .nl.nl--banner .nl__media { aspect-ratio: 1.3; } .nl.nl--banner .nl__card { padding: 34px 22px 44px; } }
@media (min-width: 700px) {
  .nl.nl--banner.nl--has-media .nl__inner { min-block-size: clamp(760px, 56vw, 1030px); }
  .nl.nl--banner.nl--has-media .nl__card { justify-content: center; gap: 4px; inline-size: clamp(660px, 48vw, 880px); aspect-ratio: 1; margin-block: 40px; padding: 4%; border: clamp(12px, 1.5vw, 28px) solid ${INK}; border-radius: 50%; box-shadow: ${SUNK}, 0 34px 40px -20px ${mix(INK, 70)}; }
  .nl .nl__form { inline-size: min(100%, 27rem); }
}`,
  };
}

/** The kit header on the hero's coral; the store's name is written on a swipe of red. */
export function strokeHeader(): KitSection {
  const base = headerBand();
  return {
    ...base,
    css: `${base.css}
.hb.hb--shelf { --hb-bg: ${mix(CORAL, 70, "#fff")}; }
.hb .hb__note { background: ${INK}; color: ${NUDE}; }
.hb .hb__name { padding: 0.12em 0.9em 0.2em; border-radius: 58% 42% 66% 34% / 74% 62% 38% 26%; background: radial-gradient(60% 50% at 40% 0, ${mix("#fff", 34)}, transparent), ${RED}; color: ${ON_RED}; font-size: clamp(27px, 2.7vw, 42px); font-weight: 900; line-height: 1.25; transform: rotate(-3deg); }
.hb .hb__link { padding-inline: 10px; font-weight: 800; }
@media (min-width: 960px) { .hb .hb__nav { flex-wrap: nowrap; } }
.hb .hb__link:hover { background: ${INK}; color: #fff; }
.hb .hb__cart { background: ${INK}; color: #fff; }
.hb .hb__cart:hover { background: ${RED}; }
.hb .hb__count { background: #fff; }
@media (min-width: 960px) and (max-width: 1239px) { .hb .hb__link { padding-inline: 5px; font-size: 13px; } }`,
  };
}

/** The kit footer in lipstick red; dark polish runs down over it from the page above. */
export function dripFooter(): KitSection {
  const base = footerBand();
  const drips = DRIPS("fb__drips", EDGE_DRIPS.map((_, i, all) => all[(i * 7 + 3) % all.length]!));
  return {
    ...base,
    markup: base.markup.replace(`<div class="fb__in">`, `${drips}<div class="fb__in">`),
    css: `${base.css}
.fb { overflow: hidden; }
.fb .fb__drips { display: block; inline-size: max(100%, 860px); max-inline-size: none; block-size: auto; margin-block-start: -1px; color: ${INK}; }
.fb .fb__in { padding-block-start: clamp(14px, 2vw, 36px); }
.fb .fb__name { font-weight: 900; }
.fb .fb__h { color: ${ROSE}; font-size: 23px; font-weight: 900; }
.fb .fb__big { margin-block: clamp(10px, 1vw, 20px) clamp(20px, 3vw, 54px); background: linear-gradient(${mix("#fff", 40, CORAL)} 20%, ${CORAL} 52%, ${mix(CORAL, 55, RED)} 90%); background-clip: text; color: transparent; font-size: clamp(110px, 29vw, 520px); font-weight: 900; line-height: 1.3; }
.fb[dir="ltr"] .fb__big { font-size: clamp(100px, 25vw, 450px); line-height: 1.1; }`,
  };
}
