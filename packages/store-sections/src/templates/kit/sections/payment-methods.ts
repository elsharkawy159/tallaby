/**
 * Ways to pay: the payment methods the store's checkout really offers
 * (`shop.payment_methods`, set in Store settings › Payment methods), each with
 * its logo or icon and name (F-146f). Nothing here names a provider, a fee or
 * an instalment term: a `note` block is a line the seller writes about one of
 * their methods (`method`), shown only while the store offers that method.
 * A store with no payment method draws nothing.
 *
 * - `layout`: `cells` (ruled cells, one per method, with its notes) or
 *   `strip` (a slim ruled strip: an icon and the heading on one side, the
 *   methods' logos on the other).
 * - `tone`, `align`.
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { choice } from "../snippets/hero-parts";
import { bi, tr } from "../snippets/i18n";
import { MO, moWords } from "../snippets/motion-parts";

/** [key, ar, en]: the checkout's payment keys (`elements/store-payments.tsx`) a note can name. */
export const PAYMENT_KEYS: [string, string, string][] = [
  ["cash_on_delivery", "الدفع عند الاستلام", "Cash on delivery"],
  ["visa", "فيزا", "Visa"],
  ["mastercard", "ماستركارد", "Mastercard"],
  ["meeza", "ميزة", "Meeza"],
  ["mobile_wallets", "المحافظ الإلكترونية", "Mobile wallets"],
  ["instapay", "إنستاباي", "InstaPay"],
  ["vodafone_cash", "فودافون كاش", "Vodafone Cash"],
  ["e_cash", "e& كاش", "e& Cash"],
];

const CARD = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18"/><path d="M7 15h4"/></svg>`;

const LOGO = `{%- if m.image -%}<img class="pm__logo{% if m.is_card %} pm__logo--card{% endif %}" src="{{ m.image }}" alt="" height="32" loading="lazy" decoding="async" sizes="64px">{%- elsif m.icon -%}<span class="pm__icon">{{ m.icon }}</span>{%- endif -%}`;

const NOTES = `{%- for b in section.blocks -%}{%- if b.type == "note" and b.settings.method == m.type and b.settings.line != blank -%}<p class="pm__note" data-setting="{{ b.id }}.line">{{ b.settings.line }}</p>{%- endif -%}{%- endfor -%}`;

const CELLS = `<ul class="pm__list" role="list">{%- for m in shop.payment_methods -%}<li class="pm__item"${MO.item}><span class="pm__mark">${LOGO}</span><span class="pm__name">{{ m.name }}</span>${NOTES}</li>{%- endfor -%}</ul>`;

const STRIP = `<div class="pm__strip"><p class="pm__lead"><span class="pm__lead-icon">${CARD}</span>{%- if s.heading != blank -%}<span data-setting="heading">{{ s.heading }}</span>{%- endif -%}</p>
<ul class="pm__logos" role="list">{%- for m in shop.payment_methods -%}<li class="pm__chip"${MO.item} title="{{ m.name }}">{%- if m.image -%}<img class="pm__logo{% if m.is_card %} pm__logo--card{% endif %}" src="{{ m.image }}" alt="{{ m.name }}" height="28" loading="lazy" decoding="async" sizes="56px">{%- else -%}{%- if m.icon -%}<span class="pm__icon">{{ m.icon }}</span>{%- endif -%}<span>{{ m.name }}</span>{%- endif -%}</li>{%- endfor -%}</ul></div>`;

const MARKUP = `{%- assign s = section.settings -%}
{%- if shop.payment_methods.size > 0 -%}
<section class="pm pm--{{ s.layout }} pm--tone-{{ s.tone }} pm--align-{{ s.align }}" dir="{{ shop.dir }}" aria-label="${tr("طرق الدفع", "Ways to pay")}">
<div class="wrap pm__wrap">
{%- if s.layout == "strip" -%}${STRIP}
{%- else -%}
{%- if s.eyebrow != blank or s.heading != blank or s.line != blank -%}<header class="pm__head">
{%- if s.eyebrow != blank -%}<p class="pm__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="pm__heading" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="pm__intro" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
</header>{%- endif -%}
${CELLS}
{%- endif -%}
</div>
</section>
{%- endif -%}`;

const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 5%, var(--sf-paper, #fff)))";
const PAPER = "var(--sf-paper, #fff)";
const RULE = "color-mix(in srgb, var(--sf-ink) 12%, transparent)";
const RADIUS = "max(14px, calc(var(--sf-radius, 8px) * 1.5))";

const CSS = `${BASE_CSS}
.pm { --pm-bg: ${PAPER}; --pm-soft: ${SHELF}; box-sizing: border-box; background: var(--pm-bg); color: var(--sf-ink); }
.pm *, .pm *::before, .pm *::after { box-sizing: border-box; }
.pm--tone-shelf { --pm-bg: ${SHELF}; --pm-soft: ${PAPER}; }
.pm ul { margin: 0; padding: 0; list-style: none; }
.pm__wrap { display: grid; gap: clamp(22px, 3vw, 40px); }
.pm__head { display: grid; gap: 8px; max-inline-size: 44rem; }
.pm--align-center .pm__head { margin-inline: auto; text-align: center; justify-items: center; }
.pm__eyebrow { font-size: 14px; font-weight: 600; color: var(--sf-brand); }
.pm__intro { color: var(--sf-muted); }
.pm__logo { display: block; block-size: 32px; inline-size: auto; max-inline-size: none; }
.pm__logo--card { border-radius: 6px; box-shadow: 0 0 0 1px ${RULE}; }
.pm__icon { display: inline-grid; place-items: center; font-size: 22px; color: var(--sf-brand); }
/* Cells */
.pm__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1px; overflow: hidden; border: 1px solid ${RULE}; border-radius: ${RADIUS}; background: ${RULE}; }
.pm__item { display: flex; flex-direction: column; align-items: flex-start; gap: 10px; padding: clamp(16px, 2.4vw, 28px); background: var(--pm-bg); min-inline-size: 0; }
.pm__mark { display: grid; place-items: center; min-inline-size: 52px; block-size: 52px; padding-inline: 10px; border-radius: 12px; background: var(--pm-soft); }
.pm__mark .pm__logo { block-size: 28px; }
.pm__name { font-weight: 600; line-height: 1.4; overflow-wrap: anywhere; }
.pm__note { font-size: 14px; color: var(--sf-muted); }
/* Strip */
.pm--strip .pm__wrap { padding-block: clamp(16px, 2vw, 24px); }
.pm__strip { display: flex; flex-direction: column; align-items: center; gap: 14px; padding-block: 16px; border-block: 1px solid ${RULE}; text-align: center; }
.pm__lead { display: flex; align-items: center; gap: 10px; font-weight: 600; }
.pm__lead-icon { display: grid; place-items: center; color: var(--sf-brand); }
.pm__logos { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; }
.pm__chip { display: inline-flex; align-items: center; gap: 6px; min-block-size: 36px; padding-inline: 10px; border-radius: 8px; background: ${PAPER}; box-shadow: 0 0 0 1px ${RULE}; font-size: 13px; font-weight: 600; color: #262626; }
.pm__chip .pm__logo { block-size: 24px; }
.pm__chip .pm__logo--card { box-shadow: none; }
.pm__chip .pm__icon { font-size: 16px; color: #047857; }
@media (min-width: 700px) {
  .pm__list { grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); }
  .pm__strip { flex-direction: row; justify-content: space-between; text-align: start; }
  .pm__logos { justify-content: flex-end; }
}`;

const TEXT = (id: string, ar: string, en: string, def: [string, string] = ["", ""]) => ({ id, type: "text", label: bi(ar, en), default: bi(...def) });

export function paymentMethods(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("طرق الدفع", "Ways to pay"),
      settings: [
        { type: "paragraph", content: bi("تظهر طرق الدفع المفعّلة في متجرك فقط (إعدادات المتجر › طرق الدفع).", "Only the payment methods your store offers show (Store settings › Payment methods).") },
        choice("layout", ["الترتيب", "Layout"], [["cells", "خانات", "Cells"], ["strip", "شريط رفيع", "Slim strip"]]),
        choice("tone", ["الخلفية", "Background"], [["page", "لون الصفحة", "Page"], ["shelf", "لون هادئ", "Soft"]]),
        choice("align", ["مكان العنوان", "Heading position"], [["start", "في البداية", "Start"], ["center", "في المنتصف", "Centre"]]),
        TEXT("eyebrow", "سطر صغير فوق العنوان", "Small line above the heading"),
        TEXT("heading", "العنوان", "Heading"),
        { id: "line", type: "textarea", label: bi("الوصف", "Description"), default: bi("", "") },
      ],
      blocks: [
        {
          type: "note", name: bi("ملاحظة عن طريقة دفع", "Note on a payment method"),
          settings: [
            { id: "method", type: "select", label: bi("طريقة الدفع (تظهر الملاحظة فقط إن كانت مفعّلة)", "Payment method (the note shows only while you offer it)"), default: "cash_on_delivery", options: PAYMENT_KEYS.map(([value, ar, en]) => ({ value, label: bi(ar, en) })) },
            { id: "line", type: "textarea", label: bi("الملاحظة (تكتبها أنت، اكتب ما هو صحيح فقط)", "The note (you write it: only what is true)"), default: bi("", "") },
          ],
        },
      ],
      max_blocks: 16,
    },
  };
}
