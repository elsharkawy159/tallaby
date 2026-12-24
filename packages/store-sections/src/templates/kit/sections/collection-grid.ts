/**
 * The store's categories as tiles under a heading: a photo and the name. It
 * is also the kit's category rail (`collectionRail()`, round tiles): one
 * composed file for both (F-146f). A store with no categories draws nothing.
 *
 * Runtime settings (F-146f; `columns` and `label` were build-time options):
 * - `layout`: `grid` (2 across on a phone), `rail` (swipes sideways on a
 *   phone, each tile snapping to the start edge; one centred row from 700px,
 *   wrapping only when there are too many), `grid-rail` (swipes on a phone,
 *   a grid from 700px), `bento` (the first tile two by two; the last tile
 *   widens so every row is full, for any number of categories) or `panels`
 *   (tinted panels, name and link at the start, photo at the end; two per
 *   row in uneven widths, stacked on a phone).
 * - `columns`: 2–8 across on a computer (4 stays 2 across until 1000px, 5
 *   and 6 go 3 then all). A grid never ends on a short row: its last tile
 *   widens to fill the row, and round tiles centre the short row instead
 *   (2026-12-15).
 * - `shape`: `tall` (4:5), `portrait`, `square`, `landscape`, `circle` or
 *   `ring` (a circle in a hairline ring that turns brand on hover). Round
 *   tiles centre their names and go 3 across on a phone.
 * - `label`: the name `below` the photo, `on` a paper tag over its foot,
 *   white on a dark `fade`, in a `row` with the count (or an arrow) at the
 *   end, or under the photo on a quiet `card`.
 * - `align` (heading and names), `tone` (`page` or a `shelf` band), `head`
 *   (`top`, or a title column at the `start` from 1000px), `eyebrow`.
 * - `cta` (a small "Shop now" under each name, a button on panels),
 *   `show_count` (the category's own product count), `numbers` (01, 02…).
 * No JavaScript.
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { choice } from "../snippets/hero-parts";
import { COLLECTION_ARROW, collectionCount, collectionCss, collectionEyebrowSetting, collectionHead, collectionSettings } from "../snippets/collection-parts";
import { bi } from "../snippets/i18n";
import { MO } from "../snippets/motion-parts";
import { SHELF_BG } from "../snippets/product-parts";

export type CollectionLayout = "grid" | "rail" | "grid-rail" | "bento" | "panels";
export type CollectionShape = "tall" | "portrait" | "square" | "landscape" | "circle" | "ring";
export type CollectionLabel = "below" | "on" | "fade" | "row" | "card";

const PAD = "clamp(20px, 4vw, 64px)";
const BLOCK_PAD = "clamp(36px, 4.5vw, 72px)";
const cols = (n: number) => `grid-template-columns: repeat(${n}, minmax(0, 1fr));`;
/** Columns at 700px (tablet) and from `wide` px (computer), per `columns`: no row of one. */
const STEPS: [n: number, tablet: number, wide: number][] = [[3, 3, 1000], [4, 2, 1000], [5, 3, 1000], [6, 3, 1000], [7, 4, 1100], [8, 4, 1100]];
const GRIDS = ".cg--grid, .cg--grid-rail, .cg--bento";
const within = (sel: string) => GRIDS.split(", ").map((g) => `${g}${sel}`).join(", ");

const CSS = `${BASE_CSS}
${collectionCss("cg")}
.cg--tone-shelf { background: ${SHELF_BG}; }
.cg__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(12px, 2vw, 28px) clamp(10px, 1.6vw, 24px); max-inline-size: var(--sf-max-width); margin-inline: auto; padding-inline: ${PAD}; padding-block: clamp(20px, 3vw, 36px) ${BLOCK_PAD}; }
${STEPS.map(([n, tablet, wide]) => `@media (min-width: 700px) { ${within(`.cg--cols-${n} .cg__list`)} { ${cols(tablet)} } }
@media (min-width: ${wide}px) { ${within(`.cg--cols-${n} .cg__list`)} { ${cols(n)} } }`).join("\n")}
@media (max-width: 699px) { .cg--grid.cg--round:not(.cg--cols-2) .cg__list, .cg--bento.cg--round .cg__list { ${cols(3)} } }
.cg__tile { display: block; position: relative; color: inherit; text-decoration: none; }
.cg__frame { display: block; position: relative; overflow: hidden; aspect-ratio: 4 / 5; border-radius: var(--sf-radius); background: color-mix(in srgb, var(--sf-ink) 7%, transparent); }
.cg__frame img { inline-size: 100%; block-size: 100%; object-fit: cover; transition: transform 0.5s ease; }
.cg__tile:hover img { transform: scale(1.04); }
.cg--shape-portrait .cg__frame { aspect-ratio: 3 / 4; }
.cg--shape-square .cg__frame { aspect-ratio: 1; }
.cg--shape-landscape .cg__frame { aspect-ratio: 4 / 3; }
.cg--round .cg__frame { aspect-ratio: 1; border-radius: 50%; }
.cg--shape-ring .cg__frame { padding: 5px; border: 1px solid color-mix(in srgb, var(--sf-ink) 18%, transparent); background: transparent; transition: border-color 0.2s ease; }
.cg--shape-ring .cg__frame img { border-radius: 50%; background: color-mix(in srgb, var(--sf-ink) 7%, transparent); }
.cg--shape-ring .cg__tile:hover .cg__frame { border-color: var(--sf-brand); }
.cg__copy { display: block; margin-block-start: 10px; }
.cg__name { display: block; font-family: var(--sf-font-heading); font-size: clamp(15px, 1.5vw, 20px); font-weight: 600; line-height: 1.4; overflow-wrap: anywhere; }
.cg__tile:hover .cg__name { text-decoration: underline; text-underline-offset: 0.22em; }
.cg__cta { display: inline-block; margin-block-start: 6px; font-size: 14px; font-weight: 600; text-decoration: underline; text-underline-offset: 0.22em; }
.cg__arrow { flex: 0 0 auto; color: var(--sf-brand); }
.cg__num { position: absolute; inset-block-start: 12px; inset-inline-start: 12px; padding-block: 2px; padding-inline: 10px; border-radius: 999px; background: var(--sf-paper, #fff); color: var(--sf-ink); font-size: 13px; font-weight: 700; line-height: 1.6; }
.cg--round .cg__copy, .cg--align-center .cg__copy { text-align: center; }
.cg--align-center .cg__head { flex-direction: column; align-items: center; text-align: center; }
.cg--align-center .cg__eyebrow, .cg--align-center .cg__line { margin-inline: auto; text-align: center; }
.cg--label-on .cg__copy { position: absolute; inset-inline-start: 12px; inset-block-end: 12px; max-inline-size: calc(100% - 24px); margin: 0; padding-block: 6px; padding-inline: 14px; border-radius: max(6px, calc(var(--sf-radius) * 0.6)); background: var(--sf-paper, #fff); color: var(--sf-ink); line-height: 1.35; overflow-wrap: anywhere; box-shadow: 0 6px 18px -10px color-mix(in srgb, var(--sf-ink) 45%, transparent); }
.cg--label-on .cg__name { line-height: 1.35; }
.cg--label-fade .cg__frame::after { content: ""; position: absolute; inset-inline: 0; inset-block: 40% 0; background: linear-gradient(to bottom, rgb(10 8 6 / 0), rgb(10 8 6 / 0.7)); pointer-events: none; }
.cg--label-fade .cg__copy { position: absolute; inset-inline: 16px; inset-block-end: 16px; margin: 0; color: #fff; }
.cg--label-fade .cg__count { color: rgb(255 255 255 / 0.85); }
.cg--label-row .cg__copy { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px 12px; text-align: start; }
.cg--label-row .cg__name { flex: 1 1 auto; min-inline-size: 0; }
.cg--label-card .cg__tile { overflow: hidden; border-radius: var(--sf-radius); background: ${SHELF_BG}; }
.cg--tone-shelf.cg--label-card .cg__tile { background: var(--sf-paper, #fff); }
.cg--label-card .cg__frame { border-radius: 0; }
.cg--label-card .cg__copy { margin: 0; padding-block: 14px 16px; padding-inline: 16px; }
.cg--rail .cg__list { display: flex; gap: clamp(14px, 2vw, 28px); overflow-x: auto; scroll-snap-type: x mandatory; scroll-padding-inline: ${PAD}; scrollbar-width: none; }
.cg--rail .cg__list::-webkit-scrollbar, .cg--grid-rail .cg__list::-webkit-scrollbar { display: none; }
.cg--rail .cg__item { flex: 0 0 auto; inline-size: clamp(150px, 44vw, 240px); scroll-snap-align: start; }
.cg--rail.cg--round .cg__item { inline-size: clamp(108px, 30vw, 176px); }
@media (min-width: 700px) {
  .cg--rail .cg__list { flex-wrap: wrap; justify-content: center; overflow-x: visible; scroll-snap-type: none; }
  .cg--rail .cg__item { flex: 1 1 0; min-inline-size: 104px; max-inline-size: 280px; inline-size: auto; }
  .cg--rail.cg--round .cg__item { max-inline-size: 200px; }
}
@media (max-width: 699px) {
  .cg--grid-rail .cg__list { display: flex; overflow-x: auto; scroll-snap-type: x mandatory; scroll-padding-inline: ${PAD}; scrollbar-width: none; }
  .cg--grid-rail .cg__item { flex: 0 0 auto; inline-size: clamp(150px, 56vw, 240px); scroll-snap-align: start; }
  .cg--grid-rail.cg--round .cg__item { inline-size: clamp(96px, 28vw, 140px); }
}
.cg--bento .cg__item:first-child { grid-column: span 2; }
.cg--bento .cg__item:first-child .cg__frame { aspect-ratio: 16 / 10; }
.cg--bento .cg__item:first-child .cg__name { font-size: clamp(20px, 2.4vw, 32px); }
@media (min-width: 700px) {
  .cg--bento .cg__item:first-child { grid-row: span 2; }
  .cg--bento .cg__item:first-child .cg__tile { display: flex; flex-direction: column; block-size: 100%; }
  .cg--bento .cg__item:first-child .cg__frame { flex: 1 1 auto; aspect-ratio: auto; min-block-size: 240px; }
}
.cg--panels .cg__list { ${cols(1)} gap: clamp(12px, 1.6vw, 20px); }
@media (min-width: 900px) { .cg--panels .cg__list { ${cols(5)} } .cg--panels .cg__item:nth-child(4n + 1), .cg--panels .cg__item:nth-child(4n) { grid-column: span 2; } .cg--panels .cg__item:nth-child(4n + 2), .cg--panels .cg__item:nth-child(4n + 3) { grid-column: span 3; } }
.cg--panels .cg__tile { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); align-items: center; gap: 16px; block-size: 100%; overflow: hidden; border-radius: var(--sf-radius); background: color-mix(in srgb, var(--sf-brand) 9%, var(--sf-paper, #fff)); }
.cg--panels .cg__frame { order: 2; aspect-ratio: 1; border-radius: 0; }
.cg--panels .cg__copy { margin: 0; padding-block: 20px; padding-inline: clamp(18px, 2.4vw, 32px) 0; }
.cg--panels .cg__name { font-size: clamp(20px, 2.2vw, 30px); line-height: 1.25; }
.cg--panels .cg__cta { margin-block-start: 14px; padding-block: 8px; padding-inline: 16px; border-radius: var(--sf-radius); background: var(--sf-ink); color: var(--sf-paper, #fff); text-decoration: none; }
.cg--panels .cg__tile:hover .cg__cta { background: var(--sf-brand); color: var(--sf-brand-ink); }
@media (min-width: 1000px) {
  .cg--head-start .cg__body { display: grid; grid-template-columns: minmax(200px, 1fr) minmax(0, 3fr); align-items: start; max-inline-size: var(--sf-max-width); margin-inline: auto; }
  .cg--head-start .cg__top { padding-block-end: ${BLOCK_PAD}; padding-inline-end: 0; }
  .cg--head-start .cg__list { padding-block-start: ${BLOCK_PAD}; }
  .cg--head-start .cg__head { flex-direction: column; align-items: flex-start; }
}
@media (prefers-reduced-motion: reduce) { .cg__frame img { transition: none; } .cg__tile:hover img { transform: none; } .cg--shape-ring .cg__frame { transition: none; } }`;

/**
 * The spans of a grid, a grid-rail or a bento at each width (phone, from
 * 700px, a computer), as custom properties on the section: `--cg-c?` columns,
 * `--cg-f?` columns of the last tile, `--cg-b?`/`--cg-r?` columns and rows of
 * a bento's first tile (`?` is `p`, `t` or `w`). The last tile takes what its
 * row has left, so no cell stays empty: a grid's short last row ends in one
 * wider tile; a bento of one category takes the whole row, and a bento a few
 * short of a second row beside its first tile keeps that tile one row tall.
 */
const FILL_VARS = `{%- liquid
assign g_n = s.categories.size
assign g_k = g_n | minus: 1
assign g_q = s.columns | plus: 0
assign g_o = false
if s.layout == "bento"
assign g_o = true
endif
-%}{%- for g_w in (1..3) -%}{%- liquid
assign g_r = 2
if g_w == 1
assign g_r = 1
assign g_c = 2
if round
if g_o or g_q != 2
assign g_c = 3
endif
endif
elsif g_w == 2
assign g_c = 2
if g_q > 6
assign g_c = 4
elsif g_q > 2 and g_q != 4
assign g_c = 3
endif
else
assign g_c = g_q
endif
assign g_b = 2
assign g_f = 1
if g_o
assign g_s = g_c | minus: 2
if g_k == 0
assign g_b = g_c
assign g_r = 1
else
if g_r == 2 and g_k <= g_s
assign g_r = 1
endif
assign g_d = g_s | times: g_r
if g_k <= g_d
assign g_m = g_k | modulo: g_s
if g_m > 0
assign g_f = g_s | minus: g_m | plus: 1
endif
else
assign g_m = g_k | minus: g_d | modulo: g_c
if g_m > 0
assign g_f = g_c | minus: g_m | plus: 1
endif
endif
endif
else
assign g_m = g_n | modulo: g_c
if g_m > 0
assign g_f = g_c | minus: g_m | plus: 1
endif
endif
assign g_x = "ptw" | slice: forloop.index0
-%}{%- capture bn_style -%}{{bn_style}}--cg-c{{g_x}}:{{g_c}};--cg-b{{g_x}}:{{g_b}};--cg-r{{g_x}}:{{g_r}};--cg-f{{g_x}}:{{g_f}};{%- endcapture -%}{%- endfor -%}`;

const ROUND_ROW = "display: flex; flex-wrap: wrap; justify-content: center; column-gap: var(--cg-gap);";
const ROUND_ITEM = "flex: 0 0 calc((100% - (var(--cg-c) - 1) * var(--cg-gap)) / var(--cg-c)); min-inline-size: 0;";
/** Computer widths of the steps: [min-width, columns values]. */
const WIDE = [...new Set(STEPS.map(([, , wide]) => wide))].map((wide) => [wide, STEPS.filter((st) => st[2] === wide).map(([n]) => n)] as const);

/**
 * Appended after `CSS`: the spans of `FILL_VARS`, picked per width into
 * `--cg-c`, `--cg-b`, `--cg-r` and `--cg-f`. The last tile (`cg__item--fill`)
 * widens, its photo filling the height its neighbours give the row; the photo
 * is out of the flow, so it never makes the row taller (owner, 2026-12-25).
 * Only a tile alone in its row, or a wide one in a bento, has a height of its
 * own. Round tiles keep their size and centre the short row instead.
 */
const FILL_CSS = `
.cg { --cg-gap: clamp(10px, 1.6vw, 24px); --cg-c: var(--cg-cp); --cg-b: var(--cg-bp); --cg-r: 1; --cg-f: var(--cg-fp); }
@media (min-width: 700px) { .cg { --cg-c: var(--cg-ct); --cg-b: var(--cg-bt); --cg-r: var(--cg-rt); --cg-f: var(--cg-ft); } }
${WIDE.map(([wide, ns]) => `@media (min-width: ${wide}px) { ${ns.map((n) => `.cg--cols-${n}`).join(", ")} { --cg-c: var(--cg-cw); --cg-b: var(--cg-bw); --cg-r: var(--cg-rw); --cg-f: var(--cg-fw); } }`).join("\n")}
.cg__item--fill { grid-column: span var(--cg-f); }
.cg--bento .cg__item:first-child { grid-column: span var(--cg-b, 2); grid-row: span var(--cg-r, 1); }
.cg:not(.cg--round) .cg__item--fill .cg__tile { display: flex; flex-direction: column; block-size: 100%; }
.cg:not(.cg--round) .cg__item--fill .cg__frame { flex: 1 1 auto; aspect-ratio: auto; --own: max(0, var(--cg-f) - var(--cg-c) + 1); min-block-size: calc(var(--own) * clamp(160px, 22vw, 280px)); }
.cg--bento:not(.cg--round) .cg__item--fill .cg__frame { --own: min(1, var(--cg-f) - 1); }
.cg:not(.cg--round) .cg__item--fill img { position: absolute; inset: 0; }
.cg--grid.cg--round .cg__list { ${ROUND_ROW} }
.cg--grid.cg--round .cg__item { ${ROUND_ITEM} }
@media (min-width: 700px) { .cg--grid-rail.cg--round .cg__list { ${ROUND_ROW} } .cg--grid-rail.cg--round .cg__item { ${ROUND_ITEM} inline-size: auto; } }`;

/**
 * `CSS` with the rules `FILL_CSS` replaces left out (the bento's fixed spans,
 * the round grid's phone columns), then `FILL_CSS`.
 */
const FILLED_CSS = [".cg--bento .cg__item:first-child { grid-column: span 2; }\n", "  .cg--bento .cg__item:first-child { grid-row: span 2; }\n", ".cg--grid.cg--round:not(.cg--cols-2) .cg__list, "].reduce((css, rule) => {
  if (!css.includes(rule)) throw new Error(`collection-grid: ${rule.trim()} is gone`);
  return css.replace(rule, "");
}, CSS) + FILL_CSS;

const markup = (fill: boolean) => `{%- assign s = section.settings -%}
{%- if s.categories.size > 0 -%}
{%- assign round = false -%}{%- if s.shape == "circle" or s.shape == "ring" -%}{%- assign round = true -%}{%- endif -%}
{%- assign arrow = false -%}{%- if s.label == "row" and s.show_count != true -%}{%- assign arrow = true -%}{%- endif -%}
${fill ? `{%- assign bn_style = "" -%}{%- if s.layout == "bento" or s.layout == "grid" or s.layout == "grid-rail" -%}${FILL_VARS}{%- endif -%}
` : ""}<section class="cg cg--{{ s.layout }} cg--cols-{{ s.columns }} cg--shape-{{ s.shape }} cg--label-{{ s.label }} cg--align-{{ s.align }} cg--tone-{{ s.tone }} cg--head-{{ s.head }}{% if round %} cg--round{% endif %}"${fill ? `{% if bn_style != "" %} style="{{ bn_style }}"{% endif %}` : ""} dir="{{ shop.dir }}">
<div class="cg__body">
<div class="wrap cg__top">
${collectionHead("cg")}
</div>
<ul class="cg__list">
{%- for c in s.categories -%}
<li class="cg__item${fill ? `{% if forloop.last and bn_style != "" %}{% unless g_o and forloop.first %} cg__item--fill{% endunless %}{% endif %}` : ""}"${MO.item}><a class="cg__tile" href="{{ c.url }}"><span class="cg__frame">{%- if c.image -%}<img src="{{ c.image | image_url }}" alt="" loading="lazy" decoding="async" sizes="{% if s.layout == 'rail' %}(min-width: 700px) 200px, 30vw{% else %}(min-width: 1000px) {{ 100 | divided_by: s.columns }}vw, 50vw{% endif %}">{%- endif -%}{%- if s.numbers -%}<span class="cg__num" dir="ltr">{% if forloop.index < 10 %}0{% endif %}{{ forloop.index }}</span>{%- endif -%}</span><span class="cg__copy"><span class="cg__name">{{ c.title }}</span>{%- if s.show_count -%}${collectionCount("cg")}{%- endif -%}{%- if arrow -%}<span class="cg__arrow">${COLLECTION_ARROW}</span>{%- endif -%}{%- if s.cta != blank -%}<span class="cg__cta" data-setting="cta">{{ s.cta }}</span>{%- endif -%}</span></a></li>
{%- endfor -%}
</ul>
</div>
</section>
{%- endif -%}`;

/**
 * `columns`, `label`, `layout`, `shape` and `count` (categories shown by
 * default) set the defaults of the settings, so a theme's call site still
 * draws as before (one composed file per set of defaults). `fillRows: false`
 * keeps the source from before grids and bentos filled their rows (2026-12-15), byte
 * for byte: Tallaby Classic's captured v11 build holds it (CLAUDE.md rule 12;
 * its four categories fill one row of four, so it looks the same either way).
 */
export function collectionGrid(opts: { columns?: number; label?: CollectionLabel; layout?: CollectionLayout; shape?: CollectionShape; count?: number; fillRows?: boolean } = {}): KitSection {
  const fill = opts.fillRows ?? true;
  const columns = opts.columns && opts.columns >= 2 && opts.columns <= 8 ? Math.round(opts.columns) : 3;
  return {
    // The heading block (`.wrap.cg__top`) holds the top space, the list the bottom.
    style: { space: { start: ".cg__top", end: ".cg__list" }, width: ".cg__top, .cg__list, .cg__body" },
    markup: markup(fill),
    css: fill ? FILLED_CSS : CSS,
    schema: {
      name: bi("الأقسام", "Categories"),
      settings: [
        ...collectionSettings(opts.count ?? (columns === 4 ? 8 : 6)),
        collectionEyebrowSetting(),
        choice("layout", ["الترتيب", "Layout"], [
          ["grid", "شبكة", "Grid"],
          ["rail", "شريط يتحرك للجنب", "Sideways rail"],
          ["grid-rail", "شبكة، وشريط على الهاتف", "Grid, a rail on phones"],
          ["bento", "أول قسم كبير", "First one large"],
          ["panels", "لوحات ملوّنة", "Coloured panels"],
        ], opts.layout ?? "grid"),
        { id: "columns", type: "range", label: bi("عدد الأقسام في الصف (على الكمبيوتر)", "Categories per row (computer)"), min: 2, max: 8, step: 1, default: columns },
        choice("shape", ["شكل الصورة", "Photo shape"], [
          ["tall", "طولية", "Tall"],
          ["portrait", "طولية أكثر", "Portrait"],
          ["square", "مربعة", "Square"],
          ["landscape", "عرضية", "Landscape"],
          ["circle", "دائرة", "Circle"],
          ["ring", "دائرة بإطار", "Circle in a ring"],
        ], opts.shape ?? "tall"),
        choice("label", ["مكان الاسم", "Name position"], [
          ["below", "تحت الصورة", "Under the photo"],
          ["on", "على الصورة", "On the photo"],
          ["fade", "على ظل غامق", "On a dark fade"],
          ["row", "في سطر مع العدد", "In a row with the count"],
          ["card", "في كارت", "On a card"],
        ], opts.label ?? "below"),
        choice("align", ["مكان العنوان", "Heading position"], [["start", "في البداية", "At the start"], ["center", "في المنتصف", "Centred"]]),
        choice("tone", ["اللون", "Colour"], [["page", "لون الصفحة", "Page"], ["shelf", "لون هادئ", "Soft"]]),
        choice("head", ["مكان العنوان على الكمبيوتر", "Heading on a computer"], [["top", "فوق الأقسام", "Over the categories"], ["start", "عمود في البداية", "A column at the start"]]),
        { id: "cta", type: "text", label: bi("نص صغير تحت كل اسم", "Small link under each name"), default: bi("", "") },
        { id: "show_count", type: "checkbox", label: bi("عدد المنتجات", "Product count"), default: false },
        { id: "numbers", type: "checkbox", label: bi("أرقام على الصور", "Numbers on the photos"), default: false },
      ],
    },
  };
}
