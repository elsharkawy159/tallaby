/**
 * Ghafwa's own sections: the sky over a cot. A wooden hoop hangs in the night
 * with a moon and tiny clothes on threads, categories are clouds, one sky goes
 * from morning to night over four of the store's categories (the signature),
 * clothes hang on a sagging cord, the checklist is marked with moon phases, a
 * stroller stands on a hill and a bunny lies on a knitted blanket. Skies,
 * clouds, moons and wool are drawn. Every list is the store's own; an empty
 * one draws nothing. Logical CSS, no script. No React here.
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
const MOON = "var(--sf-sun)";
const DUSK = "var(--sf-brand)";
const ON_DUSK = "var(--sf-brand-ink)";
const SKY = "var(--sf-shelf)";
const WOOD = "#d9ab7c";
/** The night, a little darker than the ink so ink-coloured things show on it. */
const DEEP = mix(INK, 82, "#000");
const NIGHT = `linear-gradient(${DEEP}, ${INK} 46%, ${mix(INK, 58, DUSK)})`;

const colour = (id: string, value: string, ar: string, en: string) => ({ id, type: "color", label: bi(ar, en), default: value });
const bandColour = (value: string) => colour("field", value, "لون الشريط", "Band colour");
const FIELD_VAR = `style="--field: {{ s.field }}"`;

/** Small stars, sown so that the repeat does not show. */
const star = (x: number, y: number, r: number, strength: number) => `radial-gradient(circle at ${x}% ${y}%, ${mix("#fff", strength)} ${r}px, transparent ${r + 0.8}px)`;
const STARS = [star(12, 22, 1.6, 80), star(71, 12, 1, 60), star(38, 58, 1.2, 50), star(88, 66, 1.8, 90), star(22, 86, 1, 60), star(64, 90, 1.3, 70)].join(", ");
const sown = (w: number, h: number) => `${STARS.split("), radial").join(`) 0 0 / ${w}px ${h}px, radial`)} 0 0 / ${w}px ${h}px`;

/** A cloud, filled by its text colour. */
const CLOUD = (cls: string) =>
  `<svg class="${cls}" viewBox="0 0 240 130" aria-hidden="true"><path fill="currentColor" d="M48 126C18 126 4 106 8 86 11 68 28 58 44 60 44 34 66 16 92 20 108-2 150-2 164 24 190 18 212 38 208 62 226 64 238 80 234 98 231 116 214 126 196 126Z"/></svg>`;
/** A taller cloud, with room for a picture and a name. */
const BIG_CLOUD = (cls: string) =>
  `<svg class="${cls}" viewBox="0 0 240 190" aria-hidden="true"><path fill="currentColor" d="M48 187C18 187 4 165 8 143 11 123 24 112 38 111 24 84 38 55 64 53 70 17 104 2 130 9 162 2 186 27 183 56 210 62 218 88 206 111 226 115 238 135 234 157 231 177 214 187 196 187Z"/></svg>`;
/** The tops of a layer of clouds that ends a band; the next band has its colour. */
const CLOUD_EDGE = (cls: string) =>
  `<svg class="${cls}" viewBox="0 0 1440 120" aria-hidden="true"><path fill="currentColor" d="M0 121V74C34 34 104 30 146 64 184 8 304-4 352 60 390 36 446 42 472 74 520 38 604 34 646 68 694 12 828 2 882 62 922 40 976 48 1000 78 1050 32 1148 26 1194 66 1230 42 1286 44 1312 70 1350 38 1410 40 1440 66V121Z"/></svg>`;
const CLOUD_EDGE_CSS = (cls: string) => `.${cls} { position: absolute; inset-inline-start: 50%; inset-block-end: -1px; display: block; inline-size: max(100%, 900px); max-inline-size: none; block-size: auto; transform: translateX(-50%); }
[dir="rtl"] .${cls} { transform: translateX(50%); }`;

/** Knitted wool: columns of small V stitches, `--wool` the yarn. */
const KNIT = (sel: string, w = 11) => {
  // One stripe per tile both ways, so the two slants meet in a V on every row.
  const rad = (32 * Math.PI) / 180;
  const dx = (part: number) => `${(w * 2 * Math.sin(rad) * part).toFixed(3)}px`;
  const yarn = (angle: number) =>
    `repeating-linear-gradient(${angle}deg, ${mix("var(--wool)", 78, "#4a2a10")} 0 ${dx(0.14)}, ${mix("var(--wool)", 96, "#4a2a10")} ${dx(0.3)}, ${mix("var(--wool)", 78, "#fff")} ${dx(0.6)}, var(--wool) ${dx(0.82)}, ${mix("var(--wool)", 78, "#4a2a10")} ${dx(1)}) 0 0 / ${w * 2}px ${(w * 2 * Math.tan(rad)).toFixed(3)}px`;
  return `
${sel} { position: relative; isolation: isolate; background: var(--wool); }
${sel}::before, ${sel}::after { content: ""; position: absolute; z-index: -1; inset: 0; background: ${yarn(32)}; mask: repeating-linear-gradient(90deg, #000 0 ${w}px, transparent ${w}px ${w * 2}px); }
${sel}::after { background: ${yarn(-32)}; mask: repeating-linear-gradient(90deg, transparent 0 ${w}px, #000 ${w}px ${w * 2}px); }`;
};

/** A price: the amount large, the currency small beside it. */
const amount = (cls: string) =>
  `{%- assign n = p.price | money_without_currency -%}<span class="${cls}"><b>{{ n }}</b> <small>{{ p.price | money | remove: n | strip }}</small>{%- if p.on_sale -%} <s>{{ p.compare_at_price | money_without_currency }}</s>{%- endif -%}</span>`;
const AMOUNT_CSS = (cls: string, size: string) => `
.${cls} { display: inline-flex; flex-wrap: wrap; align-items: baseline; gap: 0 5px; line-height: 1; }
.${cls} b { font-size: ${size}; font-weight: 700; line-height: 1.1; }
.${cls} small { font-size: 14px; font-weight: 600; }
.${cls} s { font-size: 15px; font-weight: 500; }`;

/** The add button is a moon: a crescent shade that leaves it full when pointed at. */
const MOON_CSS = (cls: string, size = 50) => `
.${cls} { display: grid; flex: none; place-items: center; inline-size: ${size}px; block-size: ${size}px; border-radius: 50%; background: ${MOON}; box-shadow: inset -${Math.round(size * 0.13)}px -${Math.round(size * 0.09)}px 0 ${mix(MOON, 74, DUSK)}; color: ${INK}; transition: box-shadow 0.35s ease, transform 0.35s ease; }
.${cls}:hover { box-shadow: inset 0 0 0 ${mix(MOON, 74, DUSK)}, 0 0 0 6px ${mix(MOON, 40)}; transform: rotate(-20deg); }
.${cls}.is-sold { inline-size: auto; background: none; box-shadow: none; color: inherit; font-size: 13px; font-weight: 600; transform: none; }`;

const BTN_CSS = (cls: string, bg = DUSK, ink = ON_DUSK, hover = INK, hoverInk = PAPER) => `
.${cls} { display: inline-flex; align-items: center; justify-content: center; gap: 12px; min-block-size: 56px; padding-inline: 28px; border-radius: 999px; background: ${bg}; color: ${ink}; font-size: 18px; font-weight: 600; text-decoration: none; white-space: nowrap; transition: background 0.25s ease, color 0.25s ease; }
.${cls}:hover { background: ${hover}; color: ${hoverInk}; }`;

/** Harmattan draws small on its line, Outfit large: each language has its own size. */
const H = (pre: string, tag: string, ar: string, en: string) => `
.${pre} ${tag} { color: inherit; font-size: ${ar}; font-weight: 700; line-height: 1.05; }
.${pre}[dir="ltr"] ${tag} { font-size: ${en}; font-weight: 600; line-height: 1.06; }`;

const ROOT = (cls: string) => `${BASE_CSS}
.${cls} { position: relative; isolation: isolate; box-sizing: border-box; overflow: hidden; color: ${INK}; }
.${cls} *, .${cls} *::before, .${cls} *::after { box-sizing: border-box; }
.${cls} ul { margin: 0; padding: 0; list-style: none; }
.${cls} a:focus-visible { outline-color: currentColor; }`;

const HEADING = `{%- if s.heading != blank -%}<h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}`;
const MORE = (cls: string) => `{%- if s.button != blank and s.link != blank -%}<a class="${cls}" href="{{ s.link }}" data-setting="button">{{ s.button }}${ARROW}</a>{%- endif -%}`;
const HEAD_SETTINGS = [T("heading", "العنوان", "Heading"), T("button", "نص رابط عرض الكل", "View-all text", ["عرض الكل", "View all"]), linkSetting()];
const HEAD_CSS = (cls: string) => `.${cls}__head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px 32px; }`;
const NAME_CSS = (cls: string, size: string) => `
.${cls} { display: flex; align-items: center; min-block-size: 44px; font-size: ${size}; font-weight: 600; line-height: 1.35; text-decoration: none; }
.${cls}:hover { text-decoration: underline; text-decoration-thickness: 2px; }`;
const CALM = (sel: string) => `@media (prefers-reduced-motion: reduce) { ${sel} { animation: none; transition: none; } }`;

/** Where each thing hangs on the hoop, in the drawing's own units (760 wide): centre, start of the thread, thread, size, seconds of sway. */
const HANGS = [
  { id: "hang_3", x: 232, y: 62, line: 66, w: 118, s: 6.4 },
  { id: "hang_4", x: 538, y: 64, line: 84, w: 128, s: 5.6 },
  { id: "image", x: 388, y: 134, line: 74, w: 356, s: 8 },
  { id: "hang_1", x: 118, y: 112, line: 214, w: 236, s: 7 },
  { id: "hang_2", x: 648, y: 112, line: 176, w: 176, s: 6 },
  { id: "hang_5", x: 566, y: 126, line: 382, w: 164, s: 7.6 },
];

/** A cot mobile in the night: a wooden hoop, a moon and tiny things on threads that sway, beside a few very large words. */
export function mobileHero(): KitSection {
  const u = (n: number) => `calc(var(--u) * ${n})`;
  const front = `<svg class="gh__hoop gh__hoop--front" viewBox="0 0 760 170" fill="none" aria-hidden="true"><path stroke="#a87848" stroke-width="13" d="M50 98c0 24 148 44 330 44s330-20 330-44"/><path stroke="${WOOD}" stroke-width="8" d="M50 95.5c0 24 148 44 330 44s330-20 330-44"/></svg>`;
  const hang = (id: string) =>
    `${id === "image" ? front : ""}{%- if s.${id} -%}<div class="gh__hang gh__hang--${id}">${picture(id, "gh__img", id === "image" ? "(min-width: 900px) 27vw, 46vw" : "(min-width: 900px) 18vw, 31vw", { eager: true, ...(id === "image" && { alt: "image_alt" }) })}</div>{%- endif -%}`;
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
<section class="gh" dir="{{ shop.dir }}" aria-label="${tr("الرئيسية", "Hero")}">
<span class="gh__star gh__star--1" aria-hidden="true"></span><span class="gh__star gh__star--2" aria-hidden="true"></span><span class="gh__star gh__star--3" aria-hidden="true"></span>
<div class="gh__in">
<div class="gh__copy">{%- assign words = s.heading | split: " " -%}
<h1 class="{% if words.size > 4 %}is-long{% endif %}{% if words.size == 5 %} is-five{% endif %}" data-setting="heading"${MO.head}>{%- for w in words -%}<span>{{ w }}</span> {% endfor -%}</h1>
{%- if s.line != blank -%}<p data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
{%- if s.button != blank and s.link != blank -%}<a class="gh__btn" href="{{ s.link }}" data-setting="button">{{ s.button }}${ARROW}</a>{%- endif -%}
</div>
<div class="gh__mobile" dir="ltr">
<svg class="gh__hoop" viewBox="0 0 760 170" fill="none" aria-hidden="true"><path stroke="#fff" stroke-width="1.6" opacity="0.6" d="M380 -400V20M380 20 54 96M380 20 706 96M380 20 250 134M380 20 520 134"/><path stroke="${WOOD}" stroke-width="7" opacity="0.72" d="M50 98C50 74 198 54 380 54s330 20 330 44"/><circle cx="380" cy="20" r="11" fill="${WOOD}"/></svg>
${HANGS.map(({ id }) => hang(id)).join("\n")}
</div></div>
${CLOUD_EDGE("gh__back")}${CLOUD_EDGE("gh__edge")}
</section>`,
    css: `${ROOT("gh")}
.gh { --u: min(calc(56vw / 760), 1.16px); background: ${sown(430, 470)}, ${NIGHT}; color: ${PAPER}; }
.gh__in { position: relative; z-index: 1; max-inline-size: 1560px; margin-inline: auto; padding-inline: ${PAD}; }
.gh__copy { position: relative; z-index: 4; display: grid; justify-items: start; }
${H("gh", "h1", "clamp(96px, 27vw, 170px)", "clamp(52px, 14.6vw, 100px)")}
.gh h1 { line-height: 0.92; }
.gh h1 > span { white-space: nowrap; }
.gh h1 > span:last-child { color: ${MOON}; }
.gh p { max-inline-size: 22em; font-size: clamp(17px, 1.5vw, 22px); }
${BTN_CSS("gh__btn", MOON, INK, "#fff", INK)}
.gh__btn { min-block-size: 66px; padding-inline: 38px; font-size: 21px; }
${ARROW_CSS}
.gh__mobile { position: relative; inline-size: ${u(760)}; block-size: ${u(700)}; }
.gh__hoop { position: absolute; z-index: 1; inset-block-start: 0; inset-inline-start: 0; overflow: visible; inline-size: 100%; block-size: ${u(170)}; }
.gh__hoop--front { z-index: 3; pointer-events: none; }
.gh__hang { position: absolute; z-index: 2; transform-origin: 50% 0; animation: gh-sway var(--t) ease-in-out infinite alternate; }
.gh__hang::before { content: ""; display: block; inline-size: 1.6px; block-size: var(--l); margin-inline: auto; background: rgb(255 255 255 / 0.62); }
.gh__img { inline-size: 100%; block-size: auto; filter: drop-shadow(0 18px 16px rgb(6 10 30 / 0.42)); }
${HANGS.map(({ id, x, y, line, w, s }, i) => `.gh__hang--${id} { --t: ${s}s; --l: ${u(line)}; inset-block-start: ${u(y)}; inset-inline-start: ${u(x - w / 2)}; inline-size: ${u(w)};${y > 100 ? " z-index: 4;" : ""}${i % 2 ? " animation-direction: alternate-reverse;" : ""} }`).join("\n")}
@keyframes gh-sway { from { transform: rotate(-2.6deg); } to { transform: rotate(2.6deg); } }
.gh__star { position: absolute; inline-size: var(--z); aspect-ratio: 1; background: ${MOON}; clip-path: polygon(50% 0, 60% 40%, 100% 50%, 60% 60%, 50% 100%, 40% 60%, 0 50%, 40% 40%); }
.gh__star--1 { --z: clamp(16px, 2vw, 32px); inset-block-start: 24%; inset-inline-start: 40%; }
.gh__star--2 { --z: clamp(12px, 1.3vw, 20px); inset-block-start: 60%; inset-inline-start: 47%; opacity: 0.8; }
.gh__star--3 { --z: clamp(14px, 1.7vw, 26px); inset-block-start: 78%; inset-inline-start: 42%; opacity: 0.9; }
${CLOUD_EDGE_CSS("gh__back")}
${CLOUD_EDGE_CSS("gh__edge")}
.gh__edge { z-index: 2; color: ${SKY}; }
.gh__back { z-index: 0; inset-block-end: 26px; color: ${mix(SKY, 34, DUSK)}; transform: translateX(-50%) scaleX(-1); }
[dir="rtl"] .gh__back { transform: translateX(50%) scaleX(-1); }
@media (max-width: 899px) {
  .gh { --u: min(calc(100vw / 760), 0.92px); }
  .gh__in { display: flex; flex-direction: column-reverse; padding-block-end: 92px; }
  .gh__mobile { align-self: center; margin-block: 2px ${u(10)}; block-size: ${u(650)}; }
  .gh .gh__hang--hang_5 { --l: ${u(268)}; }
  .gh__copy { justify-items: stretch; gap: 14px; }
  .gh h1 { text-align: center; }
  .gh h1.is-long { font-size: clamp(48px, 14vw, 100px); }
  .gh p { display: none; }
  .gh__star--1, .gh__star--2 { inset-inline-start: 6%; }
  .gh__star--3 { inset-block-start: 70%; inset-inline-start: 91%; }
}
@media (min-width: 900px) {
  .gh__in { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; padding-block-end: clamp(80px, 8vw, 128px); }
  .gh__copy { gap: clamp(20px, 2vw, 32px); }
  .gh h1 { font-size: clamp(120px, 14.2vw, 226px); line-height: 0.9; }
  .gh[dir="ltr"] h1 { font-size: clamp(82px, 9.7vw, 152px); line-height: 1; }
  .gh h1:not(.is-long) > span { display: block; }
  .gh h1.is-long, .gh[dir="ltr"] h1.is-long { font-size: clamp(64px, 7vw, 112px); line-height: 1.04; }
  .gh[dir="ltr"] h1.is-five { font-size: clamp(82px, 9.4vw, 148px); line-height: 0.98; }
  .gh__mobile { margin-inline-end: calc(var(--u) * -20); }
}
${CALM(".gh__hang")}`,
    schema: {
      name: bi("هيرو الدوّارة المعلّقة", "Hero, hanging mobile"),
      settings: [
        T("heading", "العنوان (كلمتان إلى أربع)", "Heading (two to four words)", ["للمواليد أولًا", "Newborns first"]),
        T("line", "الوصف", "Description", ["", ""], "textarea"),
        T("button", "نص الزر", "Button text", ["تسوّق الآن", "Shop now"]),
        linkSetting(),
        photoSetting("image", "الصورة الكبيرة في المنتصف (بخلفية شفافة)", "Large photo in the middle (transparent background)"),
        T("image_alt", "وصف الصورة", "Photo description"),
        ...[1, 2, 3, 4, 5].map((n) => photoSetting(`hang_${n}`, `صورة معلّقة ${n} (بخلفية شفافة)`, `Hanging photo ${n} (transparent background)`)),
      ],
    },
  };
}

/** Categories on clouds that drift at their own heights. */
export function cloudSky(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.categories.size > 0 -%}
<section class="gc" dir="{{ shop.dir }}">${HEADING}
<ul class="gc__sky">{%- for c in s.categories -%}<li class="gc__item"><a class="gc__cloud" href="{{ c.url }}">${BIG_CLOUD("gc__shape")}<span class="gc__photo" aria-hidden="true">{%- if c.image -%}<img src="{{ c.image | image_url }}" alt="" loading="lazy" decoding="async" sizes="(min-width: 900px) 17vw, 34vw">{%- endif -%}</span><b>{{ c.title }}</b></a></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${ROOT("gc")}
.gc { background: linear-gradient(${SKY}, ${mix(SKY, 70, "#fff")}); padding-block: clamp(12px, 1.6vw, 26px) clamp(44px, 5vw, 84px); }
${H("gc", "h2", "clamp(76px, 11vw, 190px)", "clamp(48px, 7vw, 118px)")}
.gc h2 { padding-inline: ${PAD}; color: ${DUSK}; text-align: center; }
.gc__sky { display: flex; flex-wrap: wrap; justify-content: center; }
.gc__cloud { position: relative; aspect-ratio: 240 / 190; display: flex; flex-direction: column; align-items: center; text-align: center; text-decoration: none; animation: gc-drift 9s ease-in-out infinite alternate; }
.gc__item:nth-child(2n) .gc__cloud { animation-duration: 12s; animation-direction: alternate-reverse; }
.gc__item:nth-child(3n) .gc__cloud { animation-duration: 10.5s; }
@keyframes gc-drift { from { transform: translateX(-7px); } to { transform: translateX(7px); } }
.gc__shape { position: absolute; z-index: -1; inset: 0; inline-size: 100%; block-size: 100%; color: #fff; filter: drop-shadow(0 16px 14px ${mix(INK, 20)}); transition: color 0.3s ease; }
.gc__item:nth-child(2n) .gc__shape { transform: scaleX(-1); }
.gc__photo { display: block; aspect-ratio: 1; ${CUTOUT} }
.gc__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; transition: transform 0.5s cubic-bezier(0.3, 1.4, 0.5, 1); }
.gc__cloud:hover img { transform: translateY(-5%) rotate(-4deg); }
.gc__cloud:hover .gc__shape { color: ${mix(MOON, 34, "#fff")}; }
.gc__cloud b { position: relative; font-family: var(--sf-font-heading); font-weight: 700; line-height: 1.05; }
@media (max-width: 899px) {
  .gc__sky { padding-inline: 4px; }
  .gc__item { inline-size: 50%; }
  .gc__item:nth-child(2n) { margin-block-start: 40px; }
  .gc__item:nth-child(2n + 1):not(:first-child) { margin-block-start: -28px; }
  .gc__item:last-child:nth-child(2n + 1) { inline-size: 62%; margin-block-start: 8px; }
  .gc__cloud { padding: 5% 8px 0; }
  .gc__photo { inline-size: 53%; }
  .gc__cloud b { display: grid; place-items: center; flex: 1; padding-block-end: 6px; font-size: clamp(28px, 7.8vw, 56px); line-height: 0.82; }
  [dir="ltr"] .gc__cloud b { font-size: clamp(19px, 5.1vw, 38px); font-weight: 600; line-height: 1.05; padding-block-end: 16px; }
}
@media (min-width: 900px) {
  .gc__sky { max-inline-size: 1560px; margin-inline: auto; padding: 0 clamp(16px, 2vw, 40px); }
  .gc__item { inline-size: 25.4%; margin-inline: -0.4%; }
  .gc__item:nth-child(7n + 2), .gc__item:nth-child(7n + 4) { margin-block-start: 54px; }
  .gc__item:nth-child(7n + 5), .gc__item:nth-child(7n) { margin-block-start: -18px; }
  .gc__item:nth-child(7n + 6) { margin-block-start: 26px; }
  .gc__cloud { padding: 4.5% 20px 0; }
  .gc__photo { inline-size: 56%; }
  .gc__cloud b { display: grid; place-items: center; flex: 1; padding-block-end: 10px; font-size: clamp(38px, 3.7vw, 62px); line-height: 0.85; }
  [dir="ltr"] .gc__cloud b { font-size: clamp(24px, 2.2vw, 38px); font-weight: 600; line-height: 1.05; }
}
${CALM(".gc__cloud")}`,
    schema: { name: bi("أقسام على الغيوم", "Categories on clouds"), settings: [T("heading", "العنوان", "Heading"), categoriesSetting(7)] },
  };
}

/** The four parts of the day: the word over each, in the order the sky changes. */
const HOURS: { ar: string; en: string }[] = [
  { ar: "صباحًا", en: "Morning" },
  { ar: "ظهرًا", en: "Noon" },
  { ar: "عصرًا", en: "Late afternoon" },
  { ar: "ليلًا", en: "Night" },
];

/** The day line (the signature): one sky from morning to night, the sun crossing it, and under each part of the day a category with its products. */
export function dayLine(): KitSection {
  const stop = (n: number) => `{%- assign c = s.categories[${n - 1}] -%}{%- if s.items_${n}.size > 0 -%}<li class="gd__stop gd__stop--${n}"><span class="gd__orb" aria-hidden="true"></span>
<div class="gd__top">{%- if s.hour_${n} != blank -%}<span class="gd__hour" data-setting="hour_${n}">{{ s.hour_${n} }}</span>{%- endif -%}{%- if c -%}<h3><a href="{{ c.url }}">{{ c.title }}</a></h3>{%- endif -%}</div>
<div class="gd__things">{%- for p in s.items_${n} limit: 3 -%}<article class="gd__card"><a class="gd__photo" href="{{ p.url }}" tabindex="-1" aria-hidden="true">${photo("(min-width: 900px) 22vw, 74vw")}</a><div class="gd__words"><a class="gd__name" href="{{ p.url }}">{{ p.title }}</a>${amount("gd__price")}</div>${buy("gd__add", { bare: true, icon: PLUS })}</article>{%- endfor -%}</div></li>{%- endif -%}`;
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- assign total = s.items_1.size | plus: s.items_2.size | plus: s.items_3.size | plus: s.items_4.size -%}
{%- if total > 0 -%}
<section class="gd" dir="{{ shop.dir }}" style="--dawn: {{ s.dawn }}; --noon: {{ s.noon }}; --eve: {{ s.eve }}"><div class="gd__scroll"><div class="gd__day">${HEADING}
<svg class="gd__path" viewBox="0 0 1440 224" fill="none" aria-hidden="true"><path stroke="currentColor" stroke-width="3" d="M0 220C76 214 142 200 206 178 320 138 435 96 549 96S777 138 891 138 1120 108 1234 108 1380 118 1440 130"/></svg>
<ul class="gd__line">${[1, 2, 3, 4].map(stop).join("\n")}</ul></div></div></section>
{%- endif -%}`,
    css: `${ROOT("gd")}
.gd { background: ${INK}; }
.gd__day { --to: 90deg; position: relative; isolation: isolate; background: linear-gradient(transparent 62%, ${mix("#fff", 22)}), linear-gradient(var(--to), var(--dawn), ${mix("var(--dawn)", 46, "#fff")} 17%, var(--noon) 34%, var(--noon) 46%, ${mix("var(--eve)", 60, "#fbd9c6")} 60%, var(--eve) 71%, ${mix(INK, 62, DUSK)} 80%, ${INK} 90%, ${DEEP}); }
[dir="rtl"] .gd__day { --to: 270deg; }
.gd__day::after { content: ""; position: absolute; z-index: -1; inset-block: 0; inset-inline-end: 0; inline-size: 24%; background: ${sown(330, 390)}; }
${H("gd", "h2", "clamp(76px, 10.4vw, 180px)", "clamp(46px, 7.8vw, 136px)")}
.gd__line { position: relative; display: flex; align-items: stretch; }
.gd__stop { position: relative; display: flex; flex-direction: column; min-inline-size: 0; }
.gd__stop--4 { color: ${PAPER}; }
.gd__orb { position: absolute; inline-size: var(--orb); aspect-ratio: 1; border-radius: 50%; background: ${MOON}; transform: translateY(-50%); }
.gd__stop--1 .gd__orb { background: linear-gradient(#ff9f6b, ${MOON}); box-shadow: 0 0 0 14px ${mix("#ff9f6b", 26)}; }
.gd__stop--2 .gd__orb { background: #ffd257; box-shadow: 0 0 0 16px ${mix("#ffd257", 34)}, 0 0 0 36px ${mix("#ffd257", 18)}; }
.gd__stop--3 .gd__orb { background: linear-gradient(#ef7d5a, #d9597a); box-shadow: 0 0 0 14px ${mix("#ef7d5a", 26)}; }
.gd__stop--4 .gd__orb { background: transparent; box-shadow: inset calc(var(--orb) * -0.26) calc(var(--orb) * -0.1) 0 0 #ffe7c2; transform: translateY(-50%) rotate(-18deg); }
.gd__hour { display: block; font-size: clamp(17px, 1.35vw, 20px); font-weight: 600; }
[dir="rtl"] .gd__hour { margin-block-end: 0.55em; }
${H("gd", "h3", "clamp(54px, 5vw, 86px)", "clamp(32px, 2.9vw, 50px)")}
.gd h3 { line-height: 0.92; }
.gd h3 a { display: inline-block; min-block-size: 44px; text-decoration: none; }
.gd h3 a:hover { text-decoration: underline; text-decoration-thickness: 3px; }
.gd__things { display: grid; gap: 12px; }
.gd__card { display: flex; align-items: center; gap: 12px; padding: 10px 14px 10px 10px; border-radius: 28px; background: #fff; color: ${INK}; box-shadow: 0 18px 30px -20px ${mix(INK, 60)}; }
[dir="rtl"] .gd__card { padding: 10px 10px 10px 14px; }
.gd__photo { flex: none; inline-size: 92px; aspect-ratio: 1; }
.gd__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; transition: transform 0.45s ease; }
.gd__card:hover img { transform: scale(1.06); }
.gd__words { flex: 1; min-inline-size: 0; }
${NAME_CSS("gd__name", "clamp(16px, 1.2vw, 18px)")}
${AMOUNT_CSS("gd__price", "clamp(26px, 2.1vw, 32px)")}
${MOON_CSS("gd__add")}
.gd .gd__card:first-child { flex-wrap: wrap; padding: 16px 18px 18px; border-radius: 44px; }
.gd__card:first-child .gd__photo { flex: 1 0 100%; aspect-ratio: 1.08; }
.gd__card:first-child .gd__name { font-size: clamp(19px, 1.5vw, 23px); }
.gd__card:first-child .gd__price b { font-size: clamp(42px, 3.5vw, 58px); }
.gd__card:first-child .gd__add { inline-size: 62px; block-size: 62px; }
.gd__path { position: absolute; z-index: -1; inset-inline: 0; inline-size: 100%; color: ${PAPER}; opacity: 0.75; }
[dir="rtl"] .gd__path { transform: scaleX(-1); }
@media (max-width: 899px) {
  .gd__scroll { overflow-x: auto; scroll-snap-type: x mandatory; scroll-padding-inline: 18px; scrollbar-width: none; }
  .gd__scroll::-webkit-scrollbar { display: none; }
  .gd__day { inline-size: max-content; padding-block: 18px 34px; }
  .gd h2 { inline-size: calc(100vw - 36px); margin-inline: 18px; }
  .gd .gd__line { gap: 14px; padding-inline: 18px; }
  .gd__stop { flex: none; inline-size: min(80vw, 380px); scroll-snap-align: start; }
  .gd__orb { --orb: 74px; inset-block-start: 66px; inset-inline-end: 22px; }
  .gd__top { display: flex; flex-direction: column; justify-content: center; min-block-size: 144px; padding-inline-end: 110px; }
  .gd__path { display: none; }
}
@media (min-width: 900px) {
  .gd__day { padding-block: clamp(28px, 3vw, 52px) clamp(48px, 5vw, 84px); }
  .gd h2 { max-inline-size: 1560px; margin-inline: auto; padding-inline: ${PAD}; }
  .gd .gd__line { max-inline-size: 1640px; margin-inline: auto; padding: 0 clamp(20px, 2.4vw, 44px); }
  .gd__stop { --at: 178px; flex: 1 1 0; max-inline-size: 460px; padding: 254px clamp(8px, 0.9vw, 16px) 0; }
  .gd__stop--2 { --at: 96px; }
  .gd__stop--3 { --at: 138px; }
  .gd__stop--4 { --at: 108px; }
  .gd__orb { --orb: clamp(84px, 7.6vw, 124px); inset-block-start: var(--at); inset-inline-start: calc(50% - var(--orb) / 2); }
  .gd__top { display: flex; flex-direction: column; justify-content: end; margin-block-end: 18px; text-align: center; }
  .gd h3 { display: grid; place-items: center; min-block-size: 1.84em; }
  .gd[dir="ltr"] h3 { min-block-size: 2.1em; }
  .gd__path { inset-block-start: calc(clamp(28px, 3vw, 52px) + clamp(76px, 10.4vw, 180px) * 1.05); block-size: auto; }
  .gd[dir="ltr"] .gd__path { inset-block-start: calc(clamp(28px, 3vw, 52px) + clamp(46px, 7.8vw, 136px) * 1.06); }
}
${CALM(".gd img")}`,
    schema: {
      name: bi("من الصباح إلى الليل", "Morning to night"),
      settings: [
        T("heading", "العنوان", "Heading"),
        { id: "categories", type: "collection_list", label: bi("أقسام اليوم الأربعة", "The day's four categories"), limit: 4, default: { source: "all", limit: 4 } },
        ...HOURS.map(({ ar, en }, i) => T(`hour_${i + 1}`, `الوقت ${i + 1}`, `Time ${i + 1}`, [ar, en])),
        ...HOURS.map((_, i) => productsSetting(3, { id: `items_${i + 1}`, category: i + 1, label: [`منتجات الوقت ${i + 1}`, `Products of time ${i + 1}`] })),
        ...BUY_SETTINGS,
        colour("dawn", "#ffc9a0", "لون الصباح", "Morning colour"),
        colour("noon", "#a9d3f5", "لون الظهر", "Noon colour"),
        colour("eve", "#dba3c4", "لون العصر", "Late afternoon colour"),
      ],
    },
  };
}

/** Clothes in tall soft cards, pegged on a cord that sags in the middle. */
export function clothesCord(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="gw" dir="{{ shop.dir }}" ${FIELD_VAR}><div class="gw__head">${HEADING}${MORE("gw__all")}</div>
<ul class="gw__list" data-sf-rail>{%- for p in s.items -%}<li class="gw__peg"><article class="gw__card"><a class="gw__photo" href="{{ p.url }}" tabindex="-1" aria-hidden="true">${photo("(min-width: 900px) 18vw, 60vw")}</a><a class="gw__name" href="{{ p.url }}">{{ p.title }}</a><div class="gw__row">${amount("gw__price")}${buy("gw__add", { bare: true, icon: PLUS })}</div></article></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${ROOT("gw")}
.gw { background: var(--field); padding-block: clamp(26px, 3vw, 50px) clamp(44px, 5vw, 84px); }
${HEAD_CSS("gw")}
.gw__head { max-inline-size: 1560px; margin-inline: auto; padding-inline: ${PAD}; }
${H("gw", "h2", "clamp(74px, 10.6vw, 184px)", "clamp(46px, 7vw, 116px)")}
.gw h2 { color: ${DUSK}; }
${BTN_CSS("gw__all")}
.gw__peg { position: relative; min-inline-size: 0; }
.gw__peg::before { content: ""; position: absolute; z-index: 2; inset-block-start: calc(var(--drop) - 14px); inset-inline-start: calc(50% - 8px); inline-size: 16px; block-size: 50px; border-radius: 5px 5px 9px 9px; background: linear-gradient(90deg, ${mix(WOOD, 76, "#fff")} 44%, ${mix(WOOD, 60, "#5a3414")} 44% 56%, ${WOOD} 56%); box-shadow: 0 4px 6px ${mix(INK, 24)}; }
.gw__card { display: flex; flex-direction: column; block-size: calc(100% - var(--drop)); margin-block-start: var(--drop); padding: 34px clamp(14px, 1.2vw, 20px) 18px; border-radius: 48px 48px 36px 36px; background: #fff; box-shadow: inset 0 -10px 18px ${mix("var(--field)", 46)}, 0 24px 34px -24px ${mix(DUSK, 70)}; transform-origin: 50% 0; transition: transform 0.5s ease; }
.gw__peg:hover .gw__card { transform: rotate(-1.6deg); }
.gw__photo { display: block; aspect-ratio: 1; margin-block: 8px; }
.gw__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; transform: scale(1.14); ${CUTOUT} }
${NAME_CSS("gw__name", "clamp(18px, 1.35vw, 21px)")}
.gw__name { flex: 1; min-block-size: 56px; }
.gw__row { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
${AMOUNT_CSS("gw__price", "clamp(38px, 3.1vw, 50px)")}
${MOON_CSS("gw__add", 52)}
${ARROW_CSS}
@media (max-width: 899px) {
  .gw__list { ${RAIL} gap: 14px; scroll-padding-inline: 18px; }
  .gw .gw__list { padding: 0 18px 44px; }
  .gw__list::-webkit-scrollbar { display: none; }
  .gw__peg { --drop: 46px; flex: 0 0 62%; max-inline-size: 300px; scroll-snap-align: start; }
    .gw__peg::after { content: ""; position: absolute; inset-block-start: 30px; inset-inline: -7px; block-size: 24px; border-block-end: 3px solid ${INK}; border-radius: 0 0 50% 50% / 0 0 100% 100%; }
}
@media (min-width: 900px) {
  .gw__list { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 34px clamp(14px, 1.5vw, 24px); }
  .gw .gw__list { max-inline-size: 1560px; margin: 4px auto 0; padding-inline: clamp(24px, 3vw, 48px); }
  .gw__peg { --drop: 70px; }
  .gw__peg:nth-child(5n + 2), .gw__peg:nth-child(5n + 4) { --drop: 104px; }
  .gw__peg:nth-child(5n + 3) { --drop: 114px; }
  .gw__peg:nth-child(5n + 1)::after { content: ""; position: absolute; z-index: 1; inset-block-start: 0; inset-inline-start: -60px; inline-size: min(1700px, calc(500% + 210px)); block-size: 112px; border-block-end: 4px solid ${INK}; border-radius: 0 0 50% 50% / 0 0 100% 100%; pointer-events: none; }
}
${CALM(".gw__card")}`,
    schema: { name: bi("ملابس على الحبل", "Clothes on the cord"), settings: [...HEAD_SETTINGS, productsSetting(10, { category: 5 }), ...BUY_SETTINGS, bandColour("#e0d3f0")] },
  };
}

/** A checklist beside one round photo: every line is marked by the moon, from new to full. */
export function moonList(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="gl" dir="{{ shop.dir }}">
{%- if s.image -%}<div class="gl__media"${MO.media}>${picture("image", "gl__img", "(min-width: 900px) 48vw, 100vw", { alt: "image_alt" })}</div>{%- endif -%}
<div class="gl__side"><div class="gl__head">${HEADING}${MORE("gl__all")}</div>
<ul class="gl__list">{%- for p in s.items -%}{%- assign full = forloop.index | times: 100 | divided_by: forloop.length -%}<li class="gl__row"><span class="gl__moon" style="--full: {{ full }}" aria-hidden="true"></span><a class="gl__link" href="{{ p.url }}"><span class="gl__photo">${photo("110px")}</span><b class="gl__name">{{ p.title }}</b>${amount("gl__price")}</a>${buy("gl__add", { bare: true, icon: PLUS })}</li>{%- endfor -%}</ul></div>
</section>
{%- endif -%}`,
    css: `${ROOT("gl")}
.gl { background: ${MOON}; }
.gl__media { overflow: hidden; }
.gl__img { inline-size: 100%; block-size: 100%; object-fit: cover; }
.gl__side { min-inline-size: 0; }
${HEAD_CSS("gl")}
${H("gl", "h2", "clamp(74px, 9.4vw, 164px)", "clamp(46px, 5.6vw, 94px)")}
${BTN_CSS("gl__all", INK, PAPER, DUSK, ON_DUSK)}
.gl .gl__list { margin-block-start: 12px; }
.gl__row { display: flex; align-items: center; gap: clamp(10px, 1.2vw, 20px); padding-block: 9px; border-block-end: 2px dotted ${mix(INK, 46)}; }
.gl__moon { --m: clamp(34px, 3.4vw, 50px); position: relative; flex: none; overflow: hidden; inline-size: var(--m); aspect-ratio: 1; border-radius: 50%; background: #fff4dd; }
.gl__moon::before { content: ""; position: absolute; inset: -1px; border-radius: 50%; background: ${INK}; transform: translateX(calc(var(--full) * 1%)); }
[dir="rtl"] .gl__moon::before { transform: translateX(calc(var(--full) * -1%)); }
.gl__link { display: flex; flex: 1; align-items: center; gap: 0 clamp(12px, 1.2vw, 20px); min-inline-size: 0; text-decoration: none; }
.gl__photo { flex: none; overflow: hidden; inline-size: clamp(74px, 6.4vw, 96px); aspect-ratio: 1; border-radius: 26px; background: #fff; }
.gl__photo img { inline-size: 100%; block-size: 100%; padding: 3px; object-fit: contain; transition: transform 0.4s ease; }
.gl__link:hover img { transform: scale(1.1); }
.gl__name { flex: 1; font-size: clamp(17px, 1.5vw, 23px); font-weight: 600; line-height: 1.35; }
.gl__link:hover .gl__name { text-decoration: underline; text-decoration-thickness: 2px; }
${AMOUNT_CSS("gl__price", "clamp(28px, 3vw, 48px)")}
${MOON_CSS("gl__add")}
.gl__add { background: ${INK}; box-shadow: inset -7px -5px 0 ${mix(INK, 74, "#fff")}; color: ${PAPER}; }
.gl__add:hover { box-shadow: 0 0 0 6px ${mix(INK, 24)}; }
${ARROW_CSS}
@media (max-width: 899px) {
  .gl__media { block-size: 88vw; margin-inline: -8vw; border-radius: 0 0 50% 50% / 0 0 26% 26%; }
  .gl__img { object-position: 50% 74%; }
  .gl__side { padding: 18px 18px 40px; }
  .gl__link { display: grid; grid-template-columns: auto minmax(0, 1fr); }
  .gl__photo { grid-row: span 2; }
  .gl__name { align-self: end; }
  .gl__price { align-self: start; }
}
@media (min-width: 900px) {
  .gl { display: grid; grid-template-columns: minmax(0, 0.86fr) minmax(0, 1fr); align-items: center; }
  .gl > :only-child { grid-column: 1 / -1; }
  .gl__media { align-self: center; aspect-ratio: 1; margin-block: 40px; margin-inline: -16% 0; border-radius: 50%; box-shadow: 0 0 0 26px ${mix("#fff", 34)}, 0 0 0 60px ${mix("#fff", 18)}; }
  .gl__img { object-position: 50% 88%; }
  .gl__side { padding-block: clamp(36px, 3.6vw, 60px) clamp(44px, 4.4vw, 74px); padding-inline: clamp(90px, 8vw, 128px) ${PAD}; }
}
${CALM(".gl img")}`,
    schema: {
      name: bi("قائمة بأطوار القمر", "Checklist with moon phases"),
      settings: [...HEAD_SETTINGS, photoSetting("image", "صورة جانبية", "Side photo"), T("image_alt", "وصف الصورة", "Photo description"), productsSetting(8), ...BUY_SETTINGS],
    },
  };
}

/** The store's strollers stand on a hill, without cards. */
export function hillRoad(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="gr" dir="{{ shop.dir }}" ${FIELD_VAR}>
<div class="gr__hill" aria-hidden="true"></div>${CLOUD("gr__cloud gr__cloud--1")}${CLOUD("gr__cloud gr__cloud--2")}
<div class="gr__head">${HEADING}${MORE("gr__all")}</div>
<ul class="gr__road">{%- for p in s.items -%}<li class="gr__stand"><a class="gr__photo" href="{{ p.url }}" tabindex="-1" aria-hidden="true">${photo("(min-width: 900px) 44vw, 90vw")}</a>
<div class="gr__label"><a class="gr__name" href="{{ p.url }}">{{ p.title }}</a>${amount("gr__price")}${buy("gr__buy", { icon: PLUS })}</div></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${ROOT("gr")}
.gr { background: linear-gradient(${mix("var(--field)", 34, "#fff")}, ${mix("var(--field)", 62, "#fff")}); padding-block-start: clamp(24px, 2.8vw, 48px); }
.gr__hill { position: absolute; z-index: -2; inset-inline: -14% -30%; inset-block-end: -30%; block-size: 84%; border-radius: 50% 50% 0 0 / 44% 44% 0 0; background: linear-gradient(var(--field), ${mix("var(--field)", 80, "#fff")} 60%); }
.gr__cloud { position: absolute; z-index: -1; inline-size: clamp(120px, 17vw, 260px); block-size: auto; color: #fff; }
.gr__cloud--1 { inset-block-start: 30%; inset-inline-start: 47%; }
.gr__cloud--2 { inset-block-start: 20%; inset-inline-end: -4%; }
${HEAD_CSS("gr")}
.gr__head { max-inline-size: 1560px; margin-inline: auto; padding-inline: ${PAD}; }
${H("gr", "h2", "clamp(80px, 12vw, 208px)", "clamp(46px, 7.4vw, 124px)")}
${BTN_CSS("gr__all", INK, PAPER, DUSK, ON_DUSK)}
.gr__road { display: grid; }
.gr__photo { position: relative; display: block; }
.gr__photo::before { content: ""; position: absolute; z-index: -1; inset: -4%; background: radial-gradient(circle closest-side, #fff 62%, ${mix("#fff", 0)}); }
.gr__photo img { ${CUTOUT} inline-size: 100%; block-size: auto; aspect-ratio: 1; object-fit: contain; transition: transform 0.9s ease; }
.gr__stand:hover img { transform: translateX(-1.5%); }
.gr__label { display: grid; justify-items: start; align-content: end; gap: 10px; }
${NAME_CSS("gr__name", "clamp(22px, 2vw, 32px)")}
${AMOUNT_CSS("gr__price", "clamp(58px, 6vw, 104px)")}
.gr__price small { font-size: 19px; }
${BTN_CSS("gr__buy")}
.gr__buy.is-sold { background: none; color: inherit; }
${ARROW_CSS}
@media (max-width: 899px) {
  .gr__hill { inset-inline: -70%; inset-block-end: -10%; block-size: 86%; border-radius: 50% 50% 0 0 / 22% 22% 0 0; }
  .gr__cloud { display: none; }
  .gr__road { gap: 10px; }
  .gr .gr__road { padding: 0 18px 40px; }
  .gr__photo { margin-inline: -4%; margin-block-end: -10px; }
  .gr__stand:nth-child(2n) .gr__photo { inline-size: 84%; margin-inline: auto; }
  .gr__label { grid-template-columns: minmax(0, 1fr); }
  .gr__buy { inline-size: 100%; margin-block-start: 4px; }
}
@media (min-width: 900px) {
  .gr__road { display: flex; flex-wrap: wrap; align-items: end; justify-content: center; gap: 10px clamp(10px, 2vw, 36px); }
  .gr .gr__road { max-inline-size: 1560px; margin: -10px auto 0; padding: 0 ${PAD} clamp(36px, 4vw, 66px); }
  .gr__stand { display: flex; flex: 1 1 380px; align-items: end; max-inline-size: 700px; }
  .gr__photo { flex: 1 1 62%; min-inline-size: 0; }
  .gr__label { position: relative; flex: 0 0 auto; padding-block-end: 34px; margin-inline-start: -5%; }
  .gr__stand:first-child { flex-grow: 2.4; max-inline-size: 920px; }
  .gr__stand:first-child .gr__label { margin-inline-start: -9%; }
  .gr__stand:nth-child(2) .gr__price b { font-size: clamp(46px, 4.4vw, 74px); }
}
${CALM(".gr img")}`,
    schema: { name: bi("عربات على التل", "Strollers on the hill"), settings: [...HEAD_SETTINGS, productsSetting(2, { category: 6 }), ...BUY_SETTINGS, bandColour("#b9cfa8")] },
  };
}

/** One soft animal lies on the edge of a knitted blanket, and the plush toys are round patches on it. */
export function bunnyBlanket(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="gb" dir="{{ shop.dir }}" style="--wool: {{ s.wool }}"><div class="gb__top"><div class="gb__head">${HEADING}${MORE("gb__all")}</div>
{%- if s.image -%}<div class="gb__pet">${picture("image", "gb__img", "(min-width: 900px) 56vw, 98vw", { alt: "image_alt" })}</div>{%- endif -%}</div>
<div class="gb__blanket"><ul class="gb__list">{%- for p in s.items -%}<li class="gb__patch"><a class="gb__photo" href="{{ p.url }}" tabindex="-1" aria-hidden="true">${photo("(min-width: 900px) 18vw, 44vw")}</a><div class="gb__label"><a class="gb__name" href="{{ p.url }}">{{ p.title }}</a><div class="gb__row">${amount("gb__price")}${buy("gb__add", { bare: true, icon: PLUS })}</div></div></li>{%- endfor -%}</ul></div>
</section>
{%- endif -%}`,
    css: `${ROOT("gb")}
.gb { background: ${sown(430, 470)}, linear-gradient(${mix(DUSK, 72, INK)}, ${DUSK} 60%); color: ${ON_DUSK}; }
.gb__top { position: relative; max-inline-size: 1560px; margin-inline: auto; padding-inline: ${PAD}; }
.gb__head { display: grid; justify-items: start; gap: 18px; }
${H("gb", "h2", "clamp(90px, 13.6vw, 240px)", "clamp(56px, 9vw, 158px)")}
.gb h2 { color: ${MOON}; line-height: 0.9; }
${BTN_CSS("gb__all", MOON, INK, "#fff", INK)}
.gb__pet { position: relative; z-index: 2; filter: drop-shadow(0 20px 14px ${mix("#2a1204", 46)}); }
.gb__img { inline-size: 100%; block-size: auto; }
[dir="rtl"] .gb__img { transform: scaleX(-1); }
.gb__blanket { color: ${INK}; box-shadow: inset 0 14px 16px -8px rgb(255 255 255 / 0.5); }
${KNIT(".gb__blanket")}
.gb .gb__list { max-inline-size: 1560px; margin-inline: auto; }
.gb__patch { display: flex; flex-direction: column; align-items: center; min-inline-size: 0; }
.gb__photo { display: block; overflow: hidden; inline-size: 100%; aspect-ratio: 1; border-radius: 50%; background: #fff; box-shadow: 0 0 0 7px ${mix("var(--wool)", 58, "#fff")}, 0 22px 26px -8px ${mix("#5a3008", 60)}; }
.gb__photo img { inline-size: 100%; block-size: 100%; padding: 7% 11% 17%; object-fit: contain; transition: transform 0.5s cubic-bezier(0.3, 1.4, 0.5, 1); }
.gb__patch:hover img { transform: scale(1.07) rotate(-4deg); }
.gb__label { position: relative; inline-size: 92%; margin-block-start: -34px; padding: 6px 14px 10px 18px; border-radius: 30px; background: #fff; box-shadow: 0 12px 20px -10px ${mix("#5a3008", 60)}; }
[dir="rtl"] .gb__label { padding: 6px 18px 10px 14px; }
.gb__row { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
${NAME_CSS("gb__name", "clamp(16px, 1.25vw, 19px)")}
${AMOUNT_CSS("gb__price", "clamp(28px, 2.7vw, 42px)")}
${MOON_CSS("gb__add", 48)}
${ARROW_CSS}
@media (max-width: 899px) {
  .gb__top { padding-block-start: 26px; }
  .gb__pet { inline-size: calc(100% + 24px); margin-inline: -12px; margin-block: 4px -34px; }
  .gb__blanket { padding: 74px 14px 46px; }
  .gb__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 28px 14px; }
  .gb__patch:last-child:nth-child(2n + 1) { grid-column: 1 / -1; justify-self: center; inline-size: 62%; }
  .gb__label { inline-size: 100%; }
}
@media (min-width: 900px) {
  .gb__top { display: flex; align-items: end; justify-content: space-between; padding-block-start: clamp(40px, 4vw, 70px); }
  .gb__head { flex: none; padding-block-end: clamp(48px, 5vw, 84px); }
  .gb__pet { flex: 0 1 820px; min-inline-size: 0; margin-block-end: -54px; margin-inline-start: -4%; }
  .gb__blanket { padding: clamp(92px, 8vw, 128px) clamp(24px, 3vw, 48px) clamp(56px, 6vw, 96px); }
  .gb__list { display: flex; justify-content: center; gap: clamp(16px, 1.8vw, 30px); }
  .gb__patch { flex: 1 1 0; max-inline-size: 340px; }
  .gb__patch:nth-child(2n) { margin-block: 34px 0; }
}
${CALM(".gb img")}`,
    schema: {
      name: bi("أرنب على بطانية محبوكة", "Bunny on a knitted blanket"),
      settings: [
        ...HEAD_SETTINGS,
        photoSetting("image", "صورة الدمية الكبيرة (بخلفية شفافة)", "Large plush photo (transparent background)"),
        T("image_alt", "وصف الصورة", "Photo description"),
        productsSetting(5, { category: 7 }),
        ...BUY_SETTINGS,
        colour("wool", "#e9b263", "لون الصوف", "Wool colour"),
      ],
    },
  };
}

/** The kit newsletter on the nursery's own wall: the photo fills the band and the words stand on its empty side. */
export function wallNewsletter(): KitSection {
  const base = newsletter();
  return {
    ...base,
    css: `${base.css}
.nl.nl--tone-page { overflow: hidden; background: ${mix(SKY, 78, "#8fb4d6")}; }
.nl.nl--photo .nl__inner { max-inline-size: none; gap: 0; padding: 0; }
.nl .nl__media { border-radius: 0; }
.nl[dir="ltr"] .nl__media img { transform: scaleX(-1); }
.nl .nl__title { color: ${INK}; font-size: clamp(74px, 8vw, 142px); font-weight: 700; line-height: 0.95; }
.nl[dir="ltr"] .nl__title { font-size: clamp(46px, 5vw, 86px); font-weight: 600; line-height: 1.04; }
.nl .nl__line { color: ${INK}; font-size: clamp(18px, 1.5vw, 22px); font-weight: 500; }
.nl .nl__form { inline-size: min(100%, 32rem); }
@media (max-width: 899px) { .nl.nl--photo .nl__media { aspect-ratio: 1.1; } .nl.nl--photo .nl__media img { object-position: 24% 50%; } .nl.nl--photo .nl__card { padding: 22px ${PAD} 48px; } }
@media (min-width: 900px) {
  .nl.nl--photo.nl--has-media .nl__inner { display: block; position: relative; }
  .nl.nl--photo .nl__media { position: absolute; inset: 0; }
  .nl.nl--photo.nl--has-media .nl__card { position: relative; justify-content: center; inline-size: 47%; min-block-size: clamp(600px, 50vw, 860px); padding: 48px ${GUTTER} clamp(120px, 14vw, 240px); padding-inline-end: 0; }
}`,
  };
}

/** The kit header: a white cloud-soft bar floating in the hero's night, a crescent before the name. */
export function cloudHeader(): KitSection {
  const base = headerBand();
  return {
    ...base,
    css: `${base.css}
.hb.hb--float { display: flow-root; background: ${DEEP}; }
.hb .hb__note { background: ${MOON}; color: ${INK}; }
.hb .hb__shell { box-shadow: none; }
.hb .hb__name { display: inline-flex; align-items: center; gap: 10px; color: ${DUSK}; font-size: clamp(36px, 3.4vw, 50px); font-weight: 700; line-height: 1; }
.hb[dir="ltr"] .hb__name { font-size: clamp(26px, 2.3vw, 34px); font-weight: 600; }
.hb .hb__name::before { content: ""; flex: none; inline-size: 30px; aspect-ratio: 1; border-radius: 50%; box-shadow: inset 9px -4px 0 0 ${mix(MOON, 82, "#e0702c")}; }
.hb .hb__link { font-weight: 600; }`,
  };
}

/** The kit footer: the night again, the store's name lit like the moon. */
export function nightFooter(): KitSection {
  const base = footerBand();
  return {
    ...base,
    css: `${base.css}
.fb.fb { overflow: hidden; background: ${sown(660, 720)}, linear-gradient(${mix(INK, 58, DUSK)}, ${INK} 40%, ${DEEP}); }
.fb .fb__name { color: ${MOON}; font-size: clamp(44px, 4vw, 64px); line-height: 1; }
.fb .fb__h { font-size: 28px; line-height: 1.1; }
.fb[dir="ltr"] .fb__h { font-size: 20px; }
.fb .fb__big { position: relative; color: ${MOON}; font-size: clamp(170px, 40vw, 620px); font-weight: 700; line-height: 1.12; }
.fb[dir="ltr"] .fb__big { font-size: clamp(88px, 23vw, 370px); line-height: 1.16; }`,
  };
}
