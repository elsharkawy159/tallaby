/**
 * Hayta's own sections: a street wall under layers of pasted posters. The hero
 * is one word per poster around a hoodie that bursts out of its sheet,
 * categories are stickers on a roller shutter crossed by two printed tapes,
 * every product of the wall is its own poster (the signature, four layouts in
 * turn), the best sellers are the names of a gig poster, one category hangs as
 * flyers with tear-off strips, one is sprayed on a brick wall, and one lies on
 * a sheet with fold lines. White packshots are multiplied onto light paper
 * only; dark posters carry a torn white patch for them. Every list is the
 * store's own; an empty one draws nothing. Logical CSS, no script. No React.
 */
import {
  ARROW, ARROW_CSS, BASE_CSS, bi, buy, BUY_SETTINGS, categoriesSetting, CUTOUT, GUTTER, linkSetting, marqueeCss, mix, MO, PAD, photo, photoSetting,
  picture, PLUS, productsSetting, RAIL, T, tr,
} from "../_flagship";
import type { KitSection } from "../kit/compose";
import { footerBand } from "../kit/sections/footer-band";
import { headerBand } from "../kit/sections/header-band";
import { newsletter } from "../kit/sections/newsletter";

const INK = "var(--sf-ink)";
const WALL = "var(--sf-paper)";
const PASTE = "var(--sf-shelf)";
const BLUE = "var(--sf-brand)";
const ON_BLUE = "var(--sf-brand-ink)";
const PINK = "var(--sf-sun)";
const SHEET = "#ffffff";
const SHADE = "#0b0d10";

/** The two poster inks beside the theme's own colours. */
const INKS = [
  { id: "yellow", type: "color", label: bi("لون الملصق الأصفر", "Yellow poster"), default: "#ffe03a" },
  { id: "green", type: "color", label: bi("لون الملصق الأخضر", "Green poster"), default: "#3fc878" },
];
const VARS = `style="--y: {{ s.yellow }}; --g: {{ s.green }}"`;

// ── Paper: torn edges, halftone, creases, tape. Drawn once, from fixed seeds ──

const random = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

/** A sheet torn on the sides named (`t`op, `e`nd, `b`ottom, `s`tart), as a clip path; the other sides stay cut. */
function torn(seed: number, sides = "tebs", depth = 7, steps = 13): string {
  const next = random(seed);
  const run = (side: string, point: (along: string, deep: string) => string, back = false) => {
    if (!sides.includes(side)) return [];
    const points = Array.from({ length: steps - 1 }, (_, i) => point(`${((100 * (i + 1 + (next() - 0.5) * 0.7)) / steps).toFixed(1)}%`, `${(next() * depth).toFixed(1)}px`));
    return back ? points.reverse() : points;
  };
  const c = sides === "tebs" ? `${Math.round(depth * 0.55)}px` : "0px";
  return `polygon(${[
    `${c} ${c}`, ...run("t", (a, d) => `${a} ${d}`), `calc(100% - ${c}) ${c}`, ...run("e", (a, d) => `calc(100% - ${d}) ${a}`),
    `calc(100% - ${c}) calc(100% - ${c})`, ...run("b", (a, d) => `${a} calc(100% - ${d})`, true), `${c} calc(100% - ${c})`, ...run("s", (a, d) => `${d} ${a}`, true),
  ].join(", ")})`;
}

const HALFTONE = (color: string, size = 9) => `radial-gradient(circle, ${color} 27%, transparent 31%) 0 0 / ${size}px ${size}px`;
/** Paste wrinkles: soft light and dark strokes at odd angles. */
const WRINKLE = `linear-gradient(101deg, transparent 21%, ${mix("#fff", 26)} 21.6%, transparent 24%), linear-gradient(76deg, transparent 63%, ${mix("#000", 9)} 64%, transparent 66.5%), linear-gradient(94deg, transparent 78%, ${mix("#fff", 22)} 78.6%, transparent 81%)`;

/** A pasted sheet: white torn paper behind, the ink's own torn edge over it. `--c` is the print; `--a` and `--b` are the two edges. */
const PASTED = (sel: string) => `
${sel} { position: relative; isolation: isolate; filter: drop-shadow(0 7px 6px ${mix(SHADE, 34)}); }
${sel}::before, ${sel}::after { content: ""; position: absolute; z-index: -2; inset: -5px; background: ${SHEET}; clip-path: var(--a); }
${sel}::after { z-index: -1; inset: 0; background: ${WRINKLE}, var(--c); clip-path: var(--b); }`;
const EDGES = (seed: number) => `--a: ${torn(seed, "tebs", 6)}; --b: ${torn(seed + 7, "tebs", 8)};`;

/** Clear tape with saw-cut ends. */
const TAPE = `content: ""; position: absolute; z-index: 3; inline-size: 104px; block-size: 34px; background: linear-gradient(90deg, ${mix("#fff", 34)}, transparent 22% 78%, ${mix("#fff", 34)}), ${mix("#efe3bd", 80)}; clip-path: polygon(0 0, 100% 0, 97% 17%, 100% 34%, 97% 50%, 100% 67%, 97% 84%, 100% 100%, 0 100%, 3% 84%, 0 67%, 3% 50%, 0 34%, 3% 17%);`;
/** A staple. */
const STAPLE = "content: \"\"; position: absolute; z-index: 3; inline-size: 34px; block-size: 6px; border: solid #83898f; border-width: 3px 3px 0; border-radius: 3px 3px 0 0;";

/** A sprayed blob: dense in the middle, dust and drips around it, each drawn as one path of dots. */
function spray(cls: string, seed: number): string {
  const next = random(seed);
  const dots = (count: number, near: number, far: number) =>
    Array.from({ length: count }, () => {
      const [angle, reach] = [next() * Math.PI * 2, near + next() * (far - near)];
      return `M${Math.round(200 + Math.cos(angle) * reach)} ${Math.round(200 + Math.sin(angle) * reach)}h.1`;
    }).join("");
  return `<svg class="${cls}" viewBox="0 0 400 480" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true"><path class="${cls}-fog" stroke-width="318" d="M196 200h8"/><path class="${cls}-fog" stroke="#fff" stroke-width="248" d="M196 200h8"/><path stroke-width="5" d="${dots(60, 160, 212)}"/><path stroke-width="9" d="${dots(24, 156, 190)}"/><path stroke-width="8" d="M132 330V404M214 340V436M262 330V388"/></svg>`;
}

/** An arrow drawn with a spray can. */
const SCRAWL = (cls: string) =>
  `<svg class="${cls}" viewBox="0 0 220 120" fill="none" stroke="currentColor" stroke-width="13" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 26C62 4 142 10 176 82M136 66l42 24 24-46"/></svg>`;

// ── Letters ─────────────────────────────────────────────────────────────────

/** What every section starts with. `--from` is the reading side, `--flip` 1 in English and -1 in Arabic. */
const ROOT = (cls: string) => `${BASE_CSS}
.${cls} { --flip: 1; --from: 0%; position: relative; isolation: isolate; box-sizing: border-box; overflow: hidden; color: ${INK}; }
.${cls}[dir="rtl"] { --flip: -1; --from: 100%; }
.${cls} *, .${cls} *::before, .${cls} *::after { box-sizing: border-box; }
.${cls} ul { margin: 0; padding: 0; list-style: none; }
.${cls} a { text-decoration: none; }
.${cls} a:focus-visible { outline: 3px solid currentColor; outline-offset: 3px; }`;

/** Letters squeezed like wood type: laid out wider, then pressed to three quarters. */
const SQUEEZE = "inline-size: 133.3%; max-inline-size: none; transform: scaleX(0.75); transform-origin: var(--from) 50%; font-family: var(--sf-font-heading); font-weight: 900;";
/** One line pulled tall instead, for words and figures whose width must stay true. */
const TALL = "display: inline-block; font-family: var(--sf-font-heading); font-weight: 900; line-height: 1; white-space: nowrap; transform: scaleY(1.36);";

const HEAD = (cls: string) => `{%- if s.heading != blank -%}<div class="${cls}__head"><h2 data-setting="heading"${MO.text}>{{ s.heading }}</h2>
{%- if s.button != blank and s.link != blank -%}<a class="${cls}__all" href="{{ s.link }}"><span data-setting="button">{{ s.button }}</span>${ARROW}</a>{%- endif -%}</div>{%- endif -%}`;
const HEAD_CSS = (cls: string, bg = INK, ink = "#fff") => `
.${cls} h2 { ${SQUEEZE} color: inherit; font-size: clamp(66px, 10.4vw, 190px); line-height: 1.16; }
.${cls}[dir="ltr"] h2 { font-size: clamp(60px, 9.4vw, 172px); line-height: 0.96; }
.${cls}__head { display: grid; grid-template-columns: minmax(0, 1fr); justify-items: start; gap: 14px 30px; }
.${cls}__all { display: inline-flex; align-items: center; gap: 12px; min-block-size: 60px; padding-inline: 26px; background: ${bg}; color: ${ink}; font-size: 19px; font-weight: 700; white-space: nowrap; clip-path: ${torn(91, "tebs", 4, 9)}; transform: rotate(-1.6deg); transition: transform 0.2s ease; }
.${cls}__all:hover { transform: rotate(0) scale(1.04); }
@media (min-width: 900px) { .${cls}__head { grid-template-columns: minmax(0, 1fr) auto; align-items: center; } }
${ARROW_CSS}`;
const HEAD_SETTINGS = [T("heading", "العنوان", "Heading"), T("button", "نص رابط عرض الكل", "View-all text", ["عرض الكل", "View all"]), linkSetting()];

/** The amount as gig-poster figures, its currency small beside it. */
const cost = (cls: string) =>
  `{%- assign n = p.price | money_without_currency -%}<span class="${cls}"><b>{{ n }}</b> <small>{{ p.price | money | remove: n | strip }}</small>{%- if p.on_sale -%} <s>{{ p.compare_at_price | money_without_currency }}</s>{%- endif -%}</span>`;
const COST_CSS = (cls: string, size: string) => `
.${cls} { display: inline-flex; align-items: flex-end; gap: 6px; line-height: 1; }
.${cls} b { ${TALL} padding-block-start: 0.24em; font-size: ${size}; transform-origin: 50% 84%; }
.${cls} small { padding-block-end: 4px; font-size: 13px; font-weight: 700; }
.${cls} s { font-size: 15px; }`;
const NAME = "display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2;";

const add = (cls: string) => buy(cls, { bare: true, icon: PLUS });
const ADD_CSS = (cls: string, bg = INK, ink = "#fff") => `
.${cls} { display: grid; flex: none; place-items: center; min-inline-size: 52px; min-block-size: 52px; background: ${bg}; color: ${ink}; clip-path: ${torn(37, "tebs", 5, 6)}; transition: transform 0.2s ease; }
.${cls} svg { inline-size: 26px; block-size: 26px; stroke-width: 3.4; }
.${cls}:hover { transform: rotate(-8deg) scale(1.12); }
.${cls}.is-sold { padding-inline: 8px; font-size: 13px; font-weight: 700; text-align: center; transform: none; }`;

/** A photo of the bare wall behind a section; without one its colour stays. */
const wallSetting = photoSetting("wall", "صورة الحائط", "Photo of the wall");
const wall = (cls: string, eager = false) => picture("wall", `${cls}__wall`, "100vw", { eager });
const WALL_CSS = (cls: string) => `.${cls}__wall { position: absolute; z-index: -2; inset: 0; inline-size: 100%; block-size: 100%; object-fit: cover; }`;

/** The heading with one poster per word; the hoodie bursts out of its own sheet between older, half-covered ones. */
export function posterHero(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
<section class="wh" dir="{{ shop.dir }}" aria-label="${tr("الرئيسية", "Hero")}" ${VARS}>
${wall("wh", true)}
<span class="wh__old wh__old--1" aria-hidden="true"></span><span class="wh__old wh__old--2" aria-hidden="true"></span><span class="wh__old wh__old--3" aria-hidden="true"></span>
<div class="wh__in">
{%- if s.image != blank -%}<div class="wh__stage"><span class="wh__sheet" aria-hidden="true"></span>${picture("image", "wh__img", "(min-width: 900px) 48vw, 92vw", { eager: true, alt: "image_alt" })}</div>{%- endif -%}
{%- assign words = s.heading | split: " " -%}<h1 data-setting="heading">{%- for w in words -%}<span class="wh__word"><b>{{ w }}</b></span>{% unless forloop.last %} {% endunless %}{%- endfor -%}</h1>
{%- for p in s.items limit: 1 -%}<div class="wh__note"><a href="{{ p.url }}"><span>{{ p.title }}</span>${cost("wh__cost")}</a>${add("wh__add")}</div>{%- endfor -%}
<div class="wh__foot">{%- if s.line != blank -%}<p data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
{%- if s.button != blank and s.link != blank -%}<a class="wh__btn" href="{{ s.link }}"><span data-setting="button">{{ s.button }}</span>${ARROW}</a>{%- endif -%}</div>
</div>
</section>`,
    css: `${ROOT("wh")}
.wh { background: ${WALL}; }
.wh::before { content: ""; position: absolute; z-index: 4; inset: 0 0 auto; block-size: 13px; background: ${PASTE}; clip-path: ${torn(701, "b", 12, 50)}; }
${WALL_CSS("wh")}
.wh__in { position: relative; display: grid; max-inline-size: 1720px; margin-inline: auto; padding: 18px 14px 26px; }
${PASTED(".wh__old")}
.wh__old { position: absolute; z-index: -1; ${EDGES(5)} }
.wh__old--1 { --c: ${HALFTONE(mix(INK, 34))}, var(--y); inset-block-start: -40px; inset-inline-start: -5%; inline-size: 26%; block-size: 46%; transform: rotate(-5deg); }
.wh__old--2 { --c: var(--g); inset-block-end: -8%; inset-inline-start: 24%; inline-size: 30%; block-size: 40%; transform: rotate(4deg); }
.wh__old--3 { --c: ${HALFTONE(mix(INK, 30), 12)}, ${PINK}; inset-block-end: -10%; inset-inline-end: -7%; inline-size: 24%; block-size: 62%; transform: rotate(-4deg); }
.wh__stage { position: relative; display: grid; place-items: center; }
${PASTED(".wh__sheet")}
.wh__sheet { position: absolute; z-index: 0; inset: 7% 4% 3%; --c: radial-gradient(circle at 50% 46%, transparent 0 53%, ${BLUE} 53.3%), ${HALFTONE(INK, 11)}, var(--y); ${EDGES(23)} transform: rotate(3deg); }
.wh__img { position: relative; inline-size: 100%; block-size: auto; object-fit: contain; filter: drop-shadow(0 26px 18px ${mix(SHADE, 46)}); transform: rotate(-5deg); }
.wh h1 { position: relative; z-index: 2; display: flex; flex-wrap: wrap; align-content: start; line-height: 1; }
${PASTED(".wh__word")}
.wh__word { --c: ${SHEET}; ${EDGES(41)} display: grid; flex: 1 0 auto; place-items: center; padding: 0.24em 0.2em 0.2em; color: ${INK}; font-size: clamp(62px, 9.7vw, 178px); transform: rotate(-2.4deg); }
.wh__word:nth-child(4n + 2) { --c: ${PINK}; z-index: 1; margin-inline-start: -8px; transform: rotate(2deg); }
.wh__word:nth-child(4n + 3) { --c: ${INK}; z-index: 1; margin-block-start: -0.1em; color: var(--y); transform: rotate(1.4deg); }
.wh__word:nth-child(4n) { --c: var(--y); z-index: 2; margin-block-start: -0.04em; margin-inline-start: -10px; transform: rotate(-3deg); }
.wh__word b { ${TALL} line-height: 1.3; transform: scaleY(1.32); }
.wh[dir="ltr"] .wh__word { padding-block: 0.16em 0.12em; font-size: clamp(54px, 8.3vw, 152px); }
.wh[dir="ltr"] .wh__word b { line-height: 1.14; }
${PASTED(".wh__note")}
.wh__note { z-index: 3; --c: ${PASTE}; ${EDGES(61)} display: flex; align-items: flex-end; gap: 14px; padding: 16px 16px 14px; transform: rotate(-3deg); }
.wh__note::before { background: ${INK}; }
.wh__note a > span:first-child { display: block; font-size: 17px; font-weight: 700; }
${COST_CSS("wh__cost", "clamp(44px, 4.4vw, 76px)")}
${ADD_CSS("wh__add", BLUE, ON_BLUE)}
.wh__foot { position: relative; z-index: 3; display: grid; gap: 14px; justify-items: start; }
.wh__foot p { padding: 8px 14px; background: ${INK}; color: #fff; font-size: clamp(18px, 1.5vw, 24px); font-weight: 600; line-height: 1.5; }
.wh__btn { display: inline-flex; align-items: center; justify-content: center; gap: 14px; min-block-size: 66px; padding-inline: 38px; background: ${BLUE}; color: ${ON_BLUE}; font-size: 22px; font-weight: 700; white-space: nowrap; clip-path: ${torn(77, "tebs", 5, 12)}; transition: transform 0.2s ease; }
.wh__btn:hover { transform: rotate(-2deg) scale(1.04); }
${ARROW_CSS}
@media (max-width: 899px) {
  .wh h1 { grid-area: 1 / 1; align-self: start; }
  .wh .wh__word { padding-inline: 0.1em; font-size: clamp(42px, 13.6vw, 116px); }
  .wh[dir="ltr"] .wh__word { font-size: clamp(38px, 12vw, 104px); }
  .wh[dir] .wh__word b { line-height: 1.42; transform: scaleY(1.46); }
  .wh__stage { grid-area: 1 / 1; padding-block-start: 32vw; }
  .wh__sheet { inset: 24vw 1% 0; }
  .wh__img { inline-size: 100%; max-block-size: 440px; }
  .wh__note { position: absolute; inset-block-end: 178px; inset-inline-end: 10px; padding: 10px 12px 8px; }
  .wh__note a > span:first-child { font-size: 15px; }
  .wh__foot { margin-block-start: 10px; }
  .wh__foot p { font-size: 16px; }
  .wh__btn { inline-size: 100%; }
  .wh__old--1, .wh__old--2 { display: none; }
}
@media (min-width: 900px) {
  .wh__in { grid-template: 1fr auto / minmax(0, 1.12fr) minmax(0, 1fr); min-block-size: clamp(640px, 54vw, 960px); padding: clamp(20px, 2.4vw, 44px) ${PAD} clamp(34px, 3.4vw, 64px); }
  .wh h1 { grid-area: 1 / 1; align-self: center; margin-inline-end: -12%; }
  .wh__stage { grid-area: 1 / 2 / 3 / 3; }
  .wh__img { inline-size: 104%; max-inline-size: none; margin-inline: -4% 0; }
  .wh__foot { grid-area: 2 / 1; grid-auto-flow: column; align-items: center; justify-content: start; gap: 18px; padding-block-start: 26px; }
  .wh__foot p { max-inline-size: 22em; }
  .wh__note { position: absolute; inset-block-end: clamp(24px, 3.4vw, 64px); inset-inline-end: clamp(16px, 3vw, 60px); }
}`,
    schema: {
      name: bi("هيرو الملصقات", "Hero, posters on a wall"),
      settings: [
        T("heading", "العنوان (كل كلمة على ملصق)", "Heading (one poster per word)", ["قطن ثقيل", "Heavy cotton"]),
        T("line", "الوصف", "Description", ["", ""], "textarea"),
        T("button", "نص الزر", "Button text", ["تسوّق الآن", "Shop now"]),
        linkSetting(),
        photoSetting("image", "صورة المنتج (بخلفية شفافة)", "Product photo (transparent background)"),
        T("image_alt", "وصف الصورة", "Photo description"),
        wallSetting,
        productsSetting(1, { category: 3, label: ["المنتج على الورقة الصغيرة", "Product on the small note"] }),
        ...BUY_SETTINGS,
        ...INKS,
      ],
    },
  };
}

/** Categories as big stickers slapped on a roller shutter, two printed tapes crossing under them. */
export function shutterStickers(): KitSection {
  const tape = (cls: string) =>
    `<div class="wt ${cls}"><div class="wt__run">{%- for i in (1..2) -%}<div class="wt__set">{%- for j in (1..3) -%}{%- for c in s.categories -%}<span>{{ c.title }}</span>{%- endfor -%}{%- endfor -%}</div>{%- endfor -%}</div></div>`;
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.categories.size > 0 -%}
<section class="wd" dir="{{ shop.dir }}" ${VARS}>
<div class="wd__in">
{%- if s.heading != blank -%}<h2 data-setting="heading"${MO.text}>{{ s.heading }}</h2>{%- endif -%}
<ul class="wd__list">{%- for c in s.categories -%}<li class="wd__item"><a class="wd__sticker" href="{{ c.url }}"><span class="wd__photo">{%- if c.image -%}<img src="{{ c.image | image_url }}" alt="" loading="lazy" decoding="async" sizes="(min-width: 900px) 30vw, 48vw">{%- endif -%}</span><b>{{ c.title }}</b></a></li>{%- endfor -%}</ul>
</div>
<div class="wd__tapes" aria-hidden="true">${tape("wt--1")}${tape("wt--2")}</div>
</section>
{%- endif -%}`,
    css: `${ROOT("wd")}
.wd { background: linear-gradient(180deg, ${mix("#000", 46)}, transparent 18%), repeating-linear-gradient(180deg, ${mix("#fff", 13)} 0 3px, transparent 3px 20px, ${mix("#000", 34)} 26px 34px, transparent 38px 44px), ${INK}; color: #fff; }
.wd__in { max-inline-size: 1640px; margin-inline: auto; padding: clamp(40px, 4.8vw, 90px) ${PAD} 0; }
.wd h2 { ${SQUEEZE} color: var(--y); font-size: clamp(66px, 10.4vw, 190px); line-height: 1.16; }
.wd[dir="ltr"] h2 { font-size: clamp(60px, 9.4vw, 172px); line-height: 0.96; }
.wd__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px 4px; }
.wd ul.wd__list { margin-block-start: clamp(20px, 2.6vw, 44px); }
.wd__item { --c: ${PINK}; --r: 28px; position: relative; transition: transform 0.35s cubic-bezier(0.2, 0.7, 0.2, 1); transform: rotate(-4deg); }
.wd__item:nth-child(6n + 2) { --c: ${BLUE}; --r: 50%; transform: rotate(5deg); }
.wd__item:nth-child(6n + 3) { --c: var(--g); --r: 50% 50% 28px 28px; transform: rotate(3deg); }
.wd__item:nth-child(6n + 4) { --c: ${PINK}; --r: 28px; transform: rotate(-3deg); }
.wd__item:nth-child(6n + 5) { --c: var(--y); --r: 28px 28px 50% 50%; transform: rotate(-6deg); }
.wd__item:nth-child(6n) { --c: ${BLUE}; --r: 50%; transform: rotate(4deg); }
.wd__item:hover { z-index: 2; transform: rotate(0) scale(1.05); }
.wd__sticker { position: relative; isolation: isolate; display: grid; place-items: center; aspect-ratio: 1.02; border: clamp(5px, 0.5vw, 9px) solid ${SHEET}; border-radius: var(--r); background: ${SHEET}; box-shadow: inset 0 0 0 clamp(11px, 1.5vw, 27px) var(--c), 0 0 0 1px ${mix("#000", 22)}, 0 12px 14px ${mix("#000", 62)}; }
.wd__photo { display: grid; place-items: center; min-block-size: 0; inline-size: 100%; block-size: 100%; overflow: hidden; border-radius: inherit; padding: 5% 6% 15%; }
.wd__photo img { inline-size: 100%; block-size: 100%; min-block-size: 0; object-fit: contain; ${CUTOUT} }
.wd__sticker b { position: absolute; inset-block-end: 1%; padding: 0 0.18em; background: ${INK}; color: #fff; font-family: var(--sf-font-heading); font-size: clamp(25px, 3.7vw, 68px); font-weight: 900; line-height: 1.5; text-align: center; white-space: nowrap; transform: scaleX(0.84) rotate(-2deg); }
.wd[dir="ltr"] .wd__sticker b { line-height: 1.28; }
.wd__tapes { position: relative; margin-block-start: clamp(30px, 3.4vw, 64px); block-size: clamp(128px, 17vw, 300px); }
.wt { position: absolute; inset-inline: -4%; inset-block-start: 32%; background: ${PINK}; color: ${INK}; box-shadow: 0 6px 10px ${mix("#000", 50)}; transform: rotate(-4.4deg); }
.wd .wt--2 { background: var(--y); transform: rotate(3.4deg); }
.wt__set { display: flex; }
.wt__set span { display: inline-flex; align-items: center; font-family: var(--sf-font-heading); font-size: clamp(32px, 3.6vw, 62px); font-weight: 900; line-height: 1.55; white-space: nowrap; }
.wt__set span::after { content: ""; inline-size: 0.5em; block-size: 0.5em; margin-inline: 0.55em; background: currentColor; clip-path: polygon(50% 0, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%); }
${marqueeCss("wt", 70)}
.wt--2 .wt__run { animation-direction: reverse; }
@media (min-width: 900px) { .wd__list { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px clamp(14px, 2.4vw, 46px); } .wd__item:nth-child(3n + 2) { margin-block: 26px -26px; } .wd__sticker { aspect-ratio: 1.22; } }`,
    schema: { name: bi("ملصقات الأقسام على باب محل", "Category stickers on a shutter"), settings: [T("heading", "العنوان", "Heading"), categoriesSetting(6), ...INKS] },
  };
}

/** The wall (the signature): every product is its own poster, four layouts in turn, overlapping; one straightens when it is pointed at. */
export function posterWall(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="ww" dir="{{ shop.dir }}" ${VARS}>
${wall("ww")}
<div class="ww__in">
${HEAD("ww")}
<ul class="ww__list">{%- for p in s.items -%}<li class="ww__item"><article class="ww__poster">
<a class="ww__link" href="{{ p.url }}"><span class="ww__photo">${photo("(min-width: 900px) 34vw, 60vw")}</span><b class="ww__name"><i>{{ p.title }}</i></b>${cost("ww__cost")}</a>${add("ww__add")}
</article></li>{%- endfor -%}</ul>
</div></section>
{%- endif -%}`,
    css: `${ROOT("ww")}
.ww { background: ${WALL}; }
${WALL_CSS("ww")}
.ww__wall { transform: scale(-1, 1); }
.ww__in { max-inline-size: 1720px; margin-inline: auto; padding: clamp(44px, 5.4vw, 104px) clamp(12px, 3vw, 54px) clamp(56px, 6vw, 116px); }
${HEAD_CSS("ww", BLUE, ON_BLUE)}
.ww__head { padding-inline: clamp(4px, 1vw, 20px); }
.ww__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); grid-auto-flow: dense; gap: 14px 6px; }
.ww ul.ww__list { margin-block-start: clamp(24px, 2.8vw, 48px); }
.ww__item { --r: -2deg; position: relative; transform: rotate(var(--r)); transition: transform 0.35s cubic-bezier(0.2, 0.7, 0.2, 1); }
.ww__item:nth-child(4n + 2) { --r: 1.8deg; }
.ww__item:nth-child(4n + 3) { --r: 2.6deg; }
.ww__item:nth-child(4n) { --r: -1.4deg; }
.ww__item:hover, .ww__item:focus-within { z-index: 2; transform: rotate(0) scale(1.03); }
${PASTED(".ww__poster")}
.ww__poster { --c: ${PINK}; ${EDGES(101)} block-size: 100%; }
.ww__item:nth-child(even) .ww__poster { ${EDGES(151)} }
.ww__item:nth-child(3n + 1)::after { ${TAPE} inset-block-start: -14px; inset-inline-start: 34%; transform: rotate(-4deg); }
.ww__link { display: grid; grid-template: auto minmax(0, 1fr) auto / minmax(0, 1fr); block-size: 100%; padding: 12px 12px 14px; }
/* 1: the garment on a white disc. Packshots only ever touch white, so a shirt keeps its own colour. */
.ww__photo { grid-area: 2 / 1; align-self: center; isolation: isolate; display: block; min-block-size: 0; aspect-ratio: 1; overflow: hidden; margin: 6px 0; padding: 7%; border-radius: 50%; background: ${SHEET}; }
.ww__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; ${CUTOUT} }
.ww__name { grid-area: 1 / 1; display: block; min-inline-size: 0; font-size: clamp(28px, 3vw, 54px); }
.ww__name i { ${NAME} ${SQUEEZE} font-style: normal; line-height: 1.24; }
.ww[dir="ltr"] .ww__name i { padding-block: 4px; line-height: 1.02; }
${COST_CSS("ww__cost", "clamp(43px, 5vw, 92px)")}
.ww__cost { grid-area: 3 / 1; justify-self: start; }
${ADD_CSS("ww__add")}
.ww__poster > .ww__add { position: absolute; inset-block-end: 14px; inset-inline-end: 12px; }
/* 2: the price on a printed band, the name on a black strip. */
.ww__item:nth-child(4n + 2) .ww__poster { --p: var(--y); --c: radial-gradient(circle, var(--p) 32%, transparent 36%) 0 calc(var(--h) + 2px) / 10px 10px repeat-x, linear-gradient(180deg, var(--p) var(--h), ${SHEET} 0); --h: clamp(62px, 7.6vw, 138px); }
.ww__item:nth-child(4n + 2) .ww__photo, .ww__item:nth-child(4n) .ww__photo { isolation: auto; overflow: visible; padding: 0; border-radius: 0; background: none; }
.ww__item:nth-child(4n + 2) .ww__name { grid-area: 3 / 1; margin-inline-end: 62px; padding-inline: 10px; background: ${INK}; color: #fff; }
.ww__item:nth-child(4n + 2) .ww__cost { grid-area: 1 / 1; }
/* 3: a dark sheet with a torn white patch taped on it. */
.ww__item:nth-child(4n + 3) .ww__poster { --c: ${HALFTONE(mix("#fff", 12), 8)}, ${BLUE}; color: #fff; }
.ww__item:nth-child(4n + 3) .ww__photo { overflow: visible; margin: 6px 4px; padding: 1%; border-radius: 0; clip-path: ${torn(211)}; transform: rotate(-4deg); }
.ww__item:nth-child(4n + 3) .ww__cost b { color: ${PINK}; }
.ww__item:nth-child(4n + 3) .ww__add { background: ${PINK}; color: ${INK}; }
/* 4: the price stands on its side in a printed margin. */
.ww__item:nth-child(4n) .ww__poster { --p: var(--y); --c: ${SHEET}; }
.ww__item:nth-child(4n) .ww__link { grid-template: minmax(0, 1fr) auto / auto minmax(0, 1fr); column-gap: 4px; padding: 0; }
.ww__item:nth-child(4n) .ww__photo { grid-area: 1 / 2; align-self: center; margin: 0; }
.ww__item:nth-child(4n) .ww__name { grid-area: 2 / 1 / 3 / 3; padding: 8px 14px 12px; padding-inline-end: 76px; background: var(--p); }
.ww__item:nth-child(4n) .ww__cost { grid-area: 1 / 1; align-self: stretch; align-items: center; gap: 12px; padding: 16px 0.7em 8px; background: var(--p); writing-mode: vertical-rl; }
.ww__item:nth-child(4n) .ww__cost b { padding: 0; transform: scaleX(1.36); transform-origin: 50% 50%; }
.ww__item:nth-child(8n + 5) .ww__poster { --c: ${HALFTONE(mix(INK, 14), 8)}, var(--g); }
.ww__item:nth-child(8n + 6) .ww__poster { --p: ${PINK}; }
.ww__item:nth-child(8n + 7) .ww__poster { --c: ${INK}; }
.ww__item:nth-child(8n) .ww__poster { --p: var(--g); }
@media (max-width: 899px) {
  .ww__item:first-child { grid-column: 1 / -1; }
  .ww__item:first-child .ww__name { font-size: 58px; }
  .ww__item:first-child .ww__cost b { font-size: 96px; }
  .ww__item:first-child .ww__photo { inline-size: 88%; justify-self: end; margin-block: 0 -26px; padding: 6%; }
  .ww__item:first-child .ww__cost { position: relative; }
  .ww__item:nth-child(4n) .ww__cost b { font-size: 34px; }
  .ww__item:nth-child(2n + 3) .ww__cost, .ww__item:nth-child(4n + 2) .ww__cost { flex-direction: column-reverse; align-items: flex-start; gap: 0; }
  .ww__item:nth-child(4n + 2) .ww__poster { --h: 84px; }
  .ww__item:nth-child(4n + 2) .ww__name { margin-inline-end: 0; }
  .ww__item:nth-child(4n + 2) .ww__add { inset-block: 12px auto; }
  .ww__item:nth-child(even) .ww__name i { -webkit-line-clamp: 3; }
}
@media (min-width: 900px) {
  .ww__list { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0; }
  .ww__item { margin: -6px -5px; }
  .ww__item:first-child { grid-area: span 2 / span 2; margin: 0 0 8px; margin-inline-end: 8px; }
  .ww__item:nth-child(4n + 2) { margin-block-start: 10px; }
  .ww__item:nth-child(4n + 3) { z-index: 1; margin-block: -20px 12px; }
  .ww__item:nth-child(4n) { margin-inline-start: 14px; }
  .ww__item:nth-child(4n) .ww__name { padding-block-end: 24px; }
  .ww__link { padding: 18px 20px 20px; }
  .ww__poster > .ww__add { inset-block-end: 20px; inset-inline-end: 20px; }
  .ww__item:first-child .ww__name { font-size: clamp(56px, 6.4vw, 116px); }
  .ww__item:first-child .ww__cost b { font-size: clamp(120px, 13vw, 236px); }
  .ww__item:first-child .ww__cost small { font-size: 22px; }
  .ww__item:first-child .ww__photo { inline-size: 88%; justify-self: end; margin: -1% 0 -10%; padding: 6%; }
  .ww__item:first-child .ww__cost { position: relative; }
  .ww__item:first-child .ww__add { min-inline-size: 84px; min-block-size: 84px; }
}
@media (prefers-reduced-motion: reduce) { .ww__item { transition: none; } }`,
    schema: { name: bi("حائط الملصقات", "The poster wall"), settings: [...HEAD_SETTINGS, productsSetting(9), wallSetting, ...BUY_SETTINGS, ...INKS] },
  };
}

/** A gig poster whose line-up is the products: the first name largest, each line under it smaller. */
export function gigPoster(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="wl" dir="{{ shop.dir }}" ${VARS}><div class="wl__sheet">
<div class="wl__head">{%- if s.heading != blank -%}<h2 data-setting="heading"${MO.text}>{{ s.heading }}</h2>{%- endif -%}</div>
<ul class="wl__list">{%- for p in s.items -%}<li class="wl__item"><a class="wl__link" href="{{ p.url }}"><span class="wl__photo">${photo("(min-width: 900px) 14vw, 30vw")}</span><b class="wl__name">{{ p.title }}</b>${cost("wl__cost")}</a>${add("wl__add")}</li>{%- endfor -%}</ul>
{%- if s.button != blank and s.link != blank -%}<a class="wl__all" href="{{ s.link }}"><span data-setting="button">{{ s.button }}</span>${ARROW}</a>{%- endif -%}
</div></section>
{%- endif -%}`,
    css: `${ROOT("wl")}
.wl { padding: clamp(26px, 3.4vw, 64px) clamp(10px, 3vw, 54px) clamp(36px, 4vw, 76px); background: linear-gradient(180deg, transparent, ${PINK} 74%), ${HALFTONE(mix(INK, 58), 14)}, ${PINK}; }
${PASTED(".wl__sheet")}
.wl__sheet { --c: ${HALFTONE(mix("#fff", 9), 9)}, ${BLUE}; ${EDGES(301)} display: grid; grid-template-columns: minmax(0, 1fr); justify-items: center; max-inline-size: 1560px; margin-inline: auto; padding: clamp(26px, 3.4vw, 64px) clamp(14px, 3vw, 58px) clamp(34px, 4vw, 74px); color: ${ON_BLUE}; transform: rotate(-0.8deg); }
.wl__head { inline-size: 100%; }
.wl__head::before { ${TAPE} inset-block-start: -18px; inset-inline-start: 6%; transform: rotate(-6deg); }
.wl__head::after { ${TAPE} inset-block-start: -16px; inset-inline-end: 6%; transform: rotate(5deg); }
.wl h2 { ${SQUEEZE} color: ${PINK}; font-size: clamp(70px, 13vw, 236px); line-height: 1.14; text-align: center; }
.wl[dir="ltr"] h2 { font-size: clamp(62px, 11.6vw, 212px); line-height: 0.98; }
.wl__list { display: grid; inline-size: 100%; }
.wl ul.wl__list { margin-block: clamp(12px, 1.6vw, 28px) clamp(20px, 2.4vw, 40px); }
.wl__item { --size: 38px; display: flex; align-items: center; justify-content: center; gap: 10px; padding-block: 10px; }
.wl__link { display: flex; align-items: center; gap: 4px 14px; min-inline-size: 0; }
.wl__photo { flex: none; inline-size: calc(var(--size) * 2.1); aspect-ratio: 1; padding: 5px; background: ${SHEET}; clip-path: ${torn(331, "tebs", 5, 9)}; transform: rotate(-5deg); transition: transform 0.3s ease; }
.wl__item:nth-child(even) .wl__photo { transform: rotate(5deg); }
.wl__link:hover .wl__photo { transform: rotate(0) scale(1.24); }
.wl__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; }
.wl__name { font-family: var(--sf-font-heading); font-size: var(--size); font-weight: 900; line-height: 1.2; }
.wl__link:hover .wl__name { color: var(--y); }
${COST_CSS("wl__cost", "calc(var(--size) * 0.74)")}
.wl__cost b { color: var(--y); }
${ADD_CSS("wl__add", PINK, INK)}
.wl__all { display: inline-flex; align-items: center; gap: 12px; min-block-size: 62px; padding-inline: 32px; background: var(--y); color: ${INK}; font-size: 20px; font-weight: 700; clip-path: ${torn(77, "tebs", 5, 12)}; transform: rotate(-1.6deg); }
${ARROW_CSS}
@media (max-width: 899px) {
  .wl__item { border-block-start: 2px solid ${mix("#fff", 26)}; }
  .wl__link { flex: 1; display: grid; grid-template-columns: auto minmax(0, 1fr); }
  .wl__photo { grid-row: span 2; inline-size: 88px; }
  .wl__name { align-self: end; font-size: 30px; line-height: 1.1; }
  .wl__cost { align-self: start; }
  .wl__cost b { font-size: 34px; }
}
@media (min-width: 900px) {
  .wl__list { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 0 clamp(20px, 2.6vw, 50px); }
  .wl__item { --size: clamp(26px, 2.55vw, 46px); padding-block: 6px; }
  .wl__item:first-child { --size: clamp(56px, 6.1vw, 110px); flex-basis: 100%; }
  .wl__item:nth-child(2), .wl__item:nth-child(3) { --size: clamp(40px, 3.9vw, 70px); }
  .wl__item:nth-child(2n + 4) .wl__name { color: ${PINK}; }
}`,
    schema: { name: bi("ملصق الأسماء الكبيرة", "Gig poster of products"), settings: [...HEAD_SETTINGS, productsSetting(9, { source: "best-sellers" }), ...BUY_SETTINGS, ...INKS] },
  };
}

/** Copied flyers with tear-off strips at the foot, one already gone, under a torn photo. */
export function tearFlyers(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="wf{% if s.image == blank %} wf--plain{% endif %}" dir="{{ shop.dir }}" ${VARS}>
<div class="wf__top">{%- if s.image != blank -%}<div class="wf__pic">${picture("image", "wf__img", "100vw", { alt: "image_alt" })}</div>{%- endif -%}
<div class="wf__title">${HEAD("wf")}</div></div>
<ul class="wf__list" data-sf-rail>{%- for p in s.items -%}<li class="wf__item"><article class="wf__flyer">
<a class="wf__link" href="{{ p.url }}"><b class="wf__name">{{ p.title }}</b><span class="wf__photo">${photo("(min-width: 900px) 22vw, 70vw")}</span></a>
<div class="wf__row">${cost("wf__cost")}${add("wf__add")}</div>
<div class="wf__tabs" aria-hidden="true">{%- for i in (1..7) -%}<span><i>{{ n }}</i></span>{%- endfor -%}</div>
</article></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${ROOT("wf")}
.wf { padding-block-end: clamp(46px, 5vw, 96px); background: ${HALFTONE(mix(INK, 13), 10)}, var(--g); }
.wf__top { position: relative; isolation: isolate; display: grid; align-items: end; min-block-size: clamp(330px, 42vw, 760px); }
.wf__pic { position: absolute; z-index: -1; inset: 0; overflow: hidden; background: ${INK}; clip-path: ${torn(401, "b", 26, 34)}; }
.wf__img { inline-size: 100%; block-size: 100%; object-fit: cover; object-position: 50% 30%; }
.wf__pic::after { content: ""; position: absolute; inset: 30% 0 0; background: linear-gradient(transparent, ${mix(SHADE, 86)}); }
.wf__title { min-inline-size: 0; padding: 30px ${GUTTER} clamp(150px, 13vw, 240px); color: #fff; }
.wf--plain .wf__title { padding-block-end: 40px; color: ${INK}; }
.wf--plain .wf__top { min-block-size: 0; }
${HEAD_CSS("wf", PINK, INK)}
.wf__list { ${RAIL} gap: 16px; }
.wf ul.wf__list { position: relative; margin-block-start: clamp(-190px, -9vw, -120px); padding: 20px ${PAD} 24px; scroll-padding-inline: ${PAD}; }
.wf.wf--plain ul.wf__list { margin-block-start: 0; }
.wf__list::-webkit-scrollbar { display: none; }
.wf__item { flex: 0 0 72%; scroll-snap-align: start; transform: rotate(-1.6deg); transition: transform 0.3s ease; }
.wf__item:nth-child(even) { transform: rotate(1.4deg); }
.wf__item:hover { transform: rotate(0) translateY(-6px); }
.wf__flyer { position: relative; display: flex; flex-direction: column; block-size: 100%; filter: drop-shadow(0 12px 10px ${mix(SHADE, 40)}); }
.wf__flyer::before { ${STAPLE} inset-block-start: 10px; inset-inline-start: calc(50% - 17px); transform: rotate(4deg); }
.wf__link { display: grid; flex: 1; grid-template: auto 1fr / minmax(0, 1fr); padding: 24px 18px 0; background: ${SHEET}; }
.wf__name { ${NAME} ${SQUEEZE} font-size: clamp(38px, 3.5vw, 62px); line-height: 1.16; }
.wf[dir="ltr"] .wf__name { padding-block-end: 0.12em; line-height: 1; }
.wf__photo { display: block; align-self: end; aspect-ratio: 1; margin-block-start: 6px; }
.wf__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; transition: transform 0.35s ease; }
.wf__link:hover img { transform: scale(1.05); }
.wf__row { display: flex; align-items: flex-end; justify-content: space-between; gap: 8px; padding: 0 18px 14px; background: ${SHEET}; }
${COST_CSS("wf__cost", "clamp(56px, 4.9vw, 86px)")}
.wf__cost b { color: ${BLUE}; }
${ADD_CSS("wf__add")}
.wf__tabs { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); }
.wf__tabs span { display: grid; place-items: center; block-size: 78px; border-block-start: 2px dashed ${mix(INK, 50)}; border-inline-start: 1px solid ${mix(INK, 36)}; background: ${SHEET}; transform-origin: 50% 0; }
.wf__tabs i { font-size: 17px; font-style: normal; font-weight: 700; writing-mode: vertical-rl; }
.wf__tabs span:nth-child(3n + 2) { transform: rotate(3deg) skewX(-2deg); }
.wf__item:nth-child(odd) .wf__tabs span:nth-child(5), .wf__item:nth-child(even) .wf__tabs span:nth-child(2) { block-size: 13px; overflow: hidden; clip-path: ${torn(431, "b", 8, 5)}; }
.wf__item:nth-child(odd) .wf__tabs span:nth-child(5) i, .wf__item:nth-child(even) .wf__tabs span:nth-child(2) i { display: none; }
@media (min-width: 900px) { .wf__list { justify-content: center; gap: clamp(16px, 1.8vw, 34px); overflow: visible; } .wf__item { flex: 0 1 clamp(250px, 22.4vw, 420px); } }`,
    schema: {
      name: bi("إعلانات بقصاصات تُقطع", "Flyers with tear-off strips"),
      settings: [...HEAD_SETTINGS, productsSetting(4, { category: 3 }), photoSetting("image", "صورة عريضة", "Wide photo"), T("image_alt", "وصف الصورة", "Photo description"), ...BUY_SETTINGS, ...INKS],
    },
  };
}

/** Products straight on a painted brick wall, each over a sprayed blob, an arrow sprayed between them. */
export function sprayWall(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="ws" dir="{{ shop.dir }}" ${VARS}><div class="ws__in">
${HEAD("ws")}
<ul class="ws__list">{%- for p in s.items -%}<li class="ws__item">
<a class="ws__link" href="{{ p.url }}"><span class="ws__stage">${spray("ws__blob", 17)}<span class="ws__photo">${photo("(min-width: 900px) 24vw, 46vw")}</span></span><b class="ws__name">{{ p.title }}</b></a>
<span class="ws__row">${cost("ws__cost")}${add("ws__add")}</span>${SCRAWL("ws__arrow")}</li>{%- endfor -%}</ul>
</div></section>
{%- endif -%}`,
    css: `${ROOT("ws")}
.ws { --m: ${mix(INK, 17, WALL)}; background: conic-gradient(at 4px 46px, transparent 75%, var(--m) 0) 0 0 / 132px 92px, conic-gradient(at 4px 46px, transparent 75%, var(--m) 0) 66px 46px / 132px 92px, repeating-linear-gradient(180deg, var(--m) 0 4px, ${mix("#fff", 60, WALL)} 4px 8px, transparent 8px 46px), linear-gradient(90deg, ${mix("#fff", 40)}, transparent 40%, ${mix("#000", 7)}), ${WALL}; }
.ws__in { max-inline-size: 1680px; margin-inline: auto; padding: clamp(44px, 5vw, 96px) clamp(12px, 3.4vw, 60px) clamp(40px, 4.6vw, 88px); }
${HEAD_CSS("ws", BLUE, ON_BLUE)}
.ws h2 { color: ${BLUE}; }
.ws__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 30px 12px; }
.ws ul.ws__list { margin-block-start: clamp(14px, 2vw, 34px); }
.ws__item { --c: ${PINK}; position: relative; display: flex; flex-direction: column; min-inline-size: 0; }
.ws__item:nth-child(4n + 2) { --c: var(--y); }
.ws__item:nth-child(4n + 3) { --c: var(--g); }
.ws__item:nth-child(4n) { --c: color-mix(in srgb, ${BLUE} 44%, #fff); }
.ws__link { display: flex; flex: 1; flex-direction: column; }
.ws__stage { position: relative; display: block; margin-block-end: 10px; }
.ws__blob { position: absolute; z-index: -1; inset-block-start: 0; inset-inline: -6%; inline-size: 112%; block-size: auto; overflow: visible; color: var(--c); }
.ws__blob-fog { filter: blur(9px); }
.ws__item:nth-child(even) .ws__blob { transform: scaleX(-1); }
.ws__photo { display: block; aspect-ratio: 0.9; padding-block: 3%; }
.ws__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; ${CUTOUT} transition: transform 0.35s ease; }
.ws__link:hover img { transform: translateY(-8px) rotate(-3deg); }
.ws__name { ${NAME} ${SQUEEZE} font-size: clamp(33px, 3.4vw, 62px); line-height: 1.18; }
.ws[dir="ltr"] .ws__name { padding-block-end: 0.12em; line-height: 1.02; }
.ws__row { display: flex; align-items: flex-end; justify-content: space-between; gap: 6px; }
${COST_CSS("ws__cost", "clamp(44px, 5.4vw, 98px)")}
${ADD_CSS("ws__add")}
.ws__arrow { display: none; }
@media (max-width: 899px) { .ws__cost { flex-direction: column-reverse; align-items: flex-start; gap: 0; margin-block-start: 7px; } }
@media (min-width: 900px) {
  .ws__list { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: clamp(18px, 2.6vw, 50px); }
  .ws__item:nth-child(odd) .ws__arrow { position: absolute; z-index: 1; inset-block-start: 6%; inset-inline-end: -17%; display: block; inline-size: clamp(76px, 7.4vw, 130px); color: ${INK}; transform: scaleX(var(--flip)) rotate(10deg); pointer-events: none; }
}`,
    schema: { name: bi("منتجات على حائط مرشوش", "Products on a sprayed wall"), settings: [...HEAD_SETTINGS, productsSetting(4, { category: 4 }), ...BUY_SETTINGS, ...INKS] },
  };
}

/** A big sheet with its fold lines still in it: the heading and a photo take two panels, products the others. */
export function foldedSheet(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="wp" dir="{{ shop.dir }}" ${VARS}><div class="wp__sheet{% if s.image == blank %} wp__sheet--plain{% endif %}">
<div class="wp__panel wp__panel--title">${HEAD("wp")}</div>
{%- if s.image != blank -%}<div class="wp__panel wp__panel--pic">${picture("image", "wp__img", "(min-width: 900px) 50vw, 100vw", { alt: "image_alt" })}</div>{%- endif -%}
<ul class="wp__list">{%- for p in s.items -%}<li class="wp__panel wp__item"><a class="wp__link" href="{{ p.url }}"><span class="wp__photo">${photo("(min-width: 900px) 24vw, 48vw")}</span><b class="wp__name">{{ p.title }}</b></a><span class="wp__row">${cost("wp__cost")}${add("wp__add")}</span></li>{%- endfor -%}</ul>
</div></section>
{%- endif -%}`,
    css: `${ROOT("wp")}
.wp { padding-block: clamp(18px, 2vw, 36px); background: ${INK}; }
.wp__sheet { isolation: isolate; display: grid; grid-template-columns: minmax(0, 1fr); background: var(--y); clip-path: ${torn(511, "tb", 12, 40)}; }
.wp__panel { position: relative; min-inline-size: 0; }
.wp__panel::after { content: ""; position: absolute; z-index: 2; inset: 0; background: linear-gradient(90deg, ${mix("#000", 20)}, ${mix("#fff", 34)} 7px, transparent 34px calc(100% - 30px), ${mix("#000", 11)}), linear-gradient(180deg, ${mix("#000", 16)}, ${mix("#fff", 34)} 7px, transparent 34px calc(100% - 30px), ${mix("#000", 10)}); pointer-events: none; }
.wp__panel--title { display: grid; grid-template-columns: minmax(0, 1fr); align-content: center; padding: clamp(34px, 4vw, 76px) clamp(18px, 4vw, 70px); background: ${PINK}; }
${HEAD_CSS("wp")}
.wp .wp__head { grid-template-columns: minmax(0, 1fr); justify-items: start; }
.wp__panel--pic { aspect-ratio: 1.5; }
.wp__img { inline-size: 100%; block-size: 100%; object-fit: cover; }
.wp__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); }
.wp__item { --p: var(--y); display: flex; flex-direction: column; background: ${SHEET}; }
.wp__item:nth-child(4n + 2), .wp__item:nth-child(4n + 3) { --p: var(--g); }
.wp__link { display: flex; flex: 1; flex-direction: column; }
.wp__photo { display: block; aspect-ratio: 1.1; padding: 12px; }
.wp__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; ${CUTOUT} transition: transform 0.35s ease; }
.wp__link:hover img { transform: scale(1.08) rotate(-3deg); }
.wp__name { ${NAME} ${SQUEEZE} padding: 8px 18px 0; background: var(--p); flex: 1; font-size: clamp(30px, 2.7vw, 50px); line-height: 1.2; }
.wp[dir="ltr"] .wp__name { padding-block-end: 0.12em; line-height: 1.04; }
.wp__row { display: flex; align-items: flex-end; justify-content: space-between; gap: 6px; padding: 0 13px 16px; background: var(--p); }
${COST_CSS("wp__cost", "clamp(42px, 4.4vw, 78px)")}
${ADD_CSS("wp__add", BLUE, ON_BLUE)}
@media (max-width: 899px) { .wp__cost { flex-direction: column-reverse; align-items: flex-start; gap: 0; margin-block-start: 7px; } }
@media (min-width: 900px) {
  .wp__sheet { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
  .wp__sheet--plain .wp__panel--title { grid-column: 1 / -1; }
  .wp__panel--pic { aspect-ratio: auto; min-block-size: clamp(380px, 34vw, 620px); }
  .wp__img { position: absolute; inset: 0; }
  .wp__list { grid-column: 1 / -1; grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .wp__photo { padding: clamp(14px, 1.6vw, 30px); }
  .wp__name { padding: 14px clamp(22px, 2.6vw, 48px) 0; }
  .wp__row { padding: 0 clamp(16px, 1.95vw, 36px) 24px; }
  .wp__item:nth-child(n) { --p: var(--y); }
  .wp__item:nth-child(8n + 2), .wp__item:nth-child(8n + 5) { --p: var(--g); }
  .wp__item:nth-child(8n + 3), .wp__item:nth-child(8n) { --p: ${PINK}; }
  .wp__item:nth-child(8n + 4), .wp__item:nth-child(8n + 6) { --p: ${PASTE}; }
}`,
    schema: {
      name: bi("ورقة كبيرة مطوية", "A folded sheet"),
      settings: [...HEAD_SETTINGS, productsSetting(8, { source: "featured" }), photoSetting("image", "صورة", "Photo"), T("image_alt", "وصف الصورة", "Photo description"), ...BUY_SETTINGS, ...INKS],
    },
  };
}

/** The kit newsletter: a torn photo taped beside a heading on pink paper, the form stapled on its own sheet. */
export function pastedNewsletter(): KitSection {
  const base = newsletter();
  return {
    ...base,
    css: `${base.css}
.nl.nl--photo { --from: 0%; position: relative; isolation: isolate; overflow: hidden; background: ${HALFTONE(mix(INK, 17), 12)}, ${PINK}; }
.nl.nl--photo[dir="rtl"] { --from: 100%; }
.nl.nl--photo .nl__inner { max-inline-size: 1640px; padding-block: clamp(34px, 4.4vw, 84px); }
.nl.nl--photo .nl__media { position: relative; overflow: visible; border-radius: 0; background: none; filter: drop-shadow(0 12px 12px ${mix(SHADE, 44)}); transform: rotate(-2.4deg); }
.nl.nl--photo .nl__media::before { ${TAPE} inset-block-start: -12px; inset-inline-start: calc(50% - 52px); transform: rotate(3deg); }
.nl.nl--photo .nl__media img { border: 10px solid ${SHEET}; clip-path: ${torn(601, "tebs", 8, 22)}; }
.nl.nl--photo .nl__card { min-inline-size: 0; }
.nl.nl--photo .nl__copy { inline-size: 100%; }
.nl.nl--photo .nl__title { ${SQUEEZE} color: ${INK}; font-size: clamp(68px, 9.4vw, 172px); line-height: 1.14; }
.nl.nl--photo[dir="ltr"] .nl__title { font-size: clamp(60px, 8vw, 146px); line-height: 0.96; }
.nl.nl--photo .nl__line { color: ${INK}; font-size: clamp(18px, 1.6vw, 24px); font-weight: 600; }
.nl.nl--photo .nl__form { position: relative; inline-size: min(100%, 38rem); padding: 26px 20px 20px; background: ${SHEET}; box-shadow: 0 10px 14px ${mix(SHADE, 30)}; transform: rotate(0.8deg); }
.nl.nl--photo .nl__form::before { ${STAPLE} inset-block-start: 9px; inset-inline-start: 24px; transform: rotate(-4deg); }
@media (min-width: 900px) { .nl.nl--photo .nl__inner { grid-template-columns: minmax(0, 0.92fr) minmax(0, 1.08fr); gap: clamp(34px, 4.6vw, 90px); } }`,
  };
}

/** The kit header on wheat-pasted paper (the hero draws its torn lower edge), the store's name on a strip of pink tape. */
export function pastedHeader(): KitSection {
  const base = headerBand();
  return {
    ...base,
    css: `${base.css}
.hb .hb__note { font-weight: 700; }
.hb .hb__brand { min-inline-size: 48px; padding-inline: 18px; background: ${PINK}; clip-path: polygon(0 0, 100% 0, calc(100% - 7px) 20%, 100% 40%, calc(100% - 7px) 60%, 100% 80%, calc(100% - 7px) 100%, 0 100%, 7px 80%, 0 60%, 7px 40%, 0 20%); transform: rotate(-2deg); }
.hb .hb__name { display: inline-block; font-size: clamp(30px, 2.9vw, 50px); font-weight: 900; line-height: 1.32; transform: scaleY(1.16); }
.hb .hb__link { border-radius: 0; font-size: 18px; font-weight: 700; }
.hb .hb__link:hover { background: ${INK}; color: #fff; }
.hb .hb__cart { min-inline-size: 54px; min-block-size: 54px; border-radius: 0; background: ${BLUE}; color: ${ON_BLUE}; transform: rotate(2deg); }
.hb .hb__cart:hover { background: ${INK}; }
@media (max-width: 959px) { .hb .hb__brand { justify-self: start; } }
@media (min-width: 960px) { .hb .hb__bar { min-block-size: 88px; } .hb .hb__nav { flex-wrap: nowrap; } }`,
  };
}

/** The kit footer as the last blue poster, the store's name printed across it in pink. */
export function lastPoster(): KitSection {
  const base = footerBand();
  return {
    ...base,
    css: `${base.css}
.fb { margin-block-start: -14px; padding-block-start: 14px; background: ${HALFTONE(mix("#fff", 9), 9)}, ${BLUE}; color: ${ON_BLUE}; clip-path: ${torn(801, "t", 14, 60)}; }
.fb .fb__in { max-inline-size: none; padding-inline: ${GUTTER}; padding-block-end: 0; }
.fb .fb__name { display: inline-block; color: ${PINK}; font-size: clamp(42px, 4vw, 70px); font-weight: 900; }
.fb .fb__h { color: ${PINK}; font-size: 30px; font-weight: 900; }
.fb .fb__about, .fb .fb__link { font-weight: 600; }
.fb .fb__big { margin-inline: calc(${GUTTER} * -1); margin-block: clamp(20px, 2vw, 34px) 0; color: ${PINK}; font-size: clamp(150px, 31vw, 560px); font-weight: 900; line-height: 1.36; transform: scaleY(1.12); transform-origin: 50% 100%; }
.fb[dir="ltr"] .fb__big { font-size: clamp(84px, 28vw, 500px); padding-block-end: 0.14em; line-height: 1.2; }
.fb .fb__base { position: relative; margin-inline: calc(${GUTTER} * -1); padding: 18px ${GUTTER} 22px; border: 0; background: ${INK}; }`,
  };
}
