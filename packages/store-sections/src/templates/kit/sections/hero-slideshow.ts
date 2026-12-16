/**
 * Hero, slideshow: slides that change on their own (the storefront's carousel
 * runtime, through the code-section carousel contract; no script). One `slide`
 * block per slide, up to six; a slide with no photo and no heading is
 * skipped, and with none left the section draws nothing. The first slide's
 * heading is the page's `h1`, the others `h2`.
 *
 * - `style`: `overlay` (the words at the bottom start over a dark scrim),
 *   `panel` (the words on the start side over a light fade; on a phone the
 *   photo, then the words on the soft colour) or `image` (photos only; a
 *   slide's link wraps its photo).
 * - `height`: `screen` (most of the first screen) or `banner` (a wide
 *   banner, a tall crop on phones).
 * - `controls`: `bar` (dots, pause and arrows along the foot) or `sides`
 *   (arrows at the edges, dots centred).
 * - `autoplay`, `interval` (seconds), `numbers` ("01 / 03" before the small
 *   line), `button_shape` (`pill`) and `uppercase_en` (capitals in English
 *   only; never on Arabic).
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { choice } from "../snippets/hero-parts";
import { bi, tr } from "../snippets/i18n";
import { MO } from "../snippets/motion-parts";
import { slideOpen, slidePart, slidesCss, slidesRoot } from "../snippets/slides-parts";
import { SCRIM_BOTTOM_ALPHA, SCRIM_MIN_ALPHA } from "./hero-full";

const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 5%, var(--sf-paper, #fff)))";

/** A slide is drawn when it has a photo, or (not in `image` style) a heading. Sets `d`. */
const DRAWN = `{%- assign d = false -%}{%- if b.type == "slide" -%}{%- if b.settings.image != blank or b.settings.image_tall != blank -%}{%- assign d = true -%}{%- elsif s.style != "image" and b.settings.heading != blank -%}{%- assign d = true -%}{%- endif -%}{%- endif -%}`;

const PICTURE = `<picture>{%- if t.image_tall != blank and t.image != blank -%}
<img class="hs__img hs__img--wide" data-setting="{{ b.id }}.image" src="{{ t.image | image_url }}" alt="{{ t.image_alt }}" loading="{{ load }}" decoding="async" sizes="(max-width: 699px) 1px, 100vw" ${slidePart("image")}>
<img class="hs__img hs__img--tall" data-setting="{{ b.id }}.image_tall" src="{{ t.image_tall | image_url }}" alt="{{ t.image_alt }}" loading="{{ load }}" decoding="async" sizes="(min-width: 700px) 1px, 100vw" ${slidePart("image")}>
{%- else -%}
<img class="hs__img" data-setting="{{ b.id }}.{% if t.image != blank %}image{% else %}image_tall{% endif %}" src="{%- if t.image != blank -%}{{ t.image | image_url }}{%- else -%}{{ t.image_tall | image_url }}{%- endif -%}" alt="{{ t.image_alt }}" loading="{{ load }}" decoding="async" sizes="100vw" ${slidePart("image")}>
{%- endif -%}</picture>`;

const COPY = `{%- assign has_b1 = false -%}{%- if t.button != blank and t.link != blank -%}{%- assign has_b1 = true -%}{%- endif -%}
{%- assign has_b2 = false -%}{%- if t.button2 != blank and t.link2 != blank -%}{%- assign has_b2 = true -%}{%- endif -%}
{%- if t.eyebrow != blank or t.heading != blank or t.line != blank or has_b1 or has_b2 or s.numbers -%}<div class="hs__copy"${MO.copy}><div class="hs__inner">
{%- if s.numbers or t.eyebrow != blank -%}<p class="hs__top" ${slidePart("text")}>{%- if s.numbers -%}<span class="hs__num">{% if i < 10 %}0{% endif %}{{ i }} / {% if n < 10 %}0{% endif %}{{ n }}</span>{%- endif -%}{%- if t.eyebrow != blank -%}<span class="hs__eyebrow" data-setting="{{ b.id }}.eyebrow">{{ t.eyebrow }}</span>{%- endif -%}</p>{%- endif -%}
{%- if t.heading != blank -%}{%- if i == 1 -%}<h1 class="hs__title" ${slidePart("heading")} data-setting="{{ b.id }}.heading">{{ t.heading }}</h1>{%- else -%}<h2 class="hs__title" ${slidePart("heading")} data-setting="{{ b.id }}.heading">{{ t.heading }}</h2>{%- endif -%}{%- endif -%}
{%- if t.line != blank -%}<p class="hs__line" ${slidePart("paragraph")} data-setting="{{ b.id }}.line">{{ t.line }}</p>{%- endif -%}
{%- if has_b1 or has_b2 -%}<div class="hs__actions" ${slidePart("button")}>{%- if has_b1 -%}<a class="button hs__btn" href="{{ t.link }}" data-setting="{{ b.id }}.button">{{ t.button }}</a>{%- endif -%}{%- if has_b2 -%}<a class="hs__btn2" href="{{ t.link2 }}" data-setting="{{ b.id }}.button2">{{ t.button2 }}</a>{%- endif -%}</div>{%- endif -%}
</div></div>{%- endif -%}`;

const SLIDES = `{%- assign i = 0 -%}
{%- for b in section.blocks -%}${DRAWN}
{%- if d -%}{%- assign i = i | plus: 1 -%}{%- assign t = b.settings -%}{%- if i == 1 -%}{%- assign load = "eager" -%}{%- else -%}{%- assign load = "lazy" -%}{%- endif -%}
${slideOpen("hs", `{% if t.image == blank and t.image_tall == blank %} hs__slide--noimg{% endif %}`)}
{%- if t.image != blank or t.image_tall != blank -%}
{%- if s.style == "image" and t.link != blank -%}<a class="hs__media" href="{{ t.link }}">${PICTURE}</a>{%- else -%}<div class="hs__media">${PICTURE}</div>{%- endif -%}
{%- endif -%}
{%- if s.style != "image" -%}${COPY}{%- endif -%}
</div>
{%- endif -%}
{%- endfor -%}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign n = 0 -%}{%- for b in section.blocks -%}${DRAWN}{%- if d -%}{%- assign n = n | plus: 1 -%}{%- endif -%}{%- endfor -%}
{%- if n > 0 -%}
<section class="hs hs--{{ s.style }} hs--h-{{ s.height }} hs--c-{{ s.controls }} hs--btn-{{ s.button_shape }}{% if s.uppercase_en %} hs--caps{% endif %}" dir="{{ shop.dir }}" aria-label="${tr("الرئيسية", "Hero")}"${MO.track}>
${slidesRoot("hs", { interval: "s.interval", autoplay: "s.autoplay", count: "n", slides: SLIDES })}
</section>
{%- endif -%}`;

const SCRIM = `linear-gradient(to top, rgb(10 8 6 / ${SCRIM_BOTTOM_ALPHA}) 0%, rgb(10 8 6 / ${SCRIM_MIN_ALPHA}) 100%)`;

const CSS = `${BASE_CSS}
.hs { box-sizing: border-box; position: relative; overflow: hidden; background: #14110d; color: #fff; }
.hs *, .hs *::before, .hs *::after { box-sizing: border-box; }
${slidesCss("hs", ".hs--panel")}
/* Heights from the screen's width (4:5, 16:9, 21:9), never aspect-ratio: with a minimum height it would widen a slide past the screen. */
.hs__slide { display: grid; align-items: end; min-block-size: 125vw; }
.hs--h-screen .hs__slide { min-block-size: max(560px, 125vw); }
.hs__media { position: absolute; inset: 0; display: block; }
.hs__media picture { display: block; block-size: 100%; }
.hs__img { inline-size: 100%; block-size: 100%; object-fit: cover; }
.hs__img--tall { display: none; }
@media (max-width: 699px) { .hs__img--wide { display: none; } .hs__img--tall { display: block; } }
.hs--overlay .hs__media::after { content: ""; position: absolute; inset: 0; background: ${SCRIM}; }
.hs__copy { position: relative; z-index: 1; min-inline-size: 0; }
.hs__inner { display: flex; flex-direction: column; align-items: flex-start; gap: 14px; inline-size: 100%; max-inline-size: var(--sf-max-width); margin-inline: auto; padding-block: 32px 88px; padding-inline: clamp(20px, 4vw, 64px); }
.hs__top { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 14px; font-size: 14px; font-weight: 600; line-height: 1.5; }
.hs__eyebrow { opacity: 0.9; }
.hs[dir="ltr"] .hs__eyebrow { letter-spacing: 0.08em; }
.hs__num { font-weight: 700; color: color-mix(in srgb, var(--sf-brand) 45%, #fff); }
.hs__title { max-inline-size: 14em; font-size: clamp(34px, 5.4vw, 88px); color: inherit; }
.hs__line { max-inline-size: 30em; font-size: clamp(16px, 1.4vw, 20px); opacity: 0.9; }
.hs__actions { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 8px; margin-block-start: 8px; }
.hs__btn:hover { filter: brightness(1.08); }
.hs__btn2 { display: inline-flex; align-items: center; justify-content: center; min-block-size: 44px; min-inline-size: 44px; padding-inline: 14px; color: inherit; font-weight: 600; text-decoration: underline; text-underline-offset: 0.25em; }
.hs--overlay .hs__btn { background: #fff; color: #14110d; }
.hs--overlay a:focus-visible { outline-color: #fff; }
.hs--btn-pill .hs__btn { min-block-size: 52px; padding-inline: 36px; border-radius: 999px; }
.hs--caps[dir="ltr"] .hs__title { text-transform: uppercase; letter-spacing: -0.01em; }
.hs--image { background: ${SHELF}; }
.hs--image .hs__slide { align-items: stretch; }
.hs--image a.hs__media:focus-visible { outline-offset: -6px; outline-color: #fff; }
.hs--panel { background: ${SHELF}; color: var(--sf-ink); }
.hs--panel .hs__slide { display: flex; flex-direction: column; min-block-size: 0; }
.hs--panel .hs__media { position: relative; aspect-ratio: 4 / 3; }
.hs--panel .hs__slide--noimg .hs__copy { flex: 1; display: grid; align-items: center; }
.hs--panel .hs__inner { padding-block: 24px 76px; }
.hs--panel .hs__title { color: var(--sf-ink); font-size: clamp(30px, 4vw, 60px); }
.hs--panel .hs__line { color: var(--sf-muted); opacity: 1; }
.hs--panel .hs__num { color: var(--sf-brand); }
.hs--panel .hs__btn2 { padding-inline: 22px; border-radius: var(--sf-radius); background: var(--sf-paper, #fff); text-decoration: none; }
@media (min-width: 700px) {
  .hs__slide, .hs--panel .hs__slide { min-block-size: 56.25vw; }
  .hs--h-screen .hs__slide { min-block-size: max(560px, 56.25vw); }
  .hs--panel .hs__slide { display: grid; align-items: center; }
  .hs--panel .hs__media { position: absolute; inset: 0; aspect-ratio: auto; }
  .hs--panel .hs__media::after { content: ""; position: absolute; inset: 0; background: linear-gradient(to right, ${SHELF} 0%, color-mix(in srgb, ${SHELF} 88%, transparent) 32%, transparent 68%); }
  .hs--panel[dir="rtl"] .hs__media::after { background: linear-gradient(to left, ${SHELF} 0%, color-mix(in srgb, ${SHELF} 88%, transparent) 32%, transparent 68%); }
  .hs--panel .hs__inner { padding-block: 48px 80px; padding-inline: clamp(40px, 7vw, 96px); }
  .hs--panel .hs__copy { max-inline-size: min(100%, 40rem); }
  .hs__inner { padding-block-end: 104px; }
}
@media (min-width: 1024px) {
  .hs__slide, .hs--panel .hs__slide { min-block-size: 42.85vw; }
  .hs--h-screen .hs__slide { min-block-size: max(680px, 42.85vw); }
}`;

export function heroSlideshow(): KitSection {
  return {
    // A hero keeps its own height: it takes the background only.
    style: { space: false, width: false },
    // The slides animate their own parts (the carousel); on scroll only the copy fades as the hero leaves.
    motion: { scroll: ["fade-exit"] },
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("هيرو بشرائح متحركة", "Hero, slideshow"),
      settings: [
        choice("style", ["الشكل", "Style"], [["overlay", "الكلام فوق الصورة", "Text on the photo"], ["panel", "الكلام على لوح فاتح", "Text on a light panel"], ["image", "صور فقط", "Photos only"]]),
        choice("height", ["الارتفاع", "Height"], [["screen", "أغلب الشاشة", "Most of the screen"], ["banner", "بانر عريض", "Wide banner"]]),
        choice("controls", ["أزرار التنقل", "Controls"], [["bar", "شريط في الأسفل", "Bar at the bottom"], ["sides", "أسهم على الجانبين", "Arrows at the sides"]]),
        { id: "autoplay", type: "checkbox", label: bi("تتحرك الشرائح وحدها", "Slides move by themselves"), default: true },
        { id: "interval", type: "range", label: bi("مدة الشريحة", "Time per slide"), min: 3, max: 10, step: 1, unit: "s", default: 6 },
        { id: "numbers", type: "checkbox", label: bi("رقم الشريحة", "Slide number"), default: false },
        choice("button_shape", ["شكل الزر", "Button shape"], [["default", "عادي", "Default"], ["pill", "دائري", "Pill"]]),
        { id: "uppercase_en", type: "checkbox", label: bi("عنوان بحروف كبيرة (الإنجليزية فقط)", "Capital letters in the heading (English only)"), default: false },
      ],
      blocks: [
        {
          type: "slide", name: bi("شريحة", "Slide"),
          settings: [
            { id: "image", type: "image_picker", label: bi("الصورة", "Image") },
            { id: "image_tall", type: "image_picker", label: bi("صورة الهاتف (قصّة طولية)", "Phone image (tall crop)") },
            { id: "image_alt", type: "text", label: bi("وصف الصورة", "Image description"), default: bi("", "") },
            { id: "eyebrow", type: "text", label: bi("سطر صغير فوق العنوان", "Small line above the heading"), default: bi("", "") },
            { id: "heading", type: "text", label: bi("العنوان", "Heading"), default: bi("", "") },
            { id: "line", type: "textarea", label: bi("الوصف", "Description"), default: bi("", "") },
            { id: "button", type: "text", label: bi("نص الزر", "Button text"), default: bi("", "") },
            { id: "link", type: "url", label: bi("رابط الزر (أو الصورة)", "Button (or photo) link") },
            { id: "button2", type: "text", label: bi("نص الزر الثاني", "Second button text"), default: bi("", "") },
            { id: "link2", type: "url", label: bi("رابط الزر الثاني", "Second button link") },
          ],
        },
      ],
      max_blocks: 6,
    },
  };
}
