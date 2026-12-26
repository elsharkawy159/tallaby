/**
 * Landing closing call: two short lines of very large type and one button
 * back to the buy panel (`#buy`). `layout`: `center`, `start` (type at the
 * start, the button at the end of the row) or `frame` (a rounded panel).
 */
import type { KitSection } from "../compose";
import { choice } from "../snippets/hero-parts";
import { bi } from "../snippets/i18n";
import { LANDING_CSS, toneSetting } from "../snippets/landing-parts";
import { MO } from "../snippets/motion-parts";
import { BASE_CSS } from "../styles/base";

const MARKUP = `{%- assign s = section.settings -%}
{%- if s.top != blank or s.bottom != blank -%}
<section class="lp lp--{{ s.tone }} lc lc--{{ s.layout }}" dir="{{ shop.dir }}">
<div class="wrap"><div class="lc__in">
<h2 class="lc__title"${MO.head}>{%- if s.top != blank -%}<span data-setting="top">{{ s.top }}</span>{%- endif -%}{%- if s.bottom != blank -%} <span data-setting="bottom">{{ s.bottom }}</span>{%- endif -%}</h2>
{%- if s.button != blank -%}<a class="button lp__buy" href="#buy" data-setting="button">{{ s.button }}</a>{%- endif -%}
</div></div>
</section>
{%- endif -%}`;

const CSS = `${BASE_CSS}
${LANDING_CSS}
.lc .wrap { padding-block: clamp(56px, 8vw, 136px); }
.lc__in { display: flex; flex-direction: column; align-items: center; gap: clamp(24px, 2.6vw, 40px); text-align: center; }
.lc__title { font-size: clamp(40px, 7vw, 120px); font-weight: 800; line-height: 1.32; }
.lc__title span { display: block; }
.lc--start .lc__in { align-items: flex-start; text-align: start; }
.lc--frame { background: var(--sf-paper, #fff); }
.lc--frame .wrap { padding-block: clamp(28px, 4vw, 64px); }
.lc--frame .lc__in { padding: clamp(48px, 7vw, 120px) 20px; border-radius: min(calc(var(--sf-radius) * 2.4), 40px); background: var(--lp-bg); }
@media (min-width: 860px) { .lc--start .lc__in { flex-direction: row; align-items: flex-end; justify-content: space-between; } .lc--start .lp__buy { flex: none; } }`;

export function landingClosing(): KitSection {
  return {
    style: false,
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("دعوة أخيرة للشراء", "Closing call"),
      settings: [
        choice("layout", ["الترتيب", "Layout"], [["center", "في المنتصف", "Centred"], ["start", "في البداية والزر في النهاية", "At the start, button at the end"], ["frame", "لوحة بحواف دائرية", "Rounded panel"]]),
        toneSetting("brand"),
        { id: "top", type: "text", label: bi("السطر الأول", "First line"), default: bi("", "") },
        { id: "bottom", type: "text", label: bi("السطر الثاني", "Second line"), default: bi("", "") },
        { id: "button", type: "text", label: bi("نص الزر", "Button text"), default: bi("اشترِ الآن", "Buy now") },
      ],
    },
  };
}
