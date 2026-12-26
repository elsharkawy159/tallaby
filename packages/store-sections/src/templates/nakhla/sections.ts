/**
 * Nakhla's own sections: a dates and nuts market on a clear desert morning. A
 * basket on the dunes, sacks as categories, a wall of open bins filled to the
 * edges with wooden signs stuck in them (the signature), paper packets under a
 * scoop, crates of dates on the sand, dried fruit on a woven palm mat, and gift
 * boxes tied with ribbon. Photos are cropped into the food in the bins and the
 * sacks, and multiplied onto light colours elsewhere. Every list is the
 * store's own; an empty one draws nothing. Logical CSS, no script. No React here.
 */
import {
  ARROW, ARROW_CSS, BASE_CSS, BASKET, bi, buy, BUY_SETTINGS, categoriesSetting, choice, CUTOUT, linkSetting, mix, MO, moWords, PAD, photo, photoSetting,
  picture, PLUS, productsSetting, RAIL, T, tr,
} from "../_flagship";
import type { KitSection } from "../kit/compose";
import { footerBand } from "../kit/sections/footer-band";
import { headerBand } from "../kit/sections/header-band";
import { newsletter } from "../kit/sections/newsletter";

const INK = "var(--sf-ink)";
const SAND = "var(--sf-paper)";
const LINEN = "var(--sf-shelf)";
const SKY = "var(--sf-sun)";
const PALM = "var(--sf-brand)";
const ON_PALM = "var(--sf-brand-ink)";
/** The cream paint of the signs. */
const CREAM = "#fff8e6";
/** Bare wood: crates, bins and stakes. */
const WOOD = "#c98d4b";

/** The market's colours beside the theme's own: all but the date brown are light enough for ink text. */
const COLOR = {
  apricot: { id: "apricot", type: "color", label: bi("لون مشمشي", "Apricot"), default: "#ff9f3a" },
  straw: { id: "straw", type: "color", label: bi("لون الخوص", "Palm straw"), default: "#f6dc92" },
  date: { id: "date", type: "color", label: bi("لون بني داكن", "Date brown"), default: "#5a2512" },
};
const colors = (...ids: (keyof typeof COLOR)[]) => ids.map((id) => COLOR[id]);
const vars = (...ids: (keyof typeof COLOR)[]) => `style="${ids.map((id) => `--${id}: {{ s.${id} }}`).join("; ")}"`;

/** What every section starts with; `--flip` is 1 in English and -1 in Arabic. */
const ROOT = (cls: string) => `${BASE_CSS}
.${cls} { --flip: 1; position: relative; isolation: isolate; box-sizing: border-box; overflow: hidden; color: ${INK}; }
.${cls}[dir="rtl"] { --flip: -1; }
.${cls} *, .${cls} *::before, .${cls} *::after { box-sizing: border-box; }
.${cls} ul { margin: 0; padding: 0; list-style: none; }
.${cls} a { text-decoration: none; }
.${cls} a:focus-visible { outline-color: currentColor; }`;

/** Sackcloth: threads both ways. */
const BURLAP = (base: string) => `background: repeating-linear-gradient(0deg, ${mix("#5a2f0c", 20)} 0 1px, transparent 1px 4px), repeating-linear-gradient(90deg, ${mix("#5a2f0c", 16)} 0 1px, transparent 1px 4px), ${base};`;
/** Palm leaves plaited in a zigzag, like the basket of the hero. */
const PLAIT = (a: string, b: string, size: number) =>
  `background: linear-gradient(135deg, ${a} 25%, transparent 25%) -${size}px 0 / ${size * 2}px ${size}px, linear-gradient(225deg, ${a} 25%, transparent 25%) -${size}px 0 / ${size * 2}px ${size}px, linear-gradient(315deg, ${a} 25%, transparent 25%) 0 0 / ${size * 2}px ${size}px, linear-gradient(45deg, ${a} 25%, transparent 25%) 0 0 / ${size * 2}px ${size}px, ${b};`;
const GRAIN = `repeating-linear-gradient(1deg, ${mix("#4a2308", 11)} 0 2px, transparent 2px 9px), repeating-linear-gradient(0deg, ${mix("#fff", 13)} 0 1px, transparent 1px 14px)`;

/** One palm frond drawn leaf by leaf along its bent rib. */
const FROND = (cls: string): string => {
  const at = (t: number) => [20 + 480 * t + 240 * t * t, 400 - 660 * t + 330 * t * t] as const;
  const leaves: string[] = [];
  for (let i = 0; i < 25; i++) {
    const t = 0.1 + (0.9 * i) / 24;
    const [x, y] = at(t);
    const rib = Math.atan2(-660 + 660 * t, 480 + 480 * t);
    const long = 60 + 165 * Math.sin(Math.PI * (0.2 + 0.68 * t));
    for (const side of [-1, 1]) {
      const a = rib + side * (1.05 - 0.6 * t);
      const point = (r: number, turn: number) => `${Math.round(x + r * Math.cos(a + turn))} ${Math.round(y + r * Math.sin(a + turn))}`;
      leaves.push(`M${Math.round(x)} ${Math.round(y)}Q${point(long * 0.5, 0.13)} ${point(long, side * 0.12)}Q${point(long * 0.5, -0.13)} ${Math.round(x)} ${Math.round(y)}Z`);
    }
  }
  return `<svg class="${cls}" viewBox="0 -140 900 560" aria-hidden="true"><path fill="currentColor" d="${leaves.join("")}"/><path fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" d="M20 400Q260 70 740 70"/></svg>`;
};

/** Two dunes, the nearer one in the page's colour. The drawing is as deep as it is wide: place its top, the section cuts the rest. */
const DUNES = (cls: string) =>
  `<svg class="${cls}" viewBox="0 0 1440 1440" aria-hidden="true"><path class="${cls}-far" d="M0 120C230 20 470 10 760 96S1240 150 1440 40V1440H0Z"/><path class="${cls}-near" d="M0 210C260 250 420 130 720 128S1180 246 1440 150V1440H0Z"/></svg>`;

const HEAD = (cls: string) => `{%- if s.heading != blank -%}<div class="${cls}__head"><h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>
{%- if s.button != blank and s.link != blank -%}<a class="${cls}__all" href="{{ s.link }}" data-setting="button">{{ s.button }}${ARROW}</a>{%- endif -%}</div>{%- endif -%}`;
const H2 = (cls: string, size = "clamp(48px, 7.4vw, 136px)", sizeEn = "clamp(38px, 5.9vw, 108px)") => `
.${cls} h2 { color: inherit; font-size: ${size}; font-weight: 900; line-height: 1.14; }
.${cls}[dir="ltr"] h2 { font-size: ${sizeEn}; font-weight: 800; line-height: 1.02; }`;
/** The "see all" link is a small painted board. */
const HEAD_CSS = (cls: string, bg = PALM, ink = ON_PALM) => `${H2(cls)}
.${cls}__head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px 32px; max-inline-size: 1640px; margin-inline: auto; padding-inline: ${PAD}; }
.${cls}__all { display: inline-flex; align-items: center; gap: 10px; min-block-size: 52px; padding-inline: 22px; border-radius: 5px 9px 4px 8px; background: ${bg}; color: ${ink}; font-size: 18px; font-weight: 800; transform: rotate(-1.5deg); transition: transform 0.2s ease; }
.${cls}__all:hover { transform: rotate(0deg) scale(1.04); }
${ARROW_CSS}`;
const HEAD_SETTINGS = [T("heading", "العنوان", "Heading"), T("button", "نص رابط عرض الكل", "View-all text", ["عرض الكل", "View all"]), linkSetting()];

/** The amount alone in the sign painter's letters, its currency small beside it. */
const cost = (cls: string) =>
  `{%- assign n = p.price | money_without_currency -%}<span class="${cls}"><b>{{ n }}</b> <small>{{ p.price | money | remove: n | strip }}</small>{%- if p.on_sale -%} <s>{{ p.compare_at_price | money_without_currency }}</s>{%- endif -%}</span>`;
const COST_CSS = (cls: string, size: string) => `
.${cls} { display: inline-flex; flex-wrap: wrap; align-items: baseline; gap: 0 5px; line-height: 1; }
.${cls} b { font-family: var(--sf-font-heading); font-size: ${size}; font-weight: 900; line-height: 1; }
.${cls} small { font-size: 13px; font-weight: 700; }
.${cls} s { font-size: 14px; }`;
const ADD_CSS = (cls: string, bg = PALM, ink = ON_PALM) => `
.${cls} { display: grid; flex: none; place-items: center; min-inline-size: 46px; min-block-size: 46px; border-radius: 9px 7px 10px 6px; background: ${bg}; color: ${ink}; transition: background 0.2s ease; }
.${cls} svg { stroke-width: 3; }
.${cls}:hover { background: ${INK}; color: ${CREAM}; }
.${cls}.is-sold { background: none; color: inherit; font-size: 13px; font-weight: 700; }`;
const NAME = "display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2;";

/** A painted board on a wooden stake. `--paint` colours it, `--lean` tilts it. */
const SIGN_CSS = (cls: string) => `
.${cls} { --paint: ${CREAM}; --lean: -2deg; position: relative; display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 10px 14px; border-radius: 5px 9px 4px 8px; background: repeating-linear-gradient(1deg, ${mix("#4a2308", 5)} 0 2px, transparent 2px 9px), var(--paint); box-shadow: 0 0 0 4px ${WOOD}, 0 3px 0 5px ${mix(WOOD, 58, "#3a1a05")}, 0 14px 20px ${mix("#1c0a02", 55)}; color: ${INK}; transform: rotate(var(--lean)); }`;

/** A desert morning: the heading in the sky, the basket on the dunes in front of it, and a sign in the sand with the featured product. */
export function morningHero(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
<section class="nh" dir="{{ shop.dir }}" data-sf-scroll="track" ${vars("apricot")} aria-label="${tr("الرئيسية", "Hero")}">
<span class="nh__sun" aria-hidden="true"></span>
${FROND("nh__leaf")}${DUNES("nh__dune")}${FROND("nh__shade")}
<h1 data-setting="heading"${MO.head}>${moWords("s.heading")}</h1>
<div class="nh__stage">
<div class="nh__copy">{%- if s.line != blank -%}<p data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
{%- if s.button != blank and s.link != blank -%}<a class="nh__btn" href="{{ s.link }}" data-setting="button">{{ s.button }}${ARROW}</a>{%- endif -%}</div>
<div class="nh__basket">${picture("image", "nh__img", "(min-width: 900px) 58vw, 112vw", { eager: true, alt: "image_alt" })}</div>
{%- for p in s.items limit: 1 -%}<div class="nh__post"><div class="nh__sign"><a class="nh__text" href="{{ p.url }}"><span class="nh__name">{{ p.title }}</span>${cost("nh__cost")}</a>${buy("nh__add", { bare: true, icon: PLUS })}</div></div>{%- endfor -%}
</div>
</section>`,
    css: `${ROOT("nh")}
.nh { display: grid; justify-items: center; background: linear-gradient(${SKY}, ${mix(SKY, 74, "#fff")} 62%); }
.nh h1 { max-inline-size: 100%; padding: clamp(4px, 0.8vw, 18px) 2vw 0; color: ${INK}; font-size: clamp(100px, 11.9vw, 236px); font-weight: 900; line-height: 1.3; text-align: center; text-wrap: balance; }
.nh[dir="ltr"] h1 { font-size: clamp(88px, 10.7vw, 212px); line-height: 1.2; }
.nh__sun { position: absolute; z-index: -3; inset-block-start: 17%; inset-inline-start: 7%; inline-size: clamp(200px, 30vw, 560px); aspect-ratio: 1; border-radius: 50%; background: #ffe7a0; box-shadow: 0 0 0 clamp(18px, 2.4vw, 46px) ${mix("#ffe7a0", 34)}; }
.nh__leaf, .nh__shade { position: absolute; inline-size: 62%; block-size: auto; }
.nh__leaf { z-index: -3; inset-block-start: -13%; inset-inline-end: -15%; color: ${mix(PALM, 24, SKY)}; transform: scaleX(calc(var(--flip) * -1)) rotate(calc(8deg - 9deg * var(--sf-progress, 0.5))); }
.nh__dune { position: absolute; z-index: -2; inset-block-start: 50%; inset-inline-start: 0; inline-size: max(100%, 1000px); block-size: auto; }
.nh__dune-far { fill: ${mix("#d98b3c", 46, SAND)}; }
.nh__dune-near { fill: ${SAND}; }
.nh__shade { z-index: -1; inset-block-end: -20%; inset-inline-end: -9%; color: ${mix("#9a5a1c", 30)}; filter: blur(5px); transform: scaleX(calc(var(--flip) * -1)) translateX(calc((var(--sf-progress, 0.5) - 0.5) * 130px)) scaleY(0.62); }
.nh__stage { position: relative; display: grid; inline-size: 100%; max-inline-size: 1760px; }
.nh__basket { position: relative; }
.nh__basket::before { content: ""; position: absolute; inset: auto 6% 1%; block-size: 15%; border-radius: 50%; background: ${mix("#5a2a08", 62)}; filter: blur(16px); }
.nh__img { position: relative; inline-size: 100%; block-size: auto; }
.nh__copy { display: grid; justify-items: start; gap: 16px; }
.nh__copy p { max-inline-size: 17em; font-size: clamp(18px, 1.6vw, 26px); font-weight: 600; line-height: 1.55; }
.nh__btn { display: inline-flex; align-items: center; gap: 12px; min-block-size: 64px; padding-inline: 28px; border-radius: 9px 13px 8px 12px; background: ${PALM}; color: ${ON_PALM}; font-size: 21px; font-weight: 800; white-space: nowrap; box-shadow: 0 6px 0 ${mix(PALM, 55, "#0a1a05")}; transition: transform 0.15s ease, box-shadow 0.15s ease; }
.nh__btn:hover { transform: translateY(3px); box-shadow: 0 3px 0 ${mix(PALM, 55, "#0a1a05")}; }
.nh__post::after { content: ""; display: block; inline-size: 15px; block-size: clamp(40px, 5vw, 92px); margin-inline: auto; background: linear-gradient(90deg, ${WOOD}, ${mix(WOOD, 62, "#3a1a05")}); border-radius: 0 0 7px 7px; }
${SIGN_CSS("nh__sign")}
.nh .nh__sign { --paint: var(--apricot); z-index: 1; inline-size: clamp(200px, 17vw, 300px); padding: 14px 18px; }
.nh__text { display: grid; gap: 4px; }
.nh__name { ${NAME} font-size: clamp(16px, 1.3vw, 21px); font-weight: 700; line-height: 1.35; }
${COST_CSS("nh__cost", "clamp(40px, 4.4vw, 78px)")}
${ADD_CSS("nh__add", INK, CREAM)}
.nh__add:hover { background: ${PALM}; }
${ARROW_CSS}
@media (min-width: 900px) {
  .nh__stage { grid-template-columns: minmax(0, 1fr) minmax(0, 2.6fr) minmax(0, 1fr); align-items: end; gap: 8px; margin-block-start: clamp(-76px, -4vw, -32px); padding: 0 clamp(28px, 3.4vw, 64px) clamp(26px, 3vw, 54px); }
  .nh__post { justify-self: end; margin-block-end: 8px; }
  .nh__copy { padding-block-end: 20px; }
}
@media (max-width: 899px) {
  .nh h1 { padding: 12px 14px 0; font-size: clamp(66px, 22.4vw, 150px); line-height: 1.06; }
  .nh[dir="ltr"] h1 { font-size: clamp(52px, 17vw, 124px); line-height: 1; }
  .nh__sun { inset-block-start: 14%; inline-size: 62%; }
  .nh__leaf { inline-size: 120%; inset-block-start: -3%; inset-inline-end: -46%; }
  .nh__dune { inset-block-start: 58%; }
  .nh__stage { padding-block-end: 26px; }
  .nh__basket { order: -1; inline-size: 106%; margin-inline-start: -3%; margin-block-start: -14px; }
  .nh__copy { gap: 12px; margin-block-start: 14px; padding-inline: 18px; }
  .nh__copy p { max-inline-size: 100%; font-size: 17px; }
  .nh__btn { justify-content: center; inline-size: 100%; min-block-size: 60px; }
  .nh__post { position: absolute; z-index: 2; inset-block-start: 12px; inset-inline-end: 12px; }
  .nh .nh__sign { inline-size: 152px; padding: 8px 10px; }
  .nh__post::after { inline-size: 11px; block-size: 46px; }
  .nh__name { font-size: 14px; }
  .nh__cost b { font-size: 34px; }
  .nh__cost small { font-size: 11px; }
}
@media (prefers-reduced-motion: reduce) { .nh__leaf { transform: scaleX(calc(var(--flip) * -1)); } .nh__shade { transform: scaleX(calc(var(--flip) * -1)) scaleY(0.62); } }`,
    schema: {
      name: bi("هيرو صباح الصحراء", "Hero, desert morning"),
      settings: [
        T("heading", "العنوان", "Heading", ["تمور ومكسرات", "Dates and nuts"]),
        T("line", "الوصف", "Description", ["", ""], "textarea"),
        T("button", "نص الزر", "Button text", ["تسوّق الآن", "Shop now"]),
        linkSetting(),
        photoSetting("image", "صورة السلة (بخلفية شفافة)", "Basket photo (transparent background)"),
        T("image_alt", "وصف الصورة", "Photo description"),
        productsSetting(1, { source: "featured", label: ["منتج اللافتة الخشبية", "Product on the wooden sign"] }),
        ...BUY_SETTINGS,
        ...colors("apricot"),
      ],
    },
  };
}

/** The categories as open sacks: the food heaped over a rolled rim, the name printed on the cloth. */
export function openSacks(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.categories.size > 0 -%}
<section class="ns" dir="{{ shop.dir }}">
${FROND("ns__leaf")}
{%- if s.heading != blank -%}<h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
<ul class="ns__row">{%- for c in s.categories -%}<li${MO.item}><a class="ns__sack" href="{{ c.url }}"><span class="ns__mouth"><span class="ns__rim"></span><span class="ns__heap">{%- if c.image -%}<img src="{{ c.image | image_url }}" alt="" loading="lazy" decoding="async" sizes="(min-width: 900px) 28vw, 80vw">{%- endif -%}</span><span class="ns__lip"></span></span><span class="ns__cloth"><b>{{ c.title }}</b></span></a></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${ROOT("ns")}
.ns { padding-block: clamp(34px, 4vw, 74px) 0; background: ${PALM}; }
.ns::after { content: ""; position: absolute; z-index: -1; inset: auto 0 0; block-size: clamp(56px, 6vw, 110px); background: ${SAND}; }
.ns__leaf { position: absolute; z-index: -1; inset-block-start: -8%; inset-inline-start: -8%; inline-size: 74%; block-size: auto; color: ${mix(ON_PALM, 9)}; transform: scaleX(var(--flip)); }
${H2("ns", "clamp(52px, 8.4vw, 156px)", "clamp(42px, 6.6vw, 122px)")}
.ns h2 { padding-inline: ${PAD}; color: ${ON_PALM}; text-align: center; }
.ns__row { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 26px 12px; max-inline-size: 1700px; margin-inline: auto; }
.ns .ns__row { margin-block-start: clamp(22px, 3.4vw, 64px); padding: 0 14px 26px; }
.ns__sack { position: relative; isolation: isolate; display: block; transition: transform 0.3s ease; }
.ns__sack:hover { transform: translateY(-8px); }
.ns__mouth { position: relative; z-index: 1; display: block; aspect-ratio: 1 / 0.54; }
.ns__rim, .ns__lip { position: absolute; inset-inline: 0; inset-block-end: 0; display: block; aspect-ratio: 1 / 0.36; border-radius: 50%; }
.ns__rim { ${BURLAP(mix("#7a4a1c", 46, LINEN))} }
.ns__lip { border: clamp(9px, 0.95vw, 17px) solid ${mix("#fff", 26, LINEN)}; box-shadow: inset 0 -3px 5px ${mix("#4a2308", 60)}, 0 4px 5px ${mix("#4a2308", 45)}; clip-path: inset(50% -4% -14% -4%); pointer-events: none; }
.ns__heap { position: absolute; inset: 0 4% 4%; display: block; overflow: hidden; border-radius: 50% / 64% 64% 36% 36%; background: #8a5426; }
.ns__heap img { inline-size: 100%; block-size: 100%; object-fit: cover; object-position: 50% 44%; transform: scale(1.6); transition: transform 0.5s ease; }
.ns__heap::after { content: ""; position: absolute; inset: 0; border-radius: inherit; box-shadow: inset 0 -12px 18px ${mix("#2a1002", 52)}, inset 0 6px 14px ${mix("#fff3c8", 40)}; }
.ns__sack:hover .ns__heap img { transform: scale(1.72); }
.ns__cloth { position: relative; display: grid; place-items: center; min-block-size: clamp(170px, 17.5vw, 330px); margin-block-start: -18%; padding: 22% 8% 7%; border-radius: 0 0 24% 24% / 0 0 17% 17%; background: radial-gradient(120% 90% at 50% 40%, transparent 52%, ${mix("#3d1a02", 46)}), linear-gradient(97deg, transparent 20%, ${mix("#4a2308", 15)} 24%, transparent 34% 66%, ${mix("#fff", 22)} 72%, transparent 80%), repeating-linear-gradient(0deg, ${mix("#5a2f0c", 20)} 0 1px, transparent 1px 4px), repeating-linear-gradient(90deg, ${mix("#5a2f0c", 16)} 0 1px, transparent 1px 4px), ${LINEN}; box-shadow: 0 16px 18px -8px ${mix("#1c0a02", 66)}; text-align: center; }
.ns__cloth b { max-inline-size: 100%; font-family: var(--sf-font-heading); font-size: clamp(29px, 3vw, 56px); font-weight: 900; line-height: 1.12; overflow-wrap: anywhere; }
.ns[dir="ltr"] .ns__cloth b { font-size: clamp(24px, 2.4vw, 46px); line-height: 1.06; overflow-wrap: normal; }
@media (min-width: 900px) { .ns__row { display: flex; justify-content: center; gap: clamp(10px, 1.2vw, 22px); } .ns .ns__row { padding: 0 clamp(18px, 2vw, 40px) clamp(24px, 2.4vw, 44px); } .ns__row li { flex: 1 1 0; min-inline-size: 150px; max-inline-size: 300px; } .ns__row li:nth-child(even) { padding-block-start: clamp(10px, 1.6vw, 30px); } }
@media (max-width: 899px) { .ns__cloth { min-block-size: 46vw; } }`,
    schema: { name: bi("أقسام في أكياس مفتوحة", "Categories in open sacks"), settings: [T("heading", "العنوان", "Heading"), categoriesSetting(6)] },
  };
}

/** The bins (the signature): a wooden wall of compartments seen from above, the photo cropped into the food, a painted sign stuck in each. */
export function binWall(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="nb nb--{{ s.fill }}" dir="{{ shop.dir }}" ${vars("apricot")}>
${HEAD("nb")}
<ul class="nb__wall">{%- for p in s.items -%}<li class="nb__bin"><a class="nb__food" href="{{ p.url }}" tabindex="-1" aria-hidden="true">${photo("(min-width: 900px) 64vw, 130vw")}</a>
<div class="nb__post"><div class="nb__sign"><a class="nb__text" href="{{ p.url }}"><span class="nb__name">{{ p.title }}</span>${cost("nb__cost")}</a>${buy("nb__add", { bare: true, icon: PLUS })}</div></div></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${ROOT("nb")}
.nb { padding-block-start: clamp(12px, 1vw, 20px); background: ${SAND}; }
${HEAD_CSS("nb")}
.nb h2 { color: ${PALM}; }
.nb__wall { --plank: clamp(9px, 1vw, 18px); display: flex; flex-wrap: wrap; gap: var(--plank); }
.nb .nb__wall { margin-block-start: clamp(14px, 1.8vw, 32px); padding: var(--plank); background: ${GRAIN}, ${WOOD}; box-shadow: inset 0 3px 0 ${mix("#fff", 40)}, inset 0 -5px 0 ${mix("#3a1a05", 40)}; }
.nb__bin { position: relative; isolation: isolate; display: flex; flex: 1 1 44%; align-items: end; justify-content: center; overflow: hidden; min-block-size: clamp(246px, 26vw, 450px); padding: 0 10px; border-radius: 7px; background: ${CREAM}; }
.nb__food { position: absolute; z-index: -1; inset: 0; }
.nb__food img { inline-size: 100%; block-size: 100%; object-fit: cover; transform: scale(1.92); transform-origin: 50% 40%; transition: transform 0.6s cubic-bezier(0.2, 0.7, 0.2, 1); }
.nb__food::after { content: ""; position: absolute; inset: 0; border-radius: 7px; box-shadow: inset 0 16px 20px -4px ${mix("#1c0a02", 72)}, inset 12px 0 16px -8px ${mix("#1c0a02", 60)}, inset -12px 0 16px -8px ${mix("#1c0a02", 60)}, inset 0 -5px 12px ${mix("#1c0a02", 40)}; }
.nb__bin:hover .nb__food img { transform: scale(2.04); }
.nb--whole .nb__food img { padding: 8% 8% 26%; object-fit: contain; ${CUTOUT} transform: none; }
.nb--whole .nb__food { background: ${LINEN}; }
.nb__post { max-inline-size: 100%; margin-block-end: -8px; transition: transform 0.3s ease; }
.nb__bin:hover .nb__post { transform: translateY(-9px); }
.nb__post::after { content: ""; display: block; inline-size: 12px; block-size: clamp(26px, 3.6vw, 62px); margin-inline: auto; background: linear-gradient(90deg, ${mix("#fff", 26, WOOD)}, ${mix(WOOD, 58, "#3a1a05")}); }
${SIGN_CSS("nb__sign")}
.nb__sign { z-index: 1; min-inline-size: min(100%, clamp(150px, 16vw, 270px)); }
.nb__bin:nth-child(3n + 2) .nb__sign { --lean: 1.6deg; --paint: ${mix(SKY, 72, "#fff")}; }
.nb__bin:nth-child(4n) .nb__sign { --lean: 2.2deg; --paint: var(--apricot); }
.nb__text { display: grid; gap: 3px; min-inline-size: 0; }
.nb__name { ${NAME} font-size: clamp(16px, 1.35vw, 23px); font-weight: 800; line-height: 1.3; }
${COST_CSS("nb__cost", "clamp(36px, 3.8vw, 68px)")}
${ADD_CSS("nb__add")}
@media (min-width: 900px) {
  .nb__bin { flex-basis: 31%; }
  .nb__bin:nth-child(9n + 1), .nb__bin:nth-child(9n + 5), .nb__bin:nth-child(9n + 9) { flex: 1.5 1 38%; }
  .nb__bin:nth-child(9n + 3), .nb__bin:nth-child(9n + 4), .nb__bin:nth-child(9n + 8) { flex: 0.8 1 21%; }
  .nb__bin:nth-child(9n + 3) img, .nb__bin:nth-child(9n + 4) img, .nb__bin:nth-child(9n + 8) img { transform: scale(2.14); transform-origin: 50% 52%; }
  .nb__bin:nth-child(9n + 2), .nb__bin:nth-child(9n + 6), .nb__bin:nth-child(9n + 7) { flex-basis: 28%; }
}
@media (max-width: 899px) { .nb__bin { padding: 0 8px; } .nb__bin:nth-child(5n + 1) { flex-basis: 100%; min-block-size: 280px; } .nb__bin:nth-child(5n + 1) .nb__food img { transform: scale(1.7); } .nb__sign { inline-size: 100%; padding: 7px 9px; gap: 4px; } .nb__cost small { font-size: 11px; } }`,
    schema: {
      name: bi("صناديق مملوءة ولافتات", "Filled bins with signs"),
      settings: [
        ...HEAD_SETTINGS,
        productsSetting(9, { source: "newest" }),
        choice("fill", ["الصورة داخل الصندوق", "Photo in the bin"], [["close", "مقرّبة تملأ الصندوق", "Close up, fills the bin"], ["whole", "كاملة", "Whole photo"]]),
        ...BUY_SETTINGS,
        ...colors("apricot"),
      ],
    },
  };
}

/** Paper packets with crimped ends in a row, filled from the scoop above them. */
export function scoopPackets(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="np" dir="{{ shop.dir }}" data-sf-scroll="track" ${vars("apricot")}>
<div class="np__top">${HEAD("np")}${picture("image", "np__scoop", "(min-width: 900px) 50vw, 90vw", { alt: "image_alt" })}</div>
<ul class="np__row" data-sf-rail>{%- for p in s.items -%}<li class="np__packet"${MO.item}><a class="np__link" href="{{ p.url }}"><span class="np__photo">${photo("(min-width: 900px) 20vw, 56vw")}</span><span class="np__name">{{ p.title }}</span>${cost("np__cost")}</a>${buy("np__add", { icon: BASKET })}</li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${ROOT("np")}
.np { padding-block: clamp(20px, 3vw, 56px) clamp(38px, 4.6vw, 84px); background: var(--apricot); }
${HEAD_CSS("np", INK, CREAM)}
.np h2 { font-size: clamp(60px, 9.4vw, 176px); }
.np[dir="ltr"] h2 { font-size: clamp(46px, 7.4vw, 136px); }
.np__top { position: relative; display: grid; }
.np__head { flex-direction: column; align-items: start; justify-content: center; inline-size: 100%; }
.np__scoop { position: relative; z-index: 2; block-size: auto; filter: drop-shadow(0 26px 22px ${mix("#6a2c00", 52)}); transform: rotate(calc(5deg - 10deg * var(--sf-progress, 0.5))); transform-origin: 100% 0; }
.np .np__row { ${RAIL} gap: 14px; max-inline-size: 1700px; margin-inline: auto; padding: 0 18px 20px; scroll-padding-inline: 18px; }
.np__row::-webkit-scrollbar { display: none; }
.np__packet { --zig: polygon(0 10px, 4% 0, 8% 10px, 12% 0, 16% 10px, 20% 0, 24% 10px, 28% 0, 32% 10px, 36% 0, 40% 10px, 44% 0, 48% 10px, 52% 0, 56% 10px, 60% 0, 64% 10px, 68% 0, 72% 10px, 76% 0, 80% 10px, 84% 0, 88% 10px, 92% 0, 96% 10px, 100% 0, 100% 100%, 0 100%); position: relative; isolation: isolate; display: flex; flex: 0 0 60%; flex-direction: column; scroll-snap-align: start; padding: 54px 14px 16px; filter: drop-shadow(0 12px 10px ${mix("#6a2c00", 40)}); }
.np__packet::before { content: ""; position: absolute; z-index: -1; inset: 0; background: linear-gradient(transparent 34px, ${mix(INK, 26)} 34px 36px, transparent 36px), linear-gradient(100deg, ${mix("#8a4a10", 16)}, transparent 12% 84%, ${mix("#8a4a10", 22)}), ${CREAM}; clip-path: var(--zig); }
.np__packet:nth-child(even)::before { background: linear-gradient(transparent 34px, ${mix(INK, 26)} 34px 36px, transparent 36px), linear-gradient(100deg, ${mix("#8a4a10", 16)}, transparent 12% 84%, ${mix("#8a4a10", 22)}), ${LINEN}; }
.np__link { display: flex; flex: 1; flex-direction: column; }
.np__photo { display: block; overflow: hidden; aspect-ratio: 1 / 0.84; margin-inline: -14px; }
.np__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; ${CUTOUT} transform: scale(1.12); transition: transform 0.35s ease; }
.np__link:hover img { transform: scale(1.2) rotate(-3deg); }
.np__name { ${NAME} flex: 1; font-size: clamp(20px, 1.5vw, 26px); font-weight: 800; line-height: 1.3; }
${COST_CSS("np__cost", "clamp(48px, 4.4vw, 78px)")}
.np__cost { margin-block: 4px 12px; }
.np__add { display: flex; align-items: center; justify-content: center; gap: 9px; min-block-size: 50px; padding-inline: 8px; border-radius: 7px 9px 6px 10px; background: ${PALM}; color: ${ON_PALM}; font-size: 16px; font-weight: 800; }
.np__add:hover { background: ${INK}; }
.np__add.is-sold { background: none; color: inherit; }
@media (min-width: 900px) {
  .np__top { grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr); align-items: center; max-inline-size: 1700px; margin-inline: auto; }
  .np__scoop { inline-size: 108%; margin-block: -2% clamp(-190px, -11vw, -90px); margin-inline-start: -14%; }
  .np[dir="ltr"] .np__scoop { margin-block-end: clamp(-60px, -3.2vw, -28px); }
  .np .np__row { justify-content: center; gap: clamp(12px, 1.3vw, 24px); margin-block-start: clamp(18px, 2vw, 36px); padding: 0 ${PAD}; overflow: visible; }
  .np__packet { flex: 1 1 0; min-inline-size: 180px; max-inline-size: 340px; }
}
@media (max-width: 899px) { .np__top { padding-block-start: 8px; } .np__scoop { inline-size: 88%; margin-block: -6px -40px; margin-inline-start: 5%; } .np[dir="ltr"] .np__scoop { margin-inline-start: 11%; } }
@media (prefers-reduced-motion: reduce) { .np__scoop { transform: none; } }`,
    schema: {
      name: bi("مغرفة وأكياس ورق", "A scoop and paper packets"),
      settings: [
        ...HEAD_SETTINGS,
        productsSetting(5, { category: 2 }),
        photoSetting("image", "صورة المغرفة (بخلفية شفافة)", "Scoop photo (transparent background)"),
        T("image_alt", "وصف الصورة", "Photo description"),
        ...BUY_SETTINGS,
        ...colors("apricot"),
      ],
    },
  };
}

/** Wooden crates on the sand under the sky: the packshot melts into the pale back board and the slats hide its plate, so the food sits in the crate. */
export function crateRow(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="nc" dir="{{ shop.dir }}">
${DUNES("nc__dune")}
${HEAD("nc")}
<ul class="nc__row" data-sf-rail>{%- for p in s.items -%}<li class="nc__crate"${MO.item}><a class="nc__link" href="{{ p.url }}"><span class="nc__photo">${photo("(min-width: 900px) 24vw, 70vw")}</span><span class="nc__slat nc__slat--name"><span class="nc__name">{{ p.title }}</span></span></a><span class="nc__slat">${cost("nc__cost")}${buy("nc__add", { bare: true, icon: PLUS })}</span><span class="nc__slat nc__slat--low" aria-hidden="true"></span></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${ROOT("nc")}
.nc { padding-block: clamp(30px, 3.8vw, 70px) clamp(40px, 4.4vw, 82px); background: ${SKY}; }
${HEAD_CSS("nc")}
.nc__dune { position: absolute; z-index: -2; inset-block-start: 62%; inset-inline-start: 0; inline-size: max(100%, 1000px); block-size: auto; transform: scaleX(-1); }
.nc__dune-far { fill: ${mix("#d98b3c", 46, SAND)}; }
.nc__dune-near { fill: ${SAND}; }
.nc .nc__row { ${RAIL} gap: 20px; max-inline-size: 1700px; margin: clamp(16px, 2vw, 34px) auto 0; padding: 0 18px 18px; scroll-padding-inline: 18px; }
.nc__row::-webkit-scrollbar { display: none; }
.nc__crate { position: relative; display: flex; flex: 0 0 72%; flex-direction: column; scroll-snap-align: start; }
.nc__crate::after { content: ""; position: absolute; z-index: -1; inset: auto -3% -12px; block-size: 28px; border-radius: 50%; background: ${mix("#5a2a08", 66)}; filter: blur(9px); }
.nc__link { display: block; }
.nc__photo { display: block; isolation: isolate; overflow: hidden; aspect-ratio: 1 / 0.84; margin-inline: 3%; border: solid #e2ab66; border-width: 12px 9px 0; border-radius: 6px 6px 0 0; background: linear-gradient(${mix("#5a2a08", 34)}, transparent 20%), linear-gradient(90deg, ${mix("#5a2a08", 26)}, transparent 12% 88%, ${mix("#5a2a08", 26)}), ${CREAM}; }
.nc__photo img { inline-size: 100%; block-size: auto; aspect-ratio: 1; object-fit: contain; ${CUTOUT} transform: translateY(3%) scale(1.2); transition: transform 0.35s ease; }
.nc__crate:hover .nc__photo img { transform: scale(1.26); }
.nc__slat { position: relative; display: flex; align-items: center; justify-content: space-between; gap: 8px; min-block-size: clamp(66px, 5.8vw, 104px); margin-block-start: 7px; padding: 6px clamp(20px, 1.9vw, 34px); border-radius: 3px; background: radial-gradient(circle at 10px 50%, ${mix("#2b1003", 80)} 3px, transparent 4px), radial-gradient(circle at calc(100% - 10px) 50%, ${mix("#2b1003", 80)} 3px, transparent 4px), ${GRAIN}, #e2ab66; box-shadow: inset 0 2px 0 ${mix("#fff", 46)}, inset 0 -3px 0 ${mix("#5a2a08", 46)}, 0 7px 0 #6e3d14; }
.nc__slat--name { z-index: 1; min-block-size: clamp(62px, 5.2vw, 92px); margin: 0; }
.nc__slat--low { min-block-size: 24px; }
.nc__name { ${NAME} font-family: var(--sf-font-heading); font-size: clamp(25px, 2vw, 37px); font-weight: 900; line-height: 1.15; }
.nc[dir="ltr"] .nc__name { font-size: clamp(20px, 1.55vw, 29px); font-weight: 800; }
${COST_CSS("nc__cost", "clamp(46px, 4.2vw, 76px)")}
${ADD_CSS("nc__add")}
@media (min-width: 900px) { .nc .nc__row { justify-content: center; gap: clamp(14px, 1.7vw, 32px); padding: 0 ${PAD}; overflow: visible; } .nc__crate { flex: 1 1 0; min-inline-size: 190px; max-inline-size: 400px; } }`,
    schema: { name: bi("صناديق خشبية على الرمل", "Crates on the sand"), settings: [...HEAD_SETTINGS, productsSetting(5, { category: 1 }), ...BUY_SETTINGS] },
  };
}

/** A plaited palm mat laid out in the sun: one large product and the others around it. */
export function palmMat(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="nm" dir="{{ shop.dir }}" ${vars("date", "straw", "apricot")}>
${HEAD("nm")}
<ul class="nm__mat">{%- for p in s.items -%}<li class="nm__item"${MO.item}><a class="nm__photo" href="{{ p.url }}" tabindex="-1" aria-hidden="true">${photo("(min-width: 900px) 40vw, 90vw")}</a><div class="nm__tag"><a class="nm__text" href="{{ p.url }}"><span class="nm__name">{{ p.title }}</span>${cost("nm__cost")}</a>${buy("nm__add", { bare: true, icon: PLUS })}</div></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${ROOT("nm")}
.nm { padding-block: clamp(30px, 3.8vw, 70px) clamp(40px, 4.6vw, 84px); background: var(--date); }
${HEAD_CSS("nm", "var(--apricot)", INK)}
.nm h2 { color: var(--straw); }
.nm__mat { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px 12px; }
.nm .nm__mat { isolation: isolate; max-inline-size: 1620px; margin: clamp(16px, 2vw, 34px) auto 0; padding: clamp(20px, 2.6vw, 46px) clamp(12px, 2.6vw, 46px) clamp(24px, 2.8vw, 50px); border: solid var(--apricot); border-width: 0 clamp(8px, 1vw, 18px); outline: 2px dashed ${mix(INK, 50)}; outline-offset: -8px; ${PLAIT(mix("#fff", 36, "var(--straw)"), "var(--straw)", 26)} box-shadow: 0 20px 30px ${mix("#160500", 60)}; }
.nm__item { display: flex; flex-direction: column; justify-content: end; min-inline-size: 0; }
.nm__item:first-child { grid-column: 1 / -1; }
.nm__photo { display: block; flex: 1; min-block-size: 0; }
.nm__photo img { inline-size: 100%; block-size: 100%; aspect-ratio: 1 / 0.82; object-fit: contain; ${CUTOUT} transform: scale(1.1); transition: transform 0.35s ease; }
.nm__item:hover img { transform: scale(1.18) rotate(3deg); }
.nm__tag { position: relative; display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 9px 11px; border-radius: 7px 10px 6px 9px; background: ${INK}; color: ${CREAM}; }
.nm__text { display: grid; gap: 4px; min-inline-size: 0; }
.nm__name { ${NAME} font-size: clamp(16px, 1.3vw, 21px); font-weight: 700; line-height: 1.3; }
${COST_CSS("nm__cost", "clamp(34px, 3vw, 52px)")}
.nm__cost b { color: var(--straw); }
${ADD_CSS("nm__add", "var(--apricot)", INK)}
.nm .nm__add:hover { background: ${CREAM}; color: ${INK}; }
.nm__item:first-child .nm__name { font-size: clamp(24px, 2.4vw, 42px); font-family: var(--sf-font-heading); font-weight: 900; }
.nm__item:first-child .nm__cost b { font-size: clamp(56px, 6.4vw, 112px); }
.nm__item:first-child .nm__tag { padding: 14px 18px; }
@media (min-width: 900px) { .nm__mat { grid-template-columns: minmax(0, 2fr) repeat(2, minmax(0, 1fr)); gap: clamp(14px, 1.6vw, 30px); } .nm__item:first-child { grid-row: span 2; grid-column: auto; } .nm__item:last-child:nth-child(2) { grid-column: span 2; } .nm__item:only-child { grid-column: 1 / -1; } }
@media (max-width: 899px) { .nm .nm__mat { margin-inline: 10px; } .nm__cost small { font-size: 11px; } .nm__item:last-child:nth-child(even) { grid-column: 1 / -1; } }`,
    schema: { name: bi("حصير من الخوص", "A plaited palm mat"), settings: [...HEAD_SETTINGS, productsSetting(5, { category: 4 }), ...BUY_SETTINGS, ...colors("date", "straw", "apricot")] },
  };
}

const BOW = `<svg class="ng__bow" viewBox="0 0 120 70" aria-hidden="true"><path d="M60 34C46 4 8-4 6 18s34 24 54 16ZM60 34C74 4 112-4 114 18s-34 24-54 16ZM56 38 34 68l14-5 4 7 12-30ZM64 38l22 30-14-5-4 7-12-30Z" fill="currentColor"/><path d="M58 32C44 16 20 10 18 20M62 32c14-16 38-22 40-12" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="3" stroke-linecap="round"/><rect x="50" y="24" width="20" height="20" rx="6" fill="currentColor" stroke="#fff" stroke-opacity=".4" stroke-width="2"/></svg>`;

/** Boxes tied with a ribbon: it runs down the card behind the photo and across it with the name. */
export function ribbonBoxes(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="ng" dir="{{ shop.dir }}" ${vars("apricot")}>
${HEAD("ng")}
<ul class="ng__row">{%- for p in s.items -%}<li class="ng__box"${MO.item}><a class="ng__link" href="{{ p.url }}"><span class="ng__photo">${photo("(min-width: 900px) 24vw, 48vw")}</span><span class="ng__band">${BOW}<span class="ng__name">{{ p.title }}</span></span></a><span class="ng__foot">${cost("ng__cost")}${buy("ng__add", { bare: true, icon: PLUS })}</span></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${ROOT("ng")}
.ng { padding-block: clamp(30px, 3.8vw, 70px) clamp(40px, 4.8vw, 88px); ${BURLAP(LINEN)} }
${HEAD_CSS("ng")}
.ng .ng__row { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; max-inline-size: 1640px; margin: clamp(16px, 2vw, 34px) auto 0; padding-inline: ${PAD}; }
.ng__box { --ribbon: ${PALM}; --on: ${ON_PALM}; position: relative; isolation: isolate; display: flex; flex-direction: column; overflow: hidden; border-radius: 6px; background: linear-gradient(90deg, transparent calc(50% - 15px), var(--ribbon) calc(50% - 15px) calc(50% + 15px), transparent calc(50% + 15px)), ${CREAM}; box-shadow: 0 0 0 1px ${mix(INK, 14)}, 0 14px 20px -6px ${mix("#3a1a05", 60)}; }
.ng__box:nth-child(even) { --ribbon: var(--apricot); --on: ${INK}; }
.ng__link { display: flex; flex: 1; flex-direction: column; }
.ng__photo { display: block; aspect-ratio: 1; margin: clamp(12px, 1.5vw, 26px) clamp(10px, 1.5vw, 26px) 0; background: #fff; box-shadow: 0 0 0 1px ${mix(INK, 10)}; }
.ng__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; transition: transform 0.35s ease; }
.ng__link:hover .ng__photo img { transform: scale(1.06); }
.ng__band { position: relative; display: grid; flex: 1; place-items: center; min-block-size: clamp(84px, 7.4vw, 124px); margin-block-start: clamp(30px, 3.2vw, 56px); padding: 26px 12px 10px; background: linear-gradient(${mix("#fff", 18)} 3px, transparent 3px calc(100% - 3px), ${mix("#000", 18)} calc(100% - 3px)), var(--ribbon); color: var(--on); text-align: center; }
.ng__bow { position: absolute; inset-block-start: clamp(-52px, -2.9vw, -34px); inset-inline-start: 50%; inline-size: clamp(76px, 7vw, 120px); block-size: auto; color: var(--ribbon); filter: drop-shadow(0 3px 2px ${mix("#000", 40)}); transform: translateX(calc(var(--flip) * -50%)); }
.ng__name { ${NAME} font-size: clamp(18px, 1.75vw, 30px); font-weight: 800; line-height: 1.3; }
.ng__foot { display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: clamp(10px, 1.1vw, 20px) clamp(12px, 1.5vw, 26px); background: ${CREAM}; }
${COST_CSS("ng__cost", "clamp(38px, 4.2vw, 74px)")}
${ADD_CSS("ng__add", INK, CREAM)}
.ng__add:hover { background: ${PALM}; color: ${ON_PALM}; }
@media (min-width: 900px) { .ng .ng__row { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: clamp(14px, 1.5vw, 28px); } }
@media (max-width: 899px) { .ng .ng__row { padding-inline: 12px; } .ng__cost small { font-size: 11px; } }`,
    schema: { name: bi("علب بشريط", "Boxes with a ribbon"), settings: [...HEAD_SETTINGS, productsSetting(4, { category: 6 }), ...BUY_SETTINGS, ...colors("apricot")] },
  };
}

/** The kit newsletter as a painted board standing in front of the market, edge to edge. */
export function marketBoard(): KitSection {
  const base = newsletter();
  return {
    ...base,
    css: `${base.css}
.nl.nl--banner { position: relative; isolation: isolate; overflow: hidden; background: ${SKY}; }
.nl.nl--banner .nl__inner { position: static; max-inline-size: 1700px; min-block-size: 0; padding: clamp(40px, 4.6vw, 90px) ${PAD}; }
.nl.nl--banner .nl__media { position: absolute; z-index: -1; inset: 0; aspect-ratio: auto; border-radius: 0; }
.nl.nl--banner .nl__card { inline-size: min(100%, 720px); margin: 0; padding: clamp(24px, 3vw, 54px); border-radius: 8px 14px 7px 12px; background: ${CREAM}; box-shadow: 0 0 0 8px ${WOOD}, 0 4px 0 10px ${mix(WOOD, 58, "#3a1a05")}, 0 26px 44px ${mix("#1c0a02", 62)}; align-items: start; text-align: start; }
.nl.nl--banner .nl__copy { align-items: start; text-align: start; }
.nl.nl--banner .nl__title { color: ${PALM}; font-size: clamp(50px, 6vw, 112px); font-weight: 900; line-height: 1.1; }
.nl.nl--banner[dir="rtl"] .nl__line { margin-block-start: 0.7em; }
.nl.nl--banner[dir="ltr"] .nl__title { font-size: clamp(40px, 4.7vw, 86px); font-weight: 800; line-height: 1.02; }
.nl.nl--banner .nl__line { color: ${INK}; font-size: clamp(17px, 1.4vw, 22px); font-weight: 600; }
@media (min-width: 700px) { .nl.nl--banner .nl__inner { display: flex; justify-content: start; } }
@media (max-width: 699px) { .nl.nl--banner .nl__inner { padding: 52vw 18px 30px; } .nl.nl--banner { background: #dcb47c; } .nl.nl--banner .nl__media { inset-block-end: auto; aspect-ratio: 1.45; } }`,
  };
}

/** The kit header in the sky, so the page opens with it. */
export function skyHeader(): KitSection {
  const base = headerBand();
  return {
    ...base,
    css: `${base.css}
.hb { --hb-bg: ${SKY}; }
.hb .hb__note { background: ${PALM}; color: ${ON_PALM}; font-weight: 700; }
.hb .hb__name { color: ${INK}; font-size: clamp(34px, 3.4vw, 56px); font-weight: 900; line-height: 1.2; }
.hb[dir="ltr"] .hb__name { font-size: clamp(28px, 2.6vw, 42px); font-weight: 800; }
.hb .hb__link { font-size: 17px; font-weight: 800; }
.hb .hb__cart { border-radius: 9px 13px 8px 12px; background: ${PALM}; color: ${ON_PALM}; }`,
  };
}

/** The kit footer in palm green under the hem of a sack: a rolled edge and its stitches. */
export function hemFooter(): KitSection {
  const base = footerBand();
  return {
    ...base,
    css: `${base.css}
.fb::before { content: ""; display: block; block-size: clamp(34px, 3.4vw, 60px); background: repeating-linear-gradient(90deg, ${mix("#5a2a08", 74)} 0 16px, transparent 16px 28px) 0 50% / 100% 4px no-repeat, linear-gradient(${mix("#fff", 34)}, transparent 40%, ${mix("#4a2308", 50)}), repeating-linear-gradient(90deg, ${mix("#5a2f0c", 20)} 0 1px, transparent 1px 4px), ${LINEN}; }
.fb .fb__name { font-size: clamp(42px, 4vw, 66px); font-weight: 900; }
.fb .fb__h { color: ${SKY}; font-size: 24px; font-weight: 900; }
.fb .fb__big { margin-block-start: clamp(10px, 2vw, 30px); color: ${SKY}; font-size: clamp(140px, 27vw, 460px); font-weight: 900; line-height: 1.3; }
.fb[dir="ltr"] .fb__big { font-size: clamp(88px, 22vw, 380px); line-height: 1.1; }`,
  };
}
