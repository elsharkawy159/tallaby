/**
 * FAQ (library section, ROADMAP F-146f): questions the seller adds as
 * `question` blocks (a question and its answer, one paragraph per line), each
 * a native `<details>` / `<summary>` that opens with no script. `group`
 * blocks start a group of the questions after them (grouped, help and topics
 * layouts; the others ignore groups). A question with no question or no
 * answer is skipped; with none left the section draws nothing. Help buttons
 * lead only to the store's own WhatsApp and phone (`shop.*_url`), and are left
 * out when the store has not set them. The FAQ page (`faq-page`) is separate.
 *
 * - `layout`: `list` (a centred narrow column), `split` (the head and a
 *   button at the start, an optional photo, the questions at the end),
 *   `columns` (two columns in one ruled box), `cards` (answers always shown,
 *   in cards), `numbered` (big numbers and hairlines), `chat` (each question
 *   and answer as chat bubbles on a soft panel), `panel` (a brand help panel
 *   with WhatsApp and call buttons beside the questions), `grouped` (a sticky
 *   list of groups beside grouped questions and a help card), `help` (a tinted
 *   header with a search link, then groups in columns) or `topics` (a card
 *   per group).
 * - `open_first`: the first question starts open (accordion layouts).
 */
import type { KitSection } from "../compose";
import { BASE_CSS } from "../styles/base";
import { choice } from "../snippets/hero-parts";
import { bi, tr } from "../snippets/i18n";
import { MO, moWords } from "../snippets/motion-parts";
import { paragraphs } from "../snippets/page-parts";

const svg = (inner: string, size = 20) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const ICON_CHAT = svg(`<path d="M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H10l-4 3v-3H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z"/>`);
const ICON_PHONE = svg(`<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1Z"/>`);
const ICON_SEARCH = svg(`<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>`);
const ICON_HELP = svg(`<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.4a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.2-2.4 3.7"/><path d="M12 17h.01"/>`, 24);

const QOK = `b.type == "question" and b.settings.question != blank and b.settings.answer != blank`;
const OPEN = `{% if s.open_first and k == 1 %} open{% endif %}`;
const ANSWER = `<div class="fa__a" data-setting="{{ b.id }}.answer">${paragraphs("b.settings.answer", "a")}</div>`;
const QUESTION = `<span class="fa__q-text" data-setting="{{ b.id }}.question">{{ b.settings.question }}</span>`;

const DETAILS = `<details class="fa__item" {{ b.attributes }}${OPEN}><summary class="fa__q">${QUESTION}</summary>${ANSWER}</details>`;
const CARD = `<div class="fa__item fa__card" {{ b.attributes }}><span class="fa__mark">${ICON_HELP}</span><div class="fa__card-text"><h3 class="fa__q">${QUESTION}</h3>${ANSWER}</div></div>`;
const PAIR = `<li class="fa__pair"${MO.item} {{ b.attributes }}><p class="fa__bubble fa__bubble--q">${QUESTION}</p><div class="fa__bubble fa__bubble--a">${ANSWER}</div></li>`;

/** The questions with no groups. */
const LIST = `<div class="fa__list">{%- assign k = 0 -%}{%- for b in section.blocks -%}{%- if ${QOK} -%}{%- assign k = k | plus: 1 -%}{%- if s.layout == "cards" -%}${CARD}{%- else -%}${DETAILS}{%- endif -%}{%- endif -%}{%- endfor -%}</div>`;
const CHAT = `<ul class="fa__chat-list" role="list">{%- for b in section.blocks -%}{%- if ${QOK} -%}${PAIR}{%- endif -%}{%- endfor -%}</ul>`;

/** The questions under their groups; questions before the first group form a group with no title. */
const GROUPS = `<div class="fa__groups">{%- assign in_g = false -%}{%- assign g = 0 -%}{%- assign k = 0 -%}
{%- for b in section.blocks -%}
{%- if b.type == "group" and b.settings.title != blank -%}{%- if in_g -%}</div></div>{%- endif -%}{%- assign g = g | plus: 1 -%}<div class="fa__group" id="fa-g-{{ g }}" {{ b.attributes }}><h3 class="fa__group-title" data-setting="{{ b.id }}.title">{{ b.settings.title }}</h3><div class="fa__list">{%- assign in_g = true -%}
{%- elsif ${QOK} -%}{%- unless in_g -%}<div class="fa__group"><div class="fa__list">{%- assign in_g = true -%}{%- endunless -%}{%- assign k = k | plus: 1 -%}${DETAILS}
{%- endif -%}
{%- endfor -%}{%- if in_g -%}</div></div>{%- endif -%}</div>`;

const NAV = `{%- if n_g > 0 -%}<nav class="fa__nav" aria-label="${tr("المجموعات", "Groups")}"><ul role="list">{%- assign g = 0 -%}{%- for b in section.blocks -%}{%- if b.type == "group" and b.settings.title != blank -%}{%- assign g = g | plus: 1 -%}<li><a href="#c-{{ section.id }}-fa-g-{{ g }}" data-setting="{{ b.id }}.title">{{ b.settings.title }}</a></li>{%- endif -%}{%- endfor -%}</ul></nav>{%- endif -%}`;

const HEAD = `{%- if has_head -%}<header class="fa__head">
{%- if s.eyebrow != blank -%}<p class="fa__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="fa__heading" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="fa__line" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
</header>{%- endif -%}`;

const BUTTON = `{%- if has_btn -%}<p class="fa__cta"><a class="button fa__btn" href="{{ s.link }}" data-setting="button">{{ s.button }}</a></p>{%- endif -%}`;
const WA = `{%- if s.whatsapp_label != blank and shop.whatsapp_url != blank -%}<a class="button fa__btn fa__btn--wa" href="{{ shop.whatsapp_url }}">${ICON_CHAT}<span data-setting="whatsapp_label">{{ s.whatsapp_label }}</span></a>{%- endif -%}`;
const CALL = `{%- if s.phone_label != blank and shop.phone_url != blank -%}<a class="button fa__btn fa__btn--call" href="{{ shop.phone_url }}">${ICON_PHONE}<span data-setting="phone_label">{{ s.phone_label }}</span></a>{%- endif -%}`;
/** The help buttons: the store's WhatsApp and phone, then the typed link. */
const ACTIONS = `{%- if has_actions -%}<div class="fa__actions">${WA}${CALL}{%- if has_btn -%}<a class="button fa__btn fa__btn--link" href="{{ s.link }}" data-setting="button">{{ s.button }}</a>{%- endif -%}</div>{%- endif -%}`;

const HELP_CARD = `{%- if s.help_heading != blank or s.help_line != blank or has_actions -%}<div class="fa__help">
<div class="fa__help-text">{%- if s.help_heading != blank -%}<h3 class="fa__help-title" data-setting="help_heading">{{ s.help_heading }}</h3>{%- endif -%}{%- if s.help_line != blank -%}<p class="fa__help-line" data-setting="help_line">{{ s.help_line }}</p>{%- endif -%}</div>${ACTIONS}</div>{%- endif -%}`;

const SEARCH = `{%- if s.search_label != blank -%}<a class="fa__search" href="{{ routes.search_url }}">${ICON_SEARCH}<span data-setting="search_label">{{ s.search_label }}</span></a>{%- endif -%}`;

const MEDIA = `{%- if s.image != blank -%}<div class="fa__media"><img data-setting="image" src="{{ s.image | image_url }}" alt="{{ s.image_alt }}" loading="lazy" decoding="async" sizes="(min-width: 1100px) 30vw, 100vw"></div>{%- endif -%}`;

const MARKUP = `{%- assign s = section.settings -%}
{%- assign n = 0 -%}{%- assign n_g = 0 -%}{%- for b in section.blocks -%}{%- if ${QOK} -%}{%- assign n = n | plus: 1 -%}{%- elsif b.type == "group" and b.settings.title != blank -%}{%- assign n_g = n_g | plus: 1 -%}{%- endif -%}{%- endfor -%}
{%- if n > 0 -%}
{%- assign has_head = false -%}{%- if s.eyebrow != blank or s.heading != blank or s.line != blank -%}{%- assign has_head = true -%}{%- endif -%}
{%- assign has_btn = false -%}{%- if s.button != blank and s.link != blank -%}{%- assign has_btn = true -%}{%- endif -%}
{%- assign has_actions = has_btn -%}{%- if s.whatsapp_label != blank and shop.whatsapp_url != blank -%}{%- assign has_actions = true -%}{%- endif -%}{%- if s.phone_label != blank and shop.phone_url != blank -%}{%- assign has_actions = true -%}{%- endif -%}
<section class="fa fa--{{ s.layout }}{% if s.image != blank %} fa--has-media{% endif %}" dir="{{ shop.dir }}" aria-label="${tr("الأسئلة الشائعة", "Frequently asked questions")}">
<div class="wrap fa__wrap">
{%- case s.layout -%}
{%- when "split" -%}<div class="fa__intro">${HEAD}${BUTTON}</div>${MEDIA}${LIST}
{%- when "chat" -%}<div class="fa__chat">${HEAD}${CHAT}${BUTTON}</div>
{%- when "panel" -%}{%- if has_head or has_actions -%}<div class="fa__panel">${HEAD}${ACTIONS}</div>{%- endif -%}${LIST}
{%- when "grouped" -%}${NAV}<div class="fa__main">${HEAD}${GROUPS}${HELP_CARD}</div>
{%- when "help" -%}<div class="fa__hero">${HEAD}${SEARCH}</div>${GROUPS}${HELP_CARD}
{%- when "topics" -%}${HEAD}${GROUPS}${BUTTON}
{%- else -%}${HEAD}${LIST}${BUTTON}
{%- endcase -%}
</div>
</section>
{%- endif -%}`;

const LINE = "color-mix(in srgb, var(--sf-ink) 14%, transparent)";
const SHELF = "var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 5%, var(--sf-paper, #fff)))";
const RADIUS = "calc(var(--sf-radius, 8px) + 12px)";

const CSS = `${BASE_CSS}
.fa { box-sizing: border-box; background: var(--sf-paper, #fff); color: var(--sf-ink); }
.fa *, .fa *::before, .fa *::after { box-sizing: border-box; }
.fa__wrap { display: grid; grid-template-columns: minmax(0, 1fr); gap: clamp(20px, 3vw, 40px); }
.fa__head { display: flex; flex-direction: column; align-items: flex-start; gap: 10px; min-inline-size: 0; }
.fa__eyebrow { display: inline-flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 600; color: var(--sf-brand); }
.fa__eyebrow::before { content: ""; inline-size: 8px; block-size: 8px; border-radius: 50%; background: currentColor; }
.fa__heading { font-size: clamp(28px, 3.4vw, 48px); line-height: 1.2; }
.fa__line { font-size: clamp(16px, 1.3vw, 18px); color: var(--sf-muted); max-inline-size: 34em; line-height: 1.7; }
.fa__cta { display: flex; }
.fa__list { display: flex; flex-direction: column; min-inline-size: 0; }
.fa__item { border-block-end: 1px solid ${LINE}; }
.fa__q { display: flex; align-items: center; justify-content: space-between; gap: 16px; min-block-size: 56px; padding-block: 16px; cursor: pointer; list-style: none; font-family: var(--sf-font-heading); font-size: clamp(17px, 1.4vw, 20px); font-weight: 600; line-height: 1.5; }
.fa__q::-webkit-details-marker { display: none; }
.fa__q::marker { content: ""; }
.fa__q-text { min-inline-size: 0; overflow-wrap: anywhere; }
summary.fa__q::after { content: "+"; flex: none; display: grid; place-items: center; inline-size: 30px; block-size: 30px; border-radius: 50%; border: 1px solid color-mix(in srgb, var(--sf-ink) 28%, transparent); font-size: 18px; line-height: 1; }
.fa__item[open] > summary.fa__q::after { content: "−"; background: var(--sf-ink); color: var(--sf-paper, #fff); border-color: var(--sf-ink); }
.fa__q:focus-visible { outline: 2px solid var(--sf-brand); outline-offset: 2px; }
.fa__a { display: flex; flex-direction: column; gap: 0.8em; padding-block-end: 20px; max-inline-size: 42em; color: var(--sf-muted); line-height: 1.75; }
.fa__a p { overflow-wrap: anywhere; }
.fa__btn { display: inline-flex; align-items: center; gap: 8px; }
.fa__btn svg { flex: none; }
.fa__actions { display: flex; flex-wrap: wrap; gap: 10px; }
/* List: a centred narrow column */
.fa--list .fa__wrap { justify-items: center; }
.fa--list .fa__head { align-items: center; text-align: center; }
.fa--list .fa__list, .fa--list .fa__head { inline-size: min(100%, 760px); }
.fa--list .fa__list { border-block-start: 1px solid ${LINE}; }
/* Split */
.fa--split .fa__intro { display: flex; flex-direction: column; align-items: flex-start; gap: 16px; }
.fa__media { overflow: hidden; border-radius: ${RADIUS}; aspect-ratio: 3 / 2; background: ${SHELF}; }
.fa__media img { inline-size: 100%; block-size: 100%; object-fit: cover; }
/* Columns: two columns in one ruled box */
.fa--columns .fa__head { align-items: center; text-align: center; justify-self: center; }
.fa--columns .fa__list { display: block; padding-inline: clamp(16px, 2.4vw, 32px); border: 1px solid ${LINE}; border-radius: 16px; }
.fa--columns .fa__item { break-inside: avoid; }
.fa--columns .fa__cta { justify-content: center; }
/* Cards: answers always shown */
.fa--cards .fa__list { display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; }
.fa__card { display: flex; gap: 16px; align-items: flex-start; padding: clamp(20px, 2.4vw, 28px); border: 1px solid ${LINE}; border-radius: ${RADIUS}; background: var(--sf-paper, #fff); }
.fa__mark { flex: none; display: grid; place-items: center; inline-size: 48px; block-size: 48px; border-radius: 14px; background: color-mix(in srgb, var(--sf-brand) 14%, var(--sf-paper, #fff)); color: var(--sf-brand); }
.fa__card-text { display: flex; flex-direction: column; gap: 6px; min-inline-size: 0; }
.fa__card .fa__q { min-block-size: 0; padding: 0; cursor: auto; }
.fa__card .fa__a { padding: 0; }
/* Numbered */
.fa--numbered .fa__list { counter-reset: fa; border-block-start: 1px solid ${LINE}; }
.fa--numbered .fa__item { counter-increment: fa; }
.fa--numbered .fa__q::before { content: counter(fa, decimal-leading-zero); flex: none; inline-size: clamp(40px, 5vw, 72px); font-size: clamp(24px, 3vw, 40px); font-weight: 700; line-height: 1; color: var(--sf-muted); }
.fa--numbered .fa__q-text { flex: 1; }
.fa--numbered .fa__a { padding-inline-start: clamp(40px, 5vw, 72px); }
/* Chat */
.fa--chat .fa__wrap { justify-items: center; }
.fa__chat { display: flex; flex-direction: column; gap: 16px; inline-size: min(100%, 760px); padding: clamp(22px, 3.4vw, 40px) clamp(14px, 3vw, 36px); border-radius: calc(var(--sf-radius, 8px) + 20px); background: ${SHELF}; }
.fa__chat-list { display: flex; flex-direction: column; gap: 12px; margin: 0; padding: 0; list-style: none; }
.fa__pair { display: flex; flex-direction: column; gap: 8px; }
.fa__bubble { max-inline-size: 85%; padding: 12px 16px; border-radius: 18px; line-height: 1.6; box-shadow: 0 1px 2px color-mix(in srgb, var(--sf-ink) 10%, transparent); }
.fa__bubble--q { align-self: flex-start; background: var(--sf-paper, #fff); font-weight: 600; border-end-start-radius: 6px; }
.fa__bubble--a { align-self: flex-end; background: var(--sf-brand); color: var(--sf-brand-ink); border-end-end-radius: 6px; }
.fa__bubble--a .fa__a { padding: 0; color: inherit; }
.fa--chat .fa__cta { justify-content: center; }
/* Panel: a brand help panel */
.fa__panel { display: flex; flex-direction: column; align-items: flex-start; gap: 18px; padding: clamp(24px, 3vw, 40px); border-radius: ${RADIUS}; background: var(--sf-brand); color: var(--sf-brand-ink); }
.fa__panel .fa__heading, .fa__panel .fa__eyebrow { color: inherit; }
.fa__panel .fa__line { color: inherit; opacity: 0.86; }
.fa__panel .fa__btn { background: var(--sf-paper, #fff); color: var(--sf-ink); border-color: transparent; }
.fa__panel .fa__btn--call { background: transparent; color: inherit; border: 1px solid currentColor; }
.fa--panel .fa__panel { order: 2; }
/* Groups: grouped, help and topics */
.fa__groups { display: grid; grid-template-columns: minmax(0, 1fr); gap: clamp(28px, 3.6vw, 44px); min-inline-size: 0; }
.fa__group { display: flex; flex-direction: column; gap: 6px; min-inline-size: 0; scroll-margin-block-start: 96px; }
.fa__group-title { font-size: clamp(20px, 1.8vw, 26px); }
.fa__nav ul { display: flex; flex-wrap: wrap; gap: 6px; margin: 0; padding: 0; list-style: none; }
.fa__nav a { display: inline-flex; align-items: center; min-block-size: 44px; padding: 8px 14px; border-radius: 12px; font-weight: 600; text-decoration: none; background: ${SHELF}; }
.fa__nav a:hover { color: var(--sf-brand); }
.fa__main { display: flex; flex-direction: column; gap: clamp(24px, 3vw, 40px); min-inline-size: 0; }
.fa__help { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 16px; padding: clamp(20px, 2.6vw, 28px); border-radius: ${RADIUS}; background: ${SHELF}; }
.fa__help-text { display: flex; flex-direction: column; gap: 4px; }
.fa__help-title { font-size: 19px; }
.fa__help-line { color: var(--sf-muted); }
.fa__btn--link { background: transparent; color: var(--sf-ink); border: 1px solid currentColor; }
.fa__hero { display: flex; flex-direction: column; align-items: center; gap: 20px; padding: clamp(40px, 6vw, 72px) 16px; border-radius: calc(var(--sf-radius, 8px) + 16px); background: ${SHELF}; text-align: center; }
.fa__hero .fa__head { align-items: center; }
.fa__hero .fa__heading { font-size: clamp(30px, 4.4vw, 60px); }
.fa__search { display: flex; align-items: center; gap: 10px; inline-size: min(100%, 560px); min-block-size: 56px; padding-inline: 22px; border-radius: 999px; background: var(--sf-paper, #fff); color: var(--sf-muted); text-decoration: none; box-shadow: 0 1px 3px color-mix(in srgb, var(--sf-ink) 12%, transparent); }
.fa__search:hover { color: var(--sf-ink); }
.fa--help .fa__group-title { font-size: 15px; color: var(--sf-brand); }
.fa--topics .fa__group { gap: 10px; padding: clamp(20px, 2.6vw, 28px); border-radius: ${RADIUS}; background: ${SHELF}; }
.fa--topics .fa__group-title::before { content: ""; display: block; inline-size: 40px; block-size: 40px; margin-block-end: 12px; border-radius: 50%; background: color-mix(in srgb, var(--sf-brand) 22%, transparent); }
.fa--topics .fa__item { border-color: color-mix(in srgb, var(--sf-ink) 10%, transparent); }
.fa--topics .fa__q { font-size: 16px; min-block-size: 48px; padding-block: 10px; }
@media (min-width: 700px) {
  .fa--cards .fa__list { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .fa--columns .fa__list { column-count: 2; column-gap: clamp(32px, 4vw, 64px); }
  .fa--topics .fa__groups, .fa--help .fa__groups { grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr)); align-items: start; }
}
@media (min-width: 1000px) {
  .fa--split .fa__wrap { grid-template-columns: minmax(0, 4fr) minmax(0, 7fr); align-items: center; gap: clamp(32px, 4vw, 56px); }
  .fa--split.fa--has-media .fa__wrap { grid-template-columns: minmax(0, 4fr) minmax(0, 4fr) minmax(0, 6fr); }
  .fa--split .fa__media { aspect-ratio: 3 / 4; }
  .fa--panel .fa__wrap { grid-template-columns: minmax(0, 1fr) minmax(0, 2fr); align-items: start; gap: clamp(32px, 4vw, 48px); }
  .fa--panel .fa__panel { order: 0; position: sticky; inset-block-start: 96px; }
  .fa--grouped .fa__wrap { grid-template-columns: minmax(0, 1fr) minmax(0, 3fr); align-items: start; gap: 48px; }
  .fa--grouped .fa__nav { position: sticky; inset-block-start: 96px; }
  .fa--grouped .fa__nav ul { flex-direction: column; }
  .fa--grouped .fa__nav a { display: flex; background: transparent; }
  .fa--grouped .fa__nav a:hover { background: ${SHELF}; }
}`;

const TEXT = (id: string, ar: string, en: string) => ({ id, type: "text", label: bi(ar, en), default: bi("", "") });

export function faq(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("الأسئلة الشائعة", "FAQ"),
      settings: [
        choice("layout", ["الترتيب", "Layout"], [
          ["list", "عمود في المنتصف", "Centred column"], ["split", "عنوان بجانب الأسئلة", "Heading beside the questions"],
          ["columns", "عمودان", "Two columns"], ["cards", "بطاقات بإجابات ظاهرة", "Cards, answers shown"], ["numbered", "مرقمة", "Numbered"],
          ["chat", "محادثة", "Chat"], ["panel", "لوحة مساعدة", "Help panel"], ["grouped", "مجموعات بقائمة جانبية", "Groups with a side list"],
          ["help", "مركز المساعدة", "Help centre"], ["topics", "بطاقة لكل موضوع", "A card per topic"],
        ]),
        { id: "open_first", type: "checkbox", label: bi("فتح أول سؤال", "Open the first question"), default: true },
        TEXT("eyebrow", "سطر صغير فوق العنوان", "Small line above the heading"),
        TEXT("heading", "العنوان", "Heading"),
        { id: "line", type: "textarea", label: bi("الوصف", "Description"), default: bi("", "") },
        TEXT("button", "نص الزر", "Button text"),
        { id: "link", type: "url", label: bi("رابط الزر", "Button link"), default: "/contact" },
        TEXT("whatsapp_label", "زر واتساب المتجر (يظهر إن كان للمتجر واتساب)", "Store WhatsApp button (shows if your store has WhatsApp)"),
        TEXT("phone_label", "زر الاتصال بهاتف المتجر", "Store phone button"),
        TEXT("help_heading", "عنوان بطاقة المساعدة", "Help card heading"),
        TEXT("help_line", "سطر بطاقة المساعدة", "Help card line"),
        TEXT("search_label", "نص خانة البحث (مركز المساعدة)", "Search box text (help centre)"),
        { id: "image", type: "image_picker", label: bi("الصورة (عنوان بجانب الأسئلة)", "Image (heading beside the questions)") },
        TEXT("image_alt", "وصف الصورة", "Image description"),
      ],
      blocks: [
        {
          type: "question", name: bi("سؤال", "Question"),
          settings: [
            { id: "question", type: "text", label: bi("السؤال", "Question"), default: bi("", "") },
            { id: "answer", type: "textarea", label: bi("الجواب (كل سطر فقرة)", "Answer (one paragraph per line)"), default: bi("", "") },
          ],
        },
        { type: "group", name: bi("مجموعة", "Group"), settings: [TEXT("title", "اسم المجموعة", "Group name")] },
      ],
      max_blocks: 40,
    },
  };
}
