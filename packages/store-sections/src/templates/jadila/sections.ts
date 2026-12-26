/**
 * Jadila's own sections: one braid runs through the page. It swirls behind the
 * oil bottle, a single strand writes loops round the categories, a long plait
 * ties the products in (the signature), oils fall in drops, the wash list
 * stands beside the bath, masks are jars, and a comb as wide as the page
 * straightens the strands. Every list is the store's own; an empty one draws
 * nothing. Logical CSS, no script. No React here.
 */
import {
  BASE_CSS, bi, buy, BUY_SETTINGS, categoriesSetting, CUTOUT, GUTTER, linkSetting, mix, MO, moWords, PAD, photo, photoSetting, picture, PLUS,
  productsSetting, RAIL, T, tr,
} from "../_flagship";
import type { KitSection } from "../kit/compose";
import { footerBand } from "../kit/sections/footer-band";
import { headerBand } from "../kit/sections/header-band";
import { newsletter } from "../kit/sections/newsletter";

const INK = "var(--sf-ink)";
const PAPER = "var(--sf-paper)";
const PLUM = "var(--sf-brand)";
const ON_PLUM = "var(--sf-brand-ink)";
const HONEY = "var(--sf-sun)";
const LEAF = "var(--sf-shelf)";
const LILAC = "#cdbcf3";
const GREEN = "#2f5b38";

/** A colour of the section itself, on its tag as `--band`. */
const bandSetting = (value: string) => ({ id: "band", type: "color", label: bi("لون الخلفية", "Background colour"), default: value });
const BAND_VAR = `style="--band: {{ s.band }}"`;

// ── The strand ──────────────────────────────────────────────────────────────

type Point = readonly [x: number, y: number];
const at = (v: number) => String(Math.round(v * 10) / 10);

/** A smooth curve through points (Catmull-Rom as cubics). */
function curve(points: readonly Point[]): string {
  const p = (i: number) => points[Math.min(Math.max(i, 0), points.length - 1)]!;
  let d = `M${at(p(0)[0])} ${at(p(0)[1])}`;
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, e] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
    d += `C${at(b[0] + (c[0] - a[0]) / 6)} ${at(b[1] + (c[1] - a[1]) / 6)} ${at(c[0] - (e[0] - b[0]) / 6)} ${at(c[1] - (e[1] - b[1]) / 6)} ${at(c[0])} ${at(c[1])}`;
  }
  return d;
}

/** One lock along `d`: the same path stroked five times, so its lines stay parallel through every bend (`LOCK_CSS` holds the widths). */
const lock = (d: string) => [1, 2, 3, 4, 5].map((n) => `<path class="k${n}" d="${d}"/>`).join("");
const LOCK_CSS = (cls: string, size: number) => `
.${cls} path { fill: none; stroke: var(--line); stroke-width: ${size}; }
.${cls} .k2 { stroke: var(--lock); stroke-width: ${at(size * 0.9)}; }
.${cls} .k3 { stroke-width: ${at(size * 0.52)}; }
.${cls} .k4 { stroke: var(--lock); stroke-width: ${at(size * 0.42)}; }
.${cls} .k5 { stroke-width: ${at(size * 0.055)}; }
.${cls} .la { --lock: var(--a); --line: var(--a2); }
.${cls} .lb { --lock: var(--b); --line: var(--b2); }
.${cls} .lc { --lock: var(--c); --line: var(--c2); }`;

/**
 * Three locks plaited along a line: `line(t)` is the braid's middle and `amp(t)`
 * how far the locks swing, for `t` in turns. Each lock is a sine; where it
 * passes over is drawn after where it passes under, as in a real plait. A
 * quarter turn is `steps` cubics, whole numbers only: the hero must stay small.
 */
function plait(line: (t: number) => Point, amp: (t: number) => number, from: number, to: number, steps: number): string {
  const layers: [string, string][] = [["", ""], ["", ""], ["", ""]];
  for (let n = 0; n < 3; n++) {
    const shift = n / 3;
    const place = (t: number): Point => {
      const [x, y] = line(t);
      const [nextX, nextY] = line(t + 0.01);
      const long = Math.hypot(nextX - x, nextY - y) || 1;
      const side = Math.sin(2 * Math.PI * (t + shift)) * amp(t);
      return [x - ((nextY - y) / long) * side, y + ((nextX - x) / long) * side];
    };
    for (let quarter = Math.floor((from + shift) * 4) - 1; quarter <= (to + shift) * 4; quarter++) {
      const over = ((quarter % 2) + 2) % 2 === 0;
      const lap = over ? 0.012 : 0.004;
      const step = (0.25 + 2 * lap) / steps;
      const start = quarter / 4 - shift - lap;
      const whole = (point: Point) => point.map(Math.round).join(" ");
      /** The control point `way` thirds of a step from `t`, along the curve. */
      const pull = (t: number, way: 1 | -1): Point => {
        const [x, y] = place(t);
        const [a, b] = [place(t - 0.005), place(t + 0.005)];
        return [x + ((b[0] - a[0]) * 100 * step * way) / 3, y + ((b[1] - a[1]) * 100 * step * way) / 3];
      };
      let d = `M${whole(place(start))}`;
      for (let i = 0; i < steps; i++) {
        const t = start + i * step;
        d += `C${whole(pull(t, 1))} ${whole(pull(t + step, -1))} ${whole(place(t + step))}`;
      }
      layers[n]![over ? 1 : 0] += d;
    }
  }
  return ([0, 1] as const).map((layer) => layers.map((d, i) => `<g class="l${"abc"[i]}">${lock(d[layer])}</g>`).join("")).join("");
}

/** One turn of a braid that runs straight down; tiles meet without a seam. */
const TILE = plait((t) => [150, t * 440], () => 101, 0, 1, 1);

/** The braid's way through the hero, drawn for a left-to-right page (the bottle stands round x 1180). */
const WAY: readonly Point[] = [[-260, 720], [-60, 716], [180, 700], [420, 716], [660, 732], [900, 712], [1130, 720], [1370, 690], [1500, 520], [1450, 290], [1230, 140], [1000, 190], [870, 390], [960, 610], [1220, 650], [1430, 450], [1570, 230], [1760, 110], [1960, 80]];
function along(t: number): Point {
  const i = Math.min(Math.max(Math.floor(t), 0), WAY.length - 2);
  const f = t - i;
  const p = (n: number) => WAY[Math.min(Math.max(n, 0), WAY.length - 1)]!;
  const axis = (n: 0 | 1) => {
    const [a, b, c, d] = [p(i - 1)[n], p(i)[n], p(i + 1)[n], p(i + 2)[n]];
    return 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3);
  };
  return [axis(0), axis(1)];
}
const swirl = (from: number, to: number) => plait((t) => along(t * 1.6), (t) => 53 + 2 * t, from / 1.6, to / 1.6, 1);
const SWIRL = `${swirl(9.4, 17.6)}${swirl(0.4, 9.5)}`;

/** A lock that writes one round loop and goes on: two halves, the second over the first. */
const LOOP = `<g class="la">${lock("M-3 262C130 262 266 226 266 130C266 62 214 18 150 18")}${lock("M151 18C86 18 34 62 34 130C34 226 170 262 303 262")}</g>`;
/** The same lock running straight, as a background. */
const STRAIGHT = (face: string, line: string, angle = 180) =>
  `linear-gradient(${angle}deg, ${line} 0 5%, ${face} 0 24%, ${line} 0 29%, ${face} 0 47%, ${line} 0 53%, ${face} 0 71%, ${line} 0 76%, ${face} 0 95%, ${line} 0)`;
/** A lock that waves from edge to edge. */
const WAVE = `<g class="la">${lock(curve(Array.from({ length: 13 }, (_, i): Point => [i * 140 - 40, i % 2 ? 34 : 92])))}</g>`;

// ── Shared small parts ──────────────────────────────────────────────────────

/** The price in two sizes: the figure large, the currency beside it. */
const amount = (cls: string) =>
  `{%- assign n = p.price | money_without_currency -%}<span class="${cls}"><b>{{ n }}</b> <small>{{ p.price | money | remove: n | strip }}</small>{%- if p.on_sale -%} <s>{{ p.compare_at_price | money_without_currency }}</s>{%- endif -%}</span>`;
const AMOUNT_CSS = (cls: string, size: string) => `
.${cls} { display: inline-flex; flex-wrap: wrap; align-items: baseline; gap: 0 5px; line-height: 1; }
.${cls} b { font-size: ${size}; font-weight: 800; line-height: 1; }
.${cls} small { font-size: 13px; font-weight: 600; }
.${cls} s { font-size: 14px; }`;

/** The add button is an oil drop with a plus in it. */
const ADD = (cls: string) => buy(cls, { bare: true, icon: PLUS });
const ADD_CSS = (cls: string, face: string = PLUM, ink: string = ON_PLUM) => `
.${cls} { display: grid; flex: none; place-items: center; inline-size: 48px; block-size: 48px; border-radius: 6px 50% 50%; background: ${face}; color: ${ink}; text-decoration: none; rotate: 45deg; transition: scale 0.25s ease; }
.${cls} svg { inline-size: 24px; block-size: 24px; stroke-width: 2.8; rotate: -45deg; }
.${cls}:not(.is-sold):hover { scale: 1.14; }
.${cls}.is-sold { inline-size: auto; block-size: auto; min-block-size: 44px; background: none; color: inherit; font-size: 13px; font-weight: 600; rotate: none; }`;

const HEADING = T("heading", "العنوان", "Heading");
const ALL = T("button", "نص رابط عرض الكل", "View-all text", ["كل المنتجات", "All products"]);
const H2 = `{%- if s.heading != blank -%}<h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}`;
/** Lateef is a small-bodied hand: it is set half as large again as other faces, on tight lines. */
const H2_CSS = (cls: string, color: string, size: string, sizeEn: string) => `
.${cls} h2 { color: ${color}; font-size: ${size}; font-weight: 800; line-height: 0.92; padding-block-end: 0.08em; }
.${cls}[dir="ltr"] h2 { font-size: ${sizeEn}; font-weight: 700; line-height: 1.04; }`;
const LINK = (cls: string) => `{%- if s.button != blank and s.link != blank -%}<a class="${cls}" href="{{ s.link }}" data-setting="button">{{ s.button }}</a>{%- endif -%}`;
/** A button tied at both ends, like the band round a braid. */
const LINK_CSS = (cls: string, bg: string = PLUM, ink: string = ON_PLUM, tie: string = HONEY) => `
.${cls} { display: inline-flex; flex: none; align-items: center; justify-content: center; min-block-size: 54px; padding: 8px 38px; border-radius: 40px; background: linear-gradient(90deg, transparent 16px, ${tie} 16px 19px, transparent 19px 22px, ${tie} 22px 25px, transparent 25px calc(100% - 25px), ${tie} calc(100% - 25px) calc(100% - 22px), transparent calc(100% - 22px) calc(100% - 19px), ${tie} calc(100% - 19px) calc(100% - 16px), transparent calc(100% - 16px)), ${bg}; color: ${ink}; font-size: 18px; font-weight: 700; line-height: 1.3; text-align: center; text-decoration: none; transition: scale 0.25s ease; }
.${cls}:hover { scale: 1.04; }`;
/** A section's top line: heading at the start, link at the end. */
const HEAD_CSS = (cls: string) => `.${cls} { position: relative; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px 30px; padding-inline: ${GUTTER}; }`;
/** A product's name, in the heading hand. */
const NAME_CSS = (cls: string, size: string, sizeEn: string) => `
.${cls} { font-family: var(--sf-font-heading); font-size: ${size}; font-weight: 700; line-height: 1; text-decoration: none; }
[dir="ltr"] .${cls} { font-size: ${sizeEn}; line-height: 1.12; }
.${cls}:hover { text-decoration: underline; }`;

// ── Sections ────────────────────────────────────────────────────────────────

/** A braid comes in from one page edge, runs under the heading, swirls behind the bottle and leaves at the other edge. */
export function swirlHero(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}{%- assign p = s.items[0] -%}
<section class="jh{% if s.heading.size > 26 %} jh--long{% endif %}" dir="{{ shop.dir }}" aria-label="${tr("الرئيسية", "Hero")}" ${BAND_VAR}>
<div class="jh__in"><svg class="jh__braid" viewBox="0 0 1600 800" aria-hidden="true">${SWIRL}</svg>
<div class="jh__say">
<h1 class="jh__title" data-setting="heading"${MO.head}>${moWords("s.heading")}</h1>
{%- if s.line != blank -%}<p data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
${LINK("jh__btn")}
</div>
<div class="jh__stage">{%- if s.image -%}${picture("image", "jh__bottle", "(min-width: 900px) 36vw, 74vw", { eager: true, alt: "image_alt" })}{%- elsif p -%}<span class="jh__shot">${photo("(min-width: 900px) 36vw, 74vw", { eager: true })}</span>{%- endif -%}</div>
{%- if p -%}<div class="jh__drop"><div class="jh__tag"><a class="jh__name" href="{{ p.url }}">{{ p.title }}</a>${amount("jh__price")}${buy("jh__add")}</div></div>{%- endif -%}
</div>
</section>`,
    css: `${BASE_CSS}
.jh { --u: min(1vw, 17.6px); --a: ${HONEY}; --a2: #b56a00; --b: #fff6dd; --b2: #c99a4b; --c: ${LILAC}; --c2: #8163c4; position: relative; isolation: isolate; box-sizing: border-box; overflow: hidden; background: radial-gradient(60% 80% at 30% 0, rgb(255 255 255 / 0.4), transparent), var(--band); color: ${INK}; }
.jh * { box-sizing: border-box; }
.jh__in { position: relative; max-inline-size: calc(var(--u) * 100); margin-inline: auto; }
.jh__braid { position: absolute; z-index: -1; overflow: visible; animation: jh-draw 2.2s 0.15s cubic-bezier(0.5, 0, 0.2, 1) backwards; }
[dir="rtl"] .jh__braid { transform: scaleX(-1); }
/* The braid is drawn from one page edge to the other; at rest it is whole. */
@keyframes jh-draw { from { clip-path: inset(-50% 130% -50% -30%); } to { clip-path: inset(-50% -30% -50% -30%); } }
${LOCK_CSS("jh__braid", 45)}
.jh__title { font-weight: 800; line-height: 0.86; }
.jh[dir="ltr"] .jh__title { font-weight: 700; line-height: 0.98; }
.jh__say p { font-weight: 600; line-height: 1.6; }
${LINK_CSS("jh__btn")}
.jh__bottle { filter: drop-shadow(0 18px 14px rgb(46 15 32 / 0.34)); }
.jh__shot img { inline-size: 100%; border-radius: 24px; }
/* The price is a drop that fell from the pump. */
.jh__drop { position: absolute; z-index: 2; display: grid; place-items: center; }
.jh__drop::before { content: ""; position: absolute; inset: 0; border-radius: 10% 50% 50%; background: ${PLUM}; box-shadow: inset 0 0 0 4px rgb(255 255 255 / 0.16); rotate: 45deg; }
.jh__tag { position: relative; display: grid; justify-items: center; color: ${ON_PLUM}; text-align: center; }
.jh__name { display: grid; align-items: center; min-block-size: 44px; font-weight: 700; line-height: 1.25; text-decoration: none; }
.jh__name:hover { text-decoration: underline; }
${AMOUNT_CSS("jh__price", "clamp(48px, calc(var(--u) * 5.2), 92px)")}
.jh__price { justify-content: center; color: ${HONEY}; }
.jh__add { display: inline-flex; align-items: center; justify-content: center; min-block-size: 44px; margin-block-start: 6px; padding: 4px 18px; border-radius: 22px; background: ${HONEY}; color: ${INK}; font-weight: 700; text-decoration: none; }
@media (max-width: 899px) {
  .jh { padding-block: 10px 22px; }
  .jh__in { display: grid; padding-inline: 18px; }
  .jh__say { display: contents; }
  .jh__title { order: 1; position: relative; z-index: 1; font-size: calc(var(--u) * 31); }
  .jh[dir="ltr"] .jh__title { font-size: calc(var(--u) * 16.4); }
  .jh.jh--long .jh__title { font-size: calc(var(--u) * 19); }
  .jh.jh--long[dir="ltr"] .jh__title { font-size: calc(var(--u) * 12); }
  .jh__stage { order: 2; margin-block-start: calc(var(--u) * -2); margin-inline-start: calc(var(--u) * 32); }
  .jh[dir="ltr"] .jh__stage { margin-block-start: calc(var(--u) * 2); }
  .jh__bottle { inline-size: calc(var(--u) * 58); block-size: calc(var(--u) * 86); object-fit: contain; }
  .jh .jh__btn { order: 3; min-block-size: 58px; margin-block-start: 12px; font-size: 20px; }
  .jh__say p { order: 4; margin-block-start: 12px; font-size: 16px; }
  .jh__braid { inset-block-start: calc(var(--u) * 47); inset-inline-end: calc(var(--u) * -28); inline-size: calc(var(--u) * 212); }
  .jh__drop { inset-block-end: 176px; inset-inline-start: 12px; inline-size: 158px; block-size: 158px; }
  .jh__name { max-inline-size: 120px; font-size: 14px; }
  .jh__add { padding-inline: 14px; font-size: 14px; }
}
@media (min-width: 600px) and (max-width: 899px) { .jh { --u: 0.72vw; } .jh__braid { inset-block-start: calc(var(--u) * 36); } .jh__drop { inset-block-end: 190px; scale: 1.15; } }
@media (min-width: 900px) {
  .jh__in { block-size: calc(var(--u) * 50); }
  .jh__braid { inset: 0; inline-size: 100%; block-size: 100%; }
  .jh__say { position: absolute; z-index: 1; inset-block-start: calc(var(--u) * 2.4); inset-inline-start: calc(var(--u) * 5); inline-size: calc(var(--u) * 54); display: grid; justify-items: start; }
  .jh__title { font-size: calc(var(--u) * 19); }
  .jh[dir="ltr"] .jh__title { margin-block-start: calc(var(--u) * 2); font-size: calc(var(--u) * 10.6); }
  .jh.jh--long .jh__title { font-size: calc(var(--u) * 11); }
  .jh.jh--long[dir="ltr"] .jh__title { font-size: calc(var(--u) * 7.4); }
  .jh__say p { max-inline-size: calc(var(--u) * 38); margin-block: calc(var(--u) * 0.6) calc(var(--u) * 1.6); font-size: clamp(16px, 1.5vw, 25px); }
  .jh .jh__btn { min-block-size: clamp(58px, 4.6vw, 76px); padding-inline: 48px; font-size: clamp(19px, 1.6vw, 26px); }
  .jh__stage { position: absolute; inset-block-start: calc(var(--u) * 1.6); inset-inline-end: calc(var(--u) * 9); inline-size: calc(var(--u) * 34); }
  .jh__bottle { inline-size: 100%; block-size: calc(var(--u) * 46.6); object-fit: contain; }
  .jh__shot { display: block; padding-block-start: calc(var(--u) * 5); }
  .jh__drop { inset-block-end: calc(var(--u) * 3.4); inset-inline-end: calc(var(--u) * 41); inline-size: calc(var(--u) * 15.4); block-size: calc(var(--u) * 15.4); }
  .jh[dir="ltr"] .jh__drop { inset-inline-end: calc(var(--u) * 39.4); }
  .jh__name { max-inline-size: calc(var(--u) * 11); font-size: clamp(14px, 1.3vw, 22px); }
}
@media (prefers-reduced-motion: reduce) { .jh__braid { animation: none; } }`,
    schema: {
      name: bi("هيرو الضفيرة الملتفة", "Hero, the swirling braid"),
      settings: [
        T("heading", "العنوان", "Heading", ["العناية بالشعر", "Care for hair"]),
        T("line", "الوصف", "Description", ["", ""], "textarea"),
        T("button", "نص الزر", "Button text", ["تسوّق الآن", "Shop now"]),
        linkSetting(),
        photoSetting("image", "صورة المنتج (بخلفية شفافة)", "Product photo (transparent background)"),
        T("image_alt", "وصف الصورة", "Photo description"),
        productsSetting(1, { source: "featured", label: ["المنتج الظاهر في الصورة", "The product in the photo"] }),
        bandSetting("#b3d79a"),
        ...BUY_SETTINGS,
      ],
    },
  };
}

/** One strand writes loops from page edge to page edge; every loop holds a category. */
export function strandLoops(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.categories.size > 0 -%}
<section class="jl" dir="{{ shop.dir }}">
<div class="jl__head">${H2}</div>
<ul class="jl__list">{%- for c in s.categories -%}<li class="jl__cell"><a class="jl__link" href="{{ c.url }}"><span class="jl__loop"><span class="jl__photo">{%- if c.image -%}<img src="{{ c.image | image_url }}" alt="" loading="lazy" decoding="async" sizes="(min-width: 900px) 13vw, 40vw">{%- endif -%}</span><svg class="jl__strand" viewBox="0 0 300 300" aria-hidden="true">${LOOP}</svg></span><b class="jl__name">{{ c.title }}</b></a></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.jl { --a: ${PLUM}; --a2: #a86a86; box-sizing: border-box; overflow: hidden; background: ${HONEY}; color: ${INK}; padding-block: clamp(26px, 3.4vw, 62px) clamp(34px, 3.8vw, 68px); }
.jl * { box-sizing: border-box; }
${HEAD_CSS("jl__head")}
${H2_CSS("jl", INK, "clamp(80px, 12.6vw, 222px)", "clamp(46px, 7.4vw, 130px)")}
.jl__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 22px 0; margin: clamp(8px, 1vw, 18px) 0 0; padding: 0; list-style: none; }
.jl__link { display: grid; gap: 4px; text-decoration: none; }
.jl__loop { --w: min(100%, 340px); position: relative; display: grid; justify-items: center; }
/* The strand runs straight on where a cell is wider than its loop. */
.jl__loop::before, .jl__loop::after { content: ""; position: absolute; inset-block: 81.83% 7.17%; inset-inline: 0 calc(50% + 168px); background: ${STRAIGHT("var(--a)", "var(--a2)")}; }
.jl__loop::after { inset-inline: calc(50% + 168px) 0; }
.jl__strand { position: relative; z-index: 2; grid-area: 1 / 1; display: block; inline-size: var(--w); block-size: auto; }
${LOCK_CSS("jl__strand", 33)}
.jl__photo { grid-area: 1 / 1; align-self: start; display: block; overflow: hidden; inline-size: calc(var(--w) * 0.69); margin-block-start: calc(var(--w) * 0.083); aspect-ratio: 1; padding: 5%; border-radius: 50%; background: #fff; }
.jl__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; transition: transform 0.4s ease; }
.jl__link:hover img { transform: rotate(-6deg) scale(1.1); }
${NAME_CSS("jl__name", "clamp(38px, 3.45vw, 61px)", "clamp(21px, 2vw, 34px)")}
.jl__name { padding-inline: 10px; text-align: center; }
@media (min-width: 900px) { .jl__list { grid-template-columns: repeat(auto-fit, minmax(15.6%, 1fr)); } }
@media (prefers-reduced-motion: reduce) { .jl__photo img { transition: none; } }`,
    schema: { name: bi("أقسام داخل خصلة ملتفة", "Categories in a looping strand"), settings: [HEADING, categoriesSetting(6)] },
  };
}

/** The braid (the signature): a real three-strand plait runs down the page and ties a product in on each side. */
export function braidOfProducts(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="jb" dir="{{ shop.dir }}">
<div class="jb__head">${H2}</div>
<div class="jb__body"><div class="jb__braid" aria-hidden="true">{%- for i in (1..14) -%}<svg class="jb__tile" viewBox="0 0 300 440">${TILE}</svg>{%- endfor -%}</div>
<ul class="jb__list">{%- for p in s.items limit: 8 -%}<li class="jb__item"><a class="jb__photo" href="{{ p.url }}" aria-label="{{ p.title }}">${photo("(min-width: 900px) 22vw, 40vw")}</a><div class="jb__text"><a class="jb__name" href="{{ p.url }}">{{ p.title }}</a>${amount("jb__price")}${ADD("jb__add")}</div></li>{%- endfor -%}</ul></div>
<div class="jb__end">${LINK("jb__all")}<svg class="jb__tail" viewBox="0 0 300 130" aria-hidden="true"><g class="lc">${lock("M150 -10C150 60 206 90 226 200")}</g><g class="lb">${lock("M150 -10C150 60 94 90 74 200")}</g><g class="la">${lock("M150 -10C150 70 146 120 152 200")}</g></svg></div>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.jb { --a: ${HONEY}; --a2: #b56a00; --b: ${PLUM}; --b2: #a86a86; --c: #9ccb80; --c2: #3f7a3c; --mid: 17vw; box-sizing: border-box; overflow: hidden; background: ${PAPER}; color: ${INK}; padding-block-start: clamp(30px, 3.6vw, 66px); }
.jb * { box-sizing: border-box; }
.jb__head { padding-inline: ${GUTTER}; text-align: center; }
${H2_CSS("jb", PLUM, "clamp(104px, 17vw, 300px)", "clamp(58px, 10.4vw, 184px)")}
.jb__body { --fall: clamp(120px, 34vw, 180px); position: relative; isolation: isolate; }
/* The band the braid hangs from. */
.jb__body::before { content: ""; position: absolute; z-index: 2; inset-block-start: -8px; inset-inline-start: calc(50% - var(--mid) * 0.5); inline-size: var(--mid); block-size: calc(var(--mid) * 0.2); border-radius: 20px; background: ${STRAIGHT(HONEY, PLUM)}; }
.jb__braid { position: absolute; z-index: 1; inset-block: 0 calc(var(--fall) * -1); inset-inline-start: calc(50% - var(--mid) * 0.62); inline-size: calc(var(--mid) * 1.24); overflow: hidden; }
.jb__tile { display: block; inline-size: 100%; margin-block-end: -1px; }
${LOCK_CSS("jb__tile", 61)}
${LOCK_CSS("jb__tail", 62)}
.jb__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: var(--mid); margin: 0; padding: clamp(18px, 2vw, 34px) 0 clamp(10px, 1vw, 20px); list-style: none; }
.jb__item { --ring: 40vw; --tie: calc(var(--ring) * 0.15); --to: var(--a); --to2: var(--a2); position: relative; display: grid; justify-items: center; align-content: start; padding-block-end: 26px; }
.jb__item:nth-child(3n + 2) { --to: var(--b); --to2: var(--b2); }
.jb__item:nth-child(3n) { --to: var(--c); --to2: var(--c2); }
.jb__item:nth-child(even) { inset-block-start: clamp(90px, 25vw, 140px); }
/* The lock that ties the product to the braid. */
.jb__item::before { content: ""; position: absolute; inset-block-start: calc(var(--ring) / 2 - var(--tie) / 2); inset-inline: 50% calc(var(--mid) * -0.4); block-size: var(--tie); background: ${STRAIGHT("var(--to)", "var(--to2)")}; }
.jb__item:nth-child(even)::before { inset-inline: calc(var(--mid) * -0.4) 50%; }
.jb__photo { position: relative; z-index: 2; display: block; overflow: hidden; inline-size: var(--ring); aspect-ratio: 1; border: calc(var(--tie) * 0.5) solid var(--to); border-radius: 50%; padding: 5%; background: #fff; box-shadow: 0 0 0 3px var(--to2), inset 0 0 0 3px var(--to2); }
.jb__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; ${CUTOUT} transition: transform 0.4s ease; }
.jb__item:hover img { transform: scale(1.08) rotate(-4deg); }
.jb__text { position: relative; display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 8px 6px; inline-size: 100%; padding: 12px 12px 0; }
${NAME_CSS("jb__name", "clamp(32px, 4vw, 70px)", "clamp(18px, 2.1vw, 38px)")}
.jb__name { grid-column: 1 / -1; display: flex; align-items: center; min-block-size: 44px; padding-block-end: 0.14em; }
${AMOUNT_CSS("jb__price", "clamp(34px, 5vw, 88px)")}
${ADD_CSS("jb__add")}
.jb__end { position: relative; z-index: 1; display: grid; justify-items: center; padding-block-start: clamp(110px, 32vw, 170px); }
${LINK_CSS("jb__all")}
.jb .jb__all { position: relative; z-index: 1; min-block-size: 64px; padding-inline: 50px; font-size: clamp(20px, 1.8vw, 30px); }
.jb__tail { display: block; inline-size: calc(var(--mid) * 1.7); margin-block-start: -12px; }
@media (max-width: 899px) { .jb .jb__photo { border-width: 9px; } .jb__price { flex-direction: column; } .jb__tail { inline-size: 44vw; } }
@media (min-width: 900px) {
  .jb { --mid: min(15vw, 264px); }
  .jb__list { max-inline-size: 1760px; margin-inline: auto; padding-inline: max(20px, 2.6vw); }
  .jb__item { --ring: min(21vw, 370px); display: flex; flex-direction: row-reverse; align-items: center; gap: clamp(14px, 1.6vw, 30px); margin-block-end: clamp(18px, 2vw, 34px); padding-block-end: 0; padding-inline-end: 2.4vw; }
  .jb__item:nth-child(even) { flex-direction: row; padding-inline: 2.4vw 0; inset-block-start: min(12vw, 212px); }
  .jb__photo { flex: none; }
  .jb__text { flex: 1; inline-size: auto; justify-items: start; grid-template-columns: auto minmax(0, 1fr); gap: 8px 22px; padding: 0; }
  .jb__body { --fall: min(14vw, 246px); }
  .jb__end { padding-block-start: min(12.6vw, 222px); }
}
@media (min-width: 900px) and (max-width: 1239px) { .jb__item { --ring: 20vw; padding-inline-end: 1.6vw; } .jb__item:nth-child(even) { padding-inline: 1.6vw 0; } .jb__text { grid-template-columns: minmax(0, 1fr); } }
@media (prefers-reduced-motion: reduce) { .jb__photo img { transition: none; } }`,
    schema: { name: bi("منتجات مربوطة في ضفيرة", "Products tied into a braid"), settings: [HEADING, ALL, linkSetting(), productsSetting(8), ...BUY_SETTINGS] },
  };
}

/** Oils fall from a waving strand, each bottle inside its own drop. */
export function oilDrops(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="jo" dir="{{ shop.dir }}">
<div class="jo__head">${H2}${LINK("jo__all")}</div>
<svg class="jo__wave" viewBox="0 0 1600 126" aria-hidden="true">${WAVE}</svg>
<ul class="jo__list" data-sf-rail>{%- for p in s.items limit: 5 -%}<li class="jo__item"><a class="jo__drop" href="{{ p.url }}" aria-label="{{ p.title }}"><span class="jo__photo">${photo("(min-width: 900px) 17vw, 62vw")}</span></a><a class="jo__name" href="{{ p.url }}">{{ p.title }}</a><span class="jo__foot">${amount("jo__price")}${ADD("jo__add")}</span></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.jo { --a: ${HONEY}; --a2: #a86200; box-sizing: border-box; overflow: hidden; background: radial-gradient(70% 90% at 50% 110%, #6b2445, transparent), ${INK}; color: #fff; padding-block: clamp(28px, 3.4vw, 60px) clamp(34px, 4vw, 72px); }
.jo * { box-sizing: border-box; }
${HEAD_CSS("jo__head")}
${H2_CSS("jo", HONEY, "clamp(92px, 14vw, 246px)", "clamp(54px, 8.6vw, 150px)")}
${LINK_CSS("jo__all", HONEY, INK, PLUM)}
.jo__wave { display: block; inline-size: 100%; min-inline-size: 900px; block-size: auto; }
${LOCK_CSS("jo__wave", 34)}
.jo__list { ${RAIL} gap: 18px; margin: 0; padding: 0 18px 8px; scroll-padding-inline: 18px; list-style: none; }
.jo__list::-webkit-scrollbar { display: none; }
.jo__item { --d: 62vw; display: grid; flex: 0 0 var(--d); justify-items: center; align-content: start; scroll-snap-align: start; text-align: center; }
/* A drop: a round with one pointed corner, turned so that it hangs. */
.jo__drop { position: relative; display: grid; place-items: center; inline-size: 88%; aspect-ratio: 1; margin-block: calc(var(--d) * 0.19) calc(var(--d) * 0.12); }
.jo__drop::before { content: ""; position: absolute; inset: 0; border-radius: 0 50% 50%; background: linear-gradient(135deg, ${HONEY} 4%, #fff 30%); rotate: 45deg; transition: scale 0.4s ease; }
.jo__item:hover .jo__drop::before { scale: 1.05; }
.jo__photo { position: relative; display: block; inline-size: 98%; aspect-ratio: 1; }
.jo__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; ${CUTOUT} }
${NAME_CSS("jo__name", "clamp(42px, 3.6vw, 64px)", "clamp(24px, 2vw, 34px)")}
.jo__name { display: flex; align-items: center; min-block-size: 44px; }
.jo__foot { display: flex; align-items: center; justify-content: center; gap: 16px; padding-block-start: 10px; }
${AMOUNT_CSS("jo__price", "clamp(46px, 3.8vw, 68px)")}
.jo__price { color: ${HONEY}; }
${ADD_CSS("jo__add", HONEY, INK)}
@media (min-width: 700px) and (max-width: 1199px) { .jo__item { --d: 27vw; } .jo__price { flex-direction: column; } }
@media (min-width: 1200px) {
  .jo__list { justify-content: center; gap: 1.2vw; overflow: visible; padding-inline: ${PAD}; }
  .jo__item { --d: min(18vw, 330px); flex: 0 1 min(20%, 330px); }
  .jo__item:nth-child(even) { padding-block-start: clamp(10px, 1.6vw, 28px); }
  .jo__price { flex-direction: column; align-items: flex-start; }
}
@media (prefers-reduced-motion: reduce) { .jo__drop::before { transition: none; } }`,
    schema: { name: bi("زيوت داخل قطرات", "Oils in falling drops"), settings: [HEADING, ALL, linkSetting(), productsSetting(5, { category: 1 }), ...BUY_SETTINGS] },
  };
}

/** The wash: a tall photo, one product large, and the others on lines drawn by a thin ripple. */
export function washList(): KitSection {
  const ripple = `<svg class="jw__line" viewBox="0 0 900 20" aria-hidden="true"><path d="${curve(Array.from({ length: 19 }, (_, i): Point => [i * 50, i % 2 ? 5 : 15]))}"/></svg>`;
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}{%- assign p = s.items[0] -%}
<section class="jw{% unless s.image %} jw--noimg{% endunless %}" dir="{{ shop.dir }}">
{%- if s.image -%}<div class="jw__media">${picture("image", "jw__img", "(min-width: 900px) 42vw, 100vw", { alt: "image_alt" })}</div>{%- endif -%}
<div class="jw__main">${H2}
<div class="jw__lead"><a class="jw__shot" href="{{ p.url }}" aria-label="{{ p.title }}">${photo("(min-width: 900px) 22vw, 50vw")}</a><div class="jw__about"><a class="jw__big" href="{{ p.url }}">{{ p.title }}</a>${amount("jw__cost")}${buy("jw__buy")}</div></div>
{%- if s.items.size > 1 -%}<ul class="jw__list">{%- for p in s.items offset: 1 limit: 4 -%}<li class="jw__row">${ripple}<a class="jw__link" href="{{ p.url }}"><span class="jw__photo">${photo("100px")}</span><span class="jw__name">{{ p.title }}</span></a>${amount("jw__price")}${ADD("jw__add")}</li>{%- endfor -%}</ul>{%- endif -%}
${LINK("jw__all")}</div>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.jw { box-sizing: border-box; overflow: hidden; background: ${LEAF}; color: ${INK}; }
.jw * { box-sizing: border-box; }
.jw__media { position: relative; }
.jw__img { inline-size: 100%; block-size: 74vw; object-fit: cover; object-position: 50% 78%; }
.jw__main { padding: 22px 18px 34px; }
${H2_CSS("jw", PLUM, "clamp(82px, 9.8vw, 176px)", "clamp(46px, 5.7vw, 102px)")}
.jw__lead { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr); align-items: center; gap: 16px; margin-block: 14px 18px; padding: 14px; border-radius: 34px; background: ${HONEY}; }
.jw__shot { display: block; overflow: hidden; padding: 8px; aspect-ratio: 0.86; border-radius: 24px; background: #fff; }
.jw__shot img { inline-size: 100%; block-size: 100%; object-fit: contain; }
.jw__about { display: grid; justify-items: start; gap: 12px; }
${NAME_CSS("jw__big", "clamp(44px, 5vw, 88px)", "clamp(24px, 2.7vw, 46px)")}
${AMOUNT_CSS("jw__cost", "clamp(56px, 6vw, 104px)")}
.jw__buy { display: inline-flex; align-items: center; justify-content: center; min-block-size: 48px; padding: 6px 22px; border-radius: 26px; background: ${INK}; color: #fff; font-weight: 700; text-align: center; text-decoration: none; }
.jw__list { margin: 0; padding: 0; list-style: none; }
.jw__row { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; align-items: center; gap: 0 14px; padding-block-end: 6px; }
.jw__line { grid-column: 1 / -1; display: block; inline-size: 100%; block-size: 14px; }
.jw__line path { fill: none; stroke: ${GREEN}; stroke-width: 3; }
.jw__link { display: grid; grid-template-columns: clamp(70px, 6.4vw, 108px) minmax(0, 1fr); align-items: center; gap: 14px; text-decoration: none; }
.jw__photo { display: block; overflow: hidden; padding: 4px; aspect-ratio: 1; border-radius: 50%; background: #fff; }
.jw__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; }
${NAME_CSS("jw__name", "clamp(33px, 3.2vw, 56px)", "clamp(18px, 1.7vw, 30px)")}
${AMOUNT_CSS("jw__price", "clamp(30px, 3vw, 52px)")}
${ADD_CSS("jw__add")}
${LINK_CSS("jw__all")}
.jw .jw__all { margin-block-start: 18px; }
@media (max-width: 899px) { .jw__price { flex-direction: column; } }
@media (min-width: 900px) {
  .jw { display: grid; grid-template-columns: 41% minmax(0, 1fr); }
  .jw--noimg { grid-template-columns: minmax(0, 1100px); justify-content: center; }
  .jw__img { position: absolute; inset: 0; block-size: 100%; }
  .jw__main { padding: clamp(28px, 3.4vw, 60px) clamp(28px, 4vw, 72px); }
  .jw__lead { grid-template-columns: minmax(0, 0.8fr) minmax(0, 1fr); gap: 3vw; padding: clamp(14px, 1.4vw, 24px); border-radius: 48px; }
  .jw__shot { aspect-ratio: 1; border-radius: 36px; }
}`,
    schema: {
      name: bi("منتج كبير وقائمة بجوار صورة", "Large product and list beside a photo"),
      settings: [HEADING, ALL, linkSetting(), photoSetting("image", "الصورة", "Photo"), T("image_alt", "وصف الصورة", "Photo description"), productsSetting(5, { category: 2 }), ...BUY_SETTINGS],
    },
  };
}

/** Masks and butters: every card is a jar, with its ridged lid, glass and paper label. */
export function jarShelf(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="jj" dir="{{ shop.dir }}" ${BAND_VAR}>
<div class="jj__head">${H2}${LINK("jj__all")}</div>
<ul class="jj__list">{%- for p in s.items limit: 5 -%}<li class="jj__jar"><span class="jj__lid" aria-hidden="true"></span><div class="jj__glass"><div class="jj__label"><a class="jj__photo" href="{{ p.url }}" aria-label="{{ p.title }}">${photo("(min-width: 900px) 24vw, 44vw")}</a><a class="jj__name" href="{{ p.url }}">{{ p.title }}</a><span class="jj__foot">${amount("jj__price")}${ADD("jj__add")}</span></div></div></li>{%- endfor -%}</ul>
<div class="jj__shelf" aria-hidden="true"></div>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.jj { box-sizing: border-box; overflow: hidden; background: radial-gradient(50% 60% at 50% 60%, rgb(255 255 255 / 0.45), transparent), var(--band); color: ${INK}; padding-block-start: clamp(28px, 3.4vw, 60px); }
.jj * { box-sizing: border-box; }
${HEAD_CSS("jj__head")}
${H2_CSS("jj", INK, "clamp(82px, 11.6vw, 204px)", "clamp(52px, 7.6vw, 132px)")}
${LINK_CSS("jj__all")}
.jj__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: end; gap: 26px 12px; margin: 0; padding: clamp(16px, 2vw, 34px) 14px 0; list-style: none; }
.jj__jar { min-inline-size: 0; }
.jj__lid { display: block; block-size: clamp(34px, 4.4vw, 76px); margin-inline: 5%; border-radius: 12px 12px 4px 4px; background: linear-gradient(180deg, rgb(255 255 255 / 0.28), transparent 22% 78%, rgb(0 0 0 / 0.4)), repeating-linear-gradient(90deg, rgb(255 255 255 / 0.14) 0 2px, transparent 2px 8px), ${INK}; }
.jj__glass { padding: clamp(18px, 2.2vw, 40px) 0 clamp(22px, 2.6vw, 46px); border-radius: 20px 20px 34px 34px; background: linear-gradient(90deg, rgb(70 25 0 / 0.5), rgb(255 255 255 / 0.36) 7%, transparent 15% 84%, rgb(255 255 255 / 0.24) 93%, rgb(70 25 0 / 0.5)), var(--glass, #c8700f); box-shadow: inset 0 -14px 14px -8px rgb(70 25 0 / 0.5); }
.jj__jar:nth-child(3n + 2) { --glass: #55793f; }
.jj__jar:nth-child(3n) { --glass: #8d3f63; }
.jj__label { background: #fff; padding: 8px 12px 14px; }
.jj__photo { display: block; aspect-ratio: 1.1; }
.jj__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; transition: transform 0.4s ease; }
.jj__jar:hover img { transform: scale(1.07); }
${NAME_CSS("jj__name", "clamp(33px, 3.1vw, 54px)", "clamp(18px, 1.6vw, 28px)")}
.jj__name { display: flex; align-items: center; min-block-size: 46px; }
.jj__foot { display: flex; align-items: center; justify-content: space-between; gap: 6px; padding-block-start: 12px; }
${AMOUNT_CSS("jj__price", "clamp(34px, 3.3vw, 58px)")}
.jj__price { flex-direction: column; color: ${PLUM}; }
${ADD_CSS("jj__add")}
.jj__shelf { block-size: clamp(20px, 2.2vw, 38px); background: linear-gradient(180deg, rgb(255 255 255 / 0.35) 0 14%, transparent 0), ${PLUM}; box-shadow: 0 -8px 12px -4px rgb(46 15 32 / 0.35); }
@media (max-width: 899px) { .jj__jar:nth-child(1) { grid-column: 1 / -1; } .jj__jar:nth-child(1) .jj__photo { aspect-ratio: 1.5; } .jj__jar:nth-child(1) b { font-size: 60px; } }
@media (min-width: 900px) {
  .jj__list { grid-template-columns: minmax(0, 1.55fr); grid-auto-columns: minmax(0, 1fr); grid-auto-flow: column; gap: clamp(12px, 1.5vw, 28px); max-inline-size: 1760px; margin-inline: auto; padding-inline: ${PAD}; }
  .jj__jar:nth-child(1) .jj__name { min-block-size: 70px; font-size: clamp(50px, 5vw, 88px); }
  .jj[dir="ltr"] .jj__jar:nth-child(1) .jj__name { font-size: clamp(27px, 2.8vw, 48px); }
  .jj__jar:nth-child(1) .jj__price b { font-size: clamp(56px, 6vw, 106px); }
  .jj__photo { aspect-ratio: 0.9; }
  .jj__jar:nth-child(odd) .jj__photo { aspect-ratio: 0.78; }
  .jj__jar:nth-child(1) .jj__photo { aspect-ratio: 1.22; }
}
@media (prefers-reduced-motion: reduce) { .jj__photo img { transition: none; } }`,
    schema: { name: bi("عبوات على رف", "Jars on a shelf"), settings: [HEADING, ALL, linkSetting(), productsSetting(5, { category: 3 }), bandSetting(LILAC), ...BUY_SETTINGS] },
  };
}

/** A comb as wide as the page: products lie in its spine, straight strands run out between its teeth to a second list. */
export function giantComb(): KitSection {
  const TEETH = `linear-gradient(90deg, #000 0 62%, transparent 0) 50% 0 / var(--gap) 100% repeat-x`;
  const CLOUD = (size: string, place: string) => `radial-gradient(${size} at ${place}, rgb(110 40 10 / 0.5), transparent)`;
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 or s.more.size > 0 -%}
<section class="jc" dir="{{ shop.dir }}" ${BAND_VAR}>
<div class="jc__comb"><div class="jc__spine"><div class="jc__head">${H2}${LINK("jc__all")}</div>
{%- if s.items.size > 0 -%}<ul class="jc__list" data-sf-rail>{%- for p in s.items limit: 5 -%}<li class="jc__item"><a class="jc__link" href="{{ p.url }}"><span class="jc__photo">${photo("(min-width: 900px) 18vw, 56vw")}</span><span class="jc__name">{{ p.title }}</span></a><span class="jc__foot">${amount("jc__price")}${ADD("jc__add")}</span></li>{%- endfor -%}</ul>{%- endif -%}</div>
<div class="jc__teeth" aria-hidden="true"></div></div>
{%- if s.more.size > 0 -%}<div class="jc__flat">{%- if s.second != blank -%}<h3 class="jc__h3" data-setting="second">{{ s.second }}</h3>{%- endif -%}
<ul class="jc__more">{%- for p in s.more limit: 4 -%}<li class="jc__tool"><a class="jc__shot" href="{{ p.url }}" aria-label="{{ p.title }}">${photo("(min-width: 900px) 24vw, 46vw")}</a><a class="jc__tname" href="{{ p.url }}">{{ p.title }}</a>${amount("jc__cost")}${buy("jc__buy")}</li>{%- endfor -%}</ul></div>{%- endif -%}
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.jc { --gap: clamp(26px, 3.2vw, 56px); --horn: #f2a53a; box-sizing: border-box; overflow: hidden; --hair: repeating-linear-gradient(90deg, transparent 0 calc(var(--gap) / 5 - 3px), ${mix("#a9d68b", 55)} calc(var(--gap) / 5 - 3px) calc(var(--gap) / 5)) 50% 0 / var(--gap) 100%; background: var(--band); color: ${INK}; }
.jc * { box-sizing: border-box; }
.jc__comb { padding: clamp(34px, 4vw, 70px) clamp(8px, 1.6vw, 28px) 0; background: var(--hair); }
/* Polished horn: honey with brown clouds, thicker in the middle. */
.jc__spine { padding-block: clamp(36px, 4.4vw, 78px) clamp(18px, 2vw, 34px); border-start-start-radius: 50% clamp(60px, 9vw, 160px); border-start-end-radius: 50% clamp(60px, 9vw, 160px); background: linear-gradient(180deg, rgb(255 255 255 / 0.5), transparent 9%), ${CLOUD("14% 30%", "9% 62%")}, ${CLOUD("10% 22%", "26% 40%")}, ${CLOUD("16% 24%", "93% 48%")}, ${CLOUD("9% 20%", "70% 26%")}, var(--horn); }
.jc__teeth { block-size: clamp(96px, 12vw, 220px); background: linear-gradient(180deg, transparent 60%, rgb(110 40 10 / 0.5)), var(--horn); -webkit-mask: ${TEETH}; mask: ${TEETH}; }
.jc__head { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 6px 36px; padding-inline: 8%; text-align: center; }
${H2_CSS("jc", INK, "clamp(92px, 12.6vw, 220px)", "clamp(52px, 8vw, 140px)")}
${LINK_CSS("jc__all")}
.jc__list { ${RAIL} gap: 12px; margin: clamp(12px, 1.4vw, 24px) 0 0; padding: 0 16px; scroll-padding-inline: 16px; list-style: none; }
.jc__list::-webkit-scrollbar { display: none; }
.jc__item { display: flex; flex: 0 0 60vw; flex-direction: column; padding: 10px 14px 14px; border-radius: 28px; background: #fff; scroll-snap-align: start; }
.jc__link { flex: 1; text-decoration: none; }
.jc__photo { display: block; aspect-ratio: 1.12; }
.jc__photo img { inline-size: 100%; block-size: 100%; object-fit: contain; transition: transform 0.4s ease; }
.jc__item:hover img { transform: rotate(-7deg) scale(1.06); }
${NAME_CSS("jc__name", "clamp(38px, 3vw, 54px)", "clamp(21px, 1.6vw, 28px)")}
.jc__name { display: block; padding-block: 6px; }
.jc__foot { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
${AMOUNT_CSS("jc__price", "clamp(40px, 3.4vw, 60px)")}
.jc__price { color: ${PLUM}; }
${ADD_CSS("jc__add")}
/* The combed strands run on and fade. */
.jc__flat::before { content: ""; position: absolute; z-index: -1; inset-block-start: 0; inset-inline: 0; block-size: clamp(130px, 19vw, 340px); background: linear-gradient(180deg, transparent 15%, var(--band)), var(--hair); }
.jc__flat { position: relative; isolation: isolate; padding: clamp(26px, 3.4vw, 60px) ${GUTTER} clamp(34px, 4vw, 72px); }
.jc__h3 { inline-size: fit-content; margin-inline: auto; padding-block-end: 0.1em; color: #fff; font-size: clamp(60px, 7.4vw, 132px); font-weight: 800; line-height: 1; text-align: center; }
.jc[dir="ltr"] .jc__h3 { font-size: clamp(34px, 4.8vw, 84px); font-weight: 700; line-height: 1.2; }
.jc__more { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px 12px; margin: clamp(14px, 1.6vw, 28px) 0 0; padding: 0; list-style: none; }
.jc__tool { display: grid; align-content: start; justify-items: center; gap: 6px; padding-block-end: 4px; color: #fff; text-align: center; }
.jc__shot { display: block; overflow: hidden; inline-size: 100%; aspect-ratio: 1; padding: 9%; border-radius: 50%; background: #fff; }
.jc__shot img { inline-size: 100%; block-size: 100%; object-fit: contain; transition: transform 0.4s ease; }
.jc__tool:hover img { transform: scale(1.08); }
${NAME_CSS("jc__tname", "clamp(36px, 3.2vw, 58px)", "clamp(19px, 1.7vw, 30px)")}
.jc__tname { display: flex; align-items: center; min-block-size: 44px; }
${AMOUNT_CSS("jc__cost", "clamp(38px, 4vw, 70px)")}
.jc__cost { justify-content: center; color: ${HONEY}; }
.jc__buy { display: inline-flex; align-items: center; justify-content: center; min-block-size: 48px; padding: 6px 22px; border-radius: 26px; background: ${HONEY}; color: ${INK}; font-weight: 700; text-decoration: none; }
@media (min-width: 900px) { .jc__more { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: clamp(16px, 2.4vw, 44px); } }
@media (min-width: 640px) and (max-width: 1099px) { .jc__item { flex-basis: 29vw; } }
@media (min-width: 1100px) {
  .jc__list { justify-content: center; gap: clamp(12px, 1.2vw, 22px); overflow: visible; padding-inline: clamp(16px, 2.6vw, 46px); }
  .jc__item { flex: 0 1 330px; min-inline-size: 0; }
}
@media (prefers-reduced-motion: reduce) { .jc__photo img, .jc__shot img { transition: none; } }`,
    schema: {
      name: bi("مشط بعرض الصفحة", "A comb as wide as the page"),
      settings: [
        HEADING, ALL, linkSetting(),
        productsSetting(5, { category: 4, label: ["المنتجات داخل المشط", "Products in the comb"] }),
        T("second", "العنوان تحت المشط", "Heading under the comb"),
        productsSetting(4, { id: "more", category: 5, label: ["المنتجات تحت المشط", "Products under the comb"] }),
        bandSetting(GREEN),
        ...BUY_SETTINGS,
      ],
    },
  };
}

/** The newsletter stands on the workshop's stone table, between its bottles. */
export function tableNewsletter(): KitSection {
  const base = newsletter();
  return {
    ...base,
    css: `${base.css}
.nl.nl--banner { background: #d9a878; }
.nl.nl--banner .nl__inner { max-inline-size: none; padding: 0; }
.nl.nl--banner .nl__media { aspect-ratio: 1.5; border-radius: 0; }
.nl.nl--banner .nl__card { margin: -40px 14px 30px; padding: 26px 20px; border-radius: 40px; background: ${HONEY}; box-shadow: 0 0 0 5px ${HONEY}, 0 0 0 9px ${PLUM}, 0 0 0 14px ${HONEY}, 0 30px 40px -10px rgb(46 15 32 / 0.45); }
.nl.nl--banner:not(.nl--has-media) .nl__card { margin-block-start: 30px; }
.nl.nl--banner .nl__title { color: ${INK}; font-size: clamp(76px, 7.4vw, 132px); font-weight: 800; line-height: 0.9; }
.nl.nl--banner[dir="ltr"] .nl__title { font-size: clamp(42px, 4.4vw, 78px); font-weight: 700; line-height: 1.05; }
.nl.nl--banner .nl__line { color: ${INK}; font-size: clamp(17px, 1.3vw, 21px); font-weight: 600; }
.nl.nl--banner .nl__form { padding: 18px; border-radius: 28px; background: #fff; }
@media (min-width: 900px) {
  .nl.nl--banner.nl--has-media .nl__inner { min-block-size: clamp(560px, 47vw, 860px); }
  .nl.nl--banner.nl--has-media .nl__media { inset: 0; }
  .nl.nl--banner.nl--has-media .nl__card { inline-size: min(46%, 740px); margin: 40px; padding: clamp(24px, 2.4vw, 44px) clamp(24px, 3.4vw, 64px); border-radius: 60px; }
}`,
  };
}

/** The header: the shop's name on pale leaf, a lock of honey running under it. */
export function strandHeader(): KitSection {
  const base = headerBand();
  return {
    ...base,
    css: `${base.css}
.hb .hb__note { background: ${PLUM}; color: ${ON_PLUM}; }
.hb .hb__shell::after { content: ""; display: block; block-size: 12px; background: ${STRAIGHT(HONEY, "#b56a00")}; }
.hb .hb__name { font-size: clamp(50px, 4.4vw, 70px); line-height: 1; }
.hb[dir="ltr"] .hb__name { font-size: clamp(30px, 2.8vw, 44px); font-weight: 700; line-height: 1.2; }
.hb .hb__link:hover { background: ${HONEY}; }
.hb .hb__cart { background: ${PLUM}; color: ${ON_PLUM}; }
.hb .hb__mcat { font-size: 36px; }
.hb[dir="ltr"] .hb__mcat { font-size: 23px; }
@media (min-width: 960px) { .hb .hb__nav { flex-wrap: nowrap; } .hb .hb__link { padding-inline: clamp(5px, 0.7vw, 12px); font-size: clamp(13px, 1.05vw, 16px); } }`,
  };
}

/** The footer is the braid's loose end: a lock along the top, the name in honey. */
export function looseEndFooter(): KitSection {
  const base = footerBand();
  return {
    ...base,
    css: `${base.css}
.fb.fb { background: ${STRAIGHT(HONEY, "#b56a00")} 0 0 / 100% 26px no-repeat, ${PLUM}; }
.fb .fb__in { padding-block-start: clamp(66px, 6.4vw, 110px); }
.fb .fb__h { color: ${HONEY}; font-size: 36px; line-height: 1; }
.fb[dir="ltr"] .fb__h { font-size: 24px; }
.fb .fb__about { font-size: 20px; }
.fb .fb__name { color: ${HONEY}; font-size: clamp(72px, 6vw, 100px); line-height: 1; }
.fb[dir="ltr"] .fb__name { font-size: clamp(40px, 3.6vw, 60px); }
.fb .fb__big { margin-block: 0; color: ${HONEY}; font-size: clamp(180px, 44vw, 660px); font-weight: 800; line-height: 0.95; }
.fb[dir="ltr"] .fb__big { font-size: clamp(100px, 27vw, 420px); font-weight: 700; line-height: 1.25; }`,
  };
}
