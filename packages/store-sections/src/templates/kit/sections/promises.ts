/**
 * Promises: three or four short blocks (an icon, a title, one line) such as
 * delivery or support. A block with no title and no line is skipped, a section
 * with none draws nothing. Icons come from a fixed set picked in settings.
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { ICON_BOX, ICON_CHAT, ICON_HEART_LG, ICON_REFRESH, ICON_SHIELD, ICON_TRUCK } from "../snippets/icons";
import { bi, tr } from "../snippets/i18n";
import { MO, moWords } from "../snippets/motion-parts";

const ICONS: [string, string, string, string][] = [
  ["truck", ICON_TRUCK, "توصيل", "Delivery"], ["box", ICON_BOX, "تغليف", "Packing"], ["shield", ICON_SHIELD, "أمان", "Secure"],
  ["chat", ICON_CHAT, "دعم", "Support"], ["refresh", ICON_REFRESH, "استبدال", "Exchange"], ["heart", ICON_HEART_LG, "عناية", "Care"],
];
const DEFAULTS: [string, string, [string, string], [string, string]][] = [
  ["truck", "", ["يوصلك لحد البيت", "Delivered to your door"], ["اختر منطقتك عند إتمام الطلب.", "Choose your area at checkout."]],
  ["box", "", ["تغليف بعناية", "Packed with care"], ["نراجع كل طلب قبل أن يخرج من عندنا.", "We check every order before it leaves."]],
  ["chat", "", ["نرد عليك", "We reply"], ["اسألنا عن أي طلب في أي وقت.", "Ask us about any order, any time."]],
  ["shield", "", ["", ""], ["", ""]],
];

const settings = () => [
  { id: "heading", type: "text", label: bi("العنوان (اختياري)", "Heading (optional)"), default: bi("", "") },
  ...DEFAULTS.flatMap(([icon, , title, line], i) => [
    { id: `icon_${i + 1}`, type: "select", label: bi(`أيقونة ${i + 1}`, `Icon ${i + 1}`), default: icon, options: ICONS.map(([value, , ar, en]) => ({ value, label: bi(ar, en) })) },
    { id: `title_${i + 1}`, type: "text", label: bi(`عنوان ${i + 1}`, `Title ${i + 1}`), default: bi(title[0], title[1]) },
    { id: `line_${i + 1}`, type: "text", label: bi(`سطر ${i + 1}`, `Line ${i + 1}`), default: bi(line[0], line[1]) },
  ]),
];

const icon = (i: number) => ICONS.map(([value, svg], n) => `{%- ${n === 0 ? "if" : "elsif"} s.icon_${i} == "${value}" -%}${svg}`).join("") + "{%- endif -%}";
const block = (i: number) => `{%- if s.title_${i} != blank or s.line_${i} != blank -%}<li class="pm__item"${MO.item}><span class="pm__icon">${icon(i)}</span><div class="pm__text">{%- if s.title_${i} != blank -%}<h3 class="pm__title" data-setting="title_${i}">{{ s.title_${i} }}</h3>{%- endif -%}{%- if s.line_${i} != blank -%}<p class="pm__line" data-setting="line_${i}">{{ s.line_${i} }}</p>{%- endif -%}</div></li>{%- endif -%}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign any = false -%}{%- if s.title_1 != blank or s.line_1 != blank or s.title_2 != blank or s.line_2 != blank or s.title_3 != blank or s.line_3 != blank or s.title_4 != blank or s.line_4 != blank -%}{%- assign any = true -%}{%- endif -%}
{%- if any -%}
<section class="pm" dir="{{ shop.dir }}" aria-label="${tr("وعودنا", "Our promises")}">
<div class="wrap pm__wrap">
{%- if s.heading != blank -%}<h2 class="pm__head" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
<ul class="pm__list">
${[1, 2, 3, 4].map(block).join("\n")}
</ul>
</div>
</section>
{%- endif -%}`;

const CSS = `${BASE_CSS}
.pm { box-sizing: border-box; background: var(--sf-paper, #fff); color: var(--sf-ink); border-block: 1px solid color-mix(in srgb, var(--sf-ink) 12%, transparent); }
.pm *, .pm *::before, .pm *::after { box-sizing: border-box; }
.pm__wrap { padding-block: clamp(32px, 4vw, 64px); }
.pm__head { margin-block-end: clamp(20px, 2.6vw, 36px); }
.pm__list { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 230px), 1fr)); gap: clamp(20px, 2.4vw, 36px) clamp(20px, 3vw, 48px); margin: 0; padding: 0; list-style: none; }
.pm__item { display: flex; align-items: flex-start; gap: 16px; min-inline-size: 0; }
.pm__icon { flex: none; display: grid; place-items: center; inline-size: 52px; block-size: 52px; border-radius: 50%; background: color-mix(in srgb, var(--sf-brand) 10%, transparent); color: var(--sf-ink); }
.pm__text { display: flex; flex-direction: column; gap: 4px; min-inline-size: 0; }
.pm__title { font-size: clamp(17px, 1.4vw, 20px); }
.pm__line { font-size: 15px; color: var(--sf-muted); }`;

export function promises(): KitSection {
  return { markup: MARKUP, css: CSS, schema: { name: bi("الوعود (٣-٤ كتل)", "Promises (3-4 blocks)"), settings: settings() } };
}
