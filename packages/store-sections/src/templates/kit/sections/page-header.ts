/**
 * Page header: the top of an inner page or a category page. A breadcrumb
 * (the store's home, an optional middle step, the title), the title as the
 * page's `h1`, a line, an optional link, and per layout a photo, link chips,
 * the store's categories or products.
 *
 * The Liquid objects carry no page title (`code/liquid-objects.ts`: no `page`
 * object, and `menu.links[].active` is always false), so the title is a
 * setting. When the seller picks a category (`collection`), its real name,
 * photo and product count fill the title, the photo and the count unless
 * the seller writes their own; the count is drawn only from a picked category,
 * never typed.
 *
 * - `layout`: `plain` (on the page), `panel` (a tinted panel, the photo in a
 *   circle), `image` (a wide photo with the words on a paper plate), `chips`
 *   (link chips with small photos under the title), `brand` (a brand band, the
 *   title large, three product photos), `centered` (centred, the store's
 *   categories as tabs), `split` (the words beside three product photos),
 *   `toolbar` (one ruled bar: the title and count, then the chips) or `count`
 *   (the count large in a circle beside the words).
 * - `tone`: `page`, `shelf` or `brand`. `show_crumbs`: the breadcrumb.
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { choice } from "../snippets/hero-parts";
import { bi, tr } from "../snippets/i18n";
import { MO } from "../snippets/motion-parts";

const ARROW = `<svg class="ph__arrow" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="M13 6l6 6-6 6"/></svg>`;

const SEP = `<li class="ph__sep" aria-hidden="true">{%- if shop.dir == "rtl" -%}‹{%- else -%}›{%- endif -%}</li>`;

const CRUMBS = `{%- if s.show_crumbs -%}<nav class="ph__crumbs" aria-label="${tr("مسار الصفحة", "Breadcrumb")}"><ol>
<li><a href="{{ routes.root_url }}">${tr("الرئيسية", "Home")}</a></li>
{%- if s.crumb != blank -%}${SEP}<li>{%- if s.crumb_link != blank -%}<a href="{{ s.crumb_link }}" data-setting="crumb">{{ s.crumb }}</a>{%- else -%}<span data-setting="crumb">{{ s.crumb }}</span>{%- endif -%}</li>{%- endif -%}
{%- if title != blank -%}${SEP}<li><span aria-current="page"{% if s.title != blank %} data-setting="title"{% endif %}>{{ title }}</span></li>{%- endif -%}
</ol></nav>{%- endif -%}`;

const TITLE = `{%- if title != blank -%}<h1 class="ph__title"{% if s.title != blank %} data-setting="title"{% endif %}>{{ title }}</h1>{%- endif -%}`;
const LINE = `{%- if s.line != blank -%}<p class="ph__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}`;
const COUNT = `{%- if has_count -%}<p class="ph__count" data-setting="count_label">{{ count_text }}</p>{%- endif -%}`;
const ACTION = `{%- if has_btn -%}<a class="ph__link" href="{{ s.link }}"><span data-setting="button">{{ s.button }}</span>${ARROW}</a>{%- endif -%}`;

const IMG = (cls: string, sizes: string) =>
  `<img class="${cls}" src="{{ img | image_url }}" alt="{{ s.image_alt }}" loading="eager" decoding="async" sizes="${sizes}"{% if s.image != blank %} data-setting="image"{% endif %}>`;

const CHIPS = `{%- if chips > 0 -%}<ul class="ph__chips">{%- for b in section.blocks -%}{%- if b.type == "chip" and b.settings.label != blank and b.settings.link != blank -%}<li><a class="ph__chip{% if b.settings.image != blank %} ph__chip--img{% endif %}" href="{{ b.settings.link }}">{%- if b.settings.image != blank -%}<img src="{{ b.settings.image | image_url }}" alt="" loading="lazy" decoding="async" sizes="36px" data-setting="{{ b.id }}.image">{%- endif -%}<span data-setting="{{ b.id }}.label">{{ b.settings.label }}</span></a></li>{%- endif -%}{%- endfor -%}</ul>{%- endif -%}`;

const PRODUCTS = `{%- if has_items -%}<ul class="ph__products">{%- for product in s.items -%}<li${MO.item}><a class="ph__product" href="{{ product.url }}">{%- if product.featured_image -%}<img src="{{ product.featured_image | image_url }}" alt="{{ product.title }}" loading="lazy" decoding="async" sizes="(min-width: 900px) 16vw, 30vw">{%- endif -%}</a></li>{%- endfor -%}</ul>{%- endif -%}`;

const TABS = `{%- if s.categories.size > 0 -%}<nav class="ph__tabs" aria-label="${tr("الأقسام", "Categories")}"><ul>{%- for c in s.categories -%}<li><a href="{{ c.url }}">{{ c.title }}</a></li>{%- endfor -%}</ul></nav>{%- endif -%}`;

const WORDS = `<div class="ph__words">${CRUMBS}${TITLE}${LINE}${ACTION}</div>`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign title = s.title -%}{%- if title == blank and s.collection -%}{%- assign title = s.collection.title -%}{%- endif -%}
{%- assign img = s.image -%}{%- if img == blank and s.collection and s.collection.image -%}{%- assign img = s.collection.image -%}{%- endif -%}
{%- assign has_img = false -%}{%- if img != blank -%}{%- if s.layout == "panel" or s.layout == "image" -%}{%- assign has_img = true -%}{%- endif -%}{%- endif -%}
{%- assign has_count = false -%}{%- if s.show_count and s.collection -%}{%- if s.layout == "brand" or s.layout == "toolbar" or s.layout == "count" -%}{%- assign has_count = true -%}{%- assign count_text = s.count_label | replace: "[count]", s.collection.products_count -%}{%- if s.count_label == blank -%}{%- assign count_text = s.collection.products_count -%}{%- endif -%}{%- endif -%}{%- endif -%}
{%- assign has_btn = false -%}{%- if s.button != blank and s.link != blank -%}{%- assign has_btn = true -%}{%- endif -%}
{%- assign chips = 0 -%}{%- if s.layout == "chips" or s.layout == "toolbar" -%}{%- for b in section.blocks -%}{%- if b.type == "chip" and b.settings.label != blank and b.settings.link != blank -%}{%- assign chips = chips | plus: 1 -%}{%- endif -%}{%- endfor -%}{%- endif -%}
{%- assign has_items = false -%}{%- if s.layout == "brand" or s.layout == "split" -%}{%- if s.items.size > 0 -%}{%- assign has_items = true -%}{%- endif -%}{%- endif -%}
{%- if title != blank or s.line != blank or has_img or chips > 0 -%}
<section class="ph ph--{{ s.layout }} ph--tone-{{ s.tone }}{% if has_img %} ph--img{% endif %}{% if has_items %} ph--items{% endif %}{% if has_count %} ph--count{% endif %}" dir="{{ shop.dir }}" aria-label="${tr("رأس الصفحة", "Page header")}">
<div class="wrap ph__wrap">
{%- case s.layout -%}
{%- when "panel" -%}<div class="ph__panel">${WORDS}{%- if has_img -%}<div class="ph__circle">${IMG("ph__img", "(min-width: 900px) 200px, 110px")}</div>{%- endif -%}</div>
{%- when "image" -%}<div class="ph__banner">{%- if has_img -%}${IMG("ph__img", "(min-width: 1200px) 1200px, 100vw")}{%- endif -%}<div class="ph__plate">${WORDS}</div></div>
{%- when "chips" -%}${WORDS}${CHIPS}
{%- when "brand" -%}<div class="ph__top">${CRUMBS}</div><div class="ph__row"><div class="ph__words">${TITLE}</div><div class="ph__side">${COUNT}${LINE}${ACTION}</div></div>${PRODUCTS}
{%- when "centered" -%}${WORDS}${TABS}
{%- when "split" -%}<div class="ph__split">${WORDS}${PRODUCTS}</div>
{%- when "toolbar" -%}${CRUMBS}<div class="ph__bar"><div class="ph__cell"><div class="ph__words">${TITLE}${COUNT}</div></div>{%- if chips > 0 -%}<div class="ph__cell ph__cell--chips">${CHIPS}</div>{%- endif -%}</div>{%- if s.line != blank or has_btn -%}<div class="ph__under">${LINE}${ACTION}</div>{%- endif -%}
{%- when "count" -%}<div class="ph__row">${WORDS}{%- if has_count -%}<div class="ph__big"><span class="ph__big-num">{{ s.collection.products_count }}</span>{%- if s.count_word != blank -%}<span class="ph__big-word" data-setting="count_word">{{ s.count_word }}</span>{%- endif -%}</div>{%- endif -%}</div>
{%- else -%}${WORDS}
{%- endcase -%}
</div>
</section>
{%- endif -%}`;

const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 5%, var(--sf-paper, #fff)))";
const PAPER = "var(--sf-paper, #fff)";
const RADIUS = "calc(var(--sf-radius, 8px) + 20px)";

const CSS = `${BASE_CSS}
.ph { --ph-bg: ${PAPER}; --ph-ink: var(--sf-ink); --ph-muted: var(--sf-muted); --ph-panel: ${SHELF}; --ph-line: color-mix(in srgb, var(--sf-ink) 12%, transparent); box-sizing: border-box; background: var(--ph-bg); color: var(--ph-ink); }
.ph *, .ph *::before, .ph *::after { box-sizing: border-box; }
.ph--tone-shelf { --ph-bg: ${SHELF}; --ph-panel: ${PAPER}; }
.ph--tone-brand { --ph-bg: var(--sf-brand); --ph-ink: var(--sf-brand-ink); --ph-muted: color-mix(in srgb, var(--sf-brand-ink) 80%, transparent); --ph-panel: color-mix(in srgb, var(--sf-brand-ink) 12%, transparent); --ph-line: color-mix(in srgb, var(--sf-brand-ink) 24%, transparent); }
.ph__wrap { display: flex; flex-direction: column; gap: clamp(16px, 2vw, 24px); padding-block: clamp(24px, 3.4vw, 48px); }
.ph__words { display: flex; flex-direction: column; align-items: flex-start; gap: 12px; min-inline-size: 0; }
.ph__crumbs ol { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; margin: 0; padding: 0; list-style: none; font-size: 14px; color: var(--ph-muted); }
.ph__crumbs a { color: inherit; text-decoration: none; }
.ph__crumbs a:hover { color: var(--ph-ink); text-decoration: underline; }
.ph__crumbs [aria-current] { font-weight: 600; color: var(--ph-ink); }
.ph__title { color: inherit; font-size: clamp(32px, 4.4vw, 64px); font-weight: 800; line-height: 1.15; }
.ph__line { max-inline-size: 40em; color: var(--ph-muted); font-size: clamp(16px, 1.3vw, 19px); }
.ph__count { font-weight: 700; }
.ph__link { display: inline-flex; align-items: center; gap: 8px; min-block-size: 44px; font-weight: 600; color: inherit; text-decoration: underline; }
.ph[dir="rtl"] .ph__arrow { transform: scaleX(-1); }
/* Panel: a tinted panel, the photo in a circle */
.ph__panel { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 12px 24px; padding: clamp(20px, 3vw, 36px) clamp(20px, 3.4vw, 40px); border-radius: ${RADIUS}; background: var(--ph-panel); }
.ph__circle { inline-size: clamp(96px, 16vw, 200px); aspect-ratio: 1; overflow: hidden; border: 6px solid ${PAPER}; border-radius: 50%; background: ${PAPER}; }
.ph__circle .ph__img, .ph__banner .ph__img, .ph__product img { inline-size: 100%; block-size: 100%; object-fit: cover; }
/* Image: a wide photo, the words on a paper plate */
.ph__banner { display: grid; }
.ph__banner .ph__img { aspect-ratio: 16 / 10; border-radius: calc(var(--sf-radius, 8px) + 10px); }
.ph__plate { position: relative; margin-block-start: -32px; margin-inline: 12px; padding: 16px; border-radius: calc(var(--sf-radius, 8px) + 12px); background: ${PAPER}; color: var(--sf-ink); }
.ph--image:not(.ph--img) .ph__plate { margin: 0; background: var(--ph-panel); }
.ph__plate .ph__title { font-size: clamp(26px, 3vw, 44px); }
.ph__plate .ph__crumbs ol, .ph__plate .ph__line { color: var(--sf-muted); }
.ph__plate .ph__crumbs [aria-current] { color: var(--sf-ink); }
/* Chips */
.ph__chips { display: flex; flex-wrap: wrap; gap: 10px; margin: 0; padding: 0; list-style: none; }
.ph__chip { display: inline-flex; align-items: center; gap: 10px; min-block-size: 44px; padding-block: 4px; padding-inline: 16px; border: 1px solid var(--ph-line); border-radius: 999px; color: inherit; font-weight: 600; text-decoration: none; transition: border-color 0.2s ease; }
.ph__chip--img { padding-inline-start: 4px; }
.ph__chip img { inline-size: 36px; block-size: 36px; border-radius: 50%; object-fit: cover; }
.ph__chip:hover { border-color: var(--sf-brand); }
/* Brand band and count: the title beside a side column */
.ph__row { display: flex; flex-direction: column; gap: 12px 24px; }
.ph--brand .ph__title { font-size: clamp(40px, 6vw, 96px); }
.ph__side { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; max-inline-size: 320px; }
.ph__products { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: clamp(8px, 1.2vw, 16px); margin: 0; padding: 0; list-style: none; }
.ph__products li:nth-child(n + 4) { display: none; }
.ph__product { display: block; overflow: hidden; aspect-ratio: 1; border-radius: calc(var(--sf-radius, 8px) + 10px); background: var(--ph-panel); }
.ph--brand .ph__products { display: none; max-inline-size: 720px; }
.ph--brand .ph__product { aspect-ratio: 4 / 3; }
/* Centered with category tabs */
.ph--centered .ph__words { align-items: center; text-align: center; margin-inline: auto; }
.ph--centered .ph__crumbs ol { justify-content: center; }
.ph__tabs { border-block-end: 1px solid var(--ph-line); }
.ph__tabs ul { display: flex; flex-wrap: wrap; justify-content: center; gap: 0 clamp(12px, 2vw, 28px); margin: 0; padding: 0; list-style: none; }
.ph__tabs a { display: flex; align-items: center; min-block-size: 48px; color: var(--ph-muted); font-weight: 500; text-decoration: none; border-block-end: 2px solid transparent; }
.ph__tabs a:hover { color: var(--ph-ink); border-color: currentColor; }
/* Split */
.ph__split { display: grid; gap: 24px; align-items: center; }
.ph--split .ph__products { align-items: end; }
.ph--split .ph__products li:nth-child(2) .ph__product { aspect-ratio: 4 / 5; }
/* Toolbar: one ruled bar */
.ph__bar { display: grid; border: 1px solid var(--ph-line); border-radius: calc(var(--sf-radius, 8px) + 8px); }
.ph__cell { display: flex; align-items: center; padding: 16px 20px; min-inline-size: 0; }
.ph__cell + .ph__cell { border-block-start: 1px solid var(--ph-line); }
.ph--toolbar .ph__words { gap: 2px; }
.ph--toolbar .ph__title { font-size: clamp(24px, 2.4vw, 32px); }
.ph--toolbar .ph__count { font-size: 14px; font-weight: 500; color: var(--ph-muted); }
.ph--toolbar .ph__chip { min-block-size: 40px; }
.ph__under { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 24px; }
/* Count: the count large in a circle */
.ph--count .ph__row { flex-direction: row; align-items: center; justify-content: space-between; }
.ph__big { flex: none; display: grid; place-content: center; justify-items: center; inline-size: clamp(110px, 16vw, 200px); aspect-ratio: 1; border-radius: 50%; background: color-mix(in srgb, var(--sf-brand) 16%, var(--sf-paper, #fff)); color: var(--sf-ink); }
.ph--tone-brand .ph__big { background: var(--sf-brand-ink); color: var(--sf-brand); }
.ph__big-num { font-family: var(--sf-font-heading); font-size: clamp(36px, 5vw, 72px); font-weight: 800; line-height: 1; }
.ph__big-word { font-size: 14px; font-weight: 600; }
@media (min-width: 700px) {
  .ph__plate { position: absolute; inset-block-end: 24px; inset-inline-start: 24px; max-inline-size: 480px; margin: 0; padding: 22px 24px; }
  .ph--image:not(.ph--img) .ph__plate { position: static; max-inline-size: none; }
  .ph__banner { position: relative; }
  .ph__banner .ph__img { aspect-ratio: 21 / 8; min-block-size: 240px; border-radius: ${RADIUS}; }
  .ph--brand .ph__products { display: grid; }
  .ph__row { flex-direction: row; align-items: flex-end; justify-content: space-between; }
}
@media (min-width: 900px) {
  .ph__split { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 48px; }
  .ph__bar { grid-template-columns: minmax(0, 1fr) minmax(0, 2fr); }
  .ph__cell + .ph__cell { border-block-start: 0; border-inline-start: 1px solid var(--ph-line); }
}
@media (prefers-reduced-motion: reduce) {
  .ph__chip { transition: none; }
}`;

const TEXT = (id: string, ar: string, en: string) => ({ id, type: "text", label: bi(ar, en), default: bi("", "") });

export function pageHeader(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("رأس الصفحة", "Page header"),
      settings: [
        choice("layout", ["الترتيب", "Layout"], [
          ["plain", "على الصفحة", "On the page"], ["panel", "لوحة وصورة في دائرة", "Panel with a round photo"], ["image", "صورة عريضة", "Wide photo"],
          ["chips", "روابط سريعة تحت العنوان", "Quick links under the title"], ["brand", "شريط بلون المتجر ومنتجات", "Brand band with products"],
          ["centered", "في المنتصف مع الأقسام", "Centred with categories"], ["split", "النص بجانب منتجات", "Text beside products"],
          ["toolbar", "شريط العنوان والروابط", "Title and links bar"], ["count", "عدد المنتجات في دائرة", "Product count in a circle"],
        ]),
        choice("tone", ["الخلفية", "Background"], [["page", "لون الصفحة", "Page"], ["shelf", "لون هادئ", "Soft"], ["brand", "لون المتجر", "Brand colour"]]),
        { id: "collection", type: "collection", label: bi("القسم (اسمه وصورته وعدد منتجاته)", "Category (its name, photo and product count)") },
        TEXT("title", "العنوان (يحل محل اسم القسم)", "Title (replaces the category name)"),
        { id: "line", type: "textarea", label: bi("الوصف", "Description"), default: bi("", "") },
        { id: "show_crumbs", type: "checkbox", label: bi("إظهار مسار الصفحة", "Show the breadcrumb"), default: true },
        TEXT("crumb", "خطوة وسطى في المسار", "Middle breadcrumb step"),
        { id: "crumb_link", type: "url", label: bi("رابط الخطوة الوسطى", "Middle step link") },
        TEXT("button", "نص الرابط", "Link text"),
        { id: "link", type: "url", label: bi("الرابط", "Link") },
        { id: "image", type: "image_picker", label: bi("الصورة (لوحة، صورة عريضة)", "Photo (panel, wide photo)") },
        TEXT("image_alt", "وصف الصورة", "Image description"),
        { id: "show_count", type: "checkbox", label: bi("إظهار عدد منتجات القسم", "Show the category's product count"), default: true },
        { id: "count_label", type: "text", label: bi("نص العدد ([count] هو العدد)", "Count text ([count] is the number)"), default: bi("[count] منتج", "[count] products") },
        { id: "count_word", type: "text", label: bi("الكلمة تحت العدد الكبير", "Word under the big count"), default: bi("منتج", "products") },
        { id: "items", type: "product_list", label: bi("المنتجات (حتى ٣)", "Products (up to 3)"), limit: 3, default: { source: "newest", limit: 3 } },
        { id: "categories", type: "collection_list", label: bi("الأقسام", "Categories"), default: { source: "all", limit: 6 } },
      ],
      blocks: [
        {
          type: "chip", name: bi("رابط سريع", "Quick link"),
          settings: [
            TEXT("label", "النص", "Text"),
            { id: "link", type: "url", label: bi("الرابط", "Link") },
            { id: "image", type: "image_picker", label: bi("صورة صغيرة", "Small photo") },
          ],
        },
      ],
      max_blocks: 8,
    },
  };
}
