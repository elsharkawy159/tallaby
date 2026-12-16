/**
 * Video feature: one video with words over it, beside it or with a chapter
 * list (F-146f). The player is the renderer's own `video` store element
 * (YouTube, Vimeo, TikTok, Instagram, Facebook or a video file): a poster
 * the seller sets is its still. Like the element, the section draws nothing
 * on the storefront until the video has a link; the editor canvas
 * (`request.design_mode`) shows it with the element's "add a link" still.
 *
 * - `layout`: `stack` (the heading row over the player), `side` (the copy
 *   and the `point` blocks beside the player from 900px; on a phone the
 *   player first) or `chapters` (the heading over the player and the
 *   `chapter` blocks beside it). Chapters only list times: without script a
 *   row can't move the player (rule 9).
 * - `ratio`: `wide`, `landscape`, `portrait` or `story` (9:16, at most
 *   360px wide); `media_side`; `tone` (`page`, `shelf`, `dark`, `brand`) on
 *   the whole band (`frame: bleed`) or on a rounded panel (`panel`);
 *   `align`; `button_style`.
 * - `show_products`: the store's products as rows under the player, with the
 *   cart action (`items`, prices only the product's own).
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { choice } from "../snippets/hero-parts";
import { bi, tr } from "../snippets/i18n";
import { MO, moWords } from "../snippets/motion-parts";
import { productAction } from "../snippets/product-card";
import { SHELF_BG } from "../snippets/product-parts";

/** Every site the video element plays. */
export const VIDEO_ACCEPT = ["youtube", "vimeo", "tiktok", "instagram", "facebook", "file"];

const RADIUS = "max(16px, calc(var(--sf-radius, 8px) * 2))";
const LINE = "color-mix(in srgb, var(--sf-ink) 12%, transparent)";
const CHECK = `<svg class="vf__check" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`;

const PLAYER = `<div class="vf__player" data-setting="poster">{%- if s.poster != blank -%}{% store_element 'video', url: s.video, title: s.video_title, poster: s.poster, thumbnail: 'custom', autoplay: s.autoplay %}{%- else -%}{% store_element 'video', url: s.video, title: s.video_title, autoplay: s.autoplay %}{%- endif -%}</div>`;

const INTRO = `{%- if s.eyebrow != blank -%}<p class="vf__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="vf__title" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="vf__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}`;

const BUTTON = `{%- if has_btn -%}<a class="button vf__btn" href="{{ s.link }}" data-setting="button">{{ s.button }}</a>{%- endif -%}`;

const POINTS = `{%- assign np = 0 -%}{%- for b in section.blocks -%}{%- if b.type == "point" and b.settings.text != blank -%}{%- assign np = np | plus: 1 -%}{%- endif -%}{%- endfor -%}
{%- if np > 0 -%}<ul class="vf__points">{%- for b in section.blocks -%}{%- if b.type == "point" and b.settings.text != blank -%}<li class="vf__point"${MO.item}>${CHECK}<span data-setting="{{ b.id }}.text">{{ b.settings.text }}</span></li>{%- endif -%}{%- endfor -%}</ul>{%- endif -%}`;

const CHAPTERS = `{%- assign nc = 0 -%}{%- for b in section.blocks -%}{%- if b.type == "chapter" and b.settings.title != blank -%}{%- assign nc = nc | plus: 1 -%}{%- endif -%}{%- endfor -%}
{%- if nc > 0 -%}<ol class="vf__chapters" aria-label="${tr("فصول الفيديو", "Video chapters")}">{%- for b in section.blocks -%}{%- if b.type == "chapter" and b.settings.title != blank -%}<li class="vf__chapter"${MO.item}>{%- if b.settings.time != blank -%}<span class="vf__time" dir="ltr" data-setting="{{ b.id }}.time">{{ b.settings.time }}</span>{%- endif -%}<span class="vf__ctitle" data-setting="{{ b.id }}.title">{{ b.settings.title }}</span></li>{%- endif -%}{%- endfor -%}</ol>{%- endif -%}`;

const PRODUCTS = `{%- if s.show_products and s.items.size > 0 -%}<ul class="vf__products">{%- for product in s.items -%}<li class="vf__prod"${MO.item}>
<a class="vf__thumb" href="{{ product.url }}">{%- if product.featured_image -%}<img src="{{ product.featured_image | image_url }}" alt="{{ product.featured_image.alt }}" loading="lazy" decoding="async" sizes="64px">{%- endif -%}</a>
<div class="vf__info"><a class="vf__name" href="{{ product.url }}">{{ product.title }}</a><span class="vf__price">{{ product.price | money }}{%- if product.on_sale -%} <s>{{ product.compare_at_price | money }}</s>{%- endif -%}</span>
{%- if product.available == false and s.sold != blank -%}<span class="vf__sold">{{ s.sold }}</span>{%- endif -%}</div>
${productAction("vf__add")}
</li>{%- endfor -%}</ul>{%- endif -%}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- if s.video != blank or request.design_mode -%}
{%- assign has_btn = false -%}{%- if s.button != blank and s.link != blank -%}{%- assign has_btn = true -%}{%- endif -%}
{%- assign has_head = false -%}{%- if s.eyebrow != blank or s.heading != blank or s.line != blank or has_btn -%}{%- assign has_head = true -%}{%- endif -%}
<section class="vf vf--{{ s.layout }} vf--side-{{ s.media_side }} vf--r-{{ s.ratio }} vf--tone-{{ s.tone }} vf--frame-{{ s.frame }} vf--align-{{ s.align }} vf--btn-{{ s.button_style }}" dir="{{ shop.dir }}" aria-label="${tr("فيديو", "Video")}">
<div class="wrap vf__wrap"><div class="vf__box">
{%- case s.layout -%}
{%- when "side" -%}<div class="vf__split"><div class="vf__media">${PLAYER}</div>{%- if has_head or np > 0 -%}<div class="vf__copy">${INTRO}${POINTS}${BUTTON}</div>{%- else -%}${POINTS}{%- endif -%}</div>
{%- when "chapters" -%}{%- if has_head -%}<header class="vf__head"><div class="vf__intro">${INTRO}</div>${BUTTON}</header>{%- endif -%}<div class="vf__split vf__split--chapters"><div class="vf__media">${PLAYER}</div>${CHAPTERS}</div>
{%- else -%}{%- if has_head -%}<header class="vf__head"><div class="vf__intro">${INTRO}</div>${BUTTON}</header>{%- endif -%}<div class="vf__media">${PLAYER}</div>
{%- endcase -%}
${PRODUCTS}
</div></div>
</section>
{%- endif -%}`;

const CSS = `${BASE_CSS}
.vf { box-sizing: border-box; --vf-bg: var(--sf-paper, #fff); --vf-ink: var(--sf-ink); --vf-muted: var(--sf-muted); --vf-accent: var(--sf-brand); background: var(--sf-paper, #fff); color: var(--sf-ink); }
.vf *, .vf *::before, .vf *::after { box-sizing: border-box; }
.vf--tone-shelf { --vf-bg: ${SHELF_BG}; }
.vf--tone-dark { --vf-bg: #14110d; --vf-ink: #fff; --vf-muted: rgb(255 255 255 / 0.74); --vf-accent: color-mix(in srgb, var(--sf-brand) 45%, #fff); }
.vf--tone-brand { --vf-bg: var(--sf-brand); --vf-ink: var(--sf-brand-ink); --vf-muted: color-mix(in srgb, var(--sf-brand-ink) 82%, transparent); --vf-accent: var(--sf-brand-ink); }
.vf--frame-bleed { background: var(--vf-bg); color: var(--vf-ink); }
.vf--frame-panel .vf__box { background: var(--vf-bg); color: var(--vf-ink); }
.vf--frame-panel:not(.vf--tone-page) .vf__box { padding: clamp(16px, 4vw, 48px); border-radius: calc(${RADIUS} + 8px); }
.vf__box { display: grid; gap: clamp(18px, 2.6vw, 32px); min-inline-size: 0; }
.vf__head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 14px 24px; }
.vf__intro, .vf__copy { display: flex; flex-direction: column; align-items: flex-start; gap: 12px; min-inline-size: 0; }
.vf__intro { max-inline-size: 44rem; }
.vf--align-center .vf__head { flex-direction: column; align-items: center; text-align: center; }
.vf--align-center .vf__intro { align-items: center; }
.vf__eyebrow { font-size: 14px; font-weight: 600; color: var(--vf-accent); }
.vf__title { color: var(--vf-ink); }
.vf__line { max-inline-size: 36em; color: var(--vf-muted); }
.vf--tone-dark .vf__btn { background: #fff; color: #14110d; }
.vf--tone-brand .vf__btn { background: var(--sf-brand-ink); color: var(--sf-brand); }
.vf--tone-dark a:focus-visible, .vf--tone-brand a:focus-visible { outline-color: var(--vf-ink); }
.vf--btn-pill .vf__btn { border-radius: 999px; padding-inline: 28px; }
.vf__media { min-inline-size: 0; }
.vf__player { position: relative; overflow: hidden; aspect-ratio: 16 / 9; border-radius: ${RADIUS}; background: #000; }
.vf__player > * { position: absolute; inset: 0; inline-size: 100%; block-size: 100%; }
.vf--r-landscape .vf__player { aspect-ratio: 4 / 3; }
.vf--r-portrait .vf__player { aspect-ratio: 4 / 5; max-inline-size: 30rem; margin-inline: auto; }
.vf--r-story .vf__player { aspect-ratio: 9 / 16; max-inline-size: min(100%, 360px); margin-inline: auto; }
@media (max-width: 699px) { .vf--r-story .vf__player { max-inline-size: 280px; } .vf--r-wide.vf--stack .vf__player { border-radius: calc(${RADIUS} * 0.7); } }
.vf__split { display: grid; gap: clamp(22px, 4vw, 56px); align-items: center; }
.vf__points { display: grid; gap: 10px; margin: 4px 0 0; padding: 0; list-style: none; }
.vf__point { display: flex; align-items: flex-start; gap: 10px; font-weight: 500; }
.vf__check { flex: 0 0 auto; margin-block-start: 2px; color: var(--vf-accent); }
.vf__btn { margin-block-start: 6px; }
.vf__head .vf__btn { margin-block-start: 0; }
.vf__chapters { display: grid; align-self: start; margin: 0; padding: 0; list-style: none; border-block-start: 1px solid ${LINE}; }
.vf__chapter { display: flex; align-items: center; gap: 14px; padding-block: 14px; border-block-end: 1px solid ${LINE}; }
.vf__time { flex: 0 0 auto; padding: 2px 10px; border-radius: 999px; background: ${SHELF_BG}; font-size: 14px; font-weight: 600; font-variant-numeric: tabular-nums; }
.vf__ctitle { font-weight: 500; }
@media (min-width: 900px) {
  .vf--side .vf__split { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
  .vf--side.vf--side-start .vf__copy { order: 2; }
  .vf--side.vf--side-end .vf__media { order: 2; }
  .vf__split--chapters { grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); }
  .vf__split--chapters.vf__split { align-items: start; }
  .vf--side-end .vf__split--chapters .vf__media { order: 2; }
}
.vf__products { display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; margin: 0; padding: 0; list-style: none; }
@media (min-width: 700px) { .vf__products { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (min-width: 1024px) { .vf__products { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
.vf__prod { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; padding: 10px; border-radius: calc(var(--sf-radius, 8px) + 8px); background: ${SHELF_BG}; color: var(--sf-ink); }
.vf--tone-shelf .vf__prod { background: var(--sf-paper, #fff); }
.vf__thumb { flex: 0 0 64px; display: block; overflow: hidden; aspect-ratio: 1 / 1; border-radius: calc(var(--sf-radius, 8px) * 0.75); background: var(--sf-stage-bg, var(--sf-paper, #fff)); }
.vf__thumb img { inline-size: 100%; block-size: 100%; object-fit: var(--sf-stage-fit, cover); }
.vf__info { display: flex; flex: 1; flex-direction: column; gap: 2px; min-inline-size: 0; }
.vf__name { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; overflow-wrap: anywhere; font-size: 14px; font-weight: 600; line-height: 1.45; text-decoration: none; }
.vf__name:hover { text-decoration: underline; }
.vf__price { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 8px; font-size: 14px; font-weight: 700; }
.vf__price s, .vf__sold { font-weight: 400; color: var(--sf-muted); }
.vf__sold { font-size: 13px; }
.vf__add { flex: 1 0 100%; display: inline-flex; align-items: center; justify-content: center; min-block-size: 40px; border: 1px solid var(--sf-ink); border-radius: 999px; color: var(--sf-ink); font-size: 14px; font-weight: 600; text-decoration: none; transition: background-color 0.2s ease, color 0.2s ease; }
.vf__add:hover { background: var(--sf-ink); color: var(--sf-paper, #fff); }
@media (prefers-reduced-motion: reduce) { .vf__add { transition: none; } }`;

export function videoFeature(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("فيديو مع نص", "Video with text"),
      settings: [
        choice("layout", ["الترتيب", "Layout"], [["stack", "العنوان فوق الفيديو", "Heading over the video"], ["side", "النص بجانب الفيديو", "Text beside the video"], ["chapters", "الفيديو وقائمة فصوله", "Video with its chapters"]]),
        choice("media_side", ["مكان الفيديو", "Video side"], [["start", "في البداية", "At the start"], ["end", "في النهاية", "At the end"]], "end"),
        choice("ratio", ["شكل الفيديو", "Video shape"], [["wide", "عريض ١٦:٩", "Wide 16:9"], ["landscape", "عرضي ٤:٣", "Landscape 4:3"], ["portrait", "طولي ٤:٥", "Portrait 4:5"], ["story", "طولي مثل الريلز ٩:١٦", "Tall like Reels 9:16"]]),
        choice("tone", ["الخلفية", "Background"], [["page", "لون الصفحة", "Page"], ["shelf", "لون هادئ", "Soft"], ["dark", "غامق", "Dark"], ["brand", "لون المتجر", "Brand colour"]]),
        choice("frame", ["الإطار", "Frame"], [["bleed", "بعرض الشاشة", "Edge to edge"], ["panel", "لوح بحواف دائرية", "Rounded panel"]]),
        choice("align", ["محاذاة العنوان", "Heading alignment"], [["start", "في البداية", "Start"], ["center", "في المنتصف", "Centre"]]),
        { id: "eyebrow", type: "text", label: bi("سطر صغير فوق العنوان", "Small line above the heading"), default: bi("", "") },
        { id: "heading", type: "text", label: bi("العنوان", "Heading"), default: bi("شاهد المنتج عن قرب", "See the product up close") },
        { id: "line", type: "textarea", label: bi("الوصف", "Description"), default: bi("", "") },
        { id: "button", type: "text", label: bi("نص الزر", "Button text"), default: bi("", "") },
        { id: "link", type: "url", label: bi("رابط الزر", "Button link") },
        choice("button_style", ["شكل الزر", "Button shape"], [["solid", "عادي", "Default"], ["pill", "دائري", "Pill"]]),
        { id: "video", type: "video_url", label: bi("رابط الفيديو (يوتيوب أو تيك توك أو ريلز أو ملف)", "Video link (YouTube, TikTok, Reels or a file)"), accept: VIDEO_ACCEPT },
        { id: "poster", type: "image_picker", label: bi("صورة الغلاف", "Cover photo") },
        { id: "video_title", type: "text", label: bi("اسم الفيديو (لقارئ الشاشة)", "Video name (for screen readers)"), default: bi("", "") },
        { id: "autoplay", type: "checkbox", label: bi("يبدأ وحده بدون صوت", "Starts by itself, muted"), default: false },
        { id: "show_products", type: "checkbox", label: bi("منتجات تحت الفيديو", "Products under the video"), default: false },
        { id: "items", type: "product_list", label: bi("المنتجات", "Products"), limit: 8, default: { source: "featured", limit: 4 } },
        { id: "add", type: "text", label: bi("نص الإضافة للسلة", "Add-to-cart text"), default: bi("أضف إلى السلة", "Add to cart") },
        { id: "choose", type: "text", label: bi("نص زر الخيارات", "Options button text"), default: bi("اختر الخيارات", "Choose options") },
        { id: "sold", type: "text", label: bi("نص نفاد الكمية", "Out-of-stock text"), default: bi("نفدت الكمية", "Sold out") },
        {
          id: "actions", type: "select", label: bi("زر السلة", "Cart button"), default: "show",
          options: [{ value: "show", label: bi("إظهار", "Show") }, { value: "hide", label: bi("إخفاء", "Hide") }],
        },
      ],
      blocks: [
        { type: "point", name: bi("نقطة", "Point"), settings: [{ id: "text", type: "text", label: bi("النص", "Text"), default: bi("", "") }] },
        {
          type: "chapter", name: bi("فصل", "Chapter"),
          settings: [
            { id: "time", type: "text", label: bi("التوقيت (مثل 1:20)", "Time (like 1:20)"), default: bi("", "") },
            { id: "title", type: "text", label: bi("العنوان", "Title"), default: bi("", "") },
          ],
        },
      ],
      max_blocks: 12,
    },
  };
}
