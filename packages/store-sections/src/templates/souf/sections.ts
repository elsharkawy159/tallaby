/**
 * Souf's own sections: a granny-square blanket. A crochet giraffe sits on its
 * shell-stitch edge and the strand of its ball runs under the heading; the
 * blanket (signature) is a patchwork in three sizes without a hole for one to
 * twelve products, each photo framed by its own rounds of stitches; categories
 * are sunburst squares sewn into a scarf; bags and clothes hang on wooden pegs
 * over a painted wall; yarn and tools are the list on a basket's label;
 * embroidery is linen cloth stretched in hoops; the form stands beside the
 * seller's photo. Every stitch is drawn here, in SVG or CSS. Every list is the
 * store's own; an empty one draws nothing. Product photos keep a white or
 * near-white ground. Logical CSS, no script. No React here.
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
const GREEN = "var(--sf-brand)";
const ON_GREEN = "var(--sf-brand-ink)";
const SUN = "var(--sf-sun)";
const WOOL = "var(--sf-shelf)";
const MUTED = "var(--sf-muted)";
const HEAD = "font-family: var(--sf-font-heading); font-weight: 800;";
const MUSTARD = "#f0b43c";
const TEAL = "#2f8f8a";
const CREAM = "#f8edd8";
const MOSS = "#98a03a";

// ── Stitches ────────────────────────────────────────────────────────────────

/** One stitch: where its foot stands and how far it reaches. Drawn as a round-ended stroke. */
type Stitch = readonly [x: number, y: number, dx: number, dy: number];
const cos = (deg: number) => Math.cos((deg * Math.PI) / 180);
const sin = (deg: number) => Math.sin((deg * Math.PI) / 180);

/** Three fat stitches fanned out of one foot, towards `angle`. The middle one lies on top. */
const cluster = (x: number, y: number, angle: number, spread = 18, length = 13, foot = 4.8): Stitch[] =>
  [-1, 1, 0].map((side) => {
    const reach = length * (side ? 0.94 : 1.08);
    return [x - sin(angle) * side * foot, y + cos(angle) * side * foot, cos(angle + side * spread) * reach, sin(angle + side * spread) * reach];
  });

/** Stitches as one path of short relative moves, in whole units. */
const strokes = (stitches: readonly Stitch[]): string => {
  let [px, py] = [0, 0];
  const parts = stitches.map(([x, y, dx, dy], i) => {
    const [sx, sy, ex, ey] = [x, y, dx, dy].map(Math.round) as [number, number, number, number];
    const part = i ? `m${sx - px} ${sy - py} ${ex} ${ey}` : `M${sx} ${sy}l${ex} ${ey}`;
    [px, py] = [sx + ex, sy + ey];
    return part;
  });
  return parts.join("").replaceAll(" -", "-");
};

/** One round in one yarn: the stitches, then the light and the twist on them. */
const yarn = (cls: string, stitches: readonly Stitch[]): string => {
  const d = strokes(stitches);
  return `<g class="yn ${cls}"><path d="${d}"/><path class="yn__hi" d="${d}"/></g>`;
};
const YARN_CSS = `
.yn { filter: drop-shadow(0 1px 1.2px #120805); }
.yn path { fill: none; stroke: var(--y); stroke-width: 7.9; stroke-linecap: round; }
.yn .yn__hi { stroke: color-mix(in srgb, var(--y) 58%, #fff); stroke-width: 3.1; stroke-dasharray: 1.7 1.3; stroke-linecap: butt; transform: translate(-0.9px, -0.9px); opacity: 0.8; }`;

const STEP = 17;
/** The half side of a granny square's white centre, in its own units (86 to one column of the blanket). */
const centre = (columns: number, rounds: number) => (columns * 86) / 2 - 8 - rounds * STEP + 1;
/** A granny square: a white centre, `rounds` of clusters with gaps, and the dark round it is joined with. */
const granny = (columns: number, rounds: number): string => {
  const size = columns * 86;
  const c = size / 2;
  const inner = centre(columns, rounds);
  const round = (i: number): string => {
    const half = inner + i * STEP;
    const n = Math.round(half / 13);
    const side = (turn: number) => [
      ...Array.from({ length: n }, (_, j) => ((j + 0.5) / n) * 2 - 1).flatMap((at) =>
        cluster(c + cos(turn) * half - sin(turn) * at * (half + 1), c + sin(turn) * half + cos(turn) * at * (half + 1), turn)),
      ...cluster(c + (cos(turn) - sin(turn)) * (half + 1), c + (sin(turn) + cos(turn)) * (half + 1), turn + 45, 32, 14, 3.6),
    ];
    return yarn(`yn--${i + 1}`, [0, 90, 180, 270].flatMap(side));
  };
  const at = c - inner + 1;
  return `<svg viewBox="0 0 ${size} ${size}" aria-hidden="true"><rect class="join" x="4" y="4" width="${size - 8}" height="${size - 8}" rx="7"/>${Array.from({ length: rounds }, (_, i) => round(rounds - 1 - i)).join("")}<rect x="${at}" y="${at}" width="${inner * 2 - 2}" height="${inner * 2 - 2}" rx="7" fill="#fff"/></svg>`;
};
/** How far the photo stands in from the square's side, in percent. */
const inset = (columns: number, rounds: number) => `${(50 - ((centre(columns, rounds) - 3) / (columns * 86)) * 100).toFixed(1)}%`;

/** A sunburst square: rounds of clusters out of a circle, a fan in each corner, then straight sides. */
const sunburst = (): string => {
  const ring = (r: number, n: number, from: number) =>
    Array.from({ length: n }, (_, i) => from + (360 / n) * i).flatMap((a) => cluster(150 + cos(a) * r, 150 + sin(a) * r, a, 15, 13, 4.6));
  const corners = [45, 135, 225, 315].flatMap((a) => [-16, 0, 16].flatMap((off) => cluster(150 + cos(a + off) * 126, 150 + sin(a + off) * 126, a + off * 0.6, 17, off ? 13 : 24, 4.6)));
  const sides = [0, 90, 180, 270].flatMap((turn) => [
    ...Array.from({ length: 9 }, (_, j) => ((j + 0.5) / 9) * 2 - 1).flatMap((at) => cluster(150 + cos(turn) * 125 - sin(turn) * at * 126, 150 + sin(turn) * 125 + cos(turn) * at * 126, turn)),
    ...cluster(150 + (cos(turn) - sin(turn)) * 126, 150 + (sin(turn) + cos(turn)) * 126, turn + 45, 32, 14, 3.6),
  ]);
  return `<svg viewBox="0 0 300 300" aria-hidden="true"><rect class="ground" x="6" y="6" width="288" height="288" rx="12"/>${yarn("yn--3", sides)}${yarn("yn--4", corners)}${yarn("yn--2", ring(104, 22, 8))}${yarn("yn--1", ring(87, 18, 0))}<circle cx="150" cy="150" r="88" fill="#fff"/></svg>`;
};

/** The fringe of a scarf's end: tassels of three strands, pointing along x. */
const fringe = (): string =>
  `<svg viewBox="0 0 72 300" aria-hidden="true">${yarn("yn--5", Array.from({ length: 9 }, (_, i) => 22 + i * 32).flatMap((y, i) => cluster(4, y, i % 2 ? 2 : -2, 7, 54, 5)))}</svg>`;

/**
 * One row of shell stitch, the edge of a crochet blanket: `n` shells of seven
 * fat stitches in the yarn `--y`, the middle ones on top, over a solid foot
 * that reaches behind the next row. `EDGE_CSS` lays rows of 30 out from the
 * middle of their box, every other one half a shell along; a shell of 3.5vw or
 * more keeps them wider than any screen.
 */
const shells = (n: number, style = ""): string => {
  const layer = (leans: readonly number[]): string => {
    const d = strokes(Array.from({ length: n }, (_, i) => i * 64 + 32).flatMap((x) =>
      leans.map((lean): Stitch => [x + sin(lean) * 7, 34 - cos(lean) * 5, sin(lean) * 19.5, -cos(lean) * (lean ? 20.5 : 21.5)])));
    return `<path class="shell__rim" d="${d}"/><path d="${d}"/><path class="yn__hi" d="${d}"/>`;
  };
  return `<svg class="shell" viewBox="0 0 ${n * 64} 38" aria-hidden="true"${style && ` style="${style}"`}><rect class="shell__foot" x="0" y="27" width="${n * 64}" height="40"/>${[[-81, 81], [-54, 54], [-27, 27], [0]].map(layer).join("")}</svg>`;
};
const SHELL_CSS = `
.shell { display: block; overflow: visible; }
.shell__foot { fill: color-mix(in srgb, var(--y) 46%, #1a0d08); }
.shell path { fill: none; stroke: var(--y); stroke-width: 9.4; stroke-linecap: round; }
.shell .shell__rim { stroke: color-mix(in srgb, var(--y) 48%, #1a0d08); stroke-width: 12; }
.shell .yn__hi { stroke: color-mix(in srgb, var(--y) 58%, #fff); stroke-width: 3.6; stroke-dasharray: 1.8 1.4; stroke-linecap: butt; transform: translate(-1px, -0.8px); opacity: 0.75; }`;
const EDGE_CSS = (cls: string, size: string) => `${SHELL_CSS}
.${cls} { --w: ${size}; overflow: hidden; pointer-events: none; }
.${cls} .shell { inline-size: calc(var(--w) * 30); max-inline-size: none; margin-inline: calc(50% - var(--w) * 15); }
.${cls} .shell + .shell { margin-block-start: calc(var(--w) * -0.17); }
.${cls} .shell:nth-child(even) { margin-inline: calc(50% - var(--w) * 14.5) calc(50% - var(--w) * 15.5); }`;
/** Dark crochet: the ground of the blanket. */
const DARK_WOOL = `background-color: ${INK}; background-image: radial-gradient(ellipse 3px 7px at 30% 50%, rgb(255 255 255 / 0.055), transparent), radial-gradient(ellipse 3px 7px at 70% 50%, rgb(255 255 255 / 0.055), transparent); background-size: 18px 17px;`;

// ── Words, prices and buttons ───────────────────────────────────────────────

const HEADING = T("heading", "العنوان", "Heading");
const LINE = T("line", "سطر الوصف", "Line");
const ALL = T("button", "نص رابط عرض الكل", "View-all text");
const ALT = T("image_alt", "وصف الصورة", "Image description");
const colour = (id: string, ar: string, en: string, value: string) => ({ id, type: "color", label: bi(ar, en), default: value });

const cost = (cls: string) =>
  `{%- assign n = p.price | money_without_currency -%}<span class="${cls}"><b>{{ n }}</b> <small>{{ p.price | money | remove: n | strip }}</small>{%- if p.on_sale -%} <s>{{ p.compare_at_price | money_without_currency }}</s>{%- endif -%}</span>`;
const COST_CSS = (cls: string, size = "22px") => `
.${cls} { display: inline-flex; flex-wrap: wrap; align-items: baseline; gap: 0 5px; line-height: 1.3; }
.${cls} b { ${HEAD} font-size: ${size}; }
.${cls} small, .${cls} s { font-size: 15px; }
.${cls} s { opacity: 0.82; }`;
const NAME_CSS = (cls: string, size = "18px") => `
.${cls} { font-size: ${size}; font-weight: 700; line-height: 1.45; text-decoration: none; overflow-wrap: anywhere; }
.${cls}:hover { text-decoration: underline; text-decoration-thickness: 2px; }`;
/** One link a product: its name, stretched over the whole card; the add button lies on top of it. */
const WHOLE_CSS = (card: string, name: string, add: string) => `
.${card} { position: relative; }
.${name}::after { content: ""; position: absolute; inset: 0; }
.${name}:focus-visible { outline: none; }
.${name}:focus-visible::after { outline: 3px solid currentColor; outline-offset: -3px; }
.${add} { position: relative; z-index: 1; }`;

/** A crochet flower's outline: `n` round petals. */
const FLOWER = (n: number, depth: number): string => {
  const points = Array.from({ length: n * 6 }, (_, i) => {
    const a = (i / (n * 6)) * 360;
    const r = 50 - depth + depth * Math.abs(cos((a * n) / 2)) ** 0.7;
    return `${(50 + r * cos(a)).toFixed(1)}% ${(50 + r * sin(a)).toFixed(1)}%`;
  });
  return `polygon(${points.join(", ")})`;
};
/** The add button is a small crochet flower with a plus in its middle. */
const BLOOM = (cls: string) => buy(cls, { bare: true, icon: PLUS });
const BLOOM_CSS = (cls: string, face = SUN) => `
.${cls} { --y: ${face}; --d: color-mix(in srgb, var(--y) 74%, #3a1206); display: grid; flex: none; place-items: center; inline-size: 50px; block-size: 50px; background: radial-gradient(circle, var(--y) 0 45%, transparent 46%), repeating-conic-gradient(from -15deg, var(--d) 0deg, var(--y) 7deg, color-mix(in srgb, var(--y) 70%, #fff) 15deg, var(--y) 23deg, var(--d) 30deg); clip-path: ${FLOWER(12, 5)}; color: ${INK}; text-decoration: none; transition: rotate 0.35s ease, scale 0.35s ease; }
.${cls} svg { inline-size: 23px; block-size: 23px; stroke-width: 2.8; }
.${cls}:hover { rotate: 30deg; scale: 1.08; }
.${cls}:focus-visible { background: ${INK}; color: ${PAPER}; box-shadow: none; outline: none; }
.${cls}.is-sold { inline-size: auto; block-size: auto; min-block-size: 32px; background: none; clip-path: none; color: inherit; font-size: 14px; font-weight: 700; rotate: none; scale: none; }
@media (prefers-reduced-motion: reduce) { .${cls} { transition: none; } }`;
/** A crochet flower in a square whose photo is missing, so it never looks like a picture that did not load. */
const BARE_CSS = (cls: string) => `
.${cls}:empty { display: grid; place-items: center; }
.${cls}:empty::before { content: ""; inline-size: 46%; aspect-ratio: 1; background: radial-gradient(circle, ${MUSTARD} 0 30%, transparent 31%), repeating-conic-gradient(from -22.5deg, #d9c9a4 0deg, ${WOOL} 12deg, #f6eddb 22.5deg, ${WOOL} 33deg, #d9c9a4 45deg); clip-path: ${FLOWER(8, 9)}; }`;
/** A soft wide button with words. */
const PILL_CSS = (cls: string) => `
.${cls} { display: inline-flex; align-items: center; justify-content: center; gap: 12px; min-block-size: 54px; padding: 8px 26px; border-radius: 999px; background: ${SUN}; color: ${INK}; font-size: 18px; font-weight: 700; line-height: 1.35; text-align: center; text-decoration: none; transition: background-color 0.2s ease; }
.${cls}:hover { background: ${mix(SUN, 82, "#fff")}; }
.${cls} svg { flex: none; }
.${cls}.is-sold { min-block-size: 32px; padding: 0; background: none; color: inherit; }`;

const H2 = `{%- if s.heading != blank -%}<h2{% if s.heading.size > 24 %} class="long"{% endif %} data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}`;
const H2_CSS = (cls: string, color = INK) => `
.${cls} h2 { color: ${color}; ${HEAD} font-size: clamp(38px, 5vw, 80px); line-height: 1.3; text-wrap: balance; overflow-wrap: break-word; }
.${cls}[dir="ltr"] h2 { line-height: 1.08; }
.${cls} h2.long, .${cls}[dir="ltr"] h2.long { font-size: clamp(31px, 3.7vw, 58px); }`;
const allLink = (cls: string) => `{%- if s.button != blank and s.link != blank -%}<a class="${cls}" href="{{ s.link }}"><span data-setting="button">{{ s.button }}</span>${ARROW}</a>{%- endif -%}`;
const ALL_CSS = (cls: string) => `
.${cls} { display: inline-flex; flex: none; align-items: center; gap: 10px; min-block-size: 46px; color: inherit; font-size: 18px; font-weight: 700; text-decoration: none; }
.${cls} span { border-block-end: 3px dotted currentColor; }
.${cls}:hover span { border-block-end-style: solid; }
${ARROW_CSS}`;
/** How many cards stand in a row, so that no row is left with a single one when it can be helped. */
const COLUMNS = `{%- assign cols = "1,2,3,4,5,3,4,4,5,5,4,4" | split: "," -%}{%- assign last = s.items.size | at_most: 12 | minus: 1 -%}{%- assign cols = cols[last] -%}`;

// ── The edge of the blanket ─────────────────────────────────────────────────

type Point = readonly [x: number, y: number];
/** The strand's curve, as the points of its Bezier pieces: under the words, through two loops, then down behind the picture and the edge. */
const STRAND: readonly Point[] = [
  [22, 118], [50, 50], [116, 52], [158, 96], [200, 140], [262, 146], [330, 112], [424, 66], [500, 18], [498, 74], [496, 132], [392, 134], [408, 78], [422, 26], [556, 38], [604, 82],
  [640, 112], [702, 60], [698, 98], [694, 140], [610, 128], [626, 84], [644, 40], [776, 58], [838, 92], [900, 126], [958, 88], [976, 150], [990, 200], [985, 260], [985, 340], [985, 900], [985, 1500], [985, 2100],
];
/** Evenly spaced spots along a curve, each with its direction in degrees. */
const along = (points: readonly Point[], step: number): (readonly [x: number, y: number, angle: number])[] => {
  const line = Array.from({ length: (points.length - 1) / 3 }, (_, i) => points.slice(i * 3, i * 3 + 4)).flatMap((piece) =>
    Array.from({ length: 60 }, (_, j) => {
      const [t, u] = [j / 60, 1 - j / 60];
      const at = (axis: 0 | 1) => u ** 3 * piece[0]![axis] + 3 * u * u * t * piece[1]![axis] + 3 * u * t * t * piece[2]![axis] + t ** 3 * piece[3]![axis];
      return [at(0), at(1)] as const;
    }));
  const spots: (readonly [number, number, number])[] = [];
  let rest = step;
  line.slice(1).forEach(([x, y], i) => {
    const [px, py] = line[i]!;
    const length = Math.hypot(x - px, y - py);
    for (rest -= length; rest <= 0; rest += step) spots.push([x + ((x - px) / length) * rest, y + ((y - py) / length) * rest, (Math.atan2(y - py, x - px) * 180) / Math.PI]);
  });
  return spots;
};
/** The strand as twisted yarn: its body, the grooves between the plies and the light on each turn. */
const strand = (): string => {
  const [[x, y], ...rest] = STRAND as [Point, ...Point[]];
  const body = `M${x} ${y}C${rest.map((point) => point.join(" ")).join(" ")}`;
  const ply = (half: number, lean: number, shift: number) =>
    strokes(along(STRAND, 11).map(([sx, sy, a]): Stitch => {
      const [dx, dy] = [cos(a) * lean - sin(a) * half, sin(a) * lean + cos(a) * half];
      return [sx + cos(a) * shift - dx, sy + sin(a) * shift - dy, dx * 2, dy * 2];
    }));
  return `<svg class="gir__thread" viewBox="0 0 1000 170" aria-hidden="true"><path class="gir__rim" d="${body}"/><path class="gir__body" d="${body}"/><path class="gir__ply" d="${ply(9, 6, 0)}"/><path class="gir__lit" d="${ply(4.5, 3, 5.5)}"/></svg>`;
};

/** Room for the footer's two rows: the footer leaves it free above itself, and the form reaches under it so its photo shows between the shells. */
const FOOT = "calc(max(44px, 4.2vw) * 1.02 + 5px)";

/** The hero: the cut-out sits on rows of shell stitch, and a strand of the same yarn runs from it under the heading. */
export function blanketEdge(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
<section class="gir{% if s.image == blank %} gir--bare{% endif %}{% if s.heading.size > 34 %} gir--l{% endif %}{% if s.turn %} gir--turn{% endif %}" dir="{{ shop.dir }}" aria-label="${tr("الرئيسية", "Hero")}" style="--thread: {{ s.thread }}">
<div class="gir__lace" aria-hidden="true">${shells(30)}</div>
<div class="gir__in"><div class="gir__say"><h1 data-setting="heading"${MO.head}>{{ s.heading }}</h1>
${strand()}
{%- if s.line != blank -%}<p data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
{%- if s.button != blank -%}<a class="gir__btn" href="{{ s.link }}"><span data-setting="button">{{ s.button }}</span>${ARROW}</a>{%- endif -%}</div>
${picture("image", "gir__pic", "(min-width: 900px) 42vw, 92vw", { eager: true, alt: "image_alt" })}</div>
<div class="gir__edge" aria-hidden="true">{%- assign rows = "row_1,row_2,row_3,last" | split: "," -%}{%- for row in rows -%}${shells(30, `--y: {{ s[row] | default: "${mix(INK, 82, "#c98d6a")}" }}`)}{%- endfor -%}</div>
</section>`,
    css: `${BASE_CSS}
.gir { --g: 84vw; position: relative; isolation: isolate; overflow: hidden; background: ${GREEN}; color: ${ON_GREEN}; }
.gir__in { display: grid; padding-inline: ${GUTTER}; }
.gir__say { padding-block-start: 44px; }
.gir h1 { color: ${CREAM}; ${HEAD} font-size: clamp(52px, 15.4vw, 84px); line-height: 1.18; text-wrap: balance; overflow-wrap: break-word; }
.gir[dir="ltr"] h1 { font-size: clamp(50px, 14.6vw, 80px); line-height: 0.98; }
.gir.gir--l h1 { font-size: clamp(36px, 10vw, 54px); line-height: 1.2; }
.gir__thread { position: relative; z-index: 0; display: block; overflow: visible; inline-size: calc(100% - 13vw); margin-block: 2px 6px; pointer-events: none; }
.gir[dir="rtl"] .gir__thread { transform: scaleX(-1); }
.gir__thread path { fill: none; stroke: var(--thread); stroke-width: 21; stroke-linecap: round; stroke-linejoin: round; }
.gir__thread .gir__rim { stroke: color-mix(in srgb, var(--thread) 44%, #1a0d08); stroke-width: 26; }
.gir__thread .gir__ply { stroke: color-mix(in srgb, var(--thread) 60%, #3a1a05); stroke-width: 2.6; }
.gir__thread .gir__lit { stroke: color-mix(in srgb, var(--thread) 58%, #fff); stroke-width: 3.4; opacity: 0.75; }
.gir__say p { max-inline-size: calc(100% - 24vw); font-size: 18px; line-height: 1.7; text-wrap: balance; }
.gir__btn { margin-block-start: 18px; }
${PILL_CSS("gir__btn")}
${ARROW_CSS}
.gir__pic { position: relative; z-index: 2; justify-self: center; inline-size: var(--g); max-inline-size: none; margin-block: 14px calc(var(--g) * -0.06); margin-inline: -20px; background: linear-gradient(${GREEN}, ${GREEN}) 87.8% 94.4% / 8% 11% no-repeat; }
.gir--turn[dir="rtl"] .gir__pic { transform: scaleX(-1); }
.gir--bare .gir__thread { overflow: hidden; }
.gir--bare .gir__say { padding-block-end: 56px; }
${EDGE_CSS("gir__edge", "max(52px, 5vw)")}
.gir__edge { position: relative; z-index: 1; padding-block-start: 6px; background: ${GREEN}; }
${EDGE_CSS("gir__lace", "max(32px, 3.5vw)").replace(SHELL_CSS, "")}
.gir__lace { --y: ${WOOL}; position: absolute; inset-inline: 0; inset-block-start: -1px; padding-block-start: 6px; rotate: 180deg; }
@media (min-width: 600px) and (max-width: 899px) { .gir { --g: 62vw; } .gir__pic { justify-self: end; margin-block-start: -130px; } .gir__thread { inline-size: calc(100% - 9vw); } .gir__say p { max-inline-size: 22em; } }
@media (min-width: 900px) {
  .gir { --g: clamp(400px, 41vw, 690px); }
  .gir__in { grid-template-columns: minmax(0, 1fr) var(--g); align-items: end; }
  .gir__say { align-self: center; padding-block: clamp(56px, 5.6vw, 104px) clamp(30px, 3.4vw, 60px); }
  .gir h1 { font-size: clamp(66px, 8.1vw, 142px); line-height: 1.12; }
  .gir[dir="ltr"] h1 { font-size: clamp(56px, 6.7vw, 122px); line-height: 1; }
  .gir.gir--l h1 { font-size: clamp(44px, 4.9vw, 82px); line-height: 1.14; }
  .gir__thread { inline-size: calc(100% + var(--g) * 0.165); margin-block: 0 clamp(4px, 0.8vw, 14px); }
  .gir__say p { max-inline-size: 23em; font-size: clamp(19px, 1.5vw, 25px); }
  .gir__btn { margin-block-start: clamp(18px, 1.9vw, 32px); min-block-size: 60px; padding-inline: 34px; font-size: 20px; }
  .gir__pic { justify-self: end; margin-block: clamp(22px, 2.4vw, 44px) calc(var(--g) * -0.055); margin-inline: 0; }
  .gir--turn[dir="rtl"] .gir__pic { transform: none; }
  .gir--turn[dir="ltr"] .gir__pic { transform: scaleX(-1); }
  .gir--bare .gir__in { grid-template-columns: minmax(0, 1fr); }
  .gir--bare .gir__thread { inline-size: min(100%, 900px); }
}
@media (prefers-reduced-motion: no-preference) {
  .gir__thread { animation: gir-run 1.9s 0.25s cubic-bezier(0.5, 0, 0.2, 1) both; }
}
@keyframes gir-run { from { clip-path: inset(-20% -6% -1500% 106%); } to { clip-path: inset(-20% -6% -1500% -6%); } }`,
    schema: {
      name: bi("صورة على حافة غطاء كروشيه", "Picture on a crochet edge"),
      settings: [
        HEADING, LINE, T("button", "نص الزر", "Button text"), linkSetting(), photoSetting("image", "الصورة (بخلفية شفافة)", "Image (transparent background)"), ALT,
        { id: "turn", type: "checkbox", label: bi("قلب الصورة أفقيًا حسب اتجاه اللغة", "Mirror the image to follow the language"), default: true },
        colour("thread", "لون الخيط", "Strand colour", "#e6a11d"), colour("row_1", "الصف الأول", "First row", TEAL), colour("row_2", "الصف الثاني", "Second row", CREAM), colour("row_3", "الصف الثالث", "Third row", "#ff8d52"),
      ],
    },
  };
}

// ── The blanket ─────────────────────────────────────────────────────────────

/** Squares of 3, 4 and 6 columns: how many rounds of stitches each one has. */
const ROUNDS = { 3: 2, 4: 3, 6: 3 } as const;
/**
 * The patchwork for 1 to 12 products, each filling its rectangle exactly:
 * column, row and size of every square, then its width on a phone, where the
 * blanket is two columns wide (`2` a whole row, `1` half; halves come in
 * pairs, so nothing is left open there either).
 */
const PATCHWORK = [
  "1 1 6 2",
  "1 1 6 2|7 1 6 2",
  "1 1 6 2|7 1 3 1|7 4 3 1",
  "1 1 3 1|4 1 3 1|7 1 3 1|10 1 3 1",
  "1 1 6 2|7 1 3 1|10 1 3 1|7 4 3 1|10 4 3 1",
  "1 1 6 2|7 1 3 1|10 1 3 1|7 4 6 2|1 7 3 1|4 7 3 1",
  "1 1 4 2|5 1 4 1|9 1 4 1|1 5 3 1|4 5 3 1|7 5 3 1|10 5 3 1",
  "1 1 6 2|7 1 3 1|10 1 3 1|7 4 3 1|10 4 3 1|1 7 4 1|5 7 4 1|9 7 4 2",
  "1 1 6 2|7 1 3 1|10 1 3 1|7 4 6 2|1 7 3 1|4 7 3 1|1 10 4 1|5 10 4 1|9 10 4 2",
  "1 1 6 2|7 1 3 1|10 1 3 1|7 4 3 1|10 4 3 1|1 7 3 1|4 7 3 1|7 7 6 2|1 10 3 1|4 10 3 1",
  "1 1 6 2|7 1 3 1|10 1 3 1|7 4 3 1|10 4 3 1|1 7 4 1|5 7 4 1|9 7 4 1|1 11 4 1|5 11 4 1|9 11 4 1",
  "1 1 6 2|7 1 3 1|10 1 3 1|7 4 3 1|10 4 3 1|1 7 4 1|5 7 4 1|9 7 4 2|1 11 3 1|4 11 3 1|7 11 3 1|10 11 3 1",
];
/** How many columns each patchwork has: a small one stays a small blanket. */
const WIDTHS = [6, 12, 9, 12, 12, 12, 12, 12, 12, 12, 12, 12];

/** The signature: every product is a square of the blanket, its photo framed by rounds of stitches in the square's own yarns. */
export function blanket(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}{%- if s.items.size > 0 -%}
{%- assign last = s.items.size | at_most: 12 | minus: 1 -%}{%- assign maps = "${PATCHWORK.join("/")}" | split: "/" -%}{%- assign map = maps[last] | split: "|" -%}{%- assign widths = "${WIDTHS.join(",")}" | split: "," -%}
<section class="blk" dir="{{ shop.dir }}" style="--y1: {{ s.yarn_1 }}; --y2: {{ s.yarn_2 }}; --y3: {{ s.yarn_3 }}; --y4: {{ s.yarn_4 }}; --y5: {{ s.yarn_5 }}">
<div class="blk__head">${H2}${allLink("blk__all")}</div>
<ul class="blk__list" style="--n: {{ widths[last] }}">{%- for p in s.items limit: 12 -%}{%- assign at = map[forloop.index0] | split: " " -%}{%- assign k = at[2] -%}
<li class="blk__sq blk__sq--{{ k }}{% if at[3] == "2" %} blk__sq--wide{% endif %}" style="--c: {{ at[0] }}; --r: {{ at[1] }}; --k: {{ k }}"${MO.item}>
<div class="blk__pic">{%- if k == "6" -%}${granny(6, ROUNDS[6])}{%- elsif k == "4" -%}${granny(4, ROUNDS[4])}{%- else -%}${granny(3, ROUNDS[3])}{%- endif -%}<span class="blk__in">${photo(`(min-width: 1000px) {{ k | times: 6 }}vw, {% if at[3] == "2" %}76vw{% else %}38vw{% endif %}`)}</span></div>
<div class="blk__say">{%- if k == "6" and p.type != blank -%}<span class="blk__type">{{ p.type }}</span>{%- endif -%}<a class="blk__name" href="{{ p.url }}">{{ p.title }}</a><div class="blk__row">${cost("blk__cost")}${BLOOM("blk__add")}</div></div></li>{%- endfor -%}</ul>
<div class="blk__end" aria-hidden="true">${shells(30, "--y: var(--y4)")}${shells(30, `--y: ${mix(INK, 86, "#c98d6a")}`)}</div>
</section>{%- endif -%}`,
    css: `${BASE_CSS}
.blk { position: relative; z-index: 1; padding-block-start: clamp(34px, 4vw, 70px); ${DARK_WOOL} color: ${PAPER}; }
.blk__head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 4px 32px; margin-block-end: clamp(18px, 2.4vw, 40px); padding-inline: ${GUTTER}; }
${H2_CSS("blk", PAPER)}
${ALL_CSS("blk__all")}
.blk__list { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); margin: 0; padding: 0 10px; list-style: none; }
.blk__sq { display: flex; flex-direction: column; min-inline-size: 0; --yn1: var(--y1); --yn2: var(--y2); --yn3: var(--y3); }
.blk__sq--wide { grid-column: span 2; }
.blk__sq:nth-child(5n + 2) { --yn1: var(--y3); --yn2: var(--y4); --yn3: var(--y1); }
.blk__sq:nth-child(5n + 3) { --yn1: var(--y5); --yn2: var(--y1); --yn3: var(--y4); }
.blk__sq:nth-child(5n + 4) { --yn1: var(--y4); --yn2: var(--y3); --yn3: var(--y2); }
.blk__sq:nth-child(5n + 5) { --yn1: var(--y2); --yn2: var(--y5); --yn3: var(--y3); }
.blk__pic { position: relative; }
.blk__pic svg { display: block; inline-size: 100%; block-size: auto; }
.blk .join { fill: none; stroke: ${mix(INK, 72, "#c98d6a")}; stroke-width: 6.5; stroke-dasharray: 7 2.2; }
${YARN_CSS}
.blk .yn--1 { --y: var(--yn1); }
.blk .yn--2 { --y: var(--yn2); }
.blk .yn--3 { --y: var(--yn3); }
.blk__in { position: absolute; inset: ${inset(3, ROUNDS[3])}; overflow: hidden; border-radius: 6px; }
.blk__sq--4 .blk__in { inset: ${inset(4, ROUNDS[4])}; }
.blk__sq--6 .blk__in { inset: ${inset(6, ROUNDS[6])}; }
.blk__in img { inline-size: 100%; block-size: 100%; object-fit: contain; transition: scale 0.5s ease; }
.blk__sq:hover .blk__in img { scale: 1.06; }
.blk__say { flex: 1; display: flex; flex-direction: column; justify-content: space-between; gap: 4px; padding: 4px 12px 24px; }
${NAME_CSS("blk__name", "17px")}
${COST_CSS("blk__cost", "21px")}
.blk__row { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
${BLOOM_CSS("blk__add")}
${WHOLE_CSS("blk__sq", "blk__name", "blk__add")}
.blk__type { font-size: 16px; opacity: 0.86; }${BARE_CSS("blk__in")}
.blk__sq--wide .blk__say { padding-inline: 16px; }
.blk__sq--wide .blk__name { ${HEAD} font-size: 24px; line-height: 1.35; }
.blk__sq--wide .blk__cost b { font-size: 27px; }
${EDGE_CSS("blk__end", "max(40px, 3.8vw)")}
.blk__end { margin-block: clamp(14px, 2vw, 34px) -1px; padding-block-start: 6px; background: linear-gradient(${PAPER} 60%, transparent 60%); rotate: 180deg; }
@media (min-width: 600px) { .blk__list { grid-template-columns: repeat(var(--n), minmax(0, 1fr)); inline-size: min(100% - ${PAD} * 2 + 20px, var(--n) * 112px); margin-inline: auto; padding: 0; } .blk__sq { grid-column: var(--c) / span var(--k); grid-row: var(--r) / span var(--k); } }
@media (min-width: 600px) { .blk__sq--6 .blk__say { justify-content: center; gap: 8px; } }
@media (min-width: 600px) and (max-width: 999px) { .blk__sq--3 .blk__name, .blk__sq--4 .blk__name { ${HEAD} font-size: 17px; } .blk__sq--3 .blk__cost b, .blk__sq--4 .blk__cost b { font-size: 21px; } }
@media (min-width: 1000px) {
  .blk__say { padding: 6px 18px 30px; }
  .blk__sq .blk__name { ${HEAD} font-size: 20px; line-height: 1.35; }
  .blk__sq .blk__cost b { font-size: 24px; }
  .blk__sq--4 .blk__name { font-size: 24px; }
  .blk__sq--4 .blk__cost b { font-size: 28px; }
  .blk__sq--6 .blk__say { justify-content: center; gap: 8px; padding-inline: 26px; }
  .blk__type { font-size: 19px; }
  .blk__sq--6 .blk__name { font-size: clamp(30px, 2.8vw, 42px); line-height: 1.25; }
  .blk__sq--6 .blk__cost b { font-size: 40px; }
  .blk__sq--6 .blk__add:not(.is-sold) { inline-size: 74px; block-size: 74px; }
  .blk__sq--6 .blk__add svg { inline-size: 32px; block-size: 32px; }
}
@media (prefers-reduced-motion: reduce) { .blk__in img { transition: none; } }`,
    schema: {
      name: bi("منتجات في غطاء كروشيه", "Products in a crochet blanket"),
      settings: [
        HEADING, productsSetting(8), ALL, linkSetting(), ...BUY_SETTINGS,
        colour("yarn_1", "الخيط الأول", "First yarn", MUSTARD), colour("yarn_2", "الخيط الثاني", "Second yarn", TEAL), colour("yarn_3", "الخيط الثالث", "Third yarn", CREAM),
        colour("yarn_4", "الخيط الرابع", "Fourth yarn", "#ff8d52"), colour("yarn_5", "الخيط الخامس", "Fifth yarn", MOSS),
      ],
    },
  };
}

// ── The scarf ───────────────────────────────────────────────────────────────

/** Categories as sunburst squares sewn into one scarf with a fringe at both ends. */
export function scarf(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}{%- if s.categories.size > 0 -%}
<section class="scf" dir="{{ shop.dir }}" style="--y1: {{ s.yarn_1 }}; --y2: {{ s.yarn_2 }}; --y3: {{ s.yarn_3 }}">
{%- if s.heading != blank -%}<div class="scf__head">${H2}</div>{%- endif -%}
<ul class="scf__list" style="--n: {{ s.categories.size }}" data-sf-rail>{%- for c in s.categories -%}<li class="scf__item"${MO.item}><a class="scf__link" href="{{ c.url }}">
<span class="scf__pic" aria-hidden="true">${sunburst()}<span class="scf__in">{%- if c.image -%}<img src="{{ c.image | image_url }}" alt="" loading="lazy" decoding="async" sizes="(min-width: 900px) 14vw, 38vw">{%- endif -%}</span></span>
<b class="scf__name">{{ c.title }}</b></a>{%- if forloop.first -%}<span class="scf__fringe" aria-hidden="true">${fringe()}</span>{%- endif -%}{%- if forloop.last -%}<span class="scf__fringe scf__fringe--end" aria-hidden="true">${fringe()}</span>{%- endif -%}</li>{%- endfor -%}</ul>
</section>{%- endif -%}`,
    css: `${BASE_CSS}
.scf { overflow: hidden; padding-block: clamp(30px, 3.4vw, 60px) clamp(48px, 6vw, 104px); background: ${PAPER}; color: ${INK}; }
.scf__head { margin-block-end: clamp(20px, 2.8vw, 48px); padding-inline: ${GUTTER}; text-align: center; }
${H2_CSS("scf", GREEN)}
.scf__list { ${RAIL} --sq: min(62vw, 280px); margin: 0; padding: 4px 56px 10px; list-style: none; scroll-padding-inline: 56px; }
.scf__list::-webkit-scrollbar { display: none; }
.scf__item { position: relative; flex: none; inline-size: var(--sq); scroll-snap-align: start; }
.scf__item:first-child { margin-inline-start: auto; }
.scf__item:last-child { margin-inline-end: auto; }
.scf__fringe { position: absolute; inset-block-start: 0; inset-inline-end: calc(100% - 5px); inline-size: calc(var(--sq) * 0.24); }
.scf__fringe--end { inset-inline: calc(100% - 5px) auto; }
.scf__fringe svg { display: block; inline-size: 100%; block-size: auto; }
.scf[dir="ltr"] .scf__fringe:not(.scf__fringe--end) svg, .scf[dir="rtl"] .scf__fringe--end svg { transform: scaleX(-1); }
.scf .yn--5 { --y: ${mix(INK, 70, "#c98d6a")}; }
.scf__link { display: block; color: inherit; text-decoration: none; }
.scf__pic { position: relative; display: block; --yn1: var(--y1); --yn2: var(--y2); --yn4: var(--y3); --ground: ${GREEN}; }
.scf__item:nth-child(3n + 2) .scf__pic { --yn1: var(--y2); --yn2: var(--y3); --yn4: var(--y1); --ground: ${SUN}; }
.scf__item:nth-child(3n + 3) .scf__pic { --yn1: var(--y3); --yn2: ${SUN}; --yn4: var(--y2); --ground: var(--y1); }
.scf__pic svg { display: block; inline-size: 100%; block-size: auto; }
.scf .ground { fill: var(--ground); }
${YARN_CSS}
.scf .yn--1 { --y: var(--yn1); }
.scf .yn--2 { --y: var(--yn2); }
.scf .yn--3 { --y: ${mix(INK, 76, "#c98d6a")}; }
.scf .yn--4 { --y: var(--yn4); }
.scf__in { position: absolute; inset: 21.5%; overflow: hidden; border-radius: 50%; }
.scf__in img { inline-size: 100%; block-size: 100%; padding: 5%; object-fit: contain; transition: scale 0.5s ease; }
.scf__link:hover .scf__in img { scale: 1.09; }${BARE_CSS("scf__in")}
.scf__name { display: grid; place-items: center; min-block-size: 64px; padding: 14px 12px 0; ${HEAD} font-size: clamp(22px, 1.9vw, 31px); line-height: 1.35; text-align: center; text-wrap: balance; overflow-wrap: anywhere; }
.scf__link:hover .scf__name { text-decoration: underline; text-decoration-thickness: 3px; text-underline-offset: 8px; }
@media (min-width: 900px) { .scf__list { --sq: clamp(200px, calc((min(100vw, 1640px) - 60px) / (var(--n) + 0.48)), 330px); } }
@media (prefers-reduced-motion: reduce) { .scf__in img { transition: none; } }`,
    schema: {
      name: bi("أقسام في مربعات كروشيه", "Categories in crochet squares"),
      settings: [HEADING, categoriesSetting(6), colour("yarn_1", "الخيط الأول", "First yarn", MUSTARD), colour("yarn_2", "الخيط الثاني", "Second yarn", CREAM), colour("yarn_3", "الخيط الثالث", "Third yarn", TEAL)],
    },
  };
}

// ── The pegs ────────────────────────────────────────────────────────────────

/** Products hang by a loop of yarn from round pegs on a wooden board, each with a label; the wall is painted below. */
export function pegs(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}{%- if s.items.size > 0 -%}${COLUMNS}
<section class="peg" dir="{{ shop.dir }}" style="--wood: {{ s.wood }}; --wall: {{ s.wall }}">
<div class="peg__head">${H2}${allLink("peg__all")}</div>
<ul class="peg__list" style="--cols: {{ cols }}" data-sf-rail>{%- for p in s.items limit: 12 -%}<li class="peg__item"${MO.item}>
<span class="peg__knob" aria-hidden="true"></span><svg class="peg__loop" viewBox="0 0 40 100" aria-hidden="true"><path d="M20 5C8 30 5 58 9 78C11 95 29 95 31 78C35 58 32 30 20 5Z"/></svg>
<div class="peg__pic">${photo("(min-width: 900px) 24vw, 66vw")}</div>
<div class="peg__tag"><a class="peg__name" href="{{ p.url }}">{{ p.title }}</a><div class="peg__row">${cost("peg__cost")}${BLOOM("peg__add")}</div></div></li>{%- endfor -%}</ul>
</section>{%- endif -%}`,
    css: `${BASE_CSS}
.peg { --wl: color-mix(in srgb, var(--wood) 66%, #fff); --wd: color-mix(in srgb, var(--wood) 60%, #1a0d08); --plaster: ${mix(PAPER, 34, "#fff")}; position: relative; overflow: hidden; padding-block: clamp(44px, 5.4vw, 92px) clamp(30px, 3.4vw, 56px); background: linear-gradient(0deg, var(--wall) 0 128px, color-mix(in srgb, var(--wall) 62%, #1a0d08) 128px 131px, #fff 131px 143px, ${mix(INK, 20)} 143px 145px, transparent 145px) var(--plaster); color: ${INK}; }
.peg__head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 4px 32px; margin-block-end: clamp(14px, 2vw, 34px); padding-inline: ${GUTTER}; }
${H2_CSS("peg", GREEN)}
${ALL_CSS("peg__all")}
.peg__list { ${RAIL} margin: 0; padding: 0 0 6px; list-style: none; }
.peg__list::-webkit-scrollbar { display: none; }
.peg__item { position: relative; display: flex; flex: 1 0 72vw; flex-direction: column; align-items: center; max-inline-size: 420px; padding: 0 12px; scroll-snap-align: center; }
.peg__item:first-child { margin-inline-start: auto; }
.peg__item:last-child { margin-inline-end: auto; }
.peg__item::before { content: ""; position: absolute; inset-inline: 0; inset-block-start: 0; block-size: 44px; background: repeating-linear-gradient(1.2deg, transparent 0 5px, rgb(60 25 5 / 0.1) 6px 7px, transparent 8px 13px), linear-gradient(180deg, var(--wl), var(--wood) 14% 84%, var(--wd)); box-shadow: 0 7px 9px -5px rgb(42 27 24 / 0.45); }
.peg__knob { position: relative; z-index: 2; flex: none; inline-size: 32px; block-size: 32px; margin-block-start: 6px; border-radius: 50%; background: radial-gradient(circle at 38% 32%, #fff3dc 0, var(--wl) 16%, var(--wood) 52%, var(--wd)); box-shadow: 0 6px 7px -2px rgb(42 27 24 / 0.55); }
.peg__loop { position: relative; z-index: 1; flex: none; inline-size: 34px; block-size: 85px; margin-block: -20px -34px; }
.peg__loop path { fill: none; stroke: ${GREEN}; stroke-width: 5; }
.peg__item:nth-child(3n + 2) .peg__loop { inline-size: 44px; block-size: 110px; margin-block-end: -36px; }
.peg__item:nth-child(3n + 2) .peg__loop path { stroke: ${mix(SUN, 86, "#5a1c00")}; }
.peg__item:nth-child(3n) .peg__loop path { stroke: ${TEAL}; }
.peg__pic { inline-size: 100%; aspect-ratio: 1; }
.peg__pic img { inline-size: 100%; block-size: 100%; object-fit: contain; ${CUTOUT} transform-origin: 50% 0; transition: rotate 0.6s ease; }
.peg__item:hover .peg__pic img { rotate: 2.4deg; }
.peg__tag { z-index: 1; display: flex; flex-direction: column; justify-content: space-between; gap: 6px; flex: 1; inline-size: min(100%, 268px); margin-block-start: 10px; padding: 14px 16px 10px; border-radius: 14px; background: ${PAPER}; box-shadow: inset 0 0 0 1px ${mix(INK, 14)}, 0 10px 16px -12px rgb(42 27 24 / 0.6); }
${NAME_CSS("peg__name")}
${COST_CSS("peg__cost")}
.peg__row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
${BLOOM_CSS("peg__add")}
.peg__item, .peg__tag { isolation: auto; }
.peg__name::after { content: ""; position: absolute; inset: 0; }
.peg__name:focus-visible { outline: none; }
.peg__name:focus-visible::after { outline: 3px solid ${INK}; outline-offset: 3px; border-radius: 14px; }
.peg__add { position: relative; z-index: 1; }
@media (min-width: 600px) { .peg__item { flex-basis: 38vw; } }
@media (min-width: 900px) {
  .peg__list { flex-wrap: wrap; justify-content: center; gap: 44px 0; overflow: visible; padding-inline: ${GUTTER}; }
  .peg__item, .peg__item:first-child, .peg__item:last-child { flex: 0 0 calc(100% / var(--cols)); margin-inline: 0; }
}
@media (prefers-reduced-motion: reduce) { .peg__pic img { transition: none; } }`,
    schema: {
      name: bi("منتجات على مشاجب خشبية", "Products on wooden pegs"),
      settings: [HEADING, productsSetting(5, { category: 2 }), ALL, linkSetting(), ...BUY_SETTINGS, colour("wood", "لون الخشب", "Wood colour", "#c98d4e"), colour("wall", "لون أسفل الحائط", "Lower wall colour", MUSTARD)],
    },
  };
}

// ── The basket ──────────────────────────────────────────────────────────────

/** A wide wicker basket: yarn heaped in it, and the products as the list on its label. */
export function yarnBasket(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}{%- if s.items.size > 0 -%}
<section class="bsk{% if s.image == blank %} bsk--bare{% endif %}" dir="{{ shop.dir }}" style="--room: {{ s.room }}; --cane: {{ s.cane }}">
{%- if s.image -%}<div class="bsk__heap">{%- if s.pile -%}{%- for i in (1..4) -%}<img class="bsk__ball bsk__ball--{{ i }}" src="{{ s.image | image_url }}" alt="" loading="lazy" decoding="async" sizes="(min-width: 900px) 30vw, 60vw">{%- endfor -%}{%- endif -%}${picture("image", "bsk__ball", "(min-width: 900px) 34vw, 70vw", { alt: "image_alt" })}</div>{%- endif -%}
<div class="bsk__body"><div class="bsk__rim" aria-hidden="true"></div>
<div class="bsk__label">${H2}
<ul class="bsk__list{% if s.items.size == 1 %} bsk__list--one{% endif %}">{%- for p in s.items limit: 12 -%}<li class="bsk__item"${MO.item}><div class="bsk__pic">${photo("(min-width: 900px) 140px, 96px")}</div>
<div class="bsk__say"><a class="bsk__name" href="{{ p.url }}">{{ p.title }}</a>${cost("bsk__cost")}</div>${BLOOM("bsk__add")}</li>{%- endfor -%}</ul></div></div>
</section>{%- endif -%}`,
    css: `${BASE_CSS}
.bsk { --cl: color-mix(in srgb, var(--cane) 62%, #fff); --cd: color-mix(in srgb, var(--cane) 66%, #1a0d08); position: relative; overflow: hidden; padding: clamp(34px, 3.4vw, 60px) 10px clamp(44px, 6vw, 96px); background: radial-gradient(ellipse 70% 60% at 50% 30%, color-mix(in srgb, var(--room) 84%, #fff), var(--room)); color: ${INK}; }
.bsk__heap { --b: clamp(270px, 33vw, 500px); position: relative; direction: ltr; inline-size: min(100%, 1180px); block-size: calc(var(--b) * 0.52); margin-inline: auto; }
.bsk__ball { --size: 1; --at: 50%; --sink: 0.2; position: absolute; inset-block-end: calc(var(--b) * var(--size) * var(--sink) * -1); inset-inline-start: calc(var(--at) - var(--b) * var(--size) * 0.33); inline-size: calc(var(--b) * var(--size)); max-inline-size: none; }
.bsk__ball--1 { --size: 0.8; --at: 16%; filter: hue-rotate(20deg) brightness(1.18); }
.bsk__ball--2 { --size: 0.86; --at: 72%; filter: saturate(0.42) brightness(1.62) hue-rotate(14deg); }
.bsk__ball--3 { --size: 0.7; --at: 89%; inset-inline-start: calc(var(--at) - var(--b) * var(--size) * 0.67); transform: scaleX(-1); filter: hue-rotate(48deg) saturate(0.7) brightness(0.9); }
.bsk__ball--4 { --size: 0.7; --at: 33%; --sink: 0.06; filter: hue-rotate(150deg) saturate(0.75) brightness(0.95); }
.bsk__body { position: relative; inline-size: min(100%, 1312px); margin-inline: auto; padding: 0 14px clamp(30px, 4vw, 64px); border-radius: 0 0 clamp(50px, 8vw, 130px) clamp(50px, 8vw, 130px) / 0 0 clamp(50px, 6vw, 96px) clamp(50px, 6vw, 96px); background: linear-gradient(90deg, rgb(26 13 8 / 0.5), transparent 9% 91%, rgb(26 13 8 / 0.5)), radial-gradient(ellipse 50% 46% at 50% 45%, var(--cl), var(--cane) 55%, var(--cd) 96%, transparent) 0 0 / 46px 20px, radial-gradient(ellipse 50% 46% at 50% 45%, var(--cl), var(--cane) 55%, var(--cd) 96%, transparent) 23px 10px / 46px 20px, var(--cd); box-shadow: 0 34px 30px -22px rgb(10 20 20 / 0.7); }
.bsk__rim { position: relative; z-index: 1; block-size: clamp(34px, 3.4vw, 54px); margin-inline: -24px; border-radius: 999px; background: linear-gradient(180deg, rgb(255 255 255 / 0.28), transparent 34% 60%, rgb(26 13 8 / 0.5)), repeating-linear-gradient(62deg, var(--cd) 0, var(--cane) 7px, var(--cl) 14px, var(--cane) 21px, var(--cd) 28px); box-shadow: 0 9px 12px -4px rgb(26 13 8 / 0.6); }
.bsk__label { position: relative; inline-size: min(100%, 1120px); margin: clamp(24px, 3vw, 46px) auto 0; padding: clamp(24px, 3.4vw, 54px) clamp(16px, 3.6vw, 58px); border-radius: 16px; background: ${mix(PAPER, 74, "#fff")}; box-shadow: 0 12px 20px -10px rgb(26 13 8 / 0.7); outline: 3px dashed ${SUN}; outline-offset: -11px; }
${H2_CSS("bsk", GREEN)}
.bsk__label h2 { text-align: center; }
.bsk__list { display: grid; margin: 10px 0 0; padding: 0; list-style: none; }
.bsk__item { display: flex; align-items: center; gap: 14px; min-inline-size: 0; padding-block: 12px; border-block-end: 2px dotted ${mix(INK, 34)}; }
.bsk__item:last-child { border-block-end: 0; }
.bsk__pic { flex: none; inline-size: clamp(84px, 9vw, 132px); aspect-ratio: 1; overflow: hidden; border-radius: 14px; background: #fff; }
.bsk__pic img { inline-size: 100%; block-size: 100%; object-fit: contain; transition: scale 0.4s ease; }
.bsk__item:hover .bsk__pic img { scale: 1.08; }
.bsk__say { flex: 1; display: grid; gap: 7px; min-inline-size: 0; }
${NAME_CSS("bsk__name", "clamp(17px, 1.4vw, 21px)")}
${COST_CSS("bsk__cost", "23px")}
${BLOOM_CSS("bsk__add")}
${WHOLE_CSS("bsk__item", "bsk__name", "bsk__add")}
@media (min-width: 900px) {
  .bsk__list { grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 56px; margin-block-start: 22px; }
  .bsk__list--one { grid-template-columns: minmax(0, 560px); justify-content: center; }
  .bsk__item:nth-last-child(2):nth-child(odd) { border-block-end: 0; }
  .bsk__item:last-child:nth-child(odd):not(:first-child) { grid-column: 1 / -1; justify-self: center; inline-size: calc(50% - 28px); }
}
@media (prefers-reduced-motion: reduce) { .bsk__pic img { transition: none; } }`,
    schema: {
      name: bi("قائمة منتجات على سلة", "Product list on a basket"),
      settings: [
        HEADING, productsSetting(6, { category: 4 }), ...BUY_SETTINGS, photoSetting("image", "صورة فوق السلة (بخلفية شفافة)", "Image over the basket (transparent background)"), ALT,
        { id: "pile", type: "checkbox", label: bi("تكرار الصورة بألوان أخرى", "Repeat the image in other colours"), default: true },
        colour("room", "لون الخلفية", "Background colour", "#1f6f70"), colour("cane", "لون السلة", "Basket colour", "#c98d46"),
      ],
    },
  };
}

// ── The hoops ───────────────────────────────────────────────────────────────

/** Products as linen cloths pinned to a wall, the photo stretched in a wooden hoop. */
export function hoops(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}{%- if s.items.size > 0 -%}${COLUMNS}
<section class="hoo" dir="{{ shop.dir }}" style="--wood: {{ s.wood }}; --thread: {{ s.thread }}">
<div class="hoo__head">${H2}${allLink("hoo__all")}</div>
<ul class="hoo__list" style="--cols: {{ cols }}">{%- for p in s.items limit: 12 -%}<li class="hoo__item"${MO.item}>
<div class="hoo__ring"><div class="hoo__pic">${photo("(min-width: 900px) 20vw, 36vw")}</div></div>
<div class="hoo__say"><a class="hoo__name" href="{{ p.url }}">{{ p.title }}</a>${cost("hoo__cost")}${BLOOM("hoo__add")}</div></li>{%- endfor -%}</ul>
</section>{%- endif -%}`,
    css: `${BASE_CSS}
.hoo { --wl: color-mix(in srgb, var(--wood) 60%, #fff); --wd: color-mix(in srgb, var(--wood) 56%, #1a0d08); overflow: hidden; padding-block: clamp(46px, 5.6vw, 96px) clamp(54px, 7vw, 120px); background: ${SUN}; color: ${INK}; }
.hoo__head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 4px 32px; margin-block-end: clamp(22px, 3vw, 52px); padding-inline: ${GUTTER}; }
${H2_CSS("hoo")}
${ALL_CSS("hoo__all")}
.hoo__list { display: flex; flex-wrap: wrap; justify-content: center; gap: 26px 12px; margin: 0; padding: 0 14px; list-style: none; }
.hoo__item { --lin: ${mix(PAPER, 42, "#fff")}; position: relative; display: flex; flex: 0 1 calc(50% - 6px); flex-direction: column; align-items: center; min-inline-size: 0; max-inline-size: 440px; padding: 16px 12px 26px; background: repeating-linear-gradient(0deg, transparent 0 2px, rgb(185 155 106 / 0.13) 2px 3px), repeating-linear-gradient(90deg, transparent 0 2px, rgb(185 155 106 / 0.13) 2px 3px), var(--lin); filter: drop-shadow(0 12px 9px rgb(90 30 0 / 0.34)); }
.hoo__item::before { content: ""; position: absolute; inset-inline: 0; inset-block-start: 100%; block-size: 11px; background: repeating-linear-gradient(90deg, var(--lin) 0 2px, transparent 2px 5px); }
.hoo__item::after { content: ""; position: absolute; inset-inline: 10px; inset-block-end: 9px; block-size: 10px; background: linear-gradient(45deg, transparent 40%, var(--thread) 41% 59%, transparent 60%) 0 0 / 10px 10px round, linear-gradient(-45deg, transparent 40%, var(--thread) 41% 59%, transparent 60%) 0 0 / 10px 10px round; pointer-events: none; }
.hoo__ring { position: relative; inline-size: 100%; aspect-ratio: 1; padding: clamp(8px, 0.9vw, 14px); border-radius: 50%; background: conic-gradient(from 20deg, var(--wl), var(--wood) 60deg, var(--wd) 130deg, var(--wood) 190deg, var(--wl) 250deg, var(--wood) 310deg, var(--wl)); box-shadow: inset 0 0 0 1px var(--wd), inset 0 0 0 clamp(4px, 0.45vw, 7px) ${mix("#fff", 26)}, 0 7px 9px -4px rgb(60 25 5 / 0.55); }
.hoo__ring::before { content: ""; position: absolute; z-index: 1; inset-block-start: -9px; inset-inline-start: calc(50% - 14px); inline-size: 28px; block-size: 13px; border-radius: 4px; background: linear-gradient(90deg, #8a6420, #f3d489 30%, #c1933a 60%, #7a5718); box-shadow: 0 2px 3px rgb(42 27 24 / 0.4); }
.hoo__pic { position: relative; overflow: hidden; block-size: 100%; border-radius: 50%; background: #fff; box-shadow: 0 0 0 1px var(--wd), inset 0 5px 8px -3px rgb(42 27 24 / 0.5); }
.hoo__pic img { inline-size: 100%; block-size: 100%; padding: 7%; object-fit: contain; transition: scale 0.5s ease; }
.hoo__item:hover .hoo__pic img { scale: 1.07; }
.hoo__say { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 12px 2px 4px; text-align: center; }
${NAME_CSS("hoo__name", "17px")}
${COST_CSS("hoo__cost")}
.hoo__cost { justify-content: center; }
${BLOOM_CSS("hoo__add")}
.hoo__add { margin-block-start: auto; }
${WHOLE_CSS("hoo__item", "hoo__name", "hoo__add")}
@media (min-width: 900px) {
  .hoo__list { gap: 54px clamp(18px, 2.2vw, 38px); padding-inline: ${GUTTER}; }
  .hoo__item { flex: 0 1 calc((100% - (var(--cols) - 1) * clamp(18px, 2.2vw, 38px)) / var(--cols)); padding: clamp(18px, 1.8vw, 30px) clamp(16px, 1.6vw, 28px) 34px; }
  .hoo__item:nth-child(even) { translate: 0 30px; }
  .hoo__name { font-size: 20px; }
}
@media (prefers-reduced-motion: reduce) { .hoo__pic img { transition: none; } }`,
    schema: {
      name: bi("منتجات في طارات تطريز", "Products in embroidery hoops"),
      settings: [HEADING, productsSetting(4, { category: 5 }), ALL, linkSetting(), ...BUY_SETTINGS, colour("wood", "لون الطارة", "Hoop colour", "#cf9a5c"), colour("thread", "لون التطريز", "Cross-stitch colour", "#1f6f70")],
    },
  };
}

// ── The newsletter, the header and the footer ───────────────────────────────

/** The form on a knitted card in the free half of the seller's photo. In English the photo is mirrored, so the words still come first. */
export function chairNewsletter(): KitSection {
  const base = newsletter();
  return {
    ...base,
    markup: base.markup.replace('sizes="(min-width: 900px) 50vw, 100vw"', 'sizes="100vw"').replace('<div class="nl__copy">', `<div class="nl__trim" aria-hidden="true">${shells(11)}</div><div class="nl__copy">`),
    css: `${base.css}
${SHELL_CSS}
.nl.nl { margin-block-end: calc(${FOOT} * -1); background: ${WOOL}; }
.nl.nl--banner .nl__inner { max-inline-size: none; padding: 0; }
.nl.nl--banner .nl__media { border-radius: 0; }
.nl[dir="ltr"] .nl__media img { transform: scaleX(-1); }
.nl.nl--banner .nl__card { position: relative; inline-size: min(92vw, 520px); margin: 40px auto calc(${FOOT} + 30px); padding: 34px clamp(22px, 5vw, 48px) 40px; border-radius: 26px; background: ${PAPER}; box-shadow: 0 22px 34px -22px rgb(42 27 24 / 0.7); }
.nl__trim { --y: ${SUN}; overflow: hidden; padding-block-start: 5px; position: absolute; inset-inline: 26px; inset-block-end: calc(100% - 3px); }
.nl .nl__title { color: ${GREEN}; ${HEAD} font-size: clamp(32px, 3.2vw, 52px); line-height: 1.25; text-wrap: balance; }
.nl[dir="ltr"] .nl__title { line-height: 1.08; }
.nl .nl__line { color: ${INK}; font-size: 18px; }
.nl .nl__form input:not([type="checkbox"]) { min-block-size: 50px; border-radius: 14px; background: #fff; }
.nl .nl__form button { min-block-size: 54px; border-radius: 999px; background: ${GREEN}; color: ${ON_GREEN}; font-size: 18px; font-weight: 700; }
@media (max-width: 899px) {
  .nl.nl--banner .nl__media { position: static; inset: auto; inline-size: 100%; aspect-ratio: 5 / 4; }
  .nl.nl--banner .nl__media img { object-position: 22% 50%; }
  .nl.nl--banner .nl__inner { min-block-size: 0; }
  .nl.nl--banner.nl--has-media .nl__card { margin-block-start: -64px; }
}
@media (min-width: 900px) {
  .nl.nl--banner.nl--has-media .nl__inner { min-block-size: clamp(560px, 50vw, 900px); }
  .nl.nl--banner.nl--has-media .nl__media { inset: 0; }
  .nl.nl--banner.nl--has-media .nl__card { align-self: center; justify-self: start; inline-size: clamp(400px, 34vw, 540px); margin-inline-start: max(${PAD}, 7vw); }
}`,
  };
}

/** The header: raw wool, and a crochet flower beside a store name that has no logo. The edge hanging from it is drawn by the hero. */
export function shellHeader(): KitSection {
  const base = headerBand();
  return {
    ...base,
    markup: markedBrand(
      base.markup
        .replace('class="hb__brand"', 'class="hb__brand{% assign brand = s.logo_text | default: shop.name %}{% if brand.size > 14 %} hb__brand--l{% endif %}{% if brand.size > 24 %} hb__brand--xl{% endif %}"'),
    ),
    css: `${base.css}
.hb .hb__note { background: ${INK}; color: ${PAPER}; font-size: 15px; }
.hb .hb__brand { gap: 10px; }
.hb .hb__brand--mark::before { content: ""; flex: none; inline-size: 38px; block-size: 38px; background: radial-gradient(circle, ${INK} 0 13%, ${MUSTARD} 14% 34%, transparent 35%), repeating-conic-gradient(from -22.5deg, #c2582a 0deg, ${SUN} 10deg, #ffc19d 22.5deg, ${SUN} 35deg, #c2582a 45deg); clip-path: ${FLOWER(8, 9)}; }
.hb .hb__name { color: ${GREEN}; font-size: clamp(27px, 2.7vw, 42px); line-height: 1.35; }
.hb--brand .hb__name, .hb--ink .hb__name { color: inherit; }
.hb[dir] .hb__brand--l .hb__name { max-inline-size: 11em; font-size: clamp(18px, 1.8vw, 28px); line-height: 1.3; text-wrap: balance; overflow-wrap: break-word; }
.hb[dir] .hb__brand--xl .hb__name { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 3; max-inline-size: 16em; font-size: clamp(14px, 1.35vw, 20px); }
.hb .hb__link:hover { background: ${mix(INK, 9)}; }
.hb .hb__cart { margin-inline-start: 6px; background: ${GREEN}; color: ${ON_GREEN}; }
.hb--brand .hb__cart, .hb--ink .hb__cart { background: ${SUN}; color: ${INK}; }
@media (min-width: 960px) { .hb .hb__bar { min-block-size: 88px; } }
@media (min-width: 960px) and (max-width: 1240px) { .hb .hb__link { min-inline-size: 44px; justify-content: center; padding-inline: 8px; } }`,
  };
}

/** The footer: avocado wool under two rows of shell stitch, the store's name across it. */
export function shellFooter(): KitSection {
  const base = footerBand();
  return {
    ...base,
    markup: base.markup
      .replace(/(<footer class="fb[^>]*>)/, `$1<div class="fb__shells" aria-hidden="true">${shells(30, `--y: ${SUN}`)}${shells(30, "--y: var(--fb-bg)")}</div>`)
      .replace('class="fb__big"', 'class="fb__big{% assign big = s.logo_text | default: shop.name %}{% if big.size > 22 %} fb__big--wrap{% endif %}" style="--n: {{ big.size | at_least: 5 }}"'),
    css: `${base.css}
${EDGE_CSS("fb__shells", "max(44px, 4.2vw)")}
.fb { margin-block-start: ${FOOT}; }
.fb__shells { position: absolute; inset-inline: 0; inset-block-end: calc(100% - 1px); padding-block-start: 6px; }
.fb .fb__name { font-size: clamp(34px, 3vw, 50px); line-height: 1.35; }
.fb .fb__h { color: ${MUSTARD}; }
.fb--paper .fb__h, .fb--shelf .fb__h { color: ${GREEN}; }
.fb .fb__about { font-size: 18px; }
.fb .fb__big { margin-block: clamp(14px, 2.4vw, 40px) 0; color: ${mix("#fff", 11, "var(--fb-bg)")}; font-size: min(calc(min(100vw - 40px, 92vw, 1312px) / var(--n) / 0.62), 220px); line-height: 1.3; }
.fb .fb__big.fb__big--wrap { font-size: clamp(34px, 6vw, 96px); white-space: normal; text-wrap: balance; }
.fb--paper .fb__big, .fb--shelf .fb__big { color: ${mix(GREEN, 14, "var(--fb-bg)")}; }
@media (max-width: 699px) { .fb .fb__big.fb__big--wrap { display: none; } }`,
  };
}
