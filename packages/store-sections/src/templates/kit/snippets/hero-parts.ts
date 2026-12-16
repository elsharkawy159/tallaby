/**
 * What the kit heroes share, as build-time strings (the renderer blocks
 * `render` and `include`): the settings, the text block, the picture and the
 * base CSS. Each hero adds its own composition on top (`sections/hero-*.ts`).
 *
 * Every part is optional and hides cleanly when its setting is empty: no
 * heading, no button without a link, no `<img>` without an image, and a hero
 * with nothing set draws nothing at all.
 *
 * The eyebrow and the second button (F-146f) are empty by default, so a
 * theme that binds neither draws exactly the markup it drew before.
 */
import { bi, tr } from "./i18n";
import { MO, moCss, moWords } from "./motion-parts";

/** The settings every hero has; `tall` adds the phone crop. All optional, defaults in both languages. */
export const heroSettings = (tall: boolean) => [
  { id: "heading", type: "text", label: bi("العنوان", "Heading"), default: bi("اكتشف مجموعتنا الجديدة", "Discover the new collection") },
  { id: "line", type: "textarea", label: bi("الوصف", "Description"), default: bi("قطع مختارة بعناية، جاهزة للتوصيل لباب بيتك.", "Carefully chosen pieces, delivered to your door.") },
  { id: "button", type: "text", label: bi("نص الزر", "Button text"), default: bi("تسوّق الآن", "Shop now") },
  { id: "link", type: "url", label: bi("رابط الزر", "Button link")},
  { id: "image", type: "image_picker", label: bi("الصورة", "Image") },
  ...(tall ? [{ id: "image_tall", type: "image_picker", label: bi("صورة الهاتف (قصّة طولية)", "Phone image (tall crop)") }] : []),
  { id: "image_alt", type: "text", label: bi("وصف الصورة", "Image description"), default: bi("", "") },
  ...heroExtraSettings(),
];

/** The eyebrow and the second button: every hero reads the same ids, so "Switch look" keeps them. */
export const heroExtraSettings = () => [
  { id: "eyebrow", type: "text", label: bi("سطر صغير فوق العنوان", "Small line above the heading"), default: bi("", "") },
  { id: "button2", type: "text", label: bi("نص الزر الثاني", "Second button text"), default: bi("", "") },
  { id: "link2", type: "url", label: bi("رابط الزر الثاني", "Second button link") },
  {
    id: "button2_style", type: "select", label: bi("شكل الزر الثاني", "Second button style"), default: "quiet",
    options: [{ value: "quiet", label: bi("رابط بخط تحته", "Underlined link") }, { value: "outline", label: bi("زر بإطار", "Outlined button") }],
  },
];

/** A `select` setting in both languages: `[value, ar, en]` options, the first unless `fallback` names another. */
export const choice = (id: string, label: [string, string], options: readonly (readonly [string, string, string])[], fallback?: string) => ({
  id, type: "select", label: bi(label[0], label[1]), default: fallback ?? options[0]![0],
  options: options.map(([value, ar, en]) => ({ value, label: bi(ar, en) })),
});

/** Flags every hero template reads: which parts the seller filled in. */
export const HERO_FLAGS = `{%- assign s = section.settings -%}
{%- assign has_img = false -%}{%- if s.image != blank or s.image_tall != blank -%}{%- assign has_img = true -%}{%- endif -%}
{%- assign has_btn = false -%}{%- if s.button != blank and s.link != blank -%}{%- assign has_btn = true -%}{%- endif -%}
{%- assign has_btn2 = false -%}{%- if s.button2 != blank and s.link2 != blank -%}{%- assign has_btn2 = true -%}{%- endif -%}
{%- assign has_copy = false -%}{%- if s.eyebrow != blank or s.heading != blank or s.line != blank or has_btn or has_btn2 -%}{%- assign has_copy = true -%}{%- endif -%}`;

/**
 * The two buttons. With only the first, it is the bare `<a>` it always was;
 * with a second, both sit in `.hr__actions`, side by side.
 */
export const HERO_BUTTONS = `{%- if has_btn2 -%}<div class="hr__actions">{%- endif -%}
{%- if has_btn -%}<a class="button hr__btn" href="{{ s.link }}" data-setting="button"${MO.text}>{{ s.button }}</a>{%- endif -%}
{%- if has_btn2 -%}<a class="hr__btn2 hr__btn2--{{ s.button2_style }}" href="{{ s.link2 }}" data-setting="button2"${MO.text}>{{ s.button2 }}</a></div>{%- endif -%}`;

/** Eyebrow, heading, line and buttons; each only when set, nothing at all when none is. `afterLine`: what a hero adds under the line; `eyebrow: false` leaves the eyebrow out. */
export const heroText = (afterLine = "", opts: { eyebrow?: boolean } = {}): string => `{%- if has_copy -%}<div class="hr__text"${MO.copy}>
${opts.eyebrow === false ? "" : `{%- if s.eyebrow != blank -%}<p class="hr__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}`}
{%- if s.heading != blank -%}<h1 class="hr__title" data-setting="heading"${MO.head}>${moWords("s.heading")}</h1>{%- endif -%}
{%- if s.line != blank -%}<p class="hr__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}${afterLine}
${HERO_BUTTONS}
</div>{%- endif -%}`;

export const HERO_TEXT = heroText();

/**
 * The hero photo. It is the page's biggest picture, so it is never lazy
 * (`loading="eager"`): the cleaner keeps no `fetchpriority`, so eager plus
 * `decoding="async"` is as far as markup can go. With a phone crop each crop
 * is its own `<img>`, shown on its side of 700px: the host resizes only an
 * `<img>` (a `<source>` would serve the phone crop at full size), and each
 * photo is 1px wide where it is hidden, so a device fetches only the smallest
 * copy of the other crop. One image serves both when there is no phone crop.
 * `phone` is how wide the photo is drawn under 700px.
 */
export const heroPicture = (sizes: string, phone = "100vw"): string => `{%- if has_img -%}
<picture${MO.frame}>{%- if s.image_tall != blank and s.image != blank -%}
<img class="hr__img hr__img--wide" data-setting="image" src="{{ s.image | image_url }}" alt="{{ s.image_alt }}" loading="eager" decoding="async" sizes="(max-width: 699px) 1px, ${sizes}"${MO.scroll}>
<img class="hr__img hr__img--tall" data-setting="image_tall" src="{{ s.image_tall | image_url }}" alt="{{ s.image_alt }}" loading="eager" decoding="async" sizes="(min-width: 700px) 1px, ${phone}"${MO.scroll}>
{%- else -%}
<img class="hr__img" data-setting="{% if s.image != blank %}image{% else %}image_tall{% endif %}" src="{%- if s.image != blank -%}{{ s.image | image_url }}{%- else -%}{{ s.image_tall | image_url }}{%- endif -%}" alt="{{ s.image_alt }}" loading="eager" decoding="async" sizes="${sizes}"${MO.scroll}>
{%- endif -%}
</picture>{%- endif -%}`;

/**
 * The whole section: nothing drawn when nothing is set. `inner` lets a hero
 * wrap its parts in a container, `text` replaces the text block, `after` is
 * drawn inside the section after the media.
 */
export const heroMarkup = (variant: string, parts: { media: string; inner?: boolean; mediaFirst?: boolean; text?: string; after?: string }): string => {
  const media = `{%- if has_img -%}<div class="hr__media"${MO.media}>${parts.media}</div>{%- endif -%}`;
  const text = parts.text ?? HERO_TEXT;
  const body = (parts.mediaFirst ? `${media}\n${text}` : `${text}\n${media}`) + (parts.after ?? "");
  return `${HERO_FLAGS}
{%- if has_copy or has_img -%}
<section class="hr hr--${variant}{% unless has_img %} hr--noimg{% endunless %}" dir="{{ shop.dir }}" aria-label="${tr("الرئيسية", "Hero")}"${MO.track}>
${parts.inner ? `<div class="hr__inner">${body}</div>` : body}
</section>
{%- endif -%}`;
};

/** With motion on (`.mo`, `../section-motion.ts`) the load-time rise is off: the reveals take over, and the copy is on screen at first paint. */
export const HERO_MOTION_OFF = moCss("\n.mo .hr__text > * { animation: none; }");

/** Base CSS of every hero (`.hr`): text, buttons, picture and the soft rise that honours reduced motion. */
export const HERO_CSS = `
.hr { box-sizing: border-box; position: relative; overflow: hidden; background: var(--sf-paper, #fff); color: var(--sf-ink); }
.hr *, .hr *::before, .hr *::after { box-sizing: border-box; }
.hr__text { display: flex; flex-direction: column; align-items: flex-start; gap: clamp(14px, 1.6vw, 24px); min-inline-size: 0; }
.hr__title { max-inline-size: 14em; }
.hr__line { max-inline-size: 34em; font-size: clamp(17px, 1.4vw, 22px); color: var(--sf-muted); }
.hr__btn { margin-block-start: 6px; text-align: center; }
.hr__btn:hover { filter: brightness(1.08); }
.hr__eyebrow { margin-block-end: -4px; font-size: 14px; font-weight: 600; line-height: 1.5; color: var(--sf-muted); }
.hr__actions { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 8px; margin-block-start: 6px; }
.hr__actions .hr__btn { margin-block-start: 0; }
.hr__btn2 { display: inline-flex; align-items: center; justify-content: center; min-block-size: 44px; min-inline-size: 44px; padding-inline: 14px; color: inherit; font-weight: 600; text-align: center; }
.hr__btn2--quiet { text-decoration: underline; text-underline-offset: 0.25em; }
.hr__btn2--quiet:hover { text-decoration-thickness: 2px; }
.hr__btn2--outline { padding-inline: 24px; border: 1px solid currentColor; border-radius: var(--sf-radius); text-decoration: none; }
.hr__btn2--outline:hover { background: color-mix(in srgb, currentColor 10%, transparent); }
.hr__media { min-inline-size: 0; }
.hr__media picture { display: block; block-size: 100%; }
.hr__img { inline-size: 100%; block-size: 100%; object-fit: cover; }
.hr__img--tall { display: none; }
@media (max-width: 699px) { .hr__img--wide { display: none; } .hr__img--tall { display: block; } }
@keyframes hr-rise { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: no-preference) {
  .hr__text > * { animation: hr-rise 0.7s cubic-bezier(0.2, 0.7, 0.2, 1) both; }
  .hr__text > :nth-child(2) { animation-delay: 0.08s; }
  .hr__text > :nth-child(3) { animation-delay: 0.16s; }
  .hr__text > :nth-child(n + 4) { animation-delay: 0.24s; }
}${HERO_MOTION_OFF}`.trim();
