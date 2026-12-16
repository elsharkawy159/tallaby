/**
 * Gallery slider: one large photo at a time, with a row of thumbnails (or
 * dots) under it that switch it (F-146f). No script (`CLAUDE.md` rule 9): the
 * markup follows the carousel contract (`CODE_CAROUSEL_ATTRS`), and each
 * thumbnail is a `data-carousel-dot` button, so the storefront's carousel
 * runtime moves the photos. Without the runtime the photos swipe and the
 * controls stay hidden. A photo with no image is skipped; none draws nothing.
 *
 * - `ratio`: `wide` (16:9; 4:5 on phones), `landscape` (4:3) or `portrait`.
 * - `nav`: `thumbs` or `dots`. `autoplay` is off by default; when on, a
 *   pause button is drawn too.
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { choice } from "../snippets/hero-parts";
import { bi, tr } from "../snippets/i18n";
import { MO, moWords } from "../snippets/motion-parts";
import { SHELF_BG } from "../snippets/product-parts";

const svg = (inner: string, cls: string) =>
  `<svg class="${cls}" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const BACK = svg(`<path d="M15 6l-6 6 6 6"/>`, "gs__arrow");
const NEXT = svg(`<path d="M9 6l6 6-6 6"/>`, "gs__arrow");
const PAUSE = svg(`<path d="M9 5v14"/><path d="M15 5v14"/>`, "gs__icon-pause");
const PLAY = svg(`<path d="M7 5l12 7-12 7z" fill="currentColor"/>`, "gs__icon-play");

const DRAWN = `{%- assign d = false -%}{%- if b.type == "photo" and b.settings.image != blank -%}{%- assign d = true -%}{%- endif -%}`;

const SLIDES = `{%- assign i = 0 -%}{%- for b in section.blocks -%}${DRAWN}{%- if d -%}{%- assign i = i | plus: 1 -%}{%- assign t = b.settings -%}
<div class="gs__slide" data-carousel-slide aria-roledescription="slide"><figure class="gs__fig">
{%- if t.link != blank -%}<a class="gs__media" href="{{ t.link }}">{%- else -%}<div class="gs__media">{%- endif -%}
<img src="{{ t.image | image_url }}" alt="{{ t.image_alt }}" loading="{% if i == 1 %}eager{% else %}lazy{% endif %}" decoding="async" sizes="(min-width: 1280px) 1200px, 100vw" data-setting="{{ b.id }}.image">
{%- if t.link != blank -%}</a>{%- else -%}</div>{%- endif -%}
{%- if t.caption != blank -%}<figcaption class="gs__cap" data-setting="{{ b.id }}.caption">{{ t.caption }}</figcaption>{%- endif -%}
</figure></div>
{%- endif -%}{%- endfor -%}`;

const DOTS = `{%- assign k = 0 -%}{%- for b in section.blocks -%}${DRAWN}{%- if d -%}
<button type="button" class="gs__dot" data-carousel-dot="{{ k }}" aria-current="{% if k == 0 %}true{% else %}false{% endif %}" aria-label="{{ 'slide' | t }} {{ k | plus: 1 }}">
{%- if s.nav == "thumbs" -%}<img src="{{ b.settings.image | image_url }}" alt="" loading="lazy" decoding="async" sizes="120px">{%- else -%}<span class="gs__dot-line"><span class="gs__dot-fill"></span></span>{%- endif -%}</button>
{%- assign k = k | plus: 1 -%}{%- endif -%}{%- endfor -%}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign n = 0 -%}{%- for b in section.blocks -%}${DRAWN}{%- if d -%}{%- assign n = n | plus: 1 -%}{%- endif -%}{%- endfor -%}
{%- if n > 0 -%}
<section class="gs gs--r-{{ s.ratio }} gs--nav-{{ s.nav }} gs--align-{{ s.align }}" dir="{{ shop.dir }}" aria-label="${tr("معرض الصور", "Photo gallery")}">
<div class="wrap gs__wrap">
{%- if s.eyebrow != blank or s.heading != blank or s.line != blank -%}<header class="gs__head">
{%- if s.eyebrow != blank -%}<p class="gs__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="gs__title" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="gs__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
</header>{%- endif -%}
<div class="gs__show" data-carousel data-interval="{{ s.interval | times: 1000 }}" data-autoplay="{% if s.autoplay %}1{% else %}0{% endif %}" style="--sf-slide: {{ s.interval | plus: 1 }}s" role="region" aria-roledescription="carousel" aria-label="{{ 'slides' | t }}">
<div class="gs__track" data-carousel-track>
${SLIDES}
</div>
{%- if n > 1 -%}
<div class="gs__bar" data-carousel-bar>
<button type="button" class="gs__ctl gs__prev" data-carousel-go="-1" aria-label="{{ 'previous' | t }}">${BACK}</button>
<div class="gs__dots">${DOTS}</div>
{%- if s.autoplay -%}<button type="button" class="gs__ctl gs__play" data-carousel-play aria-pressed="false" aria-label="{{ 'pause_slides' | t }}">${PAUSE}${PLAY}</button>{%- endif -%}
<button type="button" class="gs__ctl gs__next" data-carousel-go="1" aria-label="{{ 'next' | t }}">${NEXT}</button>
</div>
{%- endif -%}
</div>
</div>
</section>
{%- endif -%}`;

const RADIUS = "max(16px, calc(var(--sf-radius, 8px) * 2))";

const CSS = `${BASE_CSS}
.gs { box-sizing: border-box; background: var(--sf-paper, #fff); color: var(--sf-ink); }
.gs *, .gs *::before, .gs *::after { box-sizing: border-box; }
.gs__wrap { display: grid; gap: clamp(18px, 2.4vw, 28px); }
.gs__head { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; max-inline-size: 46rem; }
.gs--align-center .gs__head { align-items: center; text-align: center; margin-inline: auto; }
.gs__eyebrow { font-size: 14px; font-weight: 600; color: var(--sf-brand); }
.gs__line { color: var(--sf-muted); max-inline-size: 36em; }
.gs__show { position: relative; min-inline-size: 0; }
.gs__track { display: flex; overflow-x: auto; overscroll-behavior-x: contain; scroll-snap-type: x mandatory; scrollbar-width: none; border-radius: ${RADIUS}; }
.gs__track::-webkit-scrollbar { display: none; }
.gs__slide { flex: 0 0 100%; min-inline-size: 0; scroll-snap-align: start; }
.gs__fig { margin: 0; }
.gs__media { display: block; overflow: hidden; aspect-ratio: 4 / 5; background: ${SHELF_BG}; }
.gs__media img { inline-size: 100%; block-size: 100%; object-fit: cover; }
@media (min-width: 700px) { .gs--r-wide .gs__media { aspect-ratio: 16 / 9; } }
.gs--r-landscape .gs__media { aspect-ratio: 4 / 3; }
@media (min-width: 1024px) { .gs--r-portrait .gs__media { aspect-ratio: 3 / 2; } }
.gs__cap { padding-block-start: 10px; font-size: 14px; color: var(--sf-muted); }
.gs__bar { display: none; align-items: center; gap: 10px; margin-block-start: 12px; }
.gs__show[data-carousel-ready] .gs__bar { display: flex; }
.gs__dots { display: flex; flex: 1; align-items: center; gap: 8px; min-inline-size: 0; overflow-x: auto; scrollbar-width: none; padding-block: 3px; padding-inline: 3px; }
.gs__dots::-webkit-scrollbar { display: none; }
.gs__dot { flex: 0 0 auto; padding: 0; border: 0; background: none; color: inherit; cursor: pointer; }
.gs--nav-thumbs .gs__dot { inline-size: clamp(64px, 14vw, 120px); aspect-ratio: 4 / 3; overflow: hidden; border-radius: calc(var(--sf-radius, 8px) + 2px); outline: 2px solid transparent; outline-offset: 2px; opacity: 0.6; transition: opacity 0.2s ease, outline-color 0.2s ease; }
.gs--nav-thumbs .gs__dot img { inline-size: 100%; block-size: 100%; object-fit: cover; }
.gs--nav-thumbs .gs__dot:hover { opacity: 0.9; }
.gs--nav-thumbs .gs__dot[aria-current="true"] { opacity: 1; outline-color: var(--sf-brand); }
.gs--nav-dots .gs__dots { justify-content: center; }
.gs--nav-dots .gs__dot { display: grid; place-items: center; inline-size: 28px; block-size: 28px; transition: inline-size 0.3s ease; }
.gs--nav-dots .gs__dot[aria-current="true"] { inline-size: 48px; }
.gs__dot-line { position: relative; display: block; inline-size: 100%; block-size: 3px; overflow: hidden; border-radius: 999px; background: color-mix(in srgb, var(--sf-ink) 20%, transparent); }
.gs__dot-fill { position: absolute; inset-block: 0; inset-inline-start: 0; inline-size: calc(var(--p, 0) * 100%); background: var(--sf-brand); }
.gs__dot[aria-current="true"] .gs__dot-line { background: color-mix(in srgb, var(--sf-ink) 45%, transparent); }
.gs__ctl { flex: 0 0 auto; display: inline-grid; place-items: center; inline-size: 44px; block-size: 44px; padding: 0; border: 1px solid color-mix(in srgb, var(--sf-ink) 16%, transparent); border-radius: 999px; background: var(--sf-paper, #fff); color: var(--sf-ink); cursor: pointer; transition: background-color 0.2s ease; }
.gs__ctl:hover { background: ${SHELF_BG}; }
.gs__dot:focus-visible, .gs__ctl:focus-visible { outline: 3px solid var(--sf-ink); outline-offset: 2px; }
.gs__icon-play { display: none; }
.gs__play[aria-pressed="true"] .gs__icon-pause { display: none; }
.gs__play[aria-pressed="true"] .gs__icon-play { display: block; }
.gs[dir="rtl"] .gs__arrow { scale: -1 1; }
@media (max-width: 639px) { .gs--nav-thumbs .gs__ctl[data-carousel-go] { display: none; } }
@media (prefers-reduced-motion: reduce) { .gs__dot, .gs__ctl { transition: none; } }`;

export function gallerySlider(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("صور بشريط مصغّر", "Photo slider"),
      settings: [
        choice("ratio", ["شكل الصورة", "Photo shape"], [["wide", "عريضة", "Wide"], ["landscape", "عرضية", "Landscape"], ["portrait", "طولية على الهاتف", "Tall on phones"]]),
        choice("nav", ["التنقل", "Navigation"], [["thumbs", "صور مصغّرة", "Thumbnails"], ["dots", "نقاط", "Dots"]]),
        { id: "autoplay", type: "checkbox", label: bi("تتحرك الصور وحدها", "Photos move by themselves"), default: false },
        { id: "interval", type: "range", label: bi("مدة الصورة", "Time per photo"), min: 3, max: 10, step: 1, unit: "s", default: 5 },
        choice("align", ["محاذاة العنوان", "Heading alignment"], [["start", "في البداية", "Start"], ["center", "في المنتصف", "Centre"]]),
        { id: "eyebrow", type: "text", label: bi("سطر صغير فوق العنوان", "Small line above the heading"), default: bi("", "") },
        { id: "heading", type: "text", label: bi("العنوان", "Heading"), default: bi("", "") },
        { id: "line", type: "textarea", label: bi("الوصف", "Description"), default: bi("", "") },
      ],
      blocks: [
        {
          type: "photo", name: bi("صورة", "Photo"),
          settings: [
            { id: "image", type: "image_picker", label: bi("الصورة", "Image") },
            { id: "image_alt", type: "text", label: bi("وصف الصورة", "Image description"), default: bi("", "") },
            { id: "caption", type: "text", label: bi("سطر تحت الصورة", "Caption"), default: bi("", "") },
            { id: "link", type: "url", label: bi("رابط الصورة", "Photo link") },
          ],
        },
      ],
      max_blocks: 10,
    },
  };
}
