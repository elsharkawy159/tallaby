/**
 * Products as a list of cards under a heading: a grid (2 across on a phone,
 * `columns` from 900px), a sideways rail, or a grid that swipes on phones. A
 * store with no products draws nothing. It is also the kit's product rail
 * (`productsRail()` below): one composed file for both (F-146f).
 *
 * Runtime settings (F-146f; `cardStyle` was a build-time option):
 * - `layout`: `grid`, `rail` (sideways on every screen; snaps, the next card
 *   peeks, no JavaScript) or `grid-rail` (a rail on phones, a grid from 768px).
 * - `columns`: 2–6 across on a computer (5 and 6 from 1200px, 4 before);
 *   always 2 on a phone; on the rail, how many fit before it scrolls. A
 *   store with fewer products than that (two at least) shows them that many
 *   across from 900px, so a short row grows instead of leaving empty slots
 *   (`pg--fit-N`, 2026-12-15, as F-143j did for the tree rails); two or
 *   three grow to 20rem at most (owner, 2026-12-24).
 * - `align`: the heading at the `start` or `center`; `tone`: the page colour
 *   or a `shelf` band; `eyebrow`: a small line over the heading.
 * - `all_position`: "View all" at the end of the heading (`head`) or as an
 *   outlined button under the list (`foot`).
 * - `links`: quick links over the list, from the `link` blocks or the
 *   `categories` list, drawn as `pills`, `underline` or `chips` (the first
 *   one stands out). They are links, not tabs: each opens its page.
 * - `title_from: category`: the heading and "View all" come from the first
 *   record of `categories` (its name and page), for a list of that category's
 *   products. The products are their own setting (`items` with `source:
 *   category`), so the two are set together (docs/plans/liquid-library/products.md §4 risk 1).
 * - the card's settings (`card_style`, `photo_ratio`, …, `product-card.ts`).
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { choice } from "../snippets/hero-parts";
import { bi, tr } from "../snippets/i18n";
import { MO } from "../snippets/motion-parts";
import { cardStyleOf, productCard, productCardCss, productCardSettings, type CardStyle } from "../snippets/product-card";
import { eyebrowSetting, productSettings, productsCss, SHELF_BG } from "../snippets/product-parts";

export type ProductsLayout = "grid" | "rail" | "grid-rail";

const PAD = "clamp(20px, 4vw, 64px)";
const GAP = "clamp(12px, 1.8vw, 24px)";
const RAIL = `display: flex; gap: ${GAP}; overflow-x: auto; scroll-snap-type: x mandatory; scroll-padding-inline: ${PAD}; scrollbar-width: none; overscroll-behavior-x: contain;`;
const RAIL_ITEM = "flex: 0 0 auto; inline-size: clamp(150px, 56vw, 248px); scroll-snap-align: start;";
const cols = (n: number) => `grid-template-columns: repeat(${n}, minmax(0, 1fr));`;
const railWidth = (n: number) => `inline-size: calc((100% - ${n - 1} * ${GAP}) / ${n});`;

const CSS = `${BASE_CSS}
${productsCss("pg")}
.pg__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(22px, 3vw, 44px) clamp(10px, 1.6vw, 24px); }
@media (min-width: 900px) { .pg__list { grid-template-columns: repeat(4, minmax(0, 1fr)); } ${[2, 3].map((n) => `.pg--cols-${n} .pg__list { ${cols(n)} }`).join(" ")} }
@media (min-width: 1200px) { ${[5, 6].map((n) => `.pg--cols-${n} .pg__list { ${cols(n)} }`).join(" ")} }
.pg--rail .pg__list { ${RAIL} }
.pg__list::-webkit-scrollbar { display: none; }
.pg--rail .pg__item { ${RAIL_ITEM} }
@media (min-width: 900px) { ${[2, 3, 4].map((n) => `.pg--rail.pg--cols-${n} .pg__item { ${railWidth(n)} }`).join(" ")} .pg--rail.pg--cols-5 .pg__item, .pg--rail.pg--cols-6 .pg__item { ${railWidth(4)} } }
@media (min-width: 1200px) { ${[5, 6].map((n) => `.pg--rail.pg--cols-${n} .pg__item { ${railWidth(n)} }`).join(" ")} }
@media (max-width: 767px) { .pg--grid-rail .pg__list { ${RAIL} } .pg--grid-rail .pg__item { ${RAIL_ITEM} } }
.pg--tone-shelf { background: ${SHELF_BG}; }
.pg--align-center .pg__head { flex-direction: column; align-items: center; text-align: center; }
.pg--align-center .pg__eyebrow, .pg--align-center .pg__line { margin-inline: auto; text-align: center; }
.pg__links { display: flex; flex-wrap: wrap; gap: 8px; margin-block-start: 18px; }
.pg--align-center .pg__links { justify-content: center; }
.pg__tab { display: inline-flex; align-items: center; min-block-size: 44px; padding-inline: 18px; color: var(--sf-ink); font-weight: 600; text-decoration: none; }
.pg__links--pills .pg__tab { border-radius: 999px; background: ${SHELF_BG}; }
.pg--tone-shelf .pg__links--pills .pg__tab { background: var(--sf-paper, #fff); }
.pg__links--pills .pg__tab--first { background: var(--sf-brand); color: var(--sf-brand-ink); }
.pg--tone-shelf .pg__links--pills .pg__tab--first { background: var(--sf-brand); }
.pg__links--chips .pg__tab { border: 1px solid color-mix(in srgb, var(--sf-ink) 22%, transparent); border-radius: 999px; }
.pg__links--chips .pg__tab--first { border-color: var(--sf-ink); background: var(--sf-ink); color: var(--sf-paper, #fff); }
.pg__links--underline { gap: 0 24px; border-block-end: 1px solid color-mix(in srgb, var(--sf-ink) 14%, transparent); }
.pg__links--underline .pg__tab { padding-inline: 0; margin-block-end: -1px; border-block-end: 2px solid transparent; color: var(--sf-muted); font-weight: 500; }
.pg__links--underline .pg__tab--first { border-block-end-color: var(--sf-ink); color: var(--sf-ink); font-weight: 700; }
.pg__tab:hover { text-decoration: underline; text-underline-offset: 0.22em; }
.pg__foot { display: flex; justify-content: center; padding-inline: ${PAD}; padding-block-end: clamp(36px, 4.5vw, 72px); }
.pg--foot .pg__list { padding-block-end: clamp(24px, 3vw, 40px); }
.pg__more { background: transparent; color: var(--sf-ink); border: 1px solid var(--sf-ink); }
.pg__more:hover { background: var(--sf-ink); color: var(--sf-paper, #fff); }
${productCardCss()}`;

/**
 * Appended after `CSS`: fewer products than `columns` (`pg--fit-N`, N ≥ 2) show N
 * across, or 4 at most below 1200px like every grid here.
 */
const FIT_CSS = `
@media (min-width: 900px) { ${[2, 3].map((n) => `.pg--fit-${n} .pg__list { grid-template-columns: repeat(${n}, minmax(0, 20rem)); } .pg--rail.pg--fit-${n} .pg__item { ${railWidth(n)} max-inline-size: 20rem; }`).join(" ")} }
@media (min-width: 1200px) { ${[4, 5].map((n) => `.pg--fit-${n} .pg__list { ${cols(n)} } .pg--rail.pg--fit-${n} .pg__item { ${railWidth(n)} }`).join(" ")} }`;

const LINK_OK = `b.type == "link" and b.settings.label != blank and b.settings.url != blank`;

const markup = (fit: boolean) => `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
{%- assign pg_title = s.heading -%}{%- assign pg_url = s.link -%}
{%- if s.title_from == "category" -%}{%- for c in s.categories limit: 1 -%}{%- assign pg_title = c.title -%}{%- assign pg_url = c.url -%}{%- endfor -%}{%- endif -%}
{%- assign has_all = false -%}{%- if s.button != blank and pg_url != blank -%}{%- assign has_all = true -%}{%- endif -%}
{%- assign all_head = false -%}{%- assign all_foot = false -%}{%- if has_all -%}{%- if s.all_position == "foot" -%}{%- assign all_foot = true -%}{%- else -%}{%- assign all_head = true -%}{%- endif -%}{%- endif -%}
{%- assign n_links = 0 -%}
{%- if s.links == "blocks" -%}{%- for b in section.blocks -%}{%- if ${LINK_OK} -%}{%- assign n_links = n_links | plus: 1 -%}{%- endif -%}{%- endfor -%}
{%- elsif s.links == "categories" -%}{%- assign n_links = s.categories.size -%}{%- endif -%}
${fit ? `{%- assign pg_n = s.items.size -%}{%- assign pg_cols = s.columns | plus: 0 -%}
` : ""}<section class="pg pg--{{ s.layout }} pg--cols-{{ s.columns }} pg--align-{{ s.align }} pg--tone-{{ s.tone }}{% if all_foot %} pg--foot{% endif %}${fit ? `{% if pg_n > 1 and pg_n < pg_cols %} pg--fit-{{ pg_n }}{% endif %}` : ""}" dir="{{ shop.dir }}">
<div class="wrap pg__wrap">
{%- if s.eyebrow != blank -%}<p class="pg__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if pg_title != blank or all_head -%}<div class="pg__head">{%- if pg_title != blank -%}<h2 class="pg__title"{% if s.title_from != "category" %} data-setting="heading"{% endif %}>{{ pg_title }}</h2>{%- endif -%}{%- if all_head -%}<a class="link pg__all" href="{{ pg_url }}" data-setting="button">{{ s.button }}</a>{%- endif -%}</div>{%- endif -%}
{%- if s.line != blank -%}<p class="pg__line muted" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
{%- if n_links > 0 -%}<nav class="pg__links pg__links--{{ s.links_style }}" aria-label="${tr("روابط سريعة", "Quick links")}">
{%- if s.links == "blocks" -%}{%- assign n = 0 -%}{%- for b in section.blocks -%}{%- if ${LINK_OK} -%}<a class="pg__tab{% if n == 0 %} pg__tab--first{% endif %}" href="{{ b.settings.url }}" data-setting="{{ b.id }}.label">{{ b.settings.label }}</a>{%- assign n = n | plus: 1 -%}{%- endif -%}{%- endfor -%}
{%- else -%}{%- for c in s.categories -%}<a class="pg__tab{% if forloop.first %} pg__tab--first{% endif %}" href="{{ c.url }}">{{ c.title }}</a>{%- endfor -%}{%- endif -%}
</nav>{%- endif -%}
</div>
<ul class="pg__list">
{%- for product in s.items -%}
<li class="pg__item">${productCard({ sizes: "(min-width: 900px) 25vw, 56vw" })}</li>
{%- endfor -%}
</ul>
{%- if all_foot -%}<div class="pg__foot"><a class="button pg__more" href="{{ pg_url }}" data-setting="button">{{ s.button }}</a></div>{%- endif -%}
</section>
{%- endif -%}`;

/**
 * `cardStyle`, `layout` and `count` (products shown by default) set the
 * defaults of `card_style`, `layout` and `items`, so a theme's call site still
 * works; a theme sets them as settings instead (one composed file).
 * `fitShortRows: false` keeps the source from before short rows grew
 * (2026-12-15), byte for byte: Tallaby Classic's captured v11 build holds it
 * (CLAUDE.md rule 12).
 */
export function productsGrid(opts: { cardStyle?: CardStyle; layout?: ProductsLayout; count?: number; fitShortRows?: boolean } = {}): KitSection {
  const fit = opts.fitShortRows ?? true;
  const layout: ProductsLayout = opts.layout === "rail" || opts.layout === "grid-rail" ? opts.layout : "grid";
  return {
    markup: markup(fit),
    css: fit ? CSS + FIT_CSS : CSS,
    schema: {
      name: bi("شبكة المنتجات", "Product grid"),
      settings: [
        ...productSettings(opts.count ?? 4),
        eyebrowSetting(),
        choice("layout", ["الترتيب", "Layout"], [["grid", "شبكة", "Grid"], ["rail", "شريط يتحرك للجنب", "Sideways rail"], ["grid-rail", "شبكة، وشريط على الهاتف", "Grid, a rail on phones"]], layout),
        { id: "columns", type: "range", label: bi("عدد المنتجات في الصف (على الكمبيوتر)", "Products per row (computer)"), min: 2, max: 6, step: 1, default: 4 },
        choice("align", ["مكان العنوان", "Heading position"], [["start", "في البداية", "At the start"], ["center", "في المنتصف", "Centred"]]),
        choice("tone", ["اللون", "Colour"], [["page", "لون الصفحة", "Page"], ["shelf", "لون هادئ", "Soft"]]),
        choice("all_position", ["مكان «عرض الكل»", "“View all” position"], [["head", "بجانب العنوان", "Beside the heading"], ["foot", "زر تحت المنتجات", "Button under the products"]]),
        choice("links", ["روابط سريعة فوق المنتجات", "Quick links over the products"], [["none", "بدون", "None"], ["blocks", "روابط أكتبها", "Links I add"], ["categories", "أقسام المتجر", "Store categories"]]),
        choice("links_style", ["شكل الروابط", "Links style"], [["pills", "أزرار ممتلئة", "Filled pills"], ["underline", "خط تحت الأول", "Underlined"], ["chips", "أزرار بإطار", "Outlined chips"]]),
        { id: "categories", type: "collection_list", label: bi("الأقسام", "Categories"), limit: 8 },
        choice("title_from", ["العنوان من", "Heading from"], [["text", "النص المكتوب", "The text above"], ["category", "اسم أول قسم في القائمة", "The first category's name"]]),
        ...productCardSettings(cardStyleOf(opts.cardStyle)),
      ],
      blocks: [
        {
          type: "link", name: bi("رابط", "Link"),
          settings: [
            { id: "label", type: "text", label: bi("النص", "Text"), default: bi("", "") },
            { id: "url", type: "url", label: bi("الرابط", "Link") },
          ],
        },
      ],
      max_blocks: 6,
    },
  };
}

/** The rail: the grid with `layout: rail` and eight products by default (kept for call sites; F-146f). */
export function productsRail(opts: { cardStyle?: CardStyle } = {}): KitSection {
  return productsGrid({ cardStyle: opts.cardStyle, layout: "rail", count: 8 });
}
