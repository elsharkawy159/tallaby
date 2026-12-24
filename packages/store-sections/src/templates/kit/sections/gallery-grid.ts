/**
 * Gallery grid: photos the seller places, one `photo` block each, with a
 * heading and a follow link (F-146f). A photo with no image is skipped; with
 * none left the section draws nothing.
 *
 * Runtime settings:
 * - `layout`: `grid`; `strip` (one row, the account on a pill over the
 *   middle); `side` (the copy beside the photos from 900px); `bento` (the
 *   first photo large, four small and a brand tile with the copy; five
 *   photos at most); `mosaic` (the first photo wide with the copy on a soft
 *   card beside it, then the rest; a last photo alone in its row fills it).
 * - `columns` (2–6, tablet at most 3) and `columns_phone` (1–3); `ratio`,
 *   `gap`, `corners`; `frame: print` (white instant-print frames) and
 *   `stagger` (every other photo set lower from 700px); `tone`, `align`.
 * - The follow link is `link`, or else the store's own social link of
 *   `network` (`shop.social`, never typed); the button and the photos with no
 *   link of their own use it. `handle` (the account name) starts empty.
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { choice } from "../snippets/hero-parts";
import { bi, tr } from "../snippets/i18n";
import { MO, moWords } from "../snippets/motion-parts";
import { SHELF_BG } from "../snippets/product-parts";

const cols = (n: number) => `grid-template-columns: repeat(${n}, minmax(0, 1fr));`;

/** The follow link: `link`, else the store's social link for `network`. Sets `net` and `follow`. */
export const FOLLOW = `{%- assign net = false -%}{%- for x in shop.social -%}{%- if x.platform == s.network -%}{%- assign net = x -%}{%- break -%}{%- endif -%}{%- endfor -%}
{%- assign follow = s.link -%}{%- if follow == blank and net -%}{%- assign follow = net.url -%}{%- endif -%}`;

/** A photo is drawn when it has an image. Sets `d`. */
const DRAWN = `{%- assign d = false -%}{%- if b.type == "photo" and b.settings.image != blank -%}{%- assign d = true -%}{%- endif -%}`;

const INTRO = `{%- if s.eyebrow != blank -%}<p class="gg__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="gg__title" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="gg__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}`;

const HANDLE = `{%- if s.handle != blank -%}{%- if follow != blank -%}<a class="gg__handle" href="{{ follow }}">{%- if net -%}{{ net.icon }}{%- endif -%}<span data-setting="handle">{{ s.handle }}</span></a>{%- else -%}<p class="gg__handle"><span data-setting="handle">{{ s.handle }}</span></p>{%- endif -%}{%- endif -%}`;

const BUTTON = (cls: string) => `{%- if s.button != blank and follow != blank -%}<a class="button gg__btn ${cls}" href="{{ follow }}" data-setting="button">{%- if net and s.link == blank -%}{{ net.icon }}{%- endif -%}<span>{{ s.button }}</span></a>{%- endif -%}`;

const HAS_COPY = `{%- assign has_copy = false -%}{%- if s.eyebrow != blank or s.heading != blank or s.line != blank or s.handle != blank -%}{%- assign has_copy = true -%}{%- elsif s.button != blank and follow != blank -%}{%- assign has_copy = true -%}{%- endif -%}`;

const HEAD = `{%- if has_copy -%}<header class="gg__head"><div class="gg__intro">${INTRO}${HANDLE}</div>${BUTTON("")}</header>{%- endif -%}`;

const COPY_BOX = (cls: string, tag = "div") => `{%- if has_copy -%}<${tag} class="${cls}">${INTRO}${HANDLE}${BUTTON("")}</${tag}>{%- endif -%}`;

const PHOTO = `{%- assign t = b.settings -%}{%- assign href = t.link -%}{%- if href == blank -%}{%- assign href = follow -%}{%- endif -%}
<li class="gg__item"${MO.item}><figure class="gg__fig">
{%- if href != blank -%}<a class="gg__media" href="{{ href }}">{%- else -%}<div class="gg__media">{%- endif -%}
<img src="{{ t.image | image_url }}" alt="{{ t.image_alt }}" loading="lazy" decoding="async" sizes="{{ sizes }}" data-setting="{{ b.id }}.image">
{%- if href != blank -%}</a>{%- else -%}</div>{%- endif -%}
{%- if t.caption != blank or t.line != blank -%}<figcaption class="gg__cap">{%- if t.caption != blank -%}<span class="gg__cap-title" data-setting="{{ b.id }}.caption">{{ t.caption }}</span>{%- endif -%}{%- if t.line != blank -%}<span class="gg__cap-line" data-setting="{{ b.id }}.line">{{ t.line }}</span>{%- endif -%}</figcaption>{%- endif -%}
</figure></li>`;

const LIST = `<ul class="gg__list">{%- assign i = 0 -%}
{%- for b in section.blocks -%}${DRAWN}{%- if d -%}{%- assign i = i | plus: 1 -%}
{%- if s.layout == "bento" and i > 5 -%}{%- continue -%}{%- endif -%}
${PHOTO}
{%- if s.layout == "mosaic" and i == 1 -%}${COPY_BOX("gg__item gg__card", "li")}{%- endif -%}
{%- endif -%}{%- endfor -%}
{%- if s.layout == "bento" -%}{%- if has_copy or net -%}<li class="gg__item gg__tile">{%- if net -%}<span class="gg__tile-icon">{{ net.icon }}</span>{%- endif -%}${INTRO}${HANDLE}${BUTTON("gg__btn--on-brand")}</li>{%- endif -%}{%- endif -%}
</ul>`;

const PILL = `{%- if follow != blank -%}{%- if s.handle != blank or net -%}<div class="gg__pill-box"><a class="gg__pill" href="{{ follow }}">{%- if net -%}{{ net.icon }}{%- endif -%}{%- if s.handle != blank -%}<span data-setting="handle">{{ s.handle }}</span>{%- else -%}<span>{{ net.name }}</span>{%- endif -%}</a></div>{%- endif -%}{%- endif -%}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign n = 0 -%}{%- for b in section.blocks -%}${DRAWN}{%- if d -%}{%- assign n = n | plus: 1 -%}{%- endif -%}{%- endfor -%}
{%- if n > 0 -%}
${FOLLOW}
${HAS_COPY}
{%- case s.layout -%}{%- when "bento" -%}{%- assign sizes = "(min-width: 900px) 40vw, 100vw" -%}{%- when "side" -%}{%- assign sizes = "(min-width: 900px) 22vw, 33vw" -%}{%- else -%}{%- assign sizes = "(min-width: 1024px) 25vw, 50vw" -%}{%- endcase -%}
<section class="gg gg--{{ s.layout }} gg--cols-{{ s.columns }} gg--pc-{{ s.columns_phone }} gg--r-{{ s.ratio }} gg--gap-{{ s.gap }} gg--c-{{ s.corners }} gg--f-{{ s.frame }} gg--tone-{{ s.tone }} gg--align-{{ s.align }}{% if s.stagger %} gg--stagger{% endif %}" dir="{{ shop.dir }}" aria-label="${tr("معرض الصور", "Photo gallery")}">
<div class="wrap gg__wrap">
{%- case s.layout -%}
{%- when "side" -%}<div class="gg__side">${COPY_BOX("gg__copy")}${LIST}</div>
{%- when "mosaic" -%}${LIST}
{%- when "bento" -%}${LIST}
{%- when "strip" -%}${HEAD}<div class="gg__stage">${LIST}${PILL}</div>
{%- else -%}${HEAD}${LIST}
{%- endcase -%}
</div>
</section>
{%- endif -%}`;

const CSS = `${BASE_CSS}
.gg { box-sizing: border-box; --gap: clamp(8px, 1.2vw, 16px); --r: calc(var(--sf-radius, 8px) + 4px); background: var(--sf-paper, #fff); color: var(--sf-ink); }
.gg *, .gg *::before, .gg *::after { box-sizing: border-box; }
.gg--tone-shelf { background: ${SHELF_BG}; }
.gg--gap-none { --gap: 0px; } .gg--gap-tight { --gap: 4px; } .gg--gap-roomy { --gap: clamp(14px, 2.2vw, 28px); }
.gg--c-square { --r: 0px; } .gg--c-round { --r: max(16px, calc(var(--sf-radius, 8px) * 2)); }
.gg__wrap { display: grid; gap: clamp(20px, 3vw, 36px); }
.gg__head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 16px 24px; }
.gg__intro, .gg__copy, .gg__card, .gg__tile { display: flex; flex-direction: column; align-items: flex-start; gap: 10px; min-inline-size: 0; }
.gg__intro { max-inline-size: 42rem; }
.gg--align-center .gg__head { flex-direction: column; align-items: center; text-align: center; }
.gg--align-center .gg__intro { align-items: center; }
.gg__eyebrow { font-size: 14px; font-weight: 600; color: var(--sf-brand); }
.gg__line { max-inline-size: 36em; color: var(--sf-muted); }
.gg__handle { display: inline-flex; align-items: center; gap: 8px; min-block-size: 44px; color: inherit; font-weight: 600; text-decoration: none; }
a.gg__handle:hover { color: var(--sf-brand); }
.gg__handle svg, .gg__btn svg, .gg__pill svg, .gg__tile-icon svg { inline-size: 20px; block-size: 20px; flex: 0 0 auto; }
.gg__btn { gap: 8px; border-radius: 999px; }
.gg__list { display: grid; ${cols(2)} gap: var(--gap); margin: 0; padding: 0; list-style: none; }
${[1, 3].map((n) => `.gg--pc-${n} .gg__list { ${cols(n)} }`).join(" ")}
@media (min-width: 700px) { .gg__list { ${cols(3)} } .gg--cols-2 .gg__list { ${cols(2)} } }
@media (min-width: 1024px) { ${[4, 5, 6].map((n) => `.gg--cols-${n} .gg__list { ${cols(n)} }`).join(" ")} }
.gg__item { min-inline-size: 0; }
.gg__fig { margin: 0; display: flex; flex-direction: column; block-size: 100%; }
.gg__media { position: relative; display: block; overflow: hidden; aspect-ratio: 1 / 1; border-radius: var(--r); background: ${SHELF_BG}; }
.gg--r-portrait .gg__media { aspect-ratio: 4 / 5; }
.gg--r-landscape .gg__media { aspect-ratio: 4 / 3; }
.gg__media img { inline-size: 100%; block-size: 100%; object-fit: cover; transition: transform 0.6s ease, opacity 0.2s ease; }
a.gg__media:hover img { transform: scale(1.04); }
a.gg__media:focus-visible { outline-offset: -3px; }
.gg__cap { display: flex; flex-direction: column; gap: 2px; padding-block-start: 10px; }
.gg__cap-title { font-weight: 600; font-size: clamp(15px, 1.2vw, 18px); }
.gg__cap-line { font-size: 14px; color: var(--sf-muted); }
.gg--f-print .gg__fig { padding: clamp(8px, 1vw, 12px) clamp(8px, 1vw, 12px) clamp(12px, 1.4vw, 18px); border-radius: 4px; background: var(--sf-paper, #fff); box-shadow: 0 10px 28px rgb(0 0 0 / 0.1), 0 1px 3px rgb(0 0 0 / 0.08); }
.gg--f-print .gg__media { border-radius: 2px; }
.gg--f-print .gg__cap { align-items: center; text-align: center; }
.gg--f-print[dir="ltr"] .gg__cap-title { font-style: italic; }
@media (min-width: 700px) { .gg--stagger .gg__list { align-items: start; padding-block-end: clamp(16px, 2.4vw, 36px); } .gg--stagger .gg__item:nth-child(even) { margin-block-start: clamp(16px, 2.4vw, 36px); } }
.gg__stage { position: relative; overflow: hidden; border-radius: var(--r); }
.gg--strip .gg__media { border-radius: 0; }
@media (max-width: 699px) { .gg--strip .gg__item:nth-child(n + 4) { display: none; } }
.gg__pill-box { position: absolute; inset: 0; display: grid; place-items: center; padding: 16px; pointer-events: none; }
.gg__pill { display: inline-flex; align-items: center; gap: 8px; min-block-size: 48px; padding-inline: 22px; border-radius: 999px; background: var(--sf-paper, #fff); color: var(--sf-ink); font-weight: 700; text-decoration: none; box-shadow: 0 8px 24px rgb(0 0 0 / 0.16); pointer-events: auto; transition: transform 0.2s ease; }
.gg__pill:hover { transform: translateY(-2px); }
.gg__side { display: grid; gap: clamp(24px, 4vw, 56px); align-items: center; }
@media (min-width: 900px) { .gg__side { grid-template-columns: minmax(0, 1fr) minmax(0, 2fr); } }
.gg--align-center .gg__copy { align-items: center; text-align: center; }
.gg--mosaic .gg__list { ${cols(2)} }
.gg--mosaic .gg__item:first-child { grid-column: span 2; }
.gg--mosaic .gg__item:first-child .gg__media { aspect-ratio: 4 / 3; }
.gg__card { grid-column: span 2; justify-content: center; padding: clamp(22px, 3vw, 36px); border-radius: var(--r); background: ${SHELF_BG}; }
.gg--tone-shelf .gg__card { background: var(--sf-paper, #fff); }
@media (min-width: 700px) {
  .gg--mosaic .gg__list { ${cols(3)} }
  .gg--mosaic .gg__item:first-child .gg__media { aspect-ratio: auto; block-size: 100%; min-block-size: 100%; }
  .gg--mosaic .gg__item:first-child .gg__fig { block-size: 100%; }
  .gg--mosaic .gg__item:last-child:nth-child(3n) { grid-column: 1 / -1; }
  .gg--mosaic .gg__item:last-child:nth-child(3n) .gg__media { aspect-ratio: 21 / 9; }
  .gg--mosaic .gg__item:last-child:nth-child(3n + 4) { grid-column: span 2; }
  .gg--mosaic .gg__item:last-child:nth-child(3n + 4) .gg__media { flex: 1 1 auto; aspect-ratio: auto; }
  .gg--mosaic .gg__item:last-child:nth-child(3n + 4) img { position: absolute; inset: 0; }
  .gg__card { grid-column: span 1; }
}
.gg--bento .gg__list { ${cols(2)} }
.gg--bento .gg__item:first-child { grid-column: span 2; }
.gg__tile { grid-column: span 2; justify-content: flex-end; padding: clamp(22px, 2.6vw, 32px); border-radius: var(--r); background: var(--sf-brand); color: var(--sf-brand-ink); }
.gg__tile .gg__title, .gg__tile .gg__eyebrow, .gg__tile .gg__line, .gg__tile .gg__handle { color: var(--sf-brand-ink); }
.gg__tile .gg__title { font-size: clamp(22px, 2vw, 30px); }
.gg__tile .gg__line { opacity: 0.86; }
.gg__btn--on-brand { background: var(--sf-brand-ink); color: var(--sf-brand); }
.gg__tile a:focus-visible { outline-color: var(--sf-brand-ink); }
@media (min-width: 900px) {
  .gg--bento .gg__list { ${cols(5)} grid-auto-flow: dense; }
  .gg--bento .gg__item:first-child { grid-row: span 2; }
  .gg--bento .gg__item:first-child .gg__media { aspect-ratio: auto; block-size: 100%; }
  .gg--bento .gg__tile { grid-column: 5; grid-row: 1 / span 2; }
}
@media (prefers-reduced-motion: reduce) { .gg__media img, .gg__pill { transition: none; } a.gg__media:hover img, .gg__pill:hover { transform: none; } }`;

export function galleryGrid(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("معرض صور", "Photo gallery"),
      settings: [
        choice("layout", ["الترتيب", "Layout"], [
          ["grid", "شبكة", "Grid"], ["strip", "شريط بحساب في المنتصف", "Strip with the account on top"], ["side", "الكلام بجانب الصور", "Text beside the photos"],
          ["bento", "مربعات بينتو", "Bento tiles"], ["mosaic", "صورة عريضة وبطاقة", "Wide photo and a card"],
        ]),
        { id: "columns", type: "range", label: bi("الأعمدة (على الكمبيوتر)", "Columns (computer)"), min: 2, max: 6, step: 1, default: 4 },
        { id: "columns_phone", type: "range", label: bi("الأعمدة (على الهاتف)", "Columns (phone)"), min: 1, max: 3, step: 1, default: 2 },
        choice("ratio", ["شكل الصور", "Photo shape"], [["square", "مربعة", "Square"], ["portrait", "طولية", "Portrait"], ["landscape", "عرضية", "Landscape"]]),
        choice("gap", ["المسافة بين الصور", "Space between photos"], [["none", "بدون", "None"], ["tight", "صغيرة", "Small"], ["normal", "متوسطة", "Medium"], ["roomy", "واسعة", "Large"]], "normal"),
        choice("corners", ["الحواف", "Corners"], [["square", "حادة", "Square"], ["soft", "دائرية قليلًا", "Slightly round"], ["round", "دائرية", "Round"]], "soft"),
        choice("frame", ["الإطار", "Frame"], [["plain", "بدون", "None"], ["print", "صورة مطبوعة", "Instant print"]]),
        { id: "stagger", type: "checkbox", label: bi("صورة أعلى وصورة أسفل", "Alternate photo heights"), default: false },
        choice("tone", ["الخلفية", "Background"], [["page", "لون الصفحة", "Page"], ["shelf", "لون هادئ", "Soft"]]),
        choice("align", ["محاذاة العنوان", "Heading alignment"], [["start", "في البداية", "Start"], ["center", "في المنتصف", "Centre"]]),
        { id: "eyebrow", type: "text", label: bi("سطر صغير فوق العنوان", "Small line above the heading"), default: bi("", "") },
        { id: "heading", type: "text", label: bi("العنوان", "Heading"), default: bi("معرض الصور", "Photo gallery") },
        { id: "line", type: "textarea", label: bi("الوصف", "Description"), default: bi("", "") },
        { id: "handle", type: "text", label: bi("اسم الحساب (مثل @store)", "Account name (like @store)"), default: bi("", "") },
        choice("network", ["حساب المتجر للمتابعة", "Store account to follow"], [["instagram", "إنستجرام", "Instagram"], ["tiktok", "تيك توك", "TikTok"], ["facebook", "فيسبوك", "Facebook"], ["none", "بدون", "None"]]),
        { id: "button", type: "text", label: bi("نص زر المتابعة", "Follow button text"), default: bi("", "") },
        { id: "link", type: "url", label: bi("رابط الزر (فارغ = حساب المتجر)", "Button link (empty = the store's account)") },
      ],
      blocks: [
        {
          type: "photo", name: bi("صورة", "Photo"),
          settings: [
            { id: "image", type: "image_picker", label: bi("الصورة", "Image") },
            { id: "image_alt", type: "text", label: bi("وصف الصورة", "Image description"), default: bi("", "") },
            { id: "caption", type: "text", label: bi("عنوان تحت الصورة", "Caption"), default: bi("", "") },
            { id: "line", type: "text", label: bi("سطر تحت العنوان", "Line under the caption"), default: bi("", "") },
            { id: "link", type: "url", label: bi("رابط الصورة (فارغ = رابط الزر)", "Photo link (empty = the button's link)") },
          ],
        },
      ],
      max_blocks: 12,
    },
  };
}
