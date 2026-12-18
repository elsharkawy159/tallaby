/**
 * The week's rail (Khuzama's signature section, `KitSection` shape; spec
 * `docs/superpowers/specs/2026-12-16-demand-led-themes.md` §3.2): a small
 * Instagram boutique posts its new pieces every week, so the home lays the
 * newest of them out the way a fashion magazine runs a lookbook spread: one
 * tall photo with the seller's own note pinned over its foot, then the
 * pieces as tall editorial cards in one sideways row.
 *
 * - The head: `eyebrow`, `heading` (large, word by word when asked), and a
 *   link that needs both `button` and `link`.
 * - The occasion chips (`chips_label`, `chip_1` … `chip_4`): chip N opens the
 *   Nth category of `categories` (a `collection_list` the seller picks; by
 *   default the store's first four). A chip shows the seller's word for it
 *   ("For work") or, when that is empty, the category's own name. With no
 *   categories the row hides.
 * - The lead: a tall photo (`image`, `image_alt`; a rail by a window, a
 *   flat-lay) with a note card over its foot: `note`, the seller's own words,
 *   and `sign`, who wrote them. Without a photo the note stands alone as a
 *   card in the soft colour; without either the lead hides.
 * - The pieces (`items`, a `product_list`; by default the store's newest
 *   after the first four, so it never repeats a newest-first grid above it):
 *   tall cards, the product on the site's product stage, a hairline, then its
 *   name in the heading face and its price. They open the product and carry
 *   no cart button (the home's grids have those).
 * - On a phone the row swipes sideways and snaps, the next card peeking; from
 *   900px the lead and four pieces stand across and the rest scroll.
 * - `tone`: the page colour, the soft shelf colour or the brand colour.
 *
 * Every part hides on its own, and the section draws nothing with no
 * heading, no photo, no note and no piece. Nothing here is a sequence, so
 * nothing is numbered; every word is the seller's (settings). Logical
 * properties only (RTL-safe: the row scrolls toward the reading end); no
 * `:has()`, no script. Motion marks (F-148a): the heading (word by word when
 * asked), the lines, the lead photo (its frame can drift) and each card in
 * turn. No React here.
 */
import type { KitSection } from "../../kit/compose";
import { choice } from "../../kit/snippets/hero-parts";
import { bi, tr } from "../../kit/snippets/i18n";
import { MO, moWords } from "../../kit/snippets/motion-parts";
import { BASE_CSS } from "../../kit/styles/base";

/** The occasion chips the section offers. */
export const RAIL_CHIPS = 4;
/** The most pieces the row holds. */
export const RAIL_MAX = 8;
export const RAIL_TONES = ["page", "shelf", "brand"] as const;

const range = (count: number) => Array.from({ length: count }, (_, i) => i + 1);

/** Chip N: the Nth category of the list, under the seller's word for it or its own name. */
const CHIP = (n: number) => `{%- for c in s.categories -%}{%- if forloop.index == ${n} -%}<a class="wk__chip" href="{{ c.url }}"${MO.item}>{%- if s.chip_${n} != blank -%}<span data-setting="chip_${n}">{{ s.chip_${n} }}</span>{%- else -%}{{ c.title }}{%- endif -%}</a>{%- endif -%}{%- endfor -%}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign has_btn = false -%}{%- if s.button != blank and s.link != blank -%}{%- assign has_btn = true -%}{%- endif -%}
{%- assign has_lead = false -%}{%- if s.image != blank or s.note != blank -%}{%- assign has_lead = true -%}{%- endif -%}
{%- if s.heading != blank or has_lead or s.items.size > 0 -%}
<section class="wk wk--{{ s.tone }}" dir="{{ shop.dir }}" aria-label="${tr("وصل هذا الأسبوع", "New this week")}">
<div class="wrap wk__wrap">
{%- if s.eyebrow != blank or s.heading != blank or has_btn -%}<div class="wk__head">
<div class="wk__titles">
{%- if s.eyebrow != blank -%}<p class="wk__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="wk__title" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
</div>
{%- if has_btn -%}<a class="wk__all" href="{{ s.link }}" data-setting="button"${MO.text}>{{ s.button }}</a>{%- endif -%}
</div>{%- endif -%}
{%- if s.categories.size > 0 -%}<nav class="wk__chips" aria-label="${tr("تسوّق حسب المناسبة", "Shop by occasion")}">
{%- if s.chips_label != blank -%}<span class="wk__chips-label" data-setting="chips_label">{{ s.chips_label }}</span>{%- endif -%}
${range(RAIL_CHIPS).map(CHIP).join("\n")}
</nav>{%- endif -%}
</div>
{%- if has_lead or s.items.size > 0 -%}<ul class="wk__row{% if has_lead %} wk__row--lead{% endif %}">
{%- if has_lead -%}<li class="wk__lead{% if s.image == blank %} wk__lead--bare{% endif %}">
{%- if s.image != blank -%}<figure class="wk__photo"${MO.media}${MO.frame}><img data-setting="image" src="{{ s.image | image_url }}" alt="{{ s.image_alt }}" loading="lazy" decoding="async" sizes="(min-width: 900px) 30vw, 84vw"${MO.scroll}></figure>{%- endif -%}
{%- if s.note != blank -%}<blockquote class="wk__note"${MO.text}><p data-setting="note">{{ s.note }}</p>{%- if s.sign != blank -%}<footer class="wk__sign" data-setting="sign">{{ s.sign }}</footer>{%- endif -%}</blockquote>{%- endif -%}
</li>{%- endif -%}
{%- for product in s.items -%}
<li class="wk__item"${MO.item}><a class="wk__card{% unless product.available %} wk__card--sold{% endunless %}" href="{{ product.url }}">
<span class="wk__frame">{%- if product.featured_image -%}<img src="{{ product.featured_image | image_url }}" alt="{{ product.featured_image.alt }}" loading="lazy" decoding="async" sizes="(min-width: 900px) 18vw, 64vw">{%- endif -%}</span>
<span class="wk__name">{{ product.title }}</span>
<span class="wk__price">{{ product.price | money }}{%- if product.on_sale -%} <s>{{ product.compare_at_price | money }}</s>{%- endif -%}</span>
</a></li>
{%- endfor -%}
</ul>{%- endif -%}
</section>
{%- endif -%}`;

const PAD = "clamp(20px, 4vw, 64px)";
const GAP = "clamp(14px, 1.8vw, 26px)";

const CSS = `${BASE_CSS}
.wk { --wk-bg: var(--sf-paper, #fff); --wk-fg: var(--sf-ink); --wk-soft: var(--sf-muted); --wk-accent: var(--sf-brand); --wk-note: var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 6%, var(--sf-paper, #fff))); --wk-note-ink: var(--sf-ink);
  box-sizing: border-box; background: var(--wk-bg); color: var(--wk-fg); padding-block-end: clamp(40px, 5.5vw, 88px); }
.wk--shelf { --wk-bg: var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 6%, var(--sf-paper, #fff))); --wk-note: var(--sf-paper, #fff); }
.wk--brand { --wk-bg: var(--sf-brand); --wk-fg: var(--sf-brand-ink); --wk-soft: color-mix(in srgb, var(--sf-brand-ink) 86%, var(--sf-brand)); --wk-accent: var(--sf-brand-ink); --wk-note: var(--sf-paper, #fff); }
.wk *, .wk *::before, .wk *::after { box-sizing: border-box; }
.wk h2 { color: var(--wk-fg); }
.wk a:focus-visible { outline-color: var(--wk-fg); }
.wk__wrap { display: flex; flex-direction: column; gap: clamp(18px, 2.4vw, 30px); padding-block-end: clamp(22px, 3vw, 40px); }
.wk__head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 12px 32px; }
.wk__titles { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; min-inline-size: 0; max-inline-size: 100%; }
.wk__eyebrow { font-size: 15px; font-weight: 700; color: var(--wk-accent); }
.wk__title { max-inline-size: 15ch; font-size: clamp(36px, 6vw, 92px); font-weight: 800; line-height: 1.08; }
.wk__all { display: inline-flex; align-items: center; min-block-size: 44px; color: var(--wk-fg); font-weight: 700; text-decoration: underline; text-decoration-thickness: 1.5px; text-underline-offset: 0.3em; }
.wk__all:hover { text-decoration-thickness: 3px; }
.wk__chips { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.wk__chips-label { margin-inline-end: 6px; font-size: 15px; color: var(--wk-soft); }
.wk__chip { display: inline-flex; align-items: center; min-block-size: 44px; padding-inline: 18px; border: 1px solid color-mix(in srgb, var(--wk-fg) 30%, transparent); border-radius: 999px; color: var(--wk-fg); font-weight: 600; text-decoration: none; overflow-wrap: anywhere; transition: background-color 0.2s ease, color 0.2s ease, border-color 0.2s ease; }
.wk__chip::before { content: ""; inline-size: 7px; block-size: 7px; margin-inline-end: 10px; border-radius: 50%; background: var(--sf-sun, var(--wk-accent)); }
.wk__chip:hover { background: var(--wk-fg); color: var(--wk-bg); border-color: var(--wk-fg); }
.wk__row { display: grid; grid-auto-flow: column; grid-auto-columns: 64%; align-items: start; gap: ${GAP}; max-inline-size: var(--sf-max-width); margin: 0 auto; padding: 0 ${PAD} 14px; list-style: none; overflow-x: auto; overscroll-behavior-inline: contain; scroll-snap-type: inline mandatory; scroll-padding-inline: ${PAD}; scrollbar-width: thin; scrollbar-color: color-mix(in srgb, var(--wk-fg) 30%, transparent) transparent; }
.wk__lead, .wk__item { min-inline-size: 0; scroll-snap-align: start; }
.wk__lead { position: relative; display: flex; flex-direction: column; }
.wk__photo { margin: 0; overflow: hidden; aspect-ratio: 3 / 4; border-radius: var(--sf-radius); background: color-mix(in srgb, var(--wk-fg) 8%, transparent); }
.wk__photo img { inline-size: 100%; block-size: 100%; object-fit: cover; }
.wk__note { position: relative; z-index: 1; margin: calc(-1 * clamp(56px, 7vw, 96px)) 12px 0; padding: 18px 20px 16px; border-radius: var(--sf-radius); background: var(--wk-note); color: var(--wk-note-ink); box-shadow: 0 18px 36px -22px rgb(0 0 0 / 0.45); }
.wk__lead--bare .wk__note { margin: 0; min-block-size: 100%; display: flex; flex-direction: column; justify-content: flex-end; }
.wk__note p { font-family: var(--sf-font-heading); font-size: clamp(17px, 1.5vw, 21px); font-weight: 700; line-height: 1.55; }
.wk__note p::before { content: ""; display: block; inline-size: 28px; block-size: 3px; margin-block-end: 12px; border-radius: 2px; background: var(--sf-brand); }
.wk__sign { margin-block-start: 10px; font-size: 14px; color: var(--sf-muted); }
.wk__card { display: flex; flex-direction: column; gap: 6px; color: inherit; text-decoration: none; }
.wk__frame { display: block; overflow: hidden; aspect-ratio: 4 / 5; border-radius: var(--sf-radius); background: var(--sf-stage-bg, var(--sf-paper, #fff)); box-shadow: 0 0 0 1px color-mix(in srgb, var(--wk-fg) 10%, transparent); }
.wk__frame img { inline-size: 100%; block-size: 100%; object-fit: cover; object-position: 50% 0; transition: transform 0.6s ease; }
.wk__card:hover .wk__frame img { transform: scale(1.03); }
.wk__card--sold .wk__frame img { opacity: 0.5; filter: grayscale(0.6); }
.wk__name { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; margin-block-start: 8px; padding-block-start: 10px; border-block-start: 1px solid color-mix(in srgb, var(--wk-fg) 22%, transparent); font-family: var(--sf-font-heading); font-size: clamp(16px, 1.3vw, 19px); font-weight: 700; line-height: 1.45; overflow-wrap: anywhere; }
.wk__card:hover .wk__name { text-decoration: underline; text-underline-offset: 0.22em; }
.wk__price { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 8px; font-weight: 600; color: var(--wk-accent); font-variant-numeric: tabular-nums; }
.wk__price s { font-weight: 400; color: var(--wk-soft); }
@media (min-width: 600px) { .wk__row { grid-auto-columns: 42%; } }
@media (min-width: 900px) {
  .wk__row { grid-auto-columns: calc((100% - 4 * ${GAP}) / 4.4); }
  .wk__row--lead { grid-template-columns: 28%; grid-auto-columns: calc((72% - 4 * ${GAP}) / 4); }
  .wk__lead--bare .wk__note { min-block-size: 0; }
}
@media (prefers-reduced-motion: reduce) { .wk__frame img, .wk__chip { transition: none; } .wk__card:hover .wk__frame img { transform: none; } }`;

const TEXT = (id: string, ar: string, en: string, value: [string, string] = ["", ""]) => ({ id, type: "text", label: bi(ar, en), default: bi(...value) });

export function weekRail(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    motion: { scroll: ["parallax"] },
    schema: {
      name: bi("وصل هذا الأسبوع", "New this week"),
      settings: [
        TEXT("eyebrow", "سطر صغير فوق العنوان", "Small line above the heading"),
        TEXT("heading", "العنوان", "Heading", ["وصل هذا الأسبوع", "New this week"]),
        TEXT("button", "نص الرابط", "Link text", ["كل الجديد", "Everything new"]),
        { id: "link", type: "url", label: bi("رابط العنوان", "Heading link") },
        { id: "image", type: "image_picker", label: bi("الصورة الطولية", "Tall photo") },
        TEXT("image_alt", "وصف الصورة", "Image description"),
        { id: "note", type: "textarea", label: bi("كلمة منك على الصورة", "Your note on the photo"), default: bi("", "") },
        TEXT("sign", "التوقيع تحت الكلمة", "Signature under the note"),
        {
          id: "items", type: "product_list", label: bi("القطع (الأحدث بعد أول أربع، أو اختر)", "The pieces (the newest after the first four, or pick)"),
          limit: RAIL_MAX, default: { source: "newest", offset: 4, limit: 6 },
        },
        TEXT("chips_label", "كلمة قبل المناسبات", "Words before the occasions", ["تسوّق حسب المناسبة", "Shop by occasion"]),
        { id: "categories", type: "collection_list", label: bi("أقسام المناسبات (بالترتيب)", "Categories of the occasions (in order)"), limit: RAIL_CHIPS, default: { source: "all", limit: RAIL_CHIPS } },
        ...range(RAIL_CHIPS).map((n) => TEXT(`chip_${n}`, `اسم المناسبة ${n} (وإلا اسم القسم)`, `Occasion ${n} (else the category's name)`)),
        choice("tone", ["اللون", "Colour"], [["page", "لون الصفحة", "Page"], ["shelf", "لون هادئ", "Soft"], ["brand", "لون المتجر", "Brand colour"]]),
      ],
    },
  };
}
