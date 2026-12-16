/**
 * Rich text: a short message between sections, in words only. Every part is a
 * setting and hides on its own (an eyebrow, a heading, the text as one
 * paragraph per line, a button or a link, a signature); with nothing set the
 * section draws nothing.
 *
 * - `layout`: `centered` (a centred column with a button), `statement` (one
 *   large centred line and an arrow link), `columns` (a large heading at the
 *   start, the text beside it), `lead` (a large opening line, a hairline, the
 *   text in two columns), `quote` (an accent rule, one large sentence and its
 *   author), `band` (a large line at the start, the signature and link at the
 *   end), `note` (a small card with a pin) or `callout` (an icon tile, a title,
 *   a line and a link in one row).
 * - `tone`: `page`, `shelf` or `brand`. `button_style`: `button` or `link`
 *   (an underlined link with an arrow). `icon`: the callout's icon.
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { choice } from "../snippets/hero-parts";
import { ICON_CHAT, ICON_HEART_LG } from "../snippets/icons";
import { paragraphs } from "../snippets/page-parts";
import { bi, tr } from "../snippets/i18n";
import { MO, moWords } from "../snippets/motion-parts";

const svg = (inner: string) =>
  `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;

/** [value, svg, ar, en]: the callout's icons. */
const ICONS: [string, string, string, string][] = [
  ["info", svg(`<circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><path d="M12 7.5h.01"/>`), "معلومة", "Info"],
  ["clock", svg(`<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>`), "ساعة", "Clock"],
  ["bell", svg(`<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15L6 16Z"/><path d="M10 20a2 2 0 0 0 4 0"/>`), "جرس", "Bell"],
  ["chat", ICON_CHAT, "محادثة", "Chat"],
  ["heart", ICON_HEART_LG, "قلب", "Heart"],
];
const ICON = `{%- case s.icon -%}${ICONS.map(([value, icon]) => `{%- when "${value}" -%}${icon}`).join("")}{%- else -%}${ICONS[0]![1]}{%- endcase -%}`;

const ARROW = `<svg class="rt__arrow" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="M13 6l6 6-6 6"/></svg>`;

const EYEBROW = `{%- if s.eyebrow != blank -%}<p class="rt__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}`;
const HEADING = `{%- if s.heading != blank -%}<h2 class="rt__heading" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}`;
const TEXT_BODY = `{%- if s.text != blank -%}<div class="rt__text" data-setting="text"${MO.text}>${paragraphs("s.text", "rt")}</div>{%- endif -%}`;
const SIGNATURE = `{%- if s.signature != blank -%}<p class="rt__sign" data-setting="signature">{{ s.signature }}</p>{%- endif -%}`;
const ACTION = `{%- if has_btn -%}{%- if s.button_style == "link" -%}<a class="rt__link" href="{{ s.link }}"><span data-setting="button">{{ s.button }}</span>${ARROW}</a>{%- else -%}<a class="button rt__btn" href="{{ s.link }}" data-setting="button">{{ s.button }}</a>{%- endif -%}{%- endif -%}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign has_btn = false -%}{%- if s.button != blank and s.link != blank -%}{%- assign has_btn = true -%}{%- endif -%}
{%- if s.eyebrow != blank or s.heading != blank or s.text != blank or s.signature != blank or has_btn -%}
<section class="rt rt--{{ s.layout }} rt--tone-{{ s.tone }} rt--align-{{ s.align }}" dir="{{ shop.dir }}" aria-label="${tr("نص", "Text")}">
<div class="wrap rt__wrap"><div class="rt__box">
{%- case s.layout -%}
{%- when "callout" -%}<span class="rt__icon">${ICON}</span><div class="rt__main">${EYEBROW}${HEADING}${TEXT_BODY}${SIGNATURE}</div>${ACTION}
{%- when "columns" -%}<div class="rt__start">${EYEBROW}${HEADING}</div><div class="rt__end">${TEXT_BODY}${SIGNATURE}${ACTION}</div>
{%- when "band" -%}<div class="rt__start">${EYEBROW}${HEADING}${TEXT_BODY}</div>{%- if s.signature != blank or has_btn -%}<div class="rt__end">${SIGNATURE}${ACTION}</div>{%- endif -%}
{%- when "note" -%}<span class="rt__pin" aria-hidden="true"></span>${EYEBROW}${HEADING}${TEXT_BODY}${SIGNATURE}${ACTION}
{%- when "quote" -%}<span class="rt__rule" aria-hidden="true"></span>${EYEBROW}${HEADING}${TEXT_BODY}${SIGNATURE}${ACTION}
{%- else -%}${EYEBROW}${HEADING}${TEXT_BODY}${SIGNATURE}${ACTION}
{%- endcase -%}
</div></div>
</section>
{%- endif -%}`;

const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 5%, var(--sf-paper, #fff)))";
const PAPER = "var(--sf-paper, #fff)";
const LINE = "color-mix(in srgb, var(--sf-ink) 14%, transparent)";

const CSS = `${BASE_CSS}
.rt { --rt-bg: ${PAPER}; --rt-ink: var(--sf-ink); --rt-muted: var(--sf-muted); --rt-card: ${SHELF}; box-sizing: border-box; background: var(--rt-bg); color: var(--rt-ink); }
.rt *, .rt *::before, .rt *::after { box-sizing: border-box; }
.rt--tone-shelf { --rt-bg: ${SHELF}; --rt-card: ${PAPER}; }
.rt--tone-brand { --rt-bg: var(--sf-brand); --rt-ink: var(--sf-brand-ink); --rt-muted: color-mix(in srgb, var(--sf-brand-ink) 82%, transparent); --rt-card: color-mix(in srgb, var(--sf-brand-ink) 12%, transparent); }
.rt__wrap { padding-block: clamp(40px, 5vw, 88px); }
.rt__box { display: flex; flex-direction: column; align-items: flex-start; gap: 14px; min-inline-size: 0; }
.rt--align-center .rt__box { align-items: center; text-align: center; }
.rt__eyebrow { font-size: 14px; font-weight: 600; color: var(--sf-brand); }
.rt--tone-brand .rt__eyebrow { color: inherit; opacity: 0.85; }
.rt__heading { color: inherit; max-inline-size: 24em; }
.rt__text { display: flex; flex-direction: column; gap: 12px; max-inline-size: 40em; color: var(--rt-muted); font-size: clamp(16px, 1.2vw, 18px); }
.rt__sign { font-size: 14px; font-weight: 600; color: var(--rt-muted); }
.rt__link { display: inline-flex; align-items: center; gap: 8px; min-block-size: 44px; font-weight: 600; color: inherit; text-decoration: underline; }
.rt__arrow { flex: none; transition: transform 0.2s ease; }
.rt[dir="rtl"] .rt__arrow { transform: scaleX(-1); }
.rt__link:hover .rt__arrow { transform: translateX(4px); }
.rt[dir="rtl"] .rt__link:hover .rt__arrow { transform: scaleX(-1) translateX(4px); }
.rt--tone-brand .rt__btn { background: ${PAPER}; color: var(--sf-ink); }
.rt__btn { transition: filter 0.2s ease; }
.rt__btn:hover { filter: brightness(1.08); }
/* Centered and statement */
.rt--centered .rt__box, .rt--statement .rt__box { max-inline-size: 48rem; margin-inline: auto; }
.rt--statement .rt__heading { font-size: clamp(26px, 3.2vw, 46px); font-weight: 500; line-height: 1.35; max-inline-size: 30em; }
/* Columns and band: start and end */
.rt--columns .rt__box, .rt--band .rt__box { display: grid; gap: clamp(16px, 3vw, 48px); }
.rt__start, .rt__end { display: flex; flex-direction: column; align-items: flex-start; gap: 14px; min-inline-size: 0; }
.rt--columns .rt__heading { font-size: clamp(30px, 4vw, 60px); font-weight: 800; }
.rt--band .rt__heading { font-size: clamp(26px, 3.2vw, 46px); font-weight: 700; line-height: 1.3; max-inline-size: 26em; }
.rt--band .rt__end { gap: 6px; }
/* Lead: a large opening line, a hairline, then two columns */
.rt--lead .rt__heading { font-size: clamp(26px, 3.4vw, 48px); font-weight: 600; line-height: 1.35; max-inline-size: 30em; padding-block-end: clamp(20px, 3vw, 40px); border-block-end: 1px solid ${LINE}; inline-size: 100%; }
.rt--tone-brand.rt--lead .rt__heading { border-color: color-mix(in srgb, var(--sf-brand-ink) 24%, transparent); }
.rt--lead .rt__text { display: block; max-inline-size: none; columns: 1; column-gap: clamp(24px, 4vw, 56px); }
.rt--lead .rt__text p + p { margin-block-start: 12px; }
/* Quote */
.rt--quote .rt__box { max-inline-size: 56rem; margin-inline: auto; }
.rt__rule { display: block; inline-size: 64px; block-size: 4px; border-radius: 999px; background: var(--sf-brand); }
.rt--tone-brand .rt__rule { background: currentColor; }
.rt--quote .rt__heading { font-size: clamp(30px, 4.4vw, 64px); font-weight: 800; line-height: 1.2; }
/* Note: a small card with a pin */
.rt--note .rt__box { position: relative; inline-size: min(100%, 480px); margin-inline: auto; padding: 32px clamp(20px, 4vw, 32px); border-radius: 6px; background: var(--rt-card); box-shadow: 0 10px 30px color-mix(in srgb, var(--sf-ink) 12%, transparent); gap: 10px; }
.rt--tone-page.rt--note .rt__box { background: color-mix(in srgb, var(--sf-brand) 12%, var(--sf-paper, #fff)); }
.rt__pin { position: absolute; inset-block-start: -8px; inset-inline-start: 50%; inline-size: 16px; block-size: 16px; margin-inline-start: -8px; border-radius: 50%; background: var(--sf-brand); box-shadow: 0 2px 4px color-mix(in srgb, var(--sf-ink) 30%, transparent); }
.rt--tone-brand .rt__pin { background: var(--sf-brand-ink); }
.rt--note .rt__heading { font-size: clamp(22px, 2vw, 28px); }
.rt--note .rt__text { color: inherit; }
/* Callout: icon, words, link in one row */
.rt--callout .rt__wrap { padding-block: clamp(20px, 2.6vw, 32px); }
.rt--callout .rt__box { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: start; gap: 12px 18px; padding: clamp(18px, 2vw, 22px) clamp(18px, 2.4vw, 26px); border-radius: calc(var(--sf-radius, 8px) + 12px); background: var(--rt-card); text-align: start; }
.rt--tone-page.rt--callout .rt__box { background: color-mix(in srgb, var(--sf-brand) 12%, var(--sf-paper, #fff)); }
.rt__icon { display: grid; place-items: center; inline-size: 48px; block-size: 48px; border-radius: 14px; background: ${PAPER}; color: var(--sf-ink); }
.rt__main { display: flex; flex-direction: column; gap: 2px; min-inline-size: 0; }
.rt--callout .rt__heading { font-size: clamp(17px, 1.4vw, 20px); }
.rt--callout .rt__text { color: inherit; opacity: 0.85; font-size: 15px; }
.rt--callout .rt__link, .rt--callout .rt__btn { grid-column: 2; justify-self: start; }
@media (min-width: 700px) {
  .rt--lead .rt__text { columns: 2; }
  .rt--callout .rt__box { grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; }
  .rt--callout .rt__link, .rt--callout .rt__btn { grid-column: 3; }
}
@media (min-width: 900px) {
  .rt--columns .rt__box { grid-template-columns: minmax(0, 1fr) minmax(0, 2fr); align-items: start; }
  .rt--columns .rt__text { columns: 2; column-gap: clamp(24px, 4vw, 48px); display: block; max-inline-size: none; }
  .rt--columns .rt__text p + p { margin-block-start: 12px; }
  .rt--band .rt__box { grid-template-columns: minmax(0, 1fr) auto; align-items: end; }
}
@media (prefers-reduced-motion: reduce) {
  .rt__arrow, .rt__btn { transition: none; }
}`;

const TEXT = (id: string, ar: string, en: string) => ({ id, type: "text", label: bi(ar, en), default: bi("", "") });

export function richText(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("نص", "Rich text"),
      settings: [
        choice("layout", ["الترتيب", "Layout"], [
          ["centered", "في المنتصف", "Centred"], ["statement", "جملة كبيرة", "Statement"], ["columns", "عنوان بجانب النص", "Heading beside the text"],
          ["lead", "سطر افتتاحي وعمودان", "Lead line and two columns"], ["quote", "اقتباس كبير", "Large quote"], ["band", "شريط بجملة كبيرة", "Statement band"],
          ["note", "ورقة ملاحظة", "Note card"], ["callout", "تنبيه بأيقونة", "Callout with an icon"],
        ]),
        choice("tone", ["الخلفية", "Background"], [["page", "لون الصفحة", "Page"], ["shelf", "لون هادئ", "Soft"], ["brand", "لون المتجر", "Brand colour"]]),
        choice("align", ["المحاذاة", "Alignment"], [["center", "في المنتصف", "Centre"], ["start", "في البداية", "Start"]]),
        choice("icon", ["أيقونة التنبيه", "Callout icon"], ICONS.map(([value, , ar, en]) => [value, ar, en] as const)),
        TEXT("eyebrow", "سطر صغير فوق العنوان", "Small line above the heading"),
        TEXT("heading", "العنوان", "Heading"),
        { id: "text", type: "textarea", label: bi("النص (فقرة لكل سطر)", "Text (one paragraph per line)"), default: bi("", "") },
        TEXT("signature", "التوقيع أو اسم القائل", "Signature or author"),
        TEXT("button", "نص الزر", "Button text"),
        { id: "link", type: "url", label: bi("رابط الزر", "Button link") },
        choice("button_style", ["شكل الزر", "Button style"], [["button", "زر", "Button"], ["link", "رابط بسهم", "Link with an arrow"]]),
      ],
    },
  };
}
