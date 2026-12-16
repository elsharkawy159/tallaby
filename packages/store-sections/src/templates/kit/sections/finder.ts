/**
 * Help me choose: questions whose answers are links (F-146f). There is no
 * script and nothing filters in place: each `answer` block opens a page the
 * seller sets (a category, a search, or the shop sorted, such as
 * `/products?sort=price-low`), and a `question` block starts a new question;
 * answers before any question belong to the heading. Optionally, the store's
 * own products (`items`) show under (or beside) the answers.
 *
 * - `layout`: `buttons` (large buttons with an icon in a round chip),
 *   `quiz` (a centred card per question, answers in a 2×2 grid with their
 *   number or letter), `sentences` (big sentences in a ruled list, each a
 *   link), `pair` (two photo cards with a round `or_label` between them),
 *   `rows` (answers as ruled link rows beside the products) or `panel` (a
 *   soft panel with the answers as buttons, the products beside it).
 * - `tone`, `align`. An answer needs a title and a link; with no answer left
 *   the section draws nothing.
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { choice } from "../snippets/hero-parts";
import { bi, tr } from "../snippets/i18n";
import { MO, moWords } from "../snippets/motion-parts";

const svg = (inner: string) =>
  `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;

/** [value, svg, ar, en]: the icons an answer can pick. */
export const FINDER_ICONS: [string, string, string, string][] = [
  ["sparkle", svg(`<path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2 2-6Z"/>`), "لمعة", "Sparkle"],
  ["tag", svg(`<path d="M3 12V4h8l10 10-8 8L3 12Z"/><circle cx="7.5" cy="8.5" r="1.5"/>`), "سعر", "Price tag"],
  ["star", svg(`<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.9L12 3.5Z"/>`), "نجمة", "Star"],
  ["flame", svg(`<path d="M12 21c4 0 7-2.7 7-6.5 0-3.6-2.6-5.6-4-8.5-1 2-2.2 3-3.5 3.5C11 7 10.5 5 11 3 7.6 5 5 8.7 5 14.5 5 18.3 8 21 12 21Z"/>`), "شعلة", "Flame"],
  ["gift", svg(`<rect x="3" y="8" width="18" height="5" rx="1"/><path d="M5 13v8h14v-8"/><path d="M12 8v13"/><path d="M12 8c-2-3-6-3-6-1s4 1 6 1Zm0 0c2-3 6-3 6-1s-4 1-6 1Z"/>`), "هدية", "Gift"],
  ["home", svg(`<path d="M4 11l8-7 8 7"/><path d="M6 10v10h12V10"/>`), "منزل", "Home"],
  ["heart", svg(`<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z"/>`), "قلب", "Heart"],
  ["leaf", svg(`<path d="M5 19c0-9 6-14 15-14 0 9-5 15-14 15"/><path d="M5 19l8-8"/>`), "ورقة", "Leaf"],
  ["bolt", svg(`<path d="M13 3L5 13h6l-1 8 8-10h-6l1-8Z"/>`), "برق", "Bolt"],
  ["box", svg(`<path d="M4 8l8-4 8 4v8l-8 4-8-4V8Z"/><path d="M4 8l8 4 8-4"/><path d="M12 12v8"/>`), "صندوق", "Box"],
];
const ICON_OF = (field: string) =>
  `{%- case ${field} -%}${FINDER_ICONS.map(([value, icon]) => `{%- when "${value}" -%}${icon}`).join("")}{%- else -%}${FINDER_ICONS[0]![1]}{%- endcase -%}`;

const ARROW = `<svg class="fd__arrow" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="M13 6l6 6-6 6"/></svg>`;

const TITLE = `<span class="fd__title" data-setting="{{ b.id }}.title">{{ f.title }}</span>`;
const LINE = `{%- if f.line != blank -%}<span class="fd__line" data-setting="{{ b.id }}.line">{{ f.line }}</span>{%- endif -%}`;

/**
 * One answer, written once for every layout (the icons are long): `pair`
 * shows its photo (or its icon large), `buttons` and `rows` the icon in a
 * chip, `quiz` its number or letter, `sentences` and `rows` an arrow.
 */
const ANSWER = `{%- assign chip = false -%}{%- if s.layout == "buttons" or s.layout == "rows" -%}{%- assign chip = true -%}{%- endif -%}
{%- assign pair = false -%}{%- if s.layout == "pair" -%}{%- assign pair = true -%}{%- endif -%}
<li class="fd__answer{% if pair %} fd__pick{% endif %}"><a class="fd__link" href="{{ f.link }}">
{%- if pair -%}<span class="fd__media"${MO.media}>{%- if f.image -%}<img src="{{ f.image | image_url }}" alt="{{ f.image_alt }}" loading="lazy" decoding="async" sizes="(min-width: 900px) 40vw, 50vw" data-setting="{{ b.id }}.image">{%- endif -%}{%- endif -%}
{%- if chip or pair and f.image == blank -%}<span class="{% if pair %}fd__glyph{% else %}fd__icon{% endif %}">${ICON_OF("f.icon")}</span>{%- endif -%}
{%- if pair -%}</span>{%- endif -%}
{%- if s.layout == "quiz" -%}<span class="fd__letter" aria-hidden="true"></span>{%- endif -%}
<span class="fd__text">${TITLE}{%- if s.layout != "panel" -%}${LINE}{%- endif -%}</span>
{%- if s.layout == "sentences" or s.layout == "rows" -%}${ARROW}{%- endif -%}
</a></li>`;

/** `ok`: block `b` is an answer that draws (a title and a link). */
const OK = `{%- assign ok = false -%}{%- if b.type == "answer" -%}{%- assign f = b.settings -%}{%- if f.title != blank and f.link != blank -%}{%- assign ok = true -%}{%- endif -%}{%- endif -%}`;

/**
 * Answers grouped under their question: each `question` block closes the
 * open list and starts a group. `pair` shows the first two answers only,
 * with `or_label` between them, and no questions.
 */
const GROUPS = `{%- assign open = false -%}{%- assign k = 0 -%}{%- for b in section.blocks -%}
{%- if b.type == "question" and b.settings.title != blank and s.layout != "pair" -%}{%- if open -%}</ul></div>{%- endif -%}<div class="fd__group"><h3 class="fd__question" data-setting="{{ b.id }}.title">{{ b.settings.title }}</h3><ul class="fd__answers" role="list">{%- assign open = true -%}
{%- else -%}${OK}{%- if ok and s.layout == "pair" and k > 1 -%}{%- assign ok = false -%}{%- endif -%}
{%- if ok -%}{%- unless open -%}<div class="fd__group"><ul class="fd__answers" role="list">{%- assign open = true -%}{%- endunless -%}
{%- if s.layout == "pair" and k == 1 and s.or_label != blank -%}<li class="fd__or" aria-hidden="true"><span data-setting="or_label">{{ s.or_label }}</span></li>{%- endif -%}
${ANSWER}{%- assign k = k | plus: 1 -%}{%- endif -%}{%- endif -%}
{%- endfor -%}{%- if open -%}</ul></div>{%- endif -%}`;

const PRODUCTS = `{%- if s.items.size > 0 -%}<div class="fd__products">
{%- if s.items_heading != blank -%}<p class="fd__products-title" data-setting="items_heading">{{ s.items_heading }}</p>{%- endif -%}
<ul class="fd__grid" role="list">{%- for product in s.items limit: 8 -%}<li${MO.item}><a class="fd__product" href="{{ product.url }}"><span class="fd__frame">{%- if product.featured_image -%}<img src="{{ product.featured_image | image_url }}" alt="{{ product.featured_image.alt }}" loading="lazy" decoding="async" sizes="(min-width: 900px) 20vw, 45vw">{%- endif -%}</span>
<span class="fd__pname">{{ product.title }}</span><span class="fd__price">{{ product.price | money }}{%- if product.on_sale %} <s>{{ product.compare_at_price | money }}</s>{%- endif -%}</span></a></li>{%- endfor -%}</ul>
</div>{%- endif -%}`;

const HEAD = `{%- if s.eyebrow != blank or s.heading != blank or s.line != blank -%}<header class="fd__head">
{%- if s.eyebrow != blank -%}<p class="fd__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="fd__heading" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="fd__intro" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
</header>{%- endif -%}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign n = 0 -%}{%- for b in section.blocks -%}${OK}{%- if ok -%}{%- assign n = n | plus: 1 -%}{%- endif -%}{%- endfor -%}
{%- if n > 0 -%}
<section class="fd fd--{{ s.layout }} fd--tone-{{ s.tone }} fd--align-{{ s.align }}" dir="{{ shop.dir }}" aria-label="${tr("ساعدني أختار", "Help me choose")}">
<div class="wrap fd__wrap">
{%- case s.layout -%}
{%- when "rows", "panel" -%}<div class="fd__split"><div class="fd__main">${HEAD}${GROUPS}</div>${PRODUCTS}</div>
{%- else -%}${HEAD}${GROUPS}${PRODUCTS}
{%- endcase -%}
</div>
</section>
{%- endif -%}`;

const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 5%, var(--sf-paper, #fff)))";
const PAPER = "var(--sf-paper, #fff)";
const RULE = "color-mix(in srgb, var(--sf-ink) 12%, transparent)";
const RADIUS = "max(14px, calc(var(--sf-radius, 8px) * 1.5))";

const CSS = `${BASE_CSS}
.fd { --fd-bg: ${PAPER}; --fd-soft: ${SHELF}; box-sizing: border-box; background: var(--fd-bg); color: var(--sf-ink); }
.fd *, .fd *::before, .fd *::after { box-sizing: border-box; }
.fd--tone-shelf { --fd-bg: ${SHELF}; --fd-soft: ${PAPER}; }
.fd ul { margin: 0; padding: 0; list-style: none; }
.fd__wrap { display: grid; gap: clamp(22px, 3vw, 40px); }
.fd__head { display: grid; gap: 8px; max-inline-size: 44rem; }
.fd--align-center .fd__head { margin-inline: auto; text-align: center; justify-items: center; }
.fd__eyebrow { font-size: 14px; font-weight: 600; color: var(--sf-brand); }
.fd__intro { color: var(--sf-muted); }
.fd__group { display: grid; gap: 14px; }
.fd__question { font-size: clamp(19px, 1.8vw, 26px); }
.fd__answers { display: grid; gap: 10px; }
.fd__link { position: relative; display: flex; align-items: center; gap: 14px; min-block-size: 56px; color: inherit; text-decoration: none; }
.fd__text { display: flex; flex-direction: column; gap: 2px; flex: 1; min-inline-size: 0; }
.fd__title { font-weight: 600; line-height: 1.4; overflow-wrap: anywhere; }
.fd__line { font-size: 14px; color: var(--sf-muted); }
.fd__icon { flex: none; display: grid; place-items: center; inline-size: 48px; block-size: 48px; border-radius: 50%; background: var(--fd-soft); color: var(--sf-brand); transition: background-color 0.2s ease, color 0.2s ease; }
.fd__arrow { flex: none; color: var(--sf-brand); transition: transform 0.2s ease; }
.fd[dir="rtl"] .fd__arrow { transform: scaleX(-1); }
.fd__link:hover .fd__arrow { transform: translateX(4px); }
.fd[dir="rtl"] .fd__link:hover .fd__arrow { transform: scaleX(-1) translateX(4px); }
/* Buttons */
.fd--buttons .fd__answers { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.fd--buttons .fd__link { flex-direction: column; align-items: flex-start; padding: 18px; border: 1px solid ${RULE}; border-radius: ${RADIUS}; background: var(--fd-bg); transition: border-color 0.2s ease; }
.fd--buttons .fd__link:hover { border-color: var(--sf-ink); }
.fd--buttons .fd__link:hover .fd__icon { background: var(--sf-brand); color: var(--sf-brand-ink); }
.fd--align-center.fd--buttons .fd__link { align-items: center; text-align: center; }
/* Quiz: a centred card per question */
.fd--quiz .fd__group { counter-reset: fd; max-inline-size: 760px; inline-size: 100%; margin-inline: auto; padding: clamp(20px, 3.4vw, 44px); border-radius: calc(${RADIUS} + 6px); background: var(--fd-soft); text-align: center; }
.fd--quiz .fd__answers { grid-template-columns: minmax(0, 1fr); text-align: start; }
.fd--quiz .fd__answer { counter-increment: fd; }
.fd--quiz .fd__link { padding: 12px 16px; border-radius: ${RADIUS}; background: var(--fd-bg); border: 1px solid transparent; transition: border-color 0.2s ease; }
.fd--quiz .fd__link:hover { border-color: var(--sf-ink); }
.fd__letter { flex: none; display: grid; place-items: center; inline-size: 36px; block-size: 36px; border-radius: 50%; background: var(--sf-ink); color: var(--sf-paper, #fff); font-weight: 700; }
.fd__letter::before { content: counter(fd, upper-alpha); }
.fd[dir="rtl"] .fd__letter::before { content: counter(fd, arabic-indic); }
.fd--quiz .fd__wrap > .fd__head { margin-inline: auto; text-align: center; justify-items: center; }
/* Sentences: big ruled links */
.fd--sentences .fd__answers { gap: 0; border-block-start: 2px solid var(--sf-ink); }
.fd--sentences .fd__link { padding-block: clamp(16px, 2.2vw, 26px); border-block-end: 1px solid ${RULE}; }
.fd--sentences .fd__title { font-family: var(--sf-font-heading); font-size: clamp(22px, 3vw, 42px); font-weight: 600; line-height: 1.25; }
.fd--sentences .fd__link:hover .fd__title { color: var(--sf-brand); }
/* Pair: two photo cards and "or" */
.fd--pair .fd__answers { grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: center; gap: 10px; }
.fd__pick .fd__link { flex-direction: column; align-items: stretch; gap: 12px; }
.fd__media { display: grid; place-items: center; overflow: hidden; aspect-ratio: 4 / 5; border-radius: ${RADIUS}; background: var(--fd-soft); }
.fd__media img { inline-size: 100%; block-size: 100%; object-fit: cover; transition: transform 0.5s ease; }
.fd__pick .fd__link:hover img { transform: scale(1.03); }
.fd__glyph { color: var(--sf-brand); transform: scale(2.4); }
.fd__pick .fd__title { font-size: clamp(17px, 1.8vw, 24px); }
.fd__pick .fd__link:hover .fd__title { text-decoration: underline; }
.fd__or span { display: grid; place-items: center; inline-size: 44px; block-size: 44px; border-radius: 50%; background: var(--sf-ink); color: var(--sf-paper, #fff); font-weight: 700; font-size: 14px; }
/* Rows and panel: beside the products */
.fd__split { display: grid; gap: clamp(24px, 3vw, 48px); align-items: start; }
.fd__main { display: grid; gap: 20px; align-content: start; }
.fd--rows .fd__answers { gap: 0; border-block-start: 1px solid ${RULE}; }
.fd--rows .fd__link { padding-block: 12px; border-block-end: 1px solid ${RULE}; }
.fd--panel .fd__main { padding: clamp(22px, 3vw, 40px); border-radius: calc(${RADIUS} + 6px); background: var(--fd-soft); }
.fd--panel .fd__answers { display: flex; flex-wrap: wrap; gap: 10px; }
.fd--panel .fd__link { min-block-size: 48px; padding-inline: 20px; border-radius: 999px; background: var(--sf-ink); color: var(--sf-paper, #fff); }
.fd--panel .fd__answer + .fd__answer .fd__link { background: transparent; color: var(--sf-ink); border: 1px solid var(--sf-ink); }
/* Products */
.fd__products { display: grid; gap: 14px; }
.fd__products-title { font-weight: 600; }
.fd__grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px 12px; }
.fd__product { display: flex; flex-direction: column; gap: 6px; color: inherit; text-decoration: none; }
.fd__frame { display: block; overflow: hidden; aspect-ratio: var(--sf-stage-ratio, 1 / 1); border-radius: ${RADIUS}; background: var(--sf-stage-bg, var(--fd-soft)); }
.fd__frame img { inline-size: 100%; block-size: 100%; object-fit: var(--sf-stage-fit, contain); padding: var(--sf-stage-pad, 6%); }
.fd__pname { font-weight: 600; line-height: 1.45; overflow-wrap: anywhere; }
.fd__product:hover .fd__pname { text-decoration: underline; }
.fd__price { color: var(--sf-muted); font-variant-numeric: tabular-nums; }
.fd__price s { opacity: 0.8; }
@media (min-width: 700px) {
  .fd--quiz .fd__answers { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .fd--buttons .fd__answers { grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); }
  .fd--pair .fd__answers { gap: 20px; }
  .fd__or span { inline-size: 60px; block-size: 60px; font-size: 16px; }
  .fd__grid { grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); }
}
@media (min-width: 900px) {
  .fd--rows .fd__split, .fd--panel .fd__split { grid-template-columns: minmax(0, 1fr) minmax(0, 1.3fr); }
  .fd--rows .fd__grid, .fd--panel .fd__grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (prefers-reduced-motion: reduce) {
  .fd__arrow, .fd__icon, .fd__media img, .fd--buttons .fd__link, .fd--quiz .fd__link { transition: none; }
  .fd__pick .fd__link:hover img { transform: none; }
}`;

const TEXT = (id: string, ar: string, en: string, def: [string, string] = ["", ""]) => ({ id, type: "text", label: bi(ar, en), default: bi(...def) });

export function finder(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("ساعدني أختار", "Help me choose"),
      settings: [
        choice("layout", ["الترتيب", "Layout"], [
          ["buttons", "أزرار بأيقونات", "Buttons with icons"], ["quiz", "سؤال في بطاقة", "A question card"], ["sentences", "جمل كبيرة", "Big sentences"],
          ["pair", "اختيارين بالصور", "Two photo choices"], ["rows", "روابط بجانب المنتجات", "Links beside products"], ["panel", "لوحة بأزرار", "A panel with buttons"],
        ]),
        choice("tone", ["الخلفية", "Background"], [["page", "لون الصفحة", "Page"], ["shelf", "لون هادئ", "Soft"]]),
        choice("align", ["مكان العنوان", "Heading position"], [["start", "في البداية", "Start"], ["center", "في المنتصف", "Centre"]]),
        TEXT("eyebrow", "سطر صغير فوق العنوان", "Small line above the heading"),
        TEXT("heading", "العنوان", "Heading"),
        { id: "line", type: "textarea", label: bi("الوصف", "Description"), default: bi("", "") },
        TEXT("or_label", "الكلمة بين الاختيارين", "The word between the two choices", ["أم", "or"]),
        TEXT("items_heading", "عنوان المنتجات", "Products heading"),
        { id: "items", type: "product_list", label: bi("منتجات تحت الإجابات (اختياري)", "Products under the answers (optional)"), limit: 8 },
      ],
      blocks: [
        { type: "question", name: bi("سؤال", "Question"), settings: [TEXT("title", "السؤال", "Question")] },
        {
          type: "answer", name: bi("إجابة", "Answer"),
          settings: [
            TEXT("title", "الإجابة", "Answer"),
            TEXT("line", "سطر تحتها", "Line under it"),
            { id: "link", type: "url", label: bi("تفتح (تصنيف أو بحث أو ترتيب)", "Opens (a category, a search or a sort)"), default: "/products" },
            { id: "icon", type: "select", label: bi("الأيقونة", "Icon"), default: "sparkle", options: FINDER_ICONS.map(([value, , ar, en]) => ({ value, label: bi(ar, en) })) },
            { id: "image", type: "image_picker", label: bi("الصورة (اختياران بالصور)", "Photo (two photo choices)") },
            TEXT("image_alt", "وصف الصورة", "Photo description"),
          ],
        },
      ],
      max_blocks: 24,
    },
  };
}
