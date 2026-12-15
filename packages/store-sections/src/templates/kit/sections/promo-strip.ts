/**
 * Promo strip: a slim line of the seller's short messages between sections
 * (F-146f). One `message` block each; a message with no text is skipped, and
 * with no message, code or link left the section draws nothing. Nothing
 * moves.
 *
 * - `layout`: `pill` (a rounded strip with an icon, the messages and a link
 *   at the end) or `band` (a full-width coloured band: the seller's own code
 *   in a pill, then the messages with a mark between them, centred; they wrap
 *   on a phone).
 * - `icon` (`pill`): `sparkle`, `truck`, `tag`, `gift`, `box` or `none`.
 * - `tone`: `shelf`, `brand` or `accent`. `code`: empty unless the seller
 *   sets their own.
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { choice } from "../snippets/hero-parts";
import { bi, tr } from "../snippets/i18n";
import { ICON_BOX, ICON_TRUCK } from "../snippets/icons";

const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 5%, var(--sf-paper, #fff)))";
const ACCENT = "var(--sf-accent, color-mix(in srgb, var(--sf-brand) 45%, var(--sf-paper, #fff)))";
const svg = (inner: string) => `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const ARROW = `<svg class="ps__arrow" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="M13 6l6 6-6 6"/></svg>`;

/** [value, svg, ar, en] */
const ICONS: [string, string, string, string][] = [
  ["sparkle", svg(`<path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2 2-6Z"/>`), "لمعة", "Sparkle"],
  ["truck", ICON_TRUCK, "شحن", "Delivery"],
  ["tag", svg(`<path d="M3 12V4h8l10 10-8 8L3 12Z"/><circle cx="7.5" cy="7.5" r="1.5"/>`), "سعر", "Price tag"],
  ["gift", svg(`<rect x="4" y="9" width="16" height="11" rx="1"/><path d="M3 9h18"/><path d="M12 9v11"/><path d="M12 9c-2-4-6-4-6-1.5S10 9 12 9Zm0 0c2-4 6-4 6-1.5S14 9 12 9Z"/>`), "هدية", "Gift"],
  ["box", ICON_BOX, "طلب", "Parcel"],
  ["none", "", "بدون", "None"],
];
const ICON = `{%- case s.icon -%}${ICONS.filter(([, icon]) => icon).map(([value, icon]) => `{%- when "${value}" -%}<span class="ps__icon">${icon}</span>`).join("")}{%- endcase -%}`;

const SHOWN = `b.type == "message" and b.settings.text != blank`;
const MESSAGES = `<ul class="ps__messages">{%- for b in section.blocks -%}{%- if ${SHOWN} -%}<li class="ps__message"><span data-setting="{{ b.id }}.text">{{ b.settings.text }}</span></li>{%- endif -%}{%- endfor -%}</ul>`;
const CODE = `{%- if s.code != blank -%}<p class="ps__code"><span>${tr("الكود", "Code")}</span> <b data-setting="code">{{ s.code }}</b></p>{%- endif -%}`;
const LINK = `{%- if has_link -%}<a class="ps__link" href="{{ s.link }}"><span data-setting="button">{{ s.button }}</span>${ARROW}</a>{%- endif -%}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign n = 0 -%}{%- for b in section.blocks -%}{%- if ${SHOWN} -%}{%- assign n = n | plus: 1 -%}{%- endif -%}{%- endfor -%}
{%- assign has_link = false -%}{%- if s.button != blank and s.link != blank -%}{%- assign has_link = true -%}{%- endif -%}
{%- if n > 0 or s.code != blank or has_link -%}
<section class="ps ps--{{ s.layout }} ps--tone-{{ s.tone }}" dir="{{ shop.dir }}" aria-label="${tr("رسائل المتجر", "Store messages")}">
{%- if s.layout == "band" -%}<div class="wrap ps__band">${CODE}{%- if n > 0 -%}${MESSAGES}{%- endif -%}${LINK}</div>
{%- else -%}<div class="wrap ps__wrap"><div class="ps__pill"><div class="ps__main">${ICON}{%- if n > 0 -%}${MESSAGES}{%- endif -%}${CODE}</div>${LINK}</div></div>{%- endif -%}
</section>
{%- endif -%}`;

const CSS = `${BASE_CSS}
.ps { --ps-bg: ${SHELF}; --ps-ink: var(--sf-ink); box-sizing: border-box; color: var(--sf-ink); }
.ps *, .ps *::before, .ps *::after { box-sizing: border-box; }
.ps--tone-brand { --ps-bg: var(--sf-brand); --ps-ink: var(--sf-brand-ink); }
.ps--tone-accent { --ps-bg: ${ACCENT}; --ps-ink: var(--sf-ink); }
.ps__wrap { padding-block: clamp(16px, 2vw, 24px); }
.ps__pill { display: flex; flex-direction: column; align-items: flex-start; gap: 12px; padding: 16px; border-radius: 24px; background: var(--ps-bg); color: var(--ps-ink); }
.ps__main { display: flex; align-items: center; gap: 14px; min-inline-size: 0; }
.ps__icon { flex: none; display: grid; place-items: center; inline-size: 44px; block-size: 44px; border-radius: 50%; background: var(--sf-paper, #fff); color: var(--sf-ink); }
.ps__icon svg { inline-size: 22px; block-size: 22px; }
.ps__messages { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 6px 16px; margin: 0; padding: 0; list-style: none; font-weight: 600; }
.ps--pill .ps__messages { justify-content: flex-start; font-weight: 500; }
.ps--band .ps__message + .ps__message::before { content: "★"; margin-inline-end: 16px; opacity: 0.6; font-size: 12px; }
.ps__code { display: inline-flex; flex: none; align-items: center; gap: 6px; padding: 8px 16px; border-radius: 999px; background: var(--ps-ink); color: var(--ps-bg); font-size: 14px; }
.ps__code b { font-weight: 800; }
.ps__link { display: inline-flex; flex: none; align-items: center; gap: 8px; min-block-size: 44px; font-weight: 600; color: inherit; text-decoration: underline; }
.ps__arrow { flex: none; transition: transform 0.2s ease; }
.ps[dir="rtl"] .ps__arrow { transform: scaleX(-1); }
.ps__link:hover .ps__arrow { transform: translateX(4px); }
.ps[dir="rtl"] .ps__link:hover .ps__arrow { transform: scaleX(-1) translateX(4px); }
.ps a:focus-visible { outline-color: var(--ps-ink); }
.ps--band { background: var(--ps-bg); color: var(--ps-ink); }
.ps__band { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 12px 24px; padding-block: 14px; text-align: center; }
@media (min-width: 768px) {
  .ps__pill { flex-direction: row; align-items: center; justify-content: space-between; gap: 20px; padding-block: 12px; padding-inline: 14px 24px; border-radius: 999px; }
}
@media (prefers-reduced-motion: reduce) { .ps__arrow { transition: none; } }`;

const TEXT = (id: string, ar: string, en: string) => ({ id, type: "text", label: bi(ar, en), default: bi("", "") });

export function promoStrip(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("شريط رسائل", "Message strip"),
      settings: [
        choice("layout", ["الترتيب", "Layout"], [["pill", "شريط بأيقونة ورابط", "Strip with an icon and a link"], ["band", "شريط ملون بعرض الصفحة", "Full-width colour band"]]),
        choice("tone", ["اللون", "Colour"], [["shelf", "لون هادئ", "Soft"], ["brand", "لون المتجر", "Brand colour"], ["accent", "لون فاتح", "Light accent"]]),
        choice("icon", ["الأيقونة", "Icon"], ICONS.map(([value, , ar, en]) => [value, ar, en] as const)),
        TEXT("code", "كود الخصم (كودك أنت، يظهر إن كتبته)", "Coupon code (your own; shown only if set)"),
        TEXT("button", "نص الرابط", "Link text"),
        { id: "link", type: "url", label: bi("الرابط", "Link") },
      ],
      blocks: [{ type: "message", name: bi("رسالة", "Message"), settings: [TEXT("text", "الرسالة", "Message")] }],
      max_blocks: 6,
    },
  };
}
