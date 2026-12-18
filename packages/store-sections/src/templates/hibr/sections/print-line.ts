/**
 * The drop line (Hibr's signature section, `KitSection` shape; spec
 * `docs/superpowers/specs/2026-12-16-demand-led-themes.md` §3.2): a graphic-tee
 * brand releases its designs in drops, so the home names the current drop and
 * hangs its pieces up the way a print studio dries its prints, on a cord.
 *
 * - The head (`eyebrow`, `heading`, `date`, `line`, and a link that needs both
 *   `button` and `link`): the drop's name set large, and the date line
 *   (whatever the seller writes: a season, a month, a theme) as a rubber stamp
 *   beside it. Nothing counts down and nothing claims scarcity: the stamp is
 *   plain text.
 * - A wide photo (`image`, `image_alt`) with a registration cross on each
 *   corner, as on a print proof. It can drift as the page scrolls (Motion:
 *   parallax).
 * - The pieces (`items`, a `product_list`; by default the store's featured
 *   products, so the seller picks the drop by featuring its pieces, or points
 *   the list at a category) hang from a cord drawn across the row, each on a
 *   peg in the accent colour (`--sf-sun`), each card a little tilted as a
 *   print on a line hangs (alternating, so the row reads the same in both
 *   directions). A card is the product on the site's product stage, its name
 *   and price; it links to the product and carries no cart button (the home's
 *   main grid has those). On a phone the row swipes sideways and snaps; from
 *   900px four stand across and the rest scroll.
 * - `tone`: on the ink colour (the press-black band), the page or the soft
 *   shelf colour.
 *
 * Every part hides on its own: no pieces leave the head and the photo, no
 * photo leaves the head and the line, and with no heading, no photo and no
 * pieces nothing is drawn. The drop is not a sequence, so nothing is
 * numbered. Logical properties only (RTL-safe); no `:has()`, no script.
 * Motion marks (F-148a): the heading (word by word when asked), the lines,
 * the photo (its frame can drift) and each card in turn. No React here.
 */
import type { KitSection } from "../../kit/compose";
import { choice } from "../../kit/snippets/hero-parts";
import { bi, tr } from "../../kit/snippets/i18n";
import { MO, moWords } from "../../kit/snippets/motion-parts";
import { BASE_CSS } from "../../kit/styles/base";

export const LINE_TONES = ["ink", "page", "shelf"] as const;
/** The most pieces the line holds. */
export const LINE_MAX = 8;

const PAD = "clamp(20px, 4vw, 64px)";
const GAP = "clamp(14px, 2vw, 28px)";
/** How far the cord sits under the row's top edge, and how far the cards hang below it. */
const CORD_AT = 18;

/** A registration cross: four of them mark the photo's corners. */
const REG = (corner: string) => `<span class="pl__reg pl__reg--${corner}" aria-hidden="true"></span>`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign has_btn = false -%}{%- if s.button != blank and s.link != blank -%}{%- assign has_btn = true -%}{%- endif -%}
{%- assign has_head = false -%}{%- if s.eyebrow != blank or s.heading != blank or s.date != blank or s.line != blank or has_btn -%}{%- assign has_head = true -%}{%- endif -%}
{%- if s.heading != blank or s.image != blank or s.items.size > 0 -%}
<section class="pl pl--{{ s.tone }}" dir="{{ shop.dir }}" aria-label="${tr("الإصدار", "The drop")}">
<div class="wrap pl__wrap">
{%- if has_head -%}<div class="pl__head">
<div class="pl__titles">
{%- if s.eyebrow != blank -%}<p class="pl__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="pl__title" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
</div>
{%- if s.date != blank -%}<p class="pl__stamp" data-setting="date"${MO.text}>{{ s.date }}</p>{%- endif -%}
{%- if s.line != blank or has_btn -%}<div class="pl__aside">
{%- if s.line != blank -%}<p class="pl__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
{%- if has_btn -%}<a class="button pl__btn" href="{{ s.link }}" data-setting="button"${MO.text}>{{ s.button }}</a>{%- endif -%}
</div>{%- endif -%}
</div>{%- endif -%}
{%- if s.image != blank -%}<figure class="pl__media"${MO.media}>
<div class="pl__pic"${MO.frame}><img class="pl__img" data-setting="image" src="{{ s.image | image_url }}" alt="{{ s.image_alt }}" loading="lazy" decoding="async" sizes="(min-width: 1320px) 1200px, 100vw"${MO.scroll}></div>
${["ts", "te", "bs", "be"].map(REG).join("")}
</figure>{%- endif -%}
</div>
{%- if s.items.size > 0 -%}<ul class="pl__rail{% if s.image != blank %} pl__rail--under{% endif %}">
{%- for product in s.items -%}
<li class="pl__item"${MO.item}><a class="pl__card{% unless product.available %} pl__card--sold{% endunless %}" href="{{ product.url }}">
<span class="pl__peg" aria-hidden="true"></span>
<span class="pl__frame">{%- if product.featured_image -%}<img src="{{ product.featured_image | image_url }}" alt="{{ product.featured_image.alt }}" loading="lazy" decoding="async" sizes="(min-width: 900px) 22vw, 62vw">{%- endif -%}</span>
<span class="pl__name">{{ product.title }}</span>
<span class="pl__price">{{ product.price | money }}{%- if product.on_sale -%} <s>{{ product.compare_at_price | money }}</s>{%- endif -%}</span>
</a></li>
{%- endfor -%}
</ul>{%- endif -%}
</section>
{%- endif -%}`;

const CSS = `${BASE_CSS}
.pl { --pl-bg: var(--sf-ink); --pl-fg: var(--sf-paper, #fff); --pl-soft: color-mix(in srgb, var(--sf-paper, #fff) 80%, var(--sf-ink)); --pl-cord: color-mix(in srgb, var(--sf-paper, #fff) 70%, transparent); --pl-stamp: var(--sf-paper, #fff); --pl-card: var(--sf-paper, #fff); --pl-card-ink: var(--sf-ink); box-sizing: border-box; background: var(--pl-bg); color: var(--pl-fg); padding-block-end: clamp(40px, 6vw, 96px); }
.pl--page { --pl-bg: var(--sf-paper, #fff); --pl-fg: var(--sf-ink); --pl-soft: var(--sf-muted); --pl-cord: var(--sf-ink); --pl-stamp: var(--sf-brand); --pl-card: var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 6%, var(--sf-paper, #fff))); }
.pl--shelf { --pl-bg: var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 6%, var(--sf-paper, #fff))); --pl-fg: var(--sf-ink); --pl-soft: var(--sf-muted); --pl-cord: var(--sf-ink); --pl-stamp: var(--sf-brand); }
.pl *, .pl *::before, .pl *::after { box-sizing: border-box; }
.pl h2 { color: var(--pl-fg); }
.pl a:focus-visible { outline-color: var(--pl-fg); }
.pl__wrap { display: flex; flex-direction: column; gap: clamp(24px, 3.4vw, 44px); padding-block-end: 0; }
.pl__head { display: grid; grid-template-columns: minmax(0, 1fr); align-items: end; gap: 16px 32px; }
.pl__titles { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; min-inline-size: 0; }
.pl__eyebrow { font-size: 14px; font-weight: 700; color: var(--pl-soft); }
.pl__title { font-size: clamp(42px, 7.4vw, 112px); line-height: 1.05; overflow-wrap: anywhere; text-wrap: balance; }
.pl__stamp { justify-self: start; align-self: start; max-inline-size: 100%; margin: 0; padding: 8px 16px; border: 2.5px solid var(--pl-stamp); border-radius: var(--sf-radius); outline: 1px solid var(--pl-stamp); outline-offset: 3px; color: var(--pl-stamp); font-family: var(--sf-font-heading); font-size: clamp(18px, 1.6vw, 24px); line-height: 1.3; rotate: -3deg; overflow-wrap: anywhere; }
.pl__aside { display: flex; flex-direction: column; align-items: flex-start; gap: 14px; }
.pl__line { max-inline-size: 34em; color: var(--pl-soft); }
.pl__btn { min-block-size: 48px; }
.pl--ink .pl__btn { background: var(--sf-paper, #fff); color: var(--sf-ink); }
.pl__media { position: relative; margin: 0; padding: 14px; }
.pl__pic { overflow: hidden; aspect-ratio: 4 / 3; border-radius: var(--sf-radius); background: color-mix(in srgb, var(--pl-fg) 10%, transparent); }
.pl__img { display: block; inline-size: 100%; block-size: 100%; object-fit: cover; }
.pl__reg { position: absolute; inline-size: 28px; block-size: 28px; border: 1.5px solid var(--pl-fg); border-radius: 50%; background: linear-gradient(var(--pl-fg), var(--pl-fg)) center / 100% 1.5px no-repeat, linear-gradient(var(--pl-fg), var(--pl-fg)) center / 1.5px 100% no-repeat; opacity: 0.8; }
.pl__reg--ts { inset-block-start: 0; inset-inline-start: 0; }
.pl__reg--te { inset-block-start: 0; inset-inline-end: 0; }
.pl__reg--bs { inset-block-end: 0; inset-inline-start: 0; }
.pl__reg--be { inset-block-end: 0; inset-inline-end: 0; }
.pl__rail { display: grid; grid-auto-flow: column; grid-auto-columns: 62%; gap: ${GAP}; max-inline-size: var(--sf-max-width); margin: 0 auto; padding: ${CORD_AT - 6}px ${PAD} 16px; list-style: none; overflow-x: auto; overscroll-behavior-inline: contain; scroll-snap-type: inline mandatory; scroll-padding-inline: ${PAD}; scrollbar-width: thin; scrollbar-color: var(--pl-cord) transparent; background: linear-gradient(var(--pl-cord), var(--pl-cord)) 0 ${CORD_AT}px / 100% 2px no-repeat local; }
.pl__rail--under { margin-block-start: calc(-1 * clamp(28px, 4vw, 56px)); position: relative; z-index: 1; }
.pl__item { min-inline-size: 0; padding-block-start: 14px; scroll-snap-align: start; }
.pl__card { position: relative; display: flex; flex-direction: column; gap: 6px; block-size: 100%; padding: 10px 10px 14px; border-radius: var(--sf-radius); background: var(--pl-card); color: var(--pl-card-ink); text-decoration: none; box-shadow: 0 14px 28px rgb(0 0 0 / 0.22); transform-origin: 50% 0; rotate: -1.6deg; transition: rotate 0.35s ease; }
.pl__item:nth-child(even) .pl__card { rotate: 1.3deg; }
.pl__item:nth-child(3n) .pl__card { rotate: -0.6deg; }
.pl__card:hover, .pl__card:focus-visible { rotate: 0deg; }
.pl__item:nth-child(even) .pl__card:hover, .pl__item:nth-child(even) .pl__card:focus-visible, .pl__item:nth-child(3n) .pl__card:hover, .pl__item:nth-child(3n) .pl__card:focus-visible { rotate: 0deg; }
.pl__peg { position: absolute; inset-block-start: -18px; inset-inline-start: calc(50% - 6px); inline-size: 12px; block-size: 34px; border-radius: 3px; background: var(--sf-sun, var(--sf-brand)); box-shadow: inset 0 -12px 0 rgb(0 0 0 / 0.16), 0 2px 4px rgb(0 0 0 / 0.25); }
.pl__frame { display: block; overflow: hidden; aspect-ratio: var(--sf-stage-ratio, 1 / 1); border-radius: calc(var(--sf-radius) / 2); background: var(--sf-stage-bg, var(--sf-paper, #fff)); }
.pl__frame img { display: block; inline-size: 100%; block-size: 100%; object-fit: var(--sf-stage-fit, cover); padding: var(--sf-stage-pad, 0px); }
.pl__card--sold .pl__frame img { opacity: 0.5; filter: grayscale(0.6); }
.pl__name { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; margin-block-start: 6px; font-size: 15px; font-weight: 700; line-height: 1.45; overflow-wrap: anywhere; }
.pl__card:hover .pl__name { text-decoration: underline; text-underline-offset: 0.22em; }
.pl__price { font-size: 15px; font-weight: 700; color: var(--sf-brand); font-variant-numeric: tabular-nums; }
.pl__price s { font-weight: 400; color: var(--sf-muted); }
@media (min-width: 700px) {
  .pl__head { grid-template-columns: minmax(0, 1.4fr) auto minmax(0, 1fr); }
  .pl__stamp { align-self: end; margin-block-end: 0.6em; }
  .pl__pic { aspect-ratio: 21 / 9; }
  .pl__media { padding: 18px; }
}
@media (min-width: 900px) {
  .pl__rail { grid-auto-columns: calc((100% - 3 * ${GAP}) / 4); }
}
@media (prefers-reduced-motion: reduce) { .pl__card { transition: none; } }`;

const TEXT = (id: string, ar: string, en: string, value: [string, string] = ["", ""]) => ({ id, type: "text", label: bi(ar, en), default: bi(...value) });

export function printLine(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    motion: { scroll: ["parallax"] },
    schema: {
      name: bi("حبل الإصدار", "The drop line"),
      settings: [
        TEXT("eyebrow", "سطر صغير فوق العنوان", "Small line above the heading"),
        TEXT("heading", "اسم الإصدار", "Name of the drop", ["الإصدار الجديد", "The new drop"]),
        TEXT("date", "سطر الختم (موسم أو شهر)", "Stamp line (a season or a month)"),
        { id: "line", type: "textarea", label: bi("الوصف", "Description"), default: bi("", "") },
        TEXT("button", "نص الزر", "Button text"),
        { id: "link", type: "url", label: bi("رابط الزر", "Button link") },
        { id: "image", type: "image_picker", label: bi("الصورة العريضة", "Wide photo") },
        TEXT("image_alt", "وصف الصورة", "Image description"),
        {
          id: "items", type: "product_list", label: bi("قطع الإصدار (المنتجات المميزة، أو اختر قسمًا)", "Pieces of the drop (featured products, or pick a category)"),
          limit: LINE_MAX, default: { source: "featured", limit: 4 },
        },
        choice("tone", ["اللون", "Colour"], [["ink", "لون النص (داكن)", "Text colour (dark)"], ["page", "لون الصفحة", "Page"], ["shelf", "لون هادئ", "Soft"]]),
      ],
    },
  };
}
