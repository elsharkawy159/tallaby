/**
 * Testimonials as a chat: customer messages and the store's replies as
 * bubbles on a phone-width panel, beside the heading. One `message` block
 * each (`from`: `customer` or `store`); a message with no text is skipped,
 * and with none left the section draws nothing. Text bubbles, not
 * screenshots, so they reflow in either language.
 *
 * - `panel_side`: the chat on the `end` or the `start` side (wide screens).
 * - `tone`: the chat panel `shelf` (soft colour, paper bubbles) or `page`.
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { choice } from "../snippets/hero-parts";
import { bi, tr } from "../snippets/i18n";
import { MO, moWords } from "../snippets/motion-parts";

const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 5%, var(--sf-paper, #fff)))";
const PAPER = "var(--sf-paper, #fff)";
const LINE = "color-mix(in srgb, var(--sf-ink) 12%, transparent)";

const MARKUP = `{%- assign s = section.settings -%}
{%- assign n = 0 -%}{%- for b in section.blocks -%}{%- if b.type == "message" and b.settings.text != blank -%}{%- assign n = n | plus: 1 -%}{%- endif -%}{%- endfor -%}
{%- if n > 0 -%}
<section class="tc tc--side-{{ s.panel_side }} tc--tone-{{ s.tone }}" dir="{{ shop.dir }}" aria-label="${tr("آراء العملاء", "Customer reviews")}">
<div class="wrap tc__wrap">
{%- if s.eyebrow != blank or s.heading != blank or s.line != blank -%}<header class="tc__head">
{%- if s.eyebrow != blank -%}<p class="tc__eyebrow" data-setting="eyebrow"${MO.text}><span class="tc__dot" aria-hidden="true"></span>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="tc__title" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="tc__line-text" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
</header>{%- endif -%}
<ol class="tc__chat">
{%- for b in section.blocks -%}{%- assign m = b.settings -%}{%- if b.type == "message" and m.text != blank -%}
<li class="tc__line tc__line--{{ m.from }}"${MO.item}><div class="tc__bubble">
{%- if m.from == "store" -%}<span class="tc__sr">${tr("رد المتجر:", "Store reply:")}</span>{%- elsif m.name != blank -%}<p class="tc__name" data-setting="{{ b.id }}.name">{{ m.name }}</p>{%- endif -%}
<p class="tc__text" data-setting="{{ b.id }}.text">{{ m.text }}</p>
{%- if m.time != blank -%}<p class="tc__time" data-setting="{{ b.id }}.time">{{ m.time }}</p>{%- endif -%}
</div></li>
{%- endif -%}{%- endfor -%}
</ol>
</div>
</section>
{%- endif -%}`;

const CSS = `${BASE_CSS}
.tc { box-sizing: border-box; background: ${PAPER}; color: var(--sf-ink); }
.tc *, .tc *::before, .tc *::after { box-sizing: border-box; }
.tc__wrap { display: grid; align-items: center; gap: clamp(20px, 3vw, 56px); }
.tc__head { display: flex; flex-direction: column; align-items: flex-start; gap: 10px; min-inline-size: 0; }
.tc__eyebrow { display: inline-flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 600; color: var(--sf-muted); }
.tc__dot { flex: none; inline-size: 8px; block-size: 8px; border-radius: 50%; background: var(--sf-brand); }
.tc__line-text { max-inline-size: 32em; color: var(--sf-muted); }
.tc__chat { display: flex; flex-direction: column; gap: 12px; inline-size: 100%; max-inline-size: 520px; justify-self: center; margin: 0; padding-block: clamp(16px, 2vw, 24px); padding-inline: clamp(12px, 2vw, 20px); list-style: none; border-radius: 28px; background: ${SHELF}; }
.tc--tone-page .tc__chat { background: ${PAPER}; border: 1px solid ${LINE}; }
.tc__line { display: flex; justify-content: flex-start; }
.tc__line--store { justify-content: flex-end; }
.tc__bubble { display: flex; flex-direction: column; gap: 4px; max-inline-size: 80%; padding-block: 10px 8px; padding-inline: 14px; border-radius: 18px; background: ${PAPER}; box-shadow: 0 1px 2px rgb(0 0 0 / 0.08); }
.tc--tone-page .tc__bubble { background: ${SHELF}; box-shadow: none; }
.tc__line--customer .tc__bubble { border-end-start-radius: 6px; }
.tc .tc__line--store .tc__bubble { border-end-end-radius: 6px; background: var(--sf-brand); color: var(--sf-brand-ink); }
.tc__name { font-size: 13px; font-weight: 700; color: var(--sf-brand); }
.tc__text { font-size: 15px; line-height: 1.6; }
.tc__time { font-size: 12px; text-align: end; opacity: 0.7; }
.tc__sr { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
@media (min-width: 900px) {
  .tc__wrap { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
  .tc--side-start .tc__chat { order: -1; }
}
@media (prefers-reduced-motion: reduce) {
  .tc__bubble { transition: none; animation: none; }
}`;

export function testimonialsChat(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("آراء العملاء كمحادثة", "Testimonials as a chat"),
      settings: [
        { id: "eyebrow", type: "text", label: bi("سطر صغير فوق العنوان", "Small line above the heading"), default: bi("", "") },
        { id: "heading", type: "text", label: bi("العنوان", "Heading"), default: bi("آراء العملاء", "What customers say") },
        { id: "line", type: "textarea", label: bi("الوصف", "Description"), default: bi("", "") },
        choice("panel_side", ["مكان المحادثة", "Chat side"], [["end", "في النهاية", "End"], ["start", "في البداية", "Start"]]),
        choice("tone", ["خلفية المحادثة", "Chat background"], [["shelf", "لون هادئ", "Soft"], ["page", "لون الصفحة", "Page"]]),
      ],
      blocks: [
        {
          type: "message", name: bi("رسالة", "Message"),
          settings: [
            choice("from", ["من", "From"], [["customer", "عميل", "Customer"], ["store", "المتجر", "The store"]]),
            { id: "name", type: "text", label: bi("اسم العميل", "Customer name"), default: bi("", "") },
            { id: "text", type: "textarea", label: bi("الرسالة", "Message"), default: bi("", "") },
            { id: "time", type: "text", label: bi("الوقت", "Time"), default: bi("", "") },
          ],
        },
      ],
      max_blocks: 12,
    },
  };
}
