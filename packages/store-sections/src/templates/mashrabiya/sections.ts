/**
 * Mashrabiya's own sections: a quiet room behind a lattice window. One shutter
 * stands open on an abaya and the lattice throws its shadow over the heading;
 * the shades (signature) are products hanging from a rod as cloth cut from
 * their own photos, and the one pointed at is drawn aside to show its photo,
 * name, price and button; categories stand in a wooden arcade of keel arches;
 * two pieces hang on the sunlit wall of the seller's photo; new pieces stand
 * behind blinds lifted to different heights; an outfit lies in the panes of
 * light on a dark wall; the form stands in an arch among hanging scarves.
 * Every list is the store's own; an empty one draws nothing. Product photos
 * keep a white or near-white plate. Logical CSS, no script. No React here.
 */
import {
  ARROW, ARROW_CSS, BASE_CSS, bi, buy, BUY_SETTINGS, categoriesSetting, CUTOUT, GUTTER, linkSetting, markedBrand, mix, MO, moWords, PAD, photo,
  photoSetting, picture, PLUS, productsSetting, RAIL, T, tr,
} from "../_flagship";
import type { KitSection } from "../kit/compose";
import { footerBand } from "../kit/sections/footer-band";
import { headerBand } from "../kit/sections/header-band";
import { newsletter } from "../kit/sections/newsletter";

const INK = "var(--sf-ink)";
const PAPER = "var(--sf-paper)";
const WOOD = "var(--sf-brand)";
const ON_WOOD = "var(--sf-brand-ink)";
const LIGHT = "var(--sf-sun)";
const SHADE = "var(--sf-shelf)";
const MUTED = "var(--sf-muted)";
const HEAD = "font-family: var(--sf-font-heading); font-weight: 700;";
/** Late light on white: the plate a product photo may melt into. */
const LIT = `linear-gradient(170deg, #fffdf9, ${mix(LIGHT, 22, "#fff")})`;

// ── The lattice ─────────────────────────────────────────────────────────────

/** The wood's tones, all from the brand colour: dark edge, lit side, highlight. `--flip` mirrors slanted things. */
const ROOM = (cls: string) => `
.${cls} { --w: ${WOOD}; --wd: ${mix(WOOD, 46, "#0d0504")}; --wl: ${mix(WOOD, 66, "#ffc792")}; --wh: ${mix(WOOD, 32, "#ffdcb8")}; --flip: 1; position: relative; isolation: isolate; box-sizing: border-box; }
.${cls}[dir="rtl"] { --flip: -1; }
.${cls} *, .${cls} *::before, .${cls} *::after { box-sizing: border-box; }`;

/** A share of the lattice's tile, whose size is `--t`. */
const t = (share: number) => `calc(var(--t) * ${share})`;
type Layer = [image: string, x?: number, y?: number];
/** Layers of one repeating tile; `x` and `y` move a layer by a share of the tile. */
const tile = (layers: Layer[]) =>
  `background-image: ${layers.map(([image]) => image).join(", ")}; background-size: var(--t) var(--t); background-position: ${layers.map(([, x = 0, y = 0]) => `${x ? t(x) : "0"} ${y ? t(y) : "0"}`).join(", ")};`;
/** A turned bead: a round body, dark at its rim, and the light it catches. */
const bead = (r: number, x = 0, y = 0): Layer[] => [
  [`radial-gradient(circle at 43% 41%, var(--wh) 0, transparent ${t(r * 0.42)})`, x, y],
  [`radial-gradient(circle, var(--wl) 0, var(--w) ${t(r * 0.62)}, var(--wd) ${t(r * 0.94)}, transparent ${t(r)})`, x, y],
];
/** A small ring turned on a spindle, at a quarter of the tile. */
const ring = (x: number, y: number): Layer => [`radial-gradient(circle at ${x}% ${y}%, var(--wl) 0, var(--w) ${t(0.05)}, var(--wd) ${t(0.08)}, transparent ${t(0.09)})`];
const spindle = (deg: number, half: number): Layer => [
  `linear-gradient(${deg}deg, transparent calc(50% - ${t(half + 0.005)}), var(--wd) calc(50% - ${t(half)}), var(--wl) 49%, var(--wd) calc(50% + ${t(half)}), transparent calc(50% + ${t(half + 0.005)}))`,
];
const oval = (rx: number, ry: number, x: number, y: number): Layer => [`radial-gradient(ellipse ${t(rx)} ${t(ry)}, var(--wl) 0, var(--w) 60%, var(--wd) 94%, transparent)`, x, y];

/** `net`: beads joined corner to corner, for the shutters. `bars`: beads joined straight, for the bands over them. */
const NET = tile([...bead(0.2), ...bead(0.2, 0.5, 0.5), ring(25, 25), ring(75, 25), ring(25, 75), ring(75, 75), spindle(45, 0.042), spindle(-45, 0.042)]);
const BARS = tile([...bead(0.25), oval(0.2, 0.12, 0.5, 0), oval(0.12, 0.2, 0, 0.5), spindle(90, 0.05), spindle(180, 0.05)]);
/** The shadow the net throws: the same tile in one flat colour. */
const flat = (r: number, x = 0, y = 0): Layer => [`radial-gradient(circle, var(--sh) ${t(r * 0.9)}, transparent ${t(r)})`, x, y];
const line = (deg: number, half: number): Layer => [`linear-gradient(${deg}deg, transparent calc(50% - ${t(half + 0.01)}), var(--sh) calc(50% - ${t(half)}) calc(50% + ${t(half)}), transparent calc(50% + ${t(half + 0.01)}))`];
const CAST = tile([flat(0.2), flat(0.2, 0.5, 0.5), line(45, 0.045), line(-45, 0.045)]);

/** A keel arch as a clip path: the curve rises to `r` percent of the box and closes in a point. */
const KEEL = (r: number): string => {
  const curve = (p: [number, number][], n: number) =>
    Array.from({ length: n }, (_, i) => {
      const [u, v] = [i / n, 1 - i / n];
      const at = (k: 0 | 1) => v ** 3 * p[0]![k] + 3 * v * v * u * p[1]![k] + 3 * v * u * u * p[2]![k] + u ** 3 * p[3]![k];
      return [at(0), at(1)] as const;
    });
  const half = [...curve([[0, r], [0, r * 0.52], [20, r * 0.33], [36, r * 0.21]], 14), ...curve([[36, r * 0.21], [44, r * 0.15], [48, r * 0.09], [50, 0]], 8)];
  const points = [...half, [50, 0] as const, ...half.map(([x, y]) => [100 - x, y] as const).reverse(), [100, 100] as const, [0, 100] as const];
  return `polygon(${points.map(([x, y]) => `${+x.toFixed(1)}% ${+y.toFixed(1)}%`).join(", ")})`;
};

// ── Words, prices and buttons ───────────────────────────────────────────────

const HEADING = T("heading", "العنوان", "Heading");
const LINE = T("line", "سطر الوصف", "Line");
const ALL = T("button", "نص رابط عرض الكل", "View-all text");
const ALT = T("image_alt", "وصف الصورة", "Image description");

const cost = (cls: string) =>
  `{%- assign n = p.price | money_without_currency -%}<span class="${cls}"><b>{{ n }}</b> <small>{{ p.price | money | remove: n | strip }}</small>{%- if p.on_sale -%} <s>{{ p.compare_at_price | money_without_currency }}</s>{%- endif -%}</span>`;
const COST_CSS = (cls: string, size = "21px") => `
.${cls} { display: inline-flex; flex-wrap: wrap; align-items: baseline; gap: 0 5px; line-height: 1.3; }
.${cls} b { font-size: ${size}; font-weight: 700; }
.${cls} small, .${cls} s { font-size: 15px; font-weight: 500; }
.${cls} s { color: ${MUTED}; }`;
const NAME_CSS = (cls: string, size = "19px") => `
.${cls} { font-size: ${size}; font-weight: 600; line-height: 1.4; text-decoration: none; overflow-wrap: anywhere; }
.${cls}:hover { text-decoration: underline; text-decoration-thickness: 1px; }`;
/** One link a product: its name, stretched over the whole card; the add button lies on top of it. */
const WHOLE_CSS = (card: string, name: string, add: string) => `
.${card} { position: relative; }
.${name}::after { content: ""; position: absolute; inset: 0; }
.${name}:focus-visible { outline: none; }
.${name}:focus-visible::after { outline: 3px solid ${INK}; outline-offset: 2px; }
.${add} { position: relative; z-index: 1; }`;

/** The add button is one bead of the lattice, a plus on its face. */
const KNOB = (cls: string) => buy(cls, { bare: true, icon: PLUS });
const KNOB_CSS = (cls: string) => `
.${cls} { display: grid; flex: none; place-items: center; inline-size: 46px; block-size: 46px; border-radius: 50%; background: radial-gradient(circle at 34% 28%, var(--wh), var(--wl) 14%, var(--w) 46%, var(--wd)); color: ${ON_WOOD}; box-shadow: 0 5px 9px -4px rgb(36 21 18 / 0.6); text-decoration: none; transition: scale 0.25s ease; }
.${cls} svg { inline-size: 21px; block-size: 21px; stroke-width: 2.6; }
.${cls}:hover { scale: 1.1; }
.${cls}.is-sold { inline-size: auto; block-size: auto; min-block-size: 32px; border-radius: 0; background: none; box-shadow: none; color: inherit; font-size: 14px; font-weight: 600; scale: none; }`;
/** A wooden button with words. */
const PLATE_CSS = (cls: string, face = WOOD, ink = ON_WOOD) => `
.${cls} { display: inline-flex; align-items: center; justify-content: center; gap: 12px; min-block-size: 50px; padding: 8px 24px; border-radius: var(--sf-radius); background: ${face}; color: ${ink}; font-size: 17px; font-weight: 600; line-height: 1.35; text-align: center; text-decoration: none; transition: background-color 0.2s ease; }
.${cls}:hover { background: ${mix(face, 84, "#000")}; }
.${cls} svg { flex: none; }
.${cls}.is-sold { background: ${mix(INK, 9)}; color: inherit; }`;

const H2 = `{%- if s.heading != blank -%}<h2{% if s.heading.size > 26 %} class="long"{% endif %} data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}`;
const H2_CSS = (cls: string, color = WOOD) => `
.${cls} h2 { color: ${color}; ${HEAD} font-size: clamp(36px, 4.7vw, 76px); line-height: 1.5; text-wrap: balance; overflow-wrap: break-word; }
.${cls}[dir="ltr"] h2 { font-size: clamp(42px, 5.4vw, 88px); line-height: 1.08; }
.${cls} h2.long, .${cls}[dir="ltr"] h2.long { font-size: clamp(31px, 3.6vw, 56px); }`;
const allLink = (cls: string) => `{%- if s.button != blank and s.link != blank -%}<a class="${cls}" href="{{ s.link }}"><span data-setting="button">{{ s.button }}</span>${ARROW}</a>{%- endif -%}`;
const ALL_CSS = (cls: string, color = INK) => `
.${cls} { display: inline-flex; flex: none; align-items: center; gap: 10px; min-block-size: 46px; color: ${color}; font-size: 18px; font-weight: 600; text-decoration: none; }
.${cls} span { border-block-end: 2px solid ${mix(color, 40)}; }
.${cls}:hover span { border-color: currentColor; }
${ARROW_CSS}`;

// ── The window ──────────────────────────────────────────────────────────────

/** The hero: a wooden window as tall as the section, one shutter open on the abaya, and its light on the wall with the words. */
export function openShutter(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
<section class="ms{% if s.image == blank %} ms--shut{% endif %}{% if s.heading.size > 38 %} ms--l{% endif %}" dir="{{ shop.dir }}" aria-label="${tr("الرئيسية", "Hero")}">
<div class="ms__sun" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div>
<div class="ms__say"><h1 data-setting="heading"${MO.head}>{{ s.heading }}</h1>
{%- if s.line != blank -%}<p data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
{%- if s.button != blank -%}<a class="ms__btn" href="{{ s.link }}"><span data-setting="button">{{ s.button }}</span>${ARROW}</a>{%- endif -%}</div>
<div class="ms__win">
<div class="ms__band" aria-hidden="true"></div>
<div class="ms__open">${picture("image", "ms__wear", "(min-width: 900px) 29vw, 66vw", { eager: true, alt: "image_alt" })}</div>
<div class="ms__fix" aria-hidden="true"></div>
<div class="ms__leaf" aria-hidden="true"></div>
<div class="ms__sill" aria-hidden="true"></div>
</div>
</section>`,
    css: `${BASE_CSS}${ROOM("ms")}
.ms { --t: 46px; --open: 62vw; --tall: 104vw; overflow: hidden; background: linear-gradient(180deg, ${mix(SHADE, 78, PAPER)}, ${SHADE}); color: ${INK}; }
.ms__say { position: relative; z-index: 1; padding: 26px ${PAD} 30px; }
.ms h1 { color: ${WOOD}; ${HEAD} font-size: clamp(43px, 12.4vw, 62px); line-height: 1.42; text-wrap: balance; overflow-wrap: break-word; }
.ms[dir="ltr"] h1 { font-size: clamp(50px, 14.4vw, 74px); line-height: 0.98; }
.ms.ms--l h1 { font-size: clamp(32px, 8.6vw, 46px); }
.ms__say p { max-inline-size: 26em; margin-block-start: 10px; font-size: 18px; }
.ms__btn { margin-block-start: 18px; }
${PLATE_CSS("ms__btn")}
${ARROW_CSS}
.ms__sun { position: absolute; z-index: 0; inset-block: -40px auto; inset-inline: -8% -8%; block-size: 470px; mask-image: linear-gradient(#000 72%, transparent); display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px 14px; transform: skewY(calc(var(--flip) * -13deg)); pointer-events: none; }
.ms__sun i { position: relative; overflow: hidden; background: linear-gradient(200deg, ${mix(LIGHT, 34, "#fffaf2")}, #fffaf2); }
.ms__sun i::before { --sh: ${mix(WOOD, 80, "#8a6a50")}; content: ""; position: absolute; inset: 0; ${CAST} opacity: 0.17; filter: blur(1.4px); }
.ms__win { position: relative; isolation: isolate; display: grid; grid-template: clamp(46px, 5.4vw, 92px) var(--tall) auto / 19vw var(--open) minmax(0, 1fr); }
.ms__win::before { content: ""; position: absolute; z-index: -1; inset-block: 0; inset-inline: 19vw 0; background: linear-gradient(190deg, #fffaf0 30%, ${mix(LIGHT, 72, "#fff")}); }
.ms__band { --t: clamp(23px, 2.2vw, 36px); grid-area: 1 / 1 / 2 / -1; margin-inline-start: 19vw; border: solid; border-width: 11px 0 9px 9px; border-inline-width: 9px 0; border-color: var(--w); border-block-start-color: var(--wl); ${BARS} box-shadow: 0 -3px 0 var(--wd), 0 6px 14px -4px rgb(36 21 18 / 0.5); }
.ms__open { position: relative; grid-area: 2 / 2; border-inline: 9px solid var(--w); box-shadow: inset 0 26px 30px -20px rgb(36 21 18 / 0.35); }
.ms__wear { position: absolute; inset: -9px 0 0; inline-size: 100%; block-size: calc(100% + 4px); object-fit: contain; object-position: 50% 0; filter: drop-shadow(calc(var(--flip) * -14px) 16px 14px rgb(85 48 43 / 0.36)); }
.ms__fix { grid-area: 2 / 3; ${NET} }
.ms__leaf { position: absolute; inset-block: clamp(46px, 5.4vw, 92px) 0; inset-inline-end: calc(100% - 19vw - 4px); inline-size: var(--open); block-size: var(--tall); border: 13px solid var(--w); border-block-start-color: var(--wl); border-inline-start-color: var(--wl); outline: 2px solid var(--wd); outline-offset: -13px; ${NET} background-clip: padding-box; transform: perspective(1500px) rotateY(calc(var(--flip) * 71deg)); }
.ms[dir="ltr"] .ms__leaf { transform-origin: 100% 45%; }
.ms[dir="rtl"] .ms__leaf { transform-origin: 0 45%; }
.ms__sill { position: relative; z-index: 1; grid-area: 3 / 1 / 4 / -1; block-size: clamp(20px, 2.4vw, 40px); margin-inline-start: 15vw; border-start-start-radius: 4px; background: linear-gradient(180deg, var(--wl), var(--w) 22% 58%, var(--wd) 62%, var(--w) 68%, var(--wd)); }
.ms--shut .ms__open { ${NET} border-inline-width: 13px; }
.ms--shut .ms__leaf { display: none; }
@media (min-width: 600px) and (max-width: 899px) { .ms { --open: 46vw; --tall: 76vw; } }
@media (min-width: 900px) {
  .ms { --t: clamp(46px, 4.1vw, 72px); --open: 26vw; --tall: clamp(430px, 40vw, 720px); display: grid; grid-template-columns: minmax(0, 1fr) 46vw; }
  .ms__win { grid-area: 1 / 2; grid-template-columns: var(--open) minmax(0, 1fr); }
  .ms__win::before, .ms__band { inset-inline-start: 0; margin-inline-start: 0; }
  .ms__open { grid-area: 2 / 1; }
  .ms__fix { grid-area: 2 / 2; }
  .ms__leaf { inset-inline-end: calc(100% - 5px); border-width: 19px; outline-offset: -19px; transform: perspective(2100px) rotateY(calc(var(--flip) * 62deg)); }
  .ms__sill { margin-inline-start: -2.4vw; }
  .ms__say { grid-area: 1 / 1; align-self: center; padding: 40px 0; padding-inline: max(${PAD}, calc((100vw - var(--sf-max-width)) / 2 + ${PAD})) 13vw; }
  .ms h1 { font-size: clamp(50px, 5.7vw, 104px); line-height: 1.45; }
  .ms[dir="ltr"] h1 { font-size: clamp(60px, 7vw, 128px); line-height: 0.96; }
  .ms.ms--l h1 { font-size: clamp(38px, 3.9vw, 68px); }
  .ms__say p { max-inline-size: 21em; margin-block-start: clamp(14px, 1.7vw, 28px); font-size: clamp(19px, 1.5vw, 24px); }
  .ms__btn { margin-block-start: clamp(20px, 2.2vw, 38px); min-block-size: 56px; padding-inline: 30px; font-size: 19px; }
  .ms__sun { inset-block: 9% auto; inset-inline: -4% 44%; block-size: 86%; mask-image: none; gap: clamp(16px, 1.8vw, 30px); }
}
@media (min-width: 1600px) {
  .ms { grid-template-columns: minmax(0, 1fr) 39vw; }
  .ms__say { padding-inline-end: 16vw; }
  .ms h1 { font-size: 90px; }
  .ms[dir="ltr"] h1 { font-size: 106px; }
}`,
    schema: {
      name: bi("نافذة مفتوحة على صورة", "Open window on a photo"),
      settings: [HEADING, LINE, T("button", "نص الزر", "Button text"), linkSetting(), photoSetting("image", "الصورة (بخلفية شفافة)", "Image (transparent background)"), ALT],
    },
  };
}

// ── The shades ──────────────────────────────────────────────────────────────

/**
 * The signature: every product hangs from the rod as cloth cut from its own
 * photo; the one pointed at, focused or swiped to is drawn aside. The swipe is
 * a scroll timeline of the rail with a range per item: Chrome mirrors
 * `view-timeline` in right-to-left rails. Where there is none (iPhones, reduced
 * motion, tablets) every cloth stays drawn aside, so nothing is ever hidden.
 */
export function shades(): KitSection {
  /** The open shade (or a part of it): the one pointed at or focused, else the first. */
  const OPEN = (part = "") =>
    [".sh__item:hover", ".sh__item:focus-within", ".sh__list:not(:hover):not(:focus-within) .sh__item:first-child"].map((item) => item + (part && ` .${part}`)).join(", ");
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}{%- if s.items.size > 0 -%}
<section class="sh" dir="{{ shop.dir }}">
<div class="sh__cast" aria-hidden="true"></div>
<div class="sh__head">${H2}${allLink("sh__all")}</div>
<div class="sh__rack"><ul class="sh__list" style="--n: {{ s.items.size | at_most: 12 | minus: 1 | at_least: 1 }}" data-sf-rail>{%- for p in s.items limit: 12 -%}<li class="sh__item" style="--i: {{ forloop.index0 }}">
<div class="sh__pane"><div class="sh__pic">${photo("(min-width: 900px) 27vw, 62vw")}</div><a class="sh__name" href="{{ p.url }}">{{ p.title }}</a>${cost("sh__cost")}${buy("sh__add")}</div>
<span class="sh__cloth" aria-hidden="true">{%- if p.featured_image -%}<img src="{{ p.featured_image | image_url }}" alt="" loading="lazy" decoding="async" sizes="(min-width: 900px) 700px, 480px">{%- endif -%}</span>
</li>{%- endfor -%}</ul></div>
</section>{%- endif -%}`,
    css: `${BASE_CSS}${ROOM("sh")}
.sh { --open: min(78vw, 330px); --gather: 74px; --tall: 500px; overflow: hidden; padding-block: clamp(48px, 6.4vw, 116px) clamp(40px, 5.6vw, 100px); background: ${PAPER}; color: ${INK}; }
.sh__cast { --t: clamp(54px, 5.6vw, 96px); --sh: ${SHADE}; position: absolute; z-index: -1; inset-block: -10% 0; inset-inline: 38% -10%; ${CAST} opacity: 0.6; filter: blur(2px); transform: skewY(calc(var(--flip) * -13deg)); mask-image: radial-gradient(ellipse 60% 62% at 50% 30%, #000 20%, transparent); }
.sh__head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 4px 32px; padding-inline: ${GUTTER}; }
${H2_CSS("sh")}
${ALL_CSS("sh__all")}
.sh__rack { position: relative; margin-block-start: clamp(18px, 2.6vw, 44px); }
.sh__rack::before { content: ""; position: absolute; inset-inline: 0; inset-block-start: 9px; block-size: 15px; background: linear-gradient(180deg, var(--wl), var(--w) 40%, var(--wd)); box-shadow: 0 9px 10px -5px rgb(36 21 18 / 0.35); }
.sh__list { ${RAIL} position: relative; gap: 12px; margin: 0; padding: 0 calc(50vw - var(--open) / 2) 22px; list-style: none; }
.sh__list::-webkit-scrollbar { display: none; }
.sh__item { position: relative; flex: none; overflow: hidden; inline-size: var(--open); block-size: var(--tall); scroll-snap-align: center; }
.sh__pane { position: absolute; inset-block: 24px 14px; inset-inline-start: 0; display: flex; flex-direction: column; align-items: flex-start; gap: 3px; inline-size: calc(var(--open) - var(--gather)); padding: 12px 16px 16px; background: #fff; }
.sh__pic { flex: 1; align-self: stretch; min-block-size: 0; margin-block-end: 10px; }
.sh__pic img { inline-size: 100%; block-size: 100%; object-fit: contain; }
${NAME_CSS("sh__name")}
.sh__name { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 3; }
${COST_CSS("sh__cost")}
${PLATE_CSS("sh__add")}
.sh__add { align-self: stretch; margin-block-start: 10px; padding-inline: 10px; }
.sh__name::after { content: ""; position: absolute; inset: 0; }
.sh__add { position: relative; z-index: 1; }
.sh__name:focus-visible { outline: none; }
.sh__name:focus-visible::after { outline: 3px solid ${INK}; outline-offset: -4px; }
.sh__cloth { position: absolute; inset-block: 0; inset-inline: calc(100% - var(--gather)) 0; z-index: 2; overflow: hidden; isolation: isolate; background: ${SHADE}; pointer-events: none; mask: linear-gradient(#000 0 0) 0 0 / 100% calc(100% - 9px) no-repeat, radial-gradient(ellipse 52% 9px at 50% 0, #000 96%, transparent) 0 100% / 37px 9px repeat-x; }
.sh__cloth img { position: absolute; inset: 0; inline-size: 100%; block-size: 100%; object-fit: cover; scale: 2.1; }
.sh__cloth::before, .sh__cloth::after { content: ""; position: absolute; z-index: 1; inset: 0; }
.sh__cloth::before { background: linear-gradient(180deg, rgb(20 8 4 / 0.4), transparent 9px, rgb(20 8 4 / 0.36) 24px, transparent 64px), linear-gradient(90deg, rgb(20 8 4 / 0.34), transparent 11px calc(100% - 11px), rgb(20 8 4 / 0.34)), repeating-linear-gradient(90deg, transparent 0 21px, rgb(20 8 4 / 0.2) 43px, transparent 52px 83px), repeating-linear-gradient(90deg, rgb(20 8 4 / 0.4) 0, rgb(20 8 4 / 0.08) 8px, transparent 17px 22px, rgb(20 8 4 / 0.2) 31px, rgb(20 8 4 / 0.4) 37px); }
.sh__cloth::after { background: linear-gradient(180deg, transparent, rgb(255 255 255 / 0.55) 9px, transparent 20px), repeating-linear-gradient(90deg, transparent 0 58px, rgb(255 255 255 / 0.3) 74px, transparent 88px 97px), repeating-linear-gradient(90deg, transparent 0 7px, rgb(255 255 255 / 0.5) 15px, transparent 24px 37px); mix-blend-mode: soft-light; }
@media (max-width: 699px) and (prefers-reduced-motion: no-preference) {
  @supports (animation-timeline: --shade) and (not (-webkit-touch-callout: none)) {
    .sh__list { scroll-timeline: --shade inline; }
    .sh__cloth { pointer-events: auto; animation: sh-draw linear both; animation-timeline: --shade; animation-range: calc(100% * (var(--i) - 1) / var(--n)) calc(100% * (var(--i) + 1) / var(--n)); }
  }
}
@keyframes sh-draw { 0%, 12% { inset-inline-start: 0; } 40%, 60% { inset-inline-start: calc(100% - var(--gather)); } 88%, 100% { inset-inline-start: 0; } }
@media (min-width: 700px) { .sh { --open: 330px; } .sh__list { padding-inline: ${GUTTER}; scroll-padding-inline: ${GUTTER}; } .sh__item { scroll-snap-align: start; } .sh__item:first-child { margin-inline-start: auto; } .sh__item:last-child { margin-inline-end: auto; } }
@media (min-width: 900px) and (hover: hover) {
  .sh { --open: clamp(320px, 33vw, 520px); --gather: clamp(74px, 7vw, 111px); --tall: clamp(500px, 40vw, 640px); }
  .sh__rack { margin-inline: ${GUTTER}; }
  .sh__rack::before { inset-inline: -26px; border-radius: 8px; }
  .sh__list { justify-content: center; gap: 0; overflow: visible; padding: 0; }
  .sh__item, .sh__item:first-child, .sh__item:last-child { flex: 1 1 0; inline-size: auto; min-inline-size: 0; max-inline-size: 180px; margin-inline: 0; transition: flex 0.6s cubic-bezier(0.3, 0.7, 0.2, 1), max-inline-size 0.6s cubic-bezier(0.3, 0.7, 0.2, 1); }
  .sh__pane { opacity: 0; transition: opacity 0.35s ease; }
  .sh__cloth { inset-inline: 3px; transition: inset-inline-start 0.6s cubic-bezier(0.3, 0.7, 0.2, 1); }
  .sh__item:nth-child(3n + 2) .sh__cloth { inset-block-end: 16px; }
  .sh__item:nth-child(4n + 3) .sh__cloth { inset-block-end: 7px; }
  ${OPEN()} { flex: 0 0 var(--open); max-inline-size: var(--open); }
  ${OPEN("sh__cloth")} { inset-inline-start: calc(100% - var(--gather)); }
  ${OPEN("sh__pane")} { opacity: 1; }
}
@media (prefers-reduced-motion: reduce) { .sh .sh__item, .sh .sh__pane, .sh .sh__cloth { transition: none; } }`,
    schema: {
      name: bi("منتجات معلّقة كالقماش", "Hanging shades"),
      settings: [HEADING, productsSetting(8, { category: 3 }), ALL, linkSetting(), ...BUY_SETTINGS],
    },
  };
}

// ── The arcade ──────────────────────────────────────────────────────────────

/** Categories in one wooden arcade: a keel arch each, lattice between the arches, the name on the rail under it. */
export function arcade(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}{%- if s.categories.size > 0 -%}
<section class="ar" dir="{{ shop.dir }}">
{%- if s.heading != blank -%}<div class="ar__head">${H2}</div>{%- endif -%}
<ul class="ar__list" data-sf-rail>{%- for c in s.categories -%}<li class="ar__item"${MO.item}><a class="ar__link" href="{{ c.url }}">
<span class="ar__bay" aria-hidden="true"><span class="ar__arch"><span class="ar__view">{%- if c.image -%}<img src="{{ c.image | image_url }}" alt="" loading="lazy" decoding="async" sizes="(min-width: 900px) 20vw, 46vw">{%- endif -%}</span></span></span>
<b class="ar__name">{{ c.title }}</b></a></li>{%- endfor -%}</ul>
</section>{%- endif -%}`,
    css: `${BASE_CSS}${ROOM("ar")}
.ar { --t: clamp(22px, 2vw, 34px); overflow: hidden; background: ${WOOD}; color: ${ON_WOOD}; }
.ar__head { padding: clamp(44px, 5.4vw, 96px) ${GUTTER} clamp(16px, 2.2vw, 40px); }
${H2_CSS("ar", ON_WOOD)}
.ar__list { ${RAIL} margin: 0; padding: 0; list-style: none; border-block: 12px solid var(--w); border-block-start-color: var(--wl); box-shadow: 0 -2px 0 var(--wd); }
.ar__list::-webkit-scrollbar { display: none; }
.ar__item { flex: 1 0 44vw; max-inline-size: 420px; scroll-snap-align: start; }
.ar__item:first-child { margin-inline-start: auto; }
.ar__item:last-child { margin-inline-end: auto; }
.ar__link { display: flex; flex-direction: column; block-size: 100%; color: inherit; text-decoration: none; }
.ar__bay { display: block; padding: 10px 9px 0; ${NET} background-color: ${mix(LIGHT, 82, WOOD)}; border-inline: 5px solid var(--w); border-inline-start-color: var(--wl); }
.ar__arch { display: block; aspect-ratio: 100 / 160; padding: 9px 9px 0; clip-path: ${KEEL(38)}; background: linear-gradient(180deg, var(--wl), var(--w)); }
.ar__view { position: relative; display: block; block-size: 100%; clip-path: ${KEEL(38)}; background: ${LIT}; isolation: isolate; }
.ar__view img { position: absolute; inset: 17% 0 0; inline-size: 100%; block-size: 83%; object-fit: cover; mask-image: linear-gradient(transparent, #000 14%); ${CUTOUT} transition: scale 0.5s ease; transform-origin: 50% 90%; }
.ar__link:hover img { scale: 1.06; }
.ar__name { position: relative; flex: 1; display: grid; margin-block-start: -2px; place-items: center; min-block-size: 76px; padding: 12px 12px 16px; border-block-start: 9px solid var(--wl); ${HEAD} font-size: clamp(20px, 1.9vw, 31px); line-height: 1.4; text-align: center; text-wrap: balance; overflow-wrap: anywhere; }
.ar[dir="ltr"] .ar__name { font-size: clamp(23px, 2.1vw, 34px); line-height: 1.15; }
.ar__link:hover .ar__name { background: ${mix(WOOD, 82, "#000")}; }
.ar__link:focus-visible { outline-color: ${LIGHT}; outline-offset: -6px; }
@media (min-width: 700px) { .ar__item { flex-basis: 22vw; } }
@media (min-width: 1000px) { .ar__item { flex-basis: 16vw; } }`,
    schema: { name: bi("أقسام في أقواس خشبية", "Categories in wooden arches"), settings: [HEADING, categoriesSetting(6)] },
  };
}

// ── The sunlit wall ─────────────────────────────────────────────────────────

/** A few pieces on white plates hung on the wall of a wide photo. In Arabic the photo is mirrored, so its free side stays under the words. */
export function sunlitWall(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}{%- if s.items.size > 0 -%}
<section class="sw{% if s.image == blank %} sw--bare{% endif %}{% if s.mirror %} sw--mirror{% endif %}" dir="{{ shop.dir }}">
{%- if s.image -%}<div class="sw__scene">${picture("image", "sw__photo", "100vw", { alt: "image_alt" })}</div>{%- endif -%}
<div class="sw__in">${H2}
<ul class="sw__list" data-sf-rail>{%- for p in s.items limit: 12 -%}<li class="sw__item"${MO.item}><div class="sw__pic">${photo("(min-width: 900px) 20vw, 44vw")}</div><div class="sw__row"><div class="sw__txt"><a class="sw__name" href="{{ p.url }}">{{ p.title }}</a>${cost("sw__cost")}</div>${KNOB("sw__add")}</div></li>{%- endfor -%}</ul>
${allLink("sw__all")}</div>
</section>{%- endif -%}`,
    css: `${BASE_CSS}${ROOM("sw")}
.sw { overflow: hidden; background: ${mix(SHADE, 80, LIGHT)}; color: ${INK}; }
.sw__photo { inline-size: 100%; block-size: 100%; object-fit: cover; object-position: 78% 50%; }
.sw--mirror[dir="rtl"] .sw__photo { transform: scaleX(-1); }
.sw__scene { aspect-ratio: 10 / 8; }
.sw__in { padding: 26px 0 26px; }
.sw h2, .sw__all { margin-inline: ${PAD}; }
${H2_CSS("sw", INK)}
.sw h2, .sw[dir="ltr"] h2 { font-size: clamp(33px, 3.7vw, 60px); }
.sw__list { ${RAIL} gap: 14px; margin: 0; padding: 16px ${PAD} 34px; scroll-padding-inline: ${PAD}; list-style: none; }
.sw__list::-webkit-scrollbar { display: none; }
.sw__item { flex: none; inline-size: 43vw; max-inline-size: 300px; display: flex; flex-direction: column; background: #fff; box-shadow: 0 2px 3px rgb(36 21 18 / 0.16), 0 20px 26px -16px rgb(36 21 18 / 0.5); scroll-snap-align: start; }
.sw__pic { aspect-ratio: 1; padding: 10px; overflow: hidden; }
.sw__pic img { inline-size: 100%; block-size: 100%; object-fit: contain; transition: scale 0.5s ease; }
.sw__item:hover .sw__pic img { scale: 1.05; }
.sw__row { flex: 1; display: grid; grid-template: 1fr auto / minmax(0, 1fr) auto; align-items: center; gap: 4px 8px; padding: 4px 14px 14px; }
.sw__txt { display: contents; }
${NAME_CSS("sw__name", "18px")}
${COST_CSS("sw__cost")}
${KNOB_CSS("sw__add")}
.sw__name { grid-column: 1 / -1; align-self: start; }
${WHOLE_CSS("sw__item", "sw__name", "sw__add")}
${ALL_CSS("sw__all")}
@media (min-width: 900px) {
  .sw { display: grid; grid-template-columns: minmax(0, 1fr); min-block-size: clamp(560px, 56.2vw, 1000px); }
  .sw__scene { position: absolute; z-index: -1; inset: 0; aspect-ratio: auto; }
  .sw__scene::after { content: ""; position: absolute; inset: 0; background: linear-gradient(calc(var(--flip) * 90deg), ${mix(LIGHT, 62, "transparent")}, transparent 52%); }
  .sw__photo { object-position: 50% 60%; }
  .sw__in { align-self: center; padding: 48px 0; }
  .sw h2 { inline-size: min(44vw, 780px); margin-inline: ${GUTTER} 0; }
  .sw__all { margin-inline: ${GUTTER} 0; }
  .sw__list { gap: clamp(16px, 1.7vw, 28px); align-items: flex-start; padding: 26px ${GUTTER} 34px; }
  .sw__item { inline-size: clamp(210px, 19vw, 320px); max-inline-size: none; }
  .sw__item:nth-child(even) { margin-block-start: clamp(20px, 3vw, 52px); }
  .sw__row { padding: 6px 18px 16px; }
}`,
    schema: {
      name: bi("منتجات على صورة واسعة", "Products on a wide photo"),
      settings: [
        HEADING, productsSetting(2, { category: 5 }), photoSetting("image", "الصورة", "Image"), ALT,
        { id: "mirror", type: "checkbox", label: bi("اعكس الصورة في النسخة العربية", "Mirror the photo in the Arabic store"), default: true },
        ALL, linkSetting(), ...BUY_SETTINGS,
      ],
    },
  };
}

// ── The lifted blinds ───────────────────────────────────────────────────────

/** Products in tall white niches, each under a lattice blind lifted to a height of its own; pointing at one lifts it higher. */
export function liftedBlinds(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}{%- if s.items.size > 0 -%}
<section class="lb" dir="{{ shop.dir }}">
<div class="lb__head">${H2}${allLink("lb__all")}</div>
<ul class="lb__list">{%- for p in s.items -%}<li class="lb__item"${MO.item}><div class="lb__niche"><div class="lb__pic">${photo("(min-width: 1000px) 22vw, (min-width: 700px) 30vw, 45vw")}</div><span class="lb__blind" aria-hidden="true"></span></div><div class="lb__row"><div class="lb__txt"><a class="lb__name" href="{{ p.url }}">{{ p.title }}</a>${cost("lb__cost")}</div>${KNOB("lb__add")}</div></li>{%- endfor -%}</ul>
</section>{%- endif -%}`,
    css: `${BASE_CSS}${ROOM("lb")}
.lb { --t: clamp(18px, 1.75vw, 28px); padding: clamp(52px, 6.6vw, 120px) ${GUTTER} clamp(48px, 6vw, 108px); background: ${PAPER}; color: ${INK}; }
.lb__head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 4px 32px; margin-block-end: clamp(20px, 2.8vw, 48px); }
${H2_CSS("lb")}
${ALL_CSS("lb__all")}
.lb__list { --gap: clamp(12px, 2vw, 34px); --n: 2; display: flex; flex-wrap: wrap; justify-content: center; gap: clamp(28px, 3.4vw, 60px) var(--gap); margin: 0; padding: 0; list-style: none; }
.lb__item { --lift: 15%; display: flex; flex-direction: column; inline-size: calc((100% - var(--gap) * (var(--n) - 1)) / var(--n) - 0.1px); }
.lb__item:nth-child(8n + 2) { --lift: 30%; }
.lb__item:nth-child(8n + 3) { --lift: 22%; }
.lb__item:nth-child(8n + 4) { --lift: 11%; }
.lb__item:nth-child(8n + 5) { --lift: 27%; }
.lb__item:nth-child(8n + 6) { --lift: 13%; }
.lb__item:nth-child(8n + 7) { --lift: 31%; }
.lb__item:nth-child(8n) { --lift: 20%; }
.lb__niche { position: relative; overflow: hidden; aspect-ratio: 100 / 142; border: 1px solid ${mix(WOOD, 26, PAPER)}; border-block: 7px solid var(--w); border-block-end-width: 10px; background: #fff; }
.lb__pic { position: absolute; inset: var(--lift) 0 0; }
.lb__pic img { inline-size: 100%; block-size: 100%; padding-block: 5% 1%; object-fit: cover; }
.lb__blind { position: absolute; inset-block-start: 0; inset-inline: 0; block-size: var(--lift); ${NET} background-color: ${mix(LIGHT, 40, "#fff")}; border-block-end: 8px solid var(--w); box-shadow: 0 1px 0 var(--wd), 0 12px 14px -7px rgb(36 21 18 / 0.42); transition: translate 0.55s cubic-bezier(0.3, 0.7, 0.2, 1); }
.lb__blind::after { content: ""; position: absolute; inset-block-start: 100%; inset-inline-end: 13%; inline-size: 13px; block-size: 52px; background: radial-gradient(circle 6.5px, var(--wl), var(--w) 45%, var(--wd) 90%, transparent) 50% 100% / 13px 13px no-repeat, linear-gradient(var(--w) 0 0) 50% 0 / 1.5px 42px no-repeat; }
.lb__item:hover .lb__blind, .lb__item:focus-within .lb__blind { translate: 0 calc(-100% + 34px); }
.lb__row { flex: 1; display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; padding-block-start: 14px; }
.lb__txt { display: flex; flex-direction: column; gap: 3px; min-inline-size: 0; }
${NAME_CSS("lb__name", "clamp(17px, 1.4vw, 21px)")}
${COST_CSS("lb__cost", "clamp(19px, 1.5vw, 23px)")}
${KNOB_CSS("lb__add")}
${WHOLE_CSS("lb__item", "lb__name", "lb__add")}
@media (min-width: 700px) { .lb__list { --n: 3; } }
@media (min-width: 1000px) { .lb__list { --n: 4; } }
@media (prefers-reduced-motion: reduce) { .lb .lb__blind { transition: none; } }`,
    schema: { name: bi("منتجات خلف ستائر خشبية", "Products under lifted blinds"), settings: [HEADING, productsSetting(8), ALL, linkSetting(), ...BUY_SETTINGS] },
  };
}

// ── The panes of light ──────────────────────────────────────────────────────

/** One outfit: the window's light falls slanted on a dark wall, and each of its panes holds a piece. The first is the largest. */
export function panesOfLight(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}{%- assign n = s.items.size | at_most: 5 -%}{%- if n > 0 -%}
<section class="pl" dir="{{ shop.dir }}"><div class="pl__in">
<div class="pl__say">${H2}{%- if s.line != blank -%}<p data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}${allLink("pl__all")}</div>
<ul class="pl__panes pl__panes--{{ n }}">{%- for p in s.items limit: 5 -%}<li class="pl__item"><div class="pl__pic">${photo("(min-width: 900px) 34vw, 86vw")}</div><div class="pl__txt"><a class="pl__name" href="{{ p.url }}">{{ p.title }}</a>${cost("pl__cost")}${buy("pl__add")}</div></li>{%- endfor -%}</ul>
</div></section>{%- endif -%}`,
    css: `${BASE_CSS}${ROOM("pl")}
.pl { --lean: calc(var(--flip) * -3deg); overflow: hidden; background: radial-gradient(ellipse 60% 70% at 62% 50%, ${mix(WOOD, 88, LIGHT)}, ${mix(WOOD, 64, "#0d0504")}); color: ${ON_WOOD}; }
.pl[dir="rtl"] { background: radial-gradient(ellipse 60% 70% at 38% 50%, ${mix(WOOD, 88, LIGHT)}, ${mix(WOOD, 64, "#0d0504")}); }
.pl__in { display: grid; gap: 34px; padding: clamp(52px, 7vw, 128px) ${GUTTER}; }
${H2_CSS("pl", ON_WOOD)}
.pl__say p { margin-block-start: clamp(12px, 1.5vw, 24px); font-size: clamp(18px, 1.5vw, 23px); }
${ALL_CSS("pl__all", LIGHT)}
.pl__all { margin-block-start: 10px; }
.pl__panes { display: grid; gap: 12px; margin: 0; padding: 0; list-style: none; transform: skewY(var(--lean)); }
.pl__item { position: relative; display: grid; grid-template-columns: minmax(0, 0.8fr) minmax(0, 1fr); align-items: center; gap: 6px 14px; padding: 12px 16px; background: ${LIT}; color: ${INK}; box-shadow: 0 0 60px -6px ${mix(LIGHT, 44)}; isolation: isolate; overflow: hidden; }
.pl__item:first-child { display: flex; flex-direction: column; align-items: stretch; padding: 24px 20px; }
.pl__item::before { --t: clamp(44px, 4.4vw, 76px); --sh: ${WOOD}; content: ""; position: absolute; z-index: -1; inset: 0; ${CAST} opacity: 0.1; filter: blur(1.5px); mask-image: linear-gradient(calc(var(--flip) * 120deg), #000, transparent 62%); }
.pl__pic, .pl__txt { transform: skewY(calc(var(--lean) * -1)); }
.pl__pic { aspect-ratio: 1; ${CUTOUT} }
.pl__pic img { inline-size: 100%; block-size: 100%; object-fit: contain; }
.pl__item:first-child .pl__pic { flex: 1; }
.pl__txt { display: flex; flex-direction: column; align-items: flex-start; gap: 3px; }
${NAME_CSS("pl__name")}
.pl__item:first-child .pl__name { ${HEAD} font-size: clamp(24px, 2.1vw, 34px); }
${COST_CSS("pl__cost")}
${PLATE_CSS("pl__add")}
.pl__add { min-block-size: 46px; margin-block-start: 9px; padding-inline: 18px; font-size: 16px; }
.pl__name::after { content: ""; position: absolute; inset: 0; }
.pl__add { position: relative; z-index: 1; }
@media (min-width: 640px) {
  .pl__panes { grid-template-columns: minmax(0, 1.12fr) minmax(0, 1fr); }
  .pl__panes--1 { grid-template-columns: minmax(0, 30rem); justify-content: center; }
  .pl__panes--2 .pl__item { display: flex; flex-direction: column; align-items: stretch; padding: 24px 20px; }
  .pl__panes--3 .pl__item:first-child { grid-row: 1 / span 2; }
  .pl__panes--4 .pl__item:first-child { grid-row: 1 / span 3; }
  .pl__panes--5 .pl__item:first-child { grid-row: 1 / span 4; }
}
@media (min-width: 900px) {
  .pl { --lean: calc(var(--flip) * -7deg); }
  .pl__in { grid-template-columns: minmax(0, 0.42fr) minmax(0, 1fr); align-items: center; gap: clamp(28px, 4vw, 80px); padding-block: clamp(120px, 11vw, 200px); }
  .pl__panes { gap: clamp(12px, 1.2vw, 20px); }
  .pl__panes--5 .pl__item:first-child { grid-row: 1 / span 2; }
  .pl__panes--5 { grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr) minmax(0, 1fr); }
  .pl__panes--5 .pl__item { display: flex; flex-direction: column; align-items: stretch; }
}`,
    schema: {
      name: bi("طقم في ضوء النافذة", "An outfit in the light"),
      settings: [HEADING, LINE, { ...productsSetting(4, { source: "featured" }), limit: 5 }, ALL, linkSetting(), ...BUY_SETTINGS],
    },
  };
}

// ── Newsletter, header, footer ──────────────────────────────────────────────

/** The form in a keel arch of paper, in the middle of the hanging cloths. */
export function archNewsletter(): KitSection {
  const base = newsletter();
  return {
    ...base,
    markup: base.markup.replace('sizes="(min-width: 900px) 50vw, 100vw"', 'sizes="100vw"'),
    css: `${base.css}
.nl.nl { background: ${WOOD}; }
.nl.nl--banner .nl__inner { justify-items: center; max-inline-size: none; padding: 0; }
.nl.nl--banner .nl__media { border-radius: 0; }
.nl.nl--banner.nl--has-media .nl__card, .nl.nl--banner .nl__card { position: relative; inline-size: min(90vw, 540px); margin: 40px auto 0; padding: clamp(118px, 34vw, 190px) clamp(30px, 9vw, 64px) 44px; border-radius: 0; isolation: isolate; background: ${PAPER}; clip-path: ${KEEL(37)}; }
.nl.nl--banner .nl__card::before, .nl.nl--banner .nl__card::after { content: ""; position: absolute; z-index: -1; inset: 14px 12px 0; background: ${WOOD}; clip-path: ${KEEL(37)}; }
.nl.nl--banner .nl__card::after { inset: 17px 14px 0; background: ${PAPER}; }
.nl .nl__title { color: ${WOOD}; ${HEAD} font-size: clamp(27px, 2.5vw, 40px); line-height: 1.5; text-wrap: balance; }
.nl[dir="ltr"] .nl__title { font-size: clamp(33px, 3vw, 46px); line-height: 1.1; }
.nl .nl__line { color: ${INK}; font-size: 18px; }
.nl .nl__form input:not([type="checkbox"]) { min-block-size: 46px; background: ${mix("#fff", 60, PAPER)}; }
.nl .nl__form button { min-block-size: 52px; border-radius: var(--sf-radius); background: ${WOOD}; color: ${ON_WOOD}; font-weight: 600; }
@media (max-width: 899px) {
  .nl.nl--banner .nl__media { position: static; inset: auto; inline-size: 100%; aspect-ratio: 16 / 11; }
  .nl.nl--banner .nl__inner { min-block-size: 0; }
  .nl.nl--banner.nl--has-media .nl__card { margin-block-start: -150px; }
}
@media (min-width: 900px) {
  .nl.nl--banner.nl--has-media .nl__inner { min-block-size: clamp(600px, 54vw, 920px); }
  .nl.nl--banner.nl--has-media .nl__media { inset: 0; }
  .nl.nl--banner.nl--has-media .nl__card { align-self: end; justify-self: center; }
}`,
  };
}

/** A turned rail: beads on a moulding, the length of its box. */
const BEADED = (size: string) =>
  `background: radial-gradient(circle at 44% 38%, var(--wh) 0, transparent 22%) 0 50% / ${size} ${size}, radial-gradient(circle, var(--wl) 0, var(--w) 34%, var(--wd) 47%, transparent 50%) 0 50% / ${size} ${size}, linear-gradient(180deg, var(--wl), var(--w) 24% 70%, var(--wd));`;

/** The header: the page's lime wash under a beaded wooden beam. */
export function beamHeader(): KitSection {
  const base = headerBand();
  return {
    ...base,
    markup: markedBrand(
      base.markup
        .replace('class="hb__brand"', 'class="hb__brand{% assign brand = s.logo_text | default: shop.name %}{% if brand.size > 14 %} hb__brand--l{% endif %}{% if brand.size > 24 %} hb__brand--xl{% endif %}"')
        .replace('<div class="hb__edge', '<div class="hb__beam" aria-hidden="true"></div><div class="hb__edge'),
    ),
    css: `${base.css}
.hb { --w: ${WOOD}; --wd: ${mix(WOOD, 46, "#0d0504")}; --wl: ${mix(WOOD, 66, "#ffc792")}; --wh: ${mix(WOOD, 32, "#ffdcb8")}; }
.hb .hb__note { background: ${SHADE}; color: ${INK}; font-size: 15px; }
.hb__beam { block-size: 14px; ${BEADED("14px")} }
.hb .hb__name { color: ${WOOD}; font-size: clamp(25px, 2.7vw, 42px); font-weight: 700; line-height: 1.5; }
.hb--brand .hb__name, .hb--ink .hb__name { color: inherit; }
.hb[dir] .hb__brand--l .hb__name { max-inline-size: 10em; font-size: clamp(18px, 1.8vw, 28px); line-height: 1.4; text-align: center; text-wrap: balance; overflow-wrap: break-word; }
.hb[dir] .hb__brand--xl .hb__name { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 3; max-inline-size: 15em; font-size: clamp(14px, 1.35vw, 20px); line-height: 1.35; }
.hb .hb__link { border-radius: 0; font-weight: 600; }
.hb .hb__link:hover { background: none; box-shadow: inset 0 -3px 0 currentColor; }
.hb .hb__cart { background: ${WOOD}; color: ${ON_WOOD}; }
.hb--brand .hb__cart, .hb--ink .hb__cart { background: ${LIGHT}; color: ${INK}; }
@media (min-width: 960px) { .hb .hb__bar { min-block-size: 92px; } }
@media (min-width: 960px) and (max-width: 1240px) { .hb .hb__link { min-inline-size: 44px; justify-content: center; padding-inline: 8px; } }`,
  };
}

/** The footer: evening. The window is lit from inside, a band of lattice over the dark. */
export function friezeFooter(): KitSection {
  const base = footerBand();
  return {
    ...base,
    markup: base.markup
      .replace(/(<footer class="fb[^>]*>)/, '$1<div class="fb__frieze" aria-hidden="true"></div>')
      .replace('class="fb__big"', 'class="fb__big{% assign big = s.logo_text | default: shop.name %}{% if big.size > 22 %} fb__big--wrap{% endif %}" style="--n: {{ big.size | at_least: 5 }}"'),
    css: `${base.css}
.fb { --w: ${WOOD}; --wd: ${mix(WOOD, 46, "#0d0504")}; --wl: ${mix(WOOD, 66, "#ffc792")}; --wh: ${mix(WOOD, 32, "#ffdcb8")}; }
.fb__frieze { --t: clamp(30px, 3.2vw, 54px); block-size: calc(var(--t) * 2.5 + 20px); border-block: 10px solid var(--w); border-block-start-color: var(--wl); ${NET} background-color: ${mix(LIGHT, 86, "#fff")}; }
.fb .fb__name { font-size: clamp(32px, 2.8vw, 46px); font-weight: 700; line-height: 1.5; }
.fb .fb__h { color: ${LIGHT}; }
.fb--paper .fb__h, .fb--shelf .fb__h { color: ${WOOD}; }
.fb .fb__about { font-size: 18px; }
.fb .fb__big { margin-block: clamp(14px, 2.4vw, 40px) 0; color: ${mix("#fff", 11, "var(--fb-bg)")}; font-weight: 700; font-size: min(calc(min(100vw - 40px, 92vw, 1312px) / var(--n) / 0.62), 200px); line-height: 1.36; }
.fb .fb__big.fb__big--wrap { font-size: clamp(34px, 6vw, 96px); white-space: normal; text-wrap: balance; }
.fb--paper .fb__big, .fb--shelf .fb__big { color: ${mix(WOOD, 14, "var(--fb-bg)")}; }
@media (max-width: 699px) { .fb .fb__big.fb__big--wrap { display: none; } }`,
  };
}
