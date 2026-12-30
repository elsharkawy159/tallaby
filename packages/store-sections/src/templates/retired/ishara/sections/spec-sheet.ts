/**
 * The spec sheet (Ishara's signature section, `KitSection` shape; spec
 * `docs/superpowers/specs/2026-12-16-demand-led-themes.md` §3.2): two to four
 * of the store's phones side by side, the way the back of a phone box reads,
 * with the rows a phone shopper asks about first (screen, storage, battery,
 * camera...).
 *
 * - The columns are the store's own products (`items`, a `product_list`, up to
 *   four): each column head is the product's own photo on the site's product
 *   stage, its name, its price (`money`, the lowest variant price as on every
 *   card) and a "sold out" mark, all from the product, linked to its page. The
 *   foot of each column links to the product page (`more`): phones have
 *   storage and colour options, so the choice is made there; this section
 *   never adds to the cart. Fewer than two products draws nothing.
 * - The rows are the seller's: up to six row names (`row_1`…`row_6`) and one
 *   `phone` block per phone (`match`, `v1`…`v6`). A column shows the values of
 *   the first block whose `match` is part of the product's name (Liquid
 *   `contains`), so values follow the product, not its place: a new phone in
 *   the list never gets another phone's facts. A cell with no value shows a
 *   dash; a row with no name, or with no value for any shown phone, is left
 *   out. No value is ever typed by the section itself.
 * - The heading block (`eyebrow`, `heading`, `line`, "view all" with `button`
 *   and `link`) is the kit's.
 *
 * Phone first: the table scrolls sideways inside its own frame, the row names
 * stay pinned at the reading start (`position: sticky` on the start column,
 * inside the scroller), each phone column snaps, and a short `hint` says so
 * (phones and tablets only). From 900px every column fits the page. A real
 * `<table>`: `th` column and row headers for screen readers (the cleaner keeps no
 * `scope` or `tabindex`; the phone links inside are the keyboard's way along),
 * the scroller a labelled region. Logical properties only; no `:has()`; no
 * script (CLAUDE.md rule 9). Motion marks: the heading and line reveal, the
 * sheet reveals as one piece (a mask on `refined`); no scroll effect, so the
 * sticky column never moves. No React here.
 */
import type { KitSection } from "../../../kit/compose";
import { bi, tr } from "../../../kit/snippets/i18n";
import { MO, moWords } from "../../../kit/snippets/motion-parts";
import { BASE_CSS } from "../../../kit/styles/base";

/** Rows a sheet can hold, phones a sheet can compare, and `phone` blocks it holds. */
export const SPEC_ROWS = 6;
export const SPEC_COLUMNS = 4;
export const SPEC_PHONES = 8;

const LINE = "var(--sf-line, color-mix(in srgb, var(--sf-ink) 16%, transparent))";
const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 6%, var(--sf-paper, #fff)))";
const PAD = "clamp(20px, 4vw, 64px)";
/** The row-name column on a phone; the phone columns snap after it. */
const LABEL_W = "clamp(96px, 26vw, 132px)";
const rows = Array.from({ length: SPEC_ROWS }, (_, i) => i + 1);

/** `v` (the value) and `vb` (its block's id) of row `n` for `product`: the first `phone` block whose match is in its name. */
const lookup = (n: number) => `{%- assign v = "" -%}{%- assign vb = "" -%}
{%- for b in section.blocks -%}{%- if b.type == "phone" and b.settings.match != blank -%}{%- if product.title contains b.settings.match -%}{%- assign v = b.settings.v${n} -%}{%- assign vb = b.id -%}{%- break -%}{%- endif -%}{%- endif -%}{%- endfor -%}`;

/** Row `n`: shown when it has a name and a value for at least one shown phone. */
const ROW = (n: number) => `{%- if s.row_${n} != blank -%}
{%- assign shown = false -%}{%- for product in s.items limit: ${SPEC_COLUMNS} -%}${lookup(n)}{%- if v != blank -%}{%- assign shown = true -%}{%- break -%}{%- endif -%}{%- endfor -%}
{%- if shown -%}<tr class="ss__row"><th class="ss__key" data-setting="row_${n}">{{ s.row_${n} }}</th>
{%- for product in s.items limit: ${SPEC_COLUMNS} -%}${lookup(n)}<td class="ss__val">{%- if v != blank -%}<span data-setting="{{ vb }}.v${n}">{{ v }}</span>{%- else -%}<span class="ss__none" aria-hidden="true">–</span><span class="ss__sr">${tr("غير مذكور", "Not listed")}</span>{%- endif -%}</td>{%- endfor -%}
</tr>{%- endif -%}
{%- endif -%}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign n = 0 -%}{%- for product in s.items limit: ${SPEC_COLUMNS} -%}{%- assign n = n | plus: 1 -%}{%- endfor -%}
{%- if n > 1 -%}
{%- assign has_all = false -%}{%- if s.button != blank and s.link != blank -%}{%- assign has_all = true -%}{%- endif -%}
<section class="ss ss--n{{ n }}" dir="{{ shop.dir }}">
<div class="wrap ss__top">
{%- if s.eyebrow != blank or s.heading != blank or s.line != blank or has_all -%}<div class="ss__head">
<div class="ss__words">
{%- if s.eyebrow != blank -%}<p class="ss__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="ss__title" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="ss__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
</div>
{%- if has_all -%}<a class="ss__all" href="{{ s.link }}" data-setting="button"${MO.text}>{{ s.button }}</a>{%- endif -%}
</div>{%- endif -%}
</div>
<div class="wrap ss__body">
<div class="ss__sheet"${MO.media}>
<div class="ss__scroll" role="region" aria-label="{% if s.heading != blank %}{{ s.heading }}{% else %}${tr("مقارنة المنتجات", "Product comparison")}{% endif %}">
<table class="ss__table">
<thead><tr><td class="ss__corner"></td>
{%- for product in s.items limit: ${SPEC_COLUMNS} -%}<th class="ss__col"><a class="ss__ph" href="{{ product.url }}">
<span class="ss__stage">{%- if product.featured_image -%}<img src="{{ product.featured_image | image_url }}" alt="{{ product.featured_image.alt }}" loading="lazy" decoding="async" sizes="(min-width: 900px) 20vw, 46vw">{%- endif -%}</span>
<span class="ss__name">{{ product.title }}</span></a>
<span class="ss__price">{{ product.price | money }}</span>
{%- unless product.available -%}{%- if s.sold != blank -%}<span class="ss__sold" data-setting="sold">{{ s.sold }}</span>{%- endif -%}{%- endunless -%}
</th>{%- endfor -%}
</tr></thead>
<tbody>
${rows.map(ROW).join("\n")}
{%- if s.more != blank -%}<tr class="ss__go"><td class="ss__corner"></td>{%- for product in s.items limit: ${SPEC_COLUMNS} -%}<td class="ss__val"><a class="ss__more" href="{{ product.url }}" data-setting="more">{{ s.more }}<span class="ss__sr"> {{ product.title }}</span></a></td>{%- endfor -%}</tr>{%- endif -%}
</tbody>
</table>
</div>
</div>
{%- if s.hint != blank -%}<p class="ss__hint" data-setting="hint">{{ s.hint }}</p>{%- endif -%}
</div>
</section>
{%- endif -%}`;

const CSS = `${BASE_CSS}
.ss { box-sizing: border-box; background: var(--sf-paper, #fff); color: var(--sf-ink); }
.ss *, .ss *::before, .ss *::after { box-sizing: border-box; }
.ss__top { padding-block-end: 0; }
.ss__head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 16px 32px; }
.ss__words { display: flex; flex-direction: column; gap: 10px; max-inline-size: 36rem; }
.ss__eyebrow { color: var(--sf-brand); font-size: 15px; font-weight: 700; }
.ss__line { color: var(--sf-muted); font-size: clamp(15px, 1.15vw, 17px); }
.ss__all { display: inline-flex; align-items: center; min-block-size: 44px; padding-inline: 22px; border: 1px solid var(--sf-ink); border-radius: 999px; color: var(--sf-ink); font-weight: 700; text-decoration: none; }
.ss__all:hover { background: var(--sf-ink); color: var(--sf-paper, #fff); }
.ss__body { padding-block-start: clamp(24px, 3vw, 40px); }
.ss__sheet { overflow: hidden; border: 1px solid ${LINE}; border-radius: calc(var(--sf-radius) * 1.25); background: var(--sf-paper, #fff); }
.ss__scroll { position: relative; overflow-x: auto; overscroll-behavior-inline: contain; scroll-snap-type: x proximity; scroll-padding-inline-start: ${LABEL_W}; scrollbar-width: thin; }
.ss__table { inline-size: max-content; min-inline-size: 100%; border-collapse: separate; border-spacing: 0; font-variant-numeric: tabular-nums; }
.ss__corner, .ss__col, .ss__key, .ss__val { text-align: start; vertical-align: top; }
.ss__corner { padding: 0; }
.ss__col { font-weight: 400; }
.ss__corner, .ss__key { position: sticky; inset-inline-start: 0; z-index: 2; inline-size: ${LABEL_W}; min-inline-size: ${LABEL_W}; max-inline-size: ${LABEL_W}; background: var(--sf-paper, #fff); border-inline-end: 1px solid ${LINE}; }
.ss__col { inline-size: 46vw; min-inline-size: 46vw; max-inline-size: 46vw; padding: 14px 14px 18px; scroll-snap-align: start; border-inline-start: 1px solid ${LINE}; background: ${SHELF}; }
.ss__col:first-of-type { border-inline-start: 0; }
.ss__ph { display: flex; flex-direction: column; gap: 12px; color: inherit; text-decoration: none; }
.ss__stage { display: block; overflow: hidden; aspect-ratio: var(--sf-stage-ratio, 3 / 4); border-radius: var(--sf-radius); background: var(--sf-stage-bg, var(--sf-paper, #fff)); }
.ss__stage img { inline-size: 100%; block-size: 100%; object-fit: var(--sf-stage-fit, contain); padding: var(--sf-stage-pad, 0px); transition: transform 0.5s ease; }
.ss__ph:hover .ss__stage img { transform: scale(1.03); }
.ss__ph:focus-visible { outline: 3px solid var(--sf-brand); outline-offset: 3px; border-radius: var(--sf-radius); }
.ss__name { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; font-family: var(--sf-font-heading); font-size: clamp(15px, 1.2vw, 18px); font-weight: 700; line-height: 1.45; overflow-wrap: anywhere; }
.ss__ph:hover .ss__name { color: var(--sf-brand); }
.ss__price { display: block; margin-block-start: 6px; color: var(--sf-brand); font-weight: 700; font-size: 16px; }
.ss__sold { display: inline-block; margin-block-start: 8px; padding: 3px 10px; border-radius: 999px; background: var(--sf-ink); color: var(--sf-paper, #fff); font-size: 12px; font-weight: 700; }
.ss__key { padding: 14px 14px; color: var(--sf-muted); font-size: 13px; font-weight: 600; line-height: 1.45; overflow-wrap: anywhere; }
.ss__val { padding: 14px; border-inline-start: 1px solid ${LINE}; font-family: var(--sf-font-heading); font-size: clamp(16px, 1.3vw, 19px); font-weight: 700; line-height: 1.4; overflow-wrap: anywhere; }
.ss__row > *, .ss__go > * { border-block-start: 1px solid ${LINE}; }
.ss__row:nth-child(even) .ss__val { background: color-mix(in srgb, ${SHELF} 45%, var(--sf-paper, #fff)); }
.ss__none { color: var(--sf-muted); font-weight: 400; }
.ss__go .ss__val { font-family: inherit; font-size: 15px; }
.ss__more { display: inline-flex; align-items: center; min-block-size: 44px; padding-inline: 18px; border-radius: 999px; background: var(--sf-brand); color: var(--sf-brand-ink, #fff); font-weight: 700; text-decoration: none; }
.ss__more:hover { background: var(--sf-ink); color: var(--sf-paper, #fff); }
.ss__more:focus-visible { outline: 3px solid var(--sf-ink); outline-offset: 3px; }
.ss__sr { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.ss__hint { margin-block-start: 12px; color: var(--sf-muted); font-size: 13px; }
@media (min-width: 900px) {
  .ss__table { inline-size: 100%; table-layout: fixed; }
  .ss__corner, .ss__key { inline-size: 200px; min-inline-size: 200px; max-inline-size: 200px; }
  .ss__col { inline-size: auto; min-inline-size: 0; max-inline-size: none; padding: 20px 20px 24px; }
  .ss__key, .ss__val { padding: 16px 20px; }
  .ss__key { font-size: 14px; }
  .ss--n2 .ss__table { max-inline-size: 960px; }
  .ss__hint { display: none; }
}
@media (prefers-reduced-motion: reduce) { .ss__stage img { transition: none; } .ss__ph:hover .ss__stage img { transform: none; } }`;

const TEXT = (id: string, ar: string, en: string, value: [string, string] = ["", ""]) => ({ id, type: "text", label: bi(ar, en), default: bi(...value) });

export function specSheet(): KitSection {
  return {
    // The heading block (`.wrap.ss__top`) holds the top space, the sheet's wrapper the bottom.
    style: { space: { start: ".ss__top", end: ".ss__body" }, width: ".ss__top, .ss__body" },
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("جدول مقارنة المواصفات", "Spec comparison"),
      settings: [
        TEXT("eyebrow", "سطر صغير فوق العنوان", "Small line over the heading"),
        TEXT("heading", "العنوان", "Heading", ["قارن بين المنتجات", "Compare products"]),
        TEXT("line", "الوصف", "Description"),
        TEXT("button", "نص رابط عرض الكل", "View-all text", ["عرض الكل", "View all"]),
        { id: "link", type: "url", label: bi("رابط عرض الكل", "View-all link") },
        { id: "items", type: "product_list", label: bi("المنتجات (من ٢ إلى ٤)", "Products (2 to 4)"), default: { source: "newest", limit: 3 }, limit: SPEC_COLUMNS },
        ...rows.map((n) => TEXT(`row_${n}`, `اسم الصف ${n} (مثل: الشاشة)`, `Row ${n} name (like: Screen)`)),
        TEXT("more", "نص زر صفحة المنتج", "Product page button text", ["التفاصيل", "Details"]),
        TEXT("sold", "علامة نفاد الكمية", "Sold-out mark", ["نفدت الكمية", "Sold out"]),
        TEXT("hint", "تلميح على الهاتف", "Hint on phones", ["مرّر الجدول جانبًا لرؤية كل المنتجات", "Scroll the table sideways to see every product"]),
      ],
      blocks: [
        {
          type: "phone",
          name: bi("مواصفات منتج", "Product specs"),
          settings: [
            TEXT("match", "اسم المنتج أو جزء منه", "The product's name, or part of it"),
            ...rows.map((n) => TEXT(`v${n}`, `قيمة الصف ${n}`, `Row ${n} value`)),
          ],
        },
      ],
      max_blocks: SPEC_PHONES,
    },
  };
}
