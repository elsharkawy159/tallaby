/**
 * Hero, full: one photo (or a muted background video) edge to edge with the
 * words laid over it. A dark gradient (the scrim) sits between photo and
 * words, so white text stays readable on any photo; with no photo the section
 * is the same dark colour (or the soft `shelf` colour with dark text). Shorter
 * under 700px, so the button clears the platform's fixed bottom bar on a
 * phone's first screen.
 *
 * Runtime settings (F-146f):
 * - `media`: `image`, or `video` (a video file; `image` is its poster, and
 *   is drawn alone while `video` is empty).
 * - `align`: the words at the bottom `start` side, or `center`.
 * - `height`: `screen` (most of the first screen), `banner` (a wide banner, a
 *   tall crop on phones) or `auto` (as tall as the words).
 * - `frame`: `bleed` or a rounded `panel` inside the page width.
 * - `tone`: the colour with no photo, `dark` or `shelf`.
 * - `search`: the store's search box under the heading.
 * - `strip_*`: a coloured strip under the photo with a countdown to
 *   `strip_ends`, a title, a line and a button; hidden while both
 *   `strip_ends` and `strip_title` are empty.
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { MO, moWords } from "../snippets/motion-parts";
import { choice, HERO_BUTTONS, HERO_CSS, HERO_FLAGS, heroPicture, heroSettings } from "../snippets/hero-parts";
import { bi, tr } from "../snippets/i18n";

/**
 * The scrim never drops below `SCRIM_MIN_ALPHA` anywhere, so white text keeps 4.5:1
 * wherever it sits, even over a pure white photo (pinned in the test).
 */
export const SCRIM_MIN_ALPHA = 0.64;
export const SCRIM_BOTTOM_ALPHA = 0.84;

const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 5%, var(--sf-paper, #fff)))";

const CSS = `${BASE_CSS}
${HERO_CSS}
.hr--full { display: grid; align-items: end; min-block-size: clamp(480px, 86svh, 800px); background: #14110d; color: #fff; }
.hr--full .hr__media { position: absolute; inset: 0; }
.hr--full .hr__media::after { content: ""; position: absolute; inset: 0; background: linear-gradient(to top, rgb(10 8 6 / ${SCRIM_BOTTOM_ALPHA}) 0%, rgb(10 8 6 / ${SCRIM_MIN_ALPHA}) 100%); }
.hr--full .hr__text { position: relative; z-index: 1; inline-size: min(100%, 48rem); margin-inline: max(0px, calc((100% - var(--sf-max-width)) / 2)); padding-block: clamp(40px, 8vw, 96px); padding-inline: clamp(20px, 4vw, 64px); }
.hr--full .hr__title { color: #fff; font-size: clamp(36px, 5.6vw, 92px); }
.hr--full .hr__line { color: rgb(255 255 255 / 0.9); }
.hr--full .hr__btn { background: #fff; color: #14110d; }
.hr--full .hr__btn:focus-visible { outline-color: #fff; }
@media (max-width: 699px) { .hr--full { min-block-size: clamp(420px, 72svh, 620px); } }
.hr--full .hr__eyebrow { color: rgb(255 255 255 / 0.9); }
.hr--full .hr__btn2 { color: #fff; }
.hr--full a:focus-visible { outline-color: #fff; }
.hr--full .hr__media > :not(picture) { position: absolute; inset: 0; }
/* A banner's shape from the screen's width (4:5, 16:9, 21:9), never aspect-ratio: with a minimum height, aspect-ratio would widen the section past the screen. */
.hr--full.hr--h-banner { min-block-size: 125vw; }
@media (min-width: 700px) { .hr--full.hr--h-banner { min-block-size: max(560px, 56.25vw); } }
@media (min-width: 1024px) { .hr--full.hr--h-banner { min-block-size: max(680px, 42.85vw); } }
.hr--full.hr--h-auto { min-block-size: 0; align-items: center; }
.hr--full.hr--h-auto .hr__text { padding-block: clamp(44px, 7vw, 88px); }
.hr--full.hr--align-center { justify-items: center; text-align: center; }
.hr--full.hr--align-center .hr__text { align-items: center; margin-inline: auto; }
.hr--full.hr--align-center .hr__title, .hr--full.hr--align-center .hr__line { margin-inline: auto; }
.hr--full.hr--align-center .hr__actions { justify-content: center; }
.hr--full.hr--frame-panel { inline-size: min(100% - 2 * clamp(16px, 3vw, 40px), var(--sf-max-width)); margin: clamp(12px, 2vw, 24px) auto; border-radius: max(20px, calc(var(--sf-radius) * 2)); }
.hr--full.hr--tone-shelf.hr--noimg { background: ${SHELF}; color: var(--sf-ink); }
.hr--tone-shelf.hr--noimg .hr__title { color: var(--sf-ink); }
.hr--tone-shelf.hr--noimg .hr__line, .hr--tone-shelf.hr--noimg .hr__eyebrow { color: var(--sf-muted); }
.hr--tone-shelf.hr--noimg .hr__btn { background: var(--sf-brand); color: var(--sf-brand-ink); }
.hr--tone-shelf.hr--noimg .hr__btn2 { color: var(--sf-ink); }
.hr--tone-shelf.hr--noimg a:focus-visible { outline-color: var(--sf-ink); }
.hr__search { inline-size: min(100%, 42rem); margin-block-start: 8px; }
/* The box: the host search box's inner row (form > div), or the plain GET form itself where the host draws none (previews). */
.hr__search form > div, .hr__search form[action] { display: flex; align-items: center; gap: 12px; inline-size: 100%; min-block-size: 60px; padding-inline: 24px; border: 1px solid var(--sf-line, color-mix(in srgb, var(--sf-ink) 16%, transparent)); border-radius: 999px; background: var(--sf-paper, #fff); color: var(--sf-ink); box-shadow: 0 10px 28px rgb(0 0 0 / 0.08); font-size: 18px; }
.hr__search form > div:focus-within, .hr__search form[action]:focus-within { border-color: var(--sf-brand); box-shadow: 0 0 0 3px color-mix(in srgb, var(--sf-brand) 22%, transparent); }
.hr__search svg { color: var(--sf-brand); }
.hr__search form { margin: 0; }
.hr__search input { flex: 1; min-inline-size: 0; border: 0; outline: 0; background: none; color: inherit; font: inherit; }
.hr__search input::placeholder { color: var(--sf-muted); }
.hr__search button { display: inline-grid; place-items: center; min-inline-size: 32px; min-block-size: 32px; padding: 0; border: 0; background: none; font-size: 22px; cursor: pointer; }
.hr--full.hr--h-auto .hr__title { max-inline-size: 18ch; font-size: clamp(32px, 4.4vw, 64px); }
.hr-strip { box-sizing: border-box; background: var(--sf-brand); color: var(--sf-brand-ink); }
.hr-strip *, .hr-strip *::before, .hr-strip *::after { box-sizing: border-box; }
.hr-strip__row { display: flex; flex-direction: column; align-items: flex-start; gap: 14px; max-inline-size: var(--sf-max-width); margin-inline: auto; padding-block: 18px; padding-inline: clamp(20px, 4vw, 64px); }
.hr-strip__copy { display: flex; flex-direction: column; gap: 4px; max-inline-size: 28rem; }
.hr-strip__title { font-family: var(--sf-font-heading); font-size: clamp(18px, 1.6vw, 22px); font-weight: 700; color: var(--sf-brand-ink); }
.hr-strip__line { font-size: 14px; opacity: 0.86; }
.hr-strip__btn { background: var(--sf-paper, #fff); color: var(--sf-ink); }
.hr-strip a:focus-visible { outline-color: var(--sf-brand-ink); }
@media (min-width: 768px) { .hr-strip__row { flex-direction: row; align-items: center; justify-content: space-between; gap: 24px; padding-block: 20px; } }`;

/** The media: the background video when chosen and set, else the photo (also the video's poster). */
const MEDIA = `{%- if has_video -%}{% store_element 'video', url: s.video, poster: s.image, background: true, muted: true, loop: true, autoplay: true %}{%- else -%}${heroPicture("100vw")}{%- endif -%}`;

const MARKUP = `${HERO_FLAGS}
{%- assign has_video = false -%}{%- if s.media == "video" and s.video != blank -%}{%- assign has_video = true -%}{%- assign has_img = true -%}{%- endif -%}
{%- if s.search -%}{%- assign has_copy = true -%}{%- endif -%}
{%- assign has_strip = false -%}{%- if s.strip_title != blank or s.strip_ends != blank -%}{%- assign has_strip = true -%}{%- endif -%}
{%- if has_copy or has_img -%}
<section class="hr hr--full hr--align-{{ s.align }} hr--h-{{ s.height }} hr--frame-{{ s.frame }} hr--tone-{{ s.tone }}{% unless has_img %} hr--noimg{% endunless %}" dir="{{ shop.dir }}" aria-label="${tr("الرئيسية", "Hero")}"${MO.track}>
{%- if has_img -%}<div class="hr__media"${MO.media}>${MEDIA}</div>{%- endif -%}
{%- if has_copy -%}<div class="hr__text"${MO.copy}>
{%- if s.eyebrow != blank -%}<p class="hr__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h1 class="hr__title" data-setting="heading"${MO.head}>${moWords("s.heading")}</h1>{%- endif -%}
{%- if s.line != blank -%}<p class="hr__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
{%- if s.search -%}<div class="hr__search"${MO.text}>{% store_element 'search', placeholder: s.search_placeholder %}</div>{%- endif -%}
${HERO_BUTTONS}
</div>{%- endif -%}
</section>
{%- endif -%}
{%- if has_strip -%}
{%- assign has_strip_btn = false -%}{%- if s.strip_button != blank and s.strip_link != blank -%}{%- assign has_strip_btn = true -%}{%- endif -%}
<div class="hr-strip" dir="{{ shop.dir }}"><div class="hr-strip__row">
{%- if s.strip_title != blank or s.strip_line != blank -%}<div class="hr-strip__copy">{%- if s.strip_title != blank -%}<p class="hr-strip__title" data-setting="strip_title">{{ s.strip_title }}</p>{%- endif -%}{%- if s.strip_line != blank -%}<p class="hr-strip__line" data-setting="strip_line">{{ s.strip_line }}</p>{%- endif -%}</div>{%- endif -%}
{%- if s.strip_ends != blank -%}{% store_element 'countdown', ends_at: s.strip_ends, caption: s.strip_caption %}{%- endif -%}
{%- if has_strip_btn -%}<a class="button hr-strip__btn" href="{{ s.strip_link }}" data-setting="strip_button">{{ s.strip_button }}</a>{%- endif -%}
</div></div>
{%- endif -%}`;

export function heroFull(): KitSection {
  return {
    // A hero keeps its own height: it takes the background only.
    style: { space: false, width: false },
    // Full-bleed: its photo can drift or zoom, and its copy fade as it leaves.
    motion: { scroll: ["parallax", "zoom", "fade-exit"] },
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("هيرو بصورة كاملة", "Hero, full image"),
      settings: [
        ...heroSettings(true),
        choice("media", ["الخلفية", "Background"], [["image", "صورة", "Photo"], ["video", "فيديو", "Video"]]),
        { id: "video", type: "video_url", label: bi("ملف الفيديو (يعمل بدون صوت)", "Video file (plays muted)"), accept: ["file"] },
        choice("align", ["مكان الكلام", "Text position"], [["start", "في البداية", "At the start"], ["center", "في المنتصف", "Centred"]]),
        choice("height", ["الارتفاع", "Height"], [["screen", "أغلب الشاشة", "Most of the screen"], ["banner", "بانر عريض", "Wide banner"], ["auto", "على قدر الكلام", "Fits the text"]]),
        choice("frame", ["الإطار", "Frame"], [["bleed", "بعرض الشاشة", "Edge to edge"], ["panel", "لوح بحواف دائرية", "Rounded panel"]]),
        choice("tone", ["اللون بدون صورة", "Colour without a photo"], [["dark", "غامق", "Dark"], ["shelf", "هادئ", "Soft"]]),
        { id: "search", type: "checkbox", label: bi("خانة البحث تحت العنوان", "Search box under the heading"), default: false },
        { id: "search_placeholder", type: "text", label: bi("نص خانة البحث", "Search box text"), default: bi("اكتب اسم المنتج", "Type a product name") },
        { id: "strip_title", type: "text", label: bi("الشريط: العنوان", "Strip: title"), default: bi("", "") },
        { id: "strip_line", type: "text", label: bi("الشريط: السطر", "Strip: line"), default: bi("", "") },
        { id: "strip_ends", type: "datetime", label: bi("الشريط: العد التنازلي حتى", "Strip: count down to") },
        { id: "strip_caption", type: "text", label: bi("الشريط: نص العداد", "Strip: countdown text"), default: bi("", "") },
        { id: "strip_button", type: "text", label: bi("الشريط: نص الزر", "Strip: button text"), default: bi("", "") },
        { id: "strip_link", type: "url", label: bi("الشريط: رابط الزر", "Strip: button link") },
      ],
    },
  };
}
