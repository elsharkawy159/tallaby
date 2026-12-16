/**
 * Rewards and occasions: content the seller writes about what they really
 * offer (a gift idea page, a birthday greeting), beside a large decorative
 * card. Tallaby runs no points, levels or gift cards, so this section reads
 * no such data and shows only the seller's own words; its labels say so.
 * Requests go through one of the store's forms (`{% store_element 'form' %}`)
 * or a button. With no heading, line, link or form it draws nothing.
 *
 * - `layout`: `gift` (a round brand card with `card_label`, `card_big` and
 *   `card_line`, beside the text, `link` blocks as occasion chips and the
 *   button) or `birthday` (a calendar page: a brand band, `card_label`, a big
 *   `card_big` and `card_line`, beside the text and the form or the button).
 * - `tone`: the card the two sit in: `shelf`, `page` or `brand`.
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { choice } from "../snippets/hero-parts";
import { bi, tr } from "../snippets/i18n";
import { MO, moWords } from "../snippets/motion-parts";

const GIFT = `<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="9" width="16" height="11" rx="1"/><path d="M3 9h18"/><path d="M12 9v11"/><path d="M12 9c-2-4-6-4-6-1.5S10 9 12 9Zm0 0c2-4 6-4 6-1.5S14 9 12 9Z"/></svg>`;

const CARD_TEXT = `{%- if s.card_label != blank -%}<span class="rw__card-label" data-setting="card_label">{{ s.card_label }}</span>{%- endif -%}
{%- if s.card_big != blank -%}<span class="rw__card-big" data-setting="card_big">{{ s.card_big }}</span>{%- endif -%}
{%- if s.card_line != blank -%}<span class="rw__card-line" data-setting="card_line">{{ s.card_line }}</span>{%- endif -%}`;

const CARD = `{%- if has_card -%}{%- if s.layout == "birthday" -%}<div class="rw__card rw__card--page"><span class="rw__band" aria-hidden="true"></span><span class="rw__page">${CARD_TEXT}</span></div>
{%- else -%}<div class="rw__card rw__card--round"><span class="rw__circle"><span class="rw__mark">${GIFT}</span>${CARD_TEXT}</span></div>{%- endif -%}{%- endif -%}`;

const CHIPS = `{%- if has_chips -%}<nav class="rw__chips" aria-label="${tr("المناسبات", "Occasions")}">{%- for b in section.blocks -%}{%- if b.type == "link" and b.settings.label != blank and b.settings.url != blank -%}<a class="rw__chip" href="{{ b.settings.url }}" data-setting="{{ b.id }}.label">{{ b.settings.label }}</a>{%- endif -%}{%- endfor -%}</nav>{%- endif -%}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign has_chips = false -%}{%- for b in section.blocks -%}{%- if b.type == "link" and b.settings.label != blank and b.settings.url != blank -%}{%- assign has_chips = true -%}{%- endif -%}{%- endfor -%}
{%- assign has_btn = false -%}{%- if s.button != blank and s.link != blank -%}{%- assign has_btn = true -%}{%- endif -%}
{%- assign has_card = false -%}{%- if s.card_label != blank or s.card_big != blank or s.card_line != blank -%}{%- assign has_card = true -%}{%- endif -%}
{%- if s.heading != blank or s.line != blank or has_btn or has_chips or s.form != blank -%}
<section class="rw rw--{{ s.layout }} rw--tone-{{ s.tone }}{% if has_card %} rw--card{% endif %}" dir="{{ shop.dir }}" aria-label="${tr("الهدايا والمناسبات", "Gifts and occasions")}">
<div class="wrap rw__wrap"><div class="rw__frame">
${CARD}
<div class="rw__text">
{%- if s.eyebrow != blank -%}<p class="rw__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="rw__heading" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="rw__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
${CHIPS}
{%- if s.form != blank -%}<div class="rw__form">{% store_element 'form', form: s.form %}</div>
{%- elsif has_btn -%}<p class="rw__cta"><a class="button rw__btn" href="{{ s.link }}" data-setting="button">{{ s.button }}</a></p>{%- endif -%}
</div>
</div></div>
</section>
{%- endif -%}`;

const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 5%, var(--sf-paper, #fff)))";
const PAPER = "var(--sf-paper, #fff)";
const LINE = "color-mix(in srgb, var(--sf-ink) 12%, transparent)";

const CSS = `${BASE_CSS}
.rw { --rw-frame: ${SHELF}; --rw-ink: var(--sf-ink); --rw-muted: var(--sf-muted); box-sizing: border-box; background: var(--sf-paper, #fff); color: var(--sf-ink); }
.rw *, .rw *::before, .rw *::after { box-sizing: border-box; }
.rw--tone-page { --rw-frame: ${PAPER}; }
.rw--tone-brand { --rw-frame: var(--sf-brand); --rw-ink: var(--sf-brand-ink); --rw-muted: color-mix(in srgb, var(--sf-brand-ink) 82%, transparent); }
.rw__frame { display: grid; grid-template-columns: minmax(0, 1fr); gap: clamp(24px, 4vw, 56px); align-items: center; padding: clamp(22px, 4vw, 56px); border-radius: calc(var(--sf-radius, 8px) + 20px); background: var(--rw-frame); color: var(--rw-ink); }
.rw--tone-page .rw__frame { border: 1px solid ${LINE}; }
.rw__text { display: flex; flex-direction: column; align-items: flex-start; gap: 14px; min-inline-size: 0; }
.rw__eyebrow { display: inline-flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 600; color: var(--sf-brand); }
.rw__eyebrow::before { content: ""; inline-size: 8px; block-size: 8px; border-radius: 50%; background: currentColor; }
.rw--tone-brand .rw__eyebrow { color: inherit; }
.rw__heading { color: inherit; font-size: clamp(28px, 3.4vw, 50px); line-height: 1.15; }
.rw__line { color: var(--rw-muted); font-size: clamp(16px, 1.3vw, 18px); max-inline-size: 34em; }
.rw__chips { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; inline-size: min(100%, 26rem); }
.rw__chip { display: flex; align-items: center; justify-content: center; min-block-size: 44px; padding-inline: 14px; border: 1px solid ${LINE}; border-radius: 999px; background: ${PAPER}; color: var(--sf-ink); font-size: 15px; font-weight: 600; text-align: center; text-decoration: none; transition: border-color 0.2s ease; }
.rw__chip:hover { border-color: var(--sf-brand); }
.rw--tone-brand .rw__btn { background: ${PAPER}; color: var(--sf-ink); }
.rw__form { inline-size: 100%; padding: clamp(16px, 2vw, 22px); border-radius: calc(var(--sf-radius, 8px) + 10px); background: ${PAPER}; color: var(--sf-ink); text-align: start; }
/* The card */
.rw__card { display: grid; place-items: center; }
.rw__circle { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; inline-size: min(100%, 360px); aspect-ratio: 1; padding: 12%; border-radius: 50%; background: var(--sf-brand); color: var(--sf-brand-ink); text-align: center; box-shadow: 0 0 0 clamp(8px, 1.2vw, 14px) color-mix(in srgb, var(--sf-brand) 14%, transparent); }
.rw--tone-brand .rw__circle { background: var(--sf-brand-ink); color: var(--sf-brand); box-shadow: 0 0 0 clamp(8px, 1.2vw, 14px) color-mix(in srgb, var(--sf-brand-ink) 18%, transparent); }
.rw__mark { display: grid; place-items: center; inline-size: 58px; block-size: 58px; margin-block-end: 6px; border-radius: 50%; background: color-mix(in srgb, currentColor 14%, transparent); }
.rw__card-label { font-size: 14px; font-weight: 600; opacity: 0.85; }
.rw__card-big { font-family: var(--sf-font-heading); font-size: clamp(26px, 3vw, 40px); font-weight: 700; line-height: 1.15; }
.rw__card-line { font-size: 15px; opacity: 0.9; }
/* Calendar page */
.rw__card--page { justify-self: center; display: flex; flex-direction: column; inline-size: min(100%, 280px); overflow: hidden; border-radius: calc(var(--sf-radius, 8px) + 12px); background: ${PAPER}; color: var(--sf-ink); box-shadow: 0 18px 40px color-mix(in srgb, var(--sf-ink) 12%, transparent); transform: rotate(-3deg); }
.rw[dir="rtl"] .rw__card--page { transform: rotate(3deg); }
.rw__band { display: block; block-size: 18px; background: var(--sf-brand); }
.rw__page { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 22px 20px 30px; text-align: center; }
.rw__card--page .rw__card-label { color: var(--sf-muted); }
.rw__card--page .rw__card-big { font-size: clamp(72px, 9vw, 120px); line-height: 1; color: var(--sf-ink); }
.rw__card--page .rw__card-line { font-size: 18px; font-weight: 600; }
@media (min-width: 900px) {
  .rw--card .rw__frame { grid-template-columns: minmax(0, 0.85fr) minmax(0, 1.15fr); }
  .rw--birthday.rw--card .rw__frame { grid-template-columns: minmax(0, 0.7fr) minmax(0, 1.3fr); }
}
@media (prefers-reduced-motion: reduce) {
  .rw__chip { transition: none; }
}`;

const TEXT = (id: string, ar: string, en: string) => ({ id, type: "text", label: bi(ar, en), default: bi("", "") });

export function rewards(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("الهدايا والمناسبات", "Gifts and occasions"),
      settings: [
        { type: "paragraph", content: bi("اكتب هنا ما تقدّمه فعلًا فقط. لا يوجد نظام نقاط أو بطاقات هدايا في المتجر.", "Write only what you really offer. Your store has no points or gift card system.") },
        choice("layout", ["الترتيب", "Layout"], [["gift", "بطاقة دائرية", "Round card"], ["birthday", "ورقة نتيجة", "Calendar page"]]),
        choice("tone", ["الخلفية", "Background"], [["shelf", "لون هادئ", "Soft"], ["page", "لون الصفحة بإطار", "Page, framed"], ["brand", "لون المتجر", "Brand colour"]]),
        TEXT("card_label", "البطاقة: سطر صغير (مثال، عدّله)", "Card: small line (an example, edit it)"),
        TEXT("card_big", "البطاقة: النص الكبير (مثال، عدّله)", "Card: big text (an example, edit it)"),
        TEXT("card_line", "البطاقة: سطر أخير (مثال، عدّله)", "Card: last line (an example, edit it)"),
        TEXT("eyebrow", "سطر صغير فوق العنوان", "Small line above the heading"),
        TEXT("heading", "العنوان (اكتب ما تقدّمه فعلًا)", "Heading (say only what you really offer)"),
        { id: "line", type: "textarea", label: bi("الوصف (مثال، عدّله بما تقدّمه فعلًا)", "Description (an example, edit it to what you really offer)"), default: bi("", "") },
        TEXT("button", "نص الزر", "Button text"),
        { id: "link", type: "url", label: bi("رابط الزر", "Button link"), default: "/products" },
        { id: "form", type: "form", label: bi("النموذج (يحل محل الزر)", "Form (replaces the button)") },
      ],
      blocks: [
        {
          type: "link", name: bi("رابط مناسبة", "Occasion link"),
          settings: [
            { id: "label", type: "text", label: bi("النص", "Text"), default: bi("", "") },
            { id: "url", type: "url", label: bi("الرابط (مثل قسم في المتجر)", "Link (such as a store category)") },
          ],
        },
      ],
      max_blocks: 6,
    },
  };
}
