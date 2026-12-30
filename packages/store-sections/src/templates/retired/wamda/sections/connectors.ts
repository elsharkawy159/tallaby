/**
 * The connector board (Wamda's signature section, `KitSection` shape; spec
 * `docs/superpowers/specs/2026-12-16-demand-led-themes.md` §3.2): a shopper
 * who doesn't know a cable's name still knows the hole in their phone, so the
 * board shows the port faces themselves, big, and each one leads to its
 * products.
 *
 * - A heading (`eyebrow`, `heading`, `line`), then up to five connector
 *   tiles. Each tile is a port face drawn in inline SVG from a select
 *   (`kind_N`: USB-C, Lightning, Micro-USB, USB-A, wireless or a round DC
 *   plug; generic outlines, no brand mark), a short cable line under it
 *   (dashed for wireless: there is no cable), its name (`label_N`) and an
 *   optional short line (`line_N`).
 * - Where a tile goes: the first of the store's categories (`categories`, a
 *   `collection_list`, by default all of them) whose name holds the tile's
 *   name (Liquid `contains`, so "USB-C" finds "USB-C cables" and «لاسلكي»
 *   finds «شواحن لاسلكية»); with none, the store's search for that name. A
 *   tile never points nowhere, and a seller sends one to a category by
 *   naming the category after the connector.
 * - Under the tiles, optional device chips (`device_N`: phone, tablet,
 *   laptop, car, watch or earbuds, each a small drawn icon; `device_N_label`)
 *   under a short heading (`devices_heading`), linked the same way.
 * - `tone`: the graphite band (`ink`, default: the lines in the accent
 *   colour), the soft shelf colour or the page (the lines in the brand
 *   colour).
 *
 * Every part hides on its own: a tile or chip with no name is skipped, the
 * device row hides with no chip, and the section draws nothing with neither
 * a heading nor a tile. Nothing here states a wattage, a speed, a standard
 * or what a connector fits: every word is the seller's (settings). Logical
 * properties only; no `:has()`, no script (CLAUDE.md rule 9).
 * Motion marks (F-148a): the heading (word by word when asked), the lines,
 * each tile in turn and the device row; no scroll effect. No React here.
 */
import type { KitSection } from "../../../kit/compose";
import { choice } from "../../../kit/snippets/hero-parts";
import { bi, tr } from "../../../kit/snippets/i18n";
import { MO, moWords } from "../../../kit/snippets/motion-parts";
import { BASE_CSS } from "../../../kit/styles/base";

export const CONNECTOR_TILES = 5;
export const DEVICE_CHIPS = 4;
export const CONNECTOR_KINDS = ["usb-c", "lightning", "micro-usb", "usb-a", "wireless", "dc"] as const;
export type ConnectorKind = (typeof CONNECTOR_KINDS)[number];
export const DEVICE_KINDS = ["phone", "tablet", "laptop", "car", "watch", "earbuds"] as const;
export type DeviceKind = (typeof DEVICE_KINDS)[number];

const range = (count: number) => Array.from({ length: count }, (_, i) => i + 1);

/** A port face, 96 × 64, in the current colour: the outline a shopper matches against their device. */
const face = (inner: string) =>
  `<svg class="cn__svg" width="96" height="64" viewBox="0 0 96 64" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;

/** Generic port shapes only: no logo, lettering or a maker's own mark. */
const FACES: Record<ConnectorKind, string> = {
  // A rounded oval with a thin tongue in it.
  "usb-c": face(`<rect x="10" y="18" width="76" height="28" rx="14"/><rect x="26" y="28.5" width="44" height="7" rx="3.5"/>`),
  // A slim rounded slot with a row of contacts.
  lightning: face(`<rect x="14" y="24" width="68" height="16" rx="8"/><path d="M30 32h36" stroke-dasharray="3 5"/>`),
  // A small trapezoid with a bar in it.
  "micro-usb": face(`<path d="M12 20h72l-9 24H21z"/><path d="M28 29h40"/>`),
  // A wide rectangle with its tongue on one side.
  "usb-a": face(`<rect x="10" y="14" width="76" height="36" rx="3"/><rect x="18" y="21" width="60" height="11" rx="1.5"/><path d="M30 26.5h4M44 26.5h4M58 26.5h4"/>`),
  // A flat pad with waves over it.
  wireless: face(`<ellipse cx="48" cy="50" rx="30" ry="7"/><path d="M38 36a14 14 0 0 1 20 0"/><path d="M30 28a26 26 0 0 1 36 0"/><path d="M22 20a37 37 0 0 1 52 0"/>`),
  // A round barrel plug with its pin.
  dc: face(`<circle cx="48" cy="32" r="21"/><circle cx="48" cy="32" r="8"/><circle cx="48" cy="32" r="2.5" fill="currentColor"/>`),
};

const icon = (inner: string) =>
  `<svg class="cn__ico" width="24" height="24" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;

const DEVICES: Record<DeviceKind, string> = {
  phone: icon(`<rect x="10" y="4" width="12" height="24" rx="2.5"/><path d="M14.5 24h3"/>`),
  tablet: icon(`<rect x="6" y="5" width="20" height="22" rx="2.5"/><path d="M14.5 23h3"/>`),
  laptop: icon(`<rect x="7" y="8" width="18" height="12" rx="1.5"/><path d="M4 24h24"/>`),
  car: icon(`<path d="M5 21v-5l3.5-6h15l3.5 6v5z"/><path d="M5 16h22"/><circle cx="10.5" cy="21" r="2"/><circle cx="21.5" cy="21" r="2"/>`),
  watch: icon(`<rect x="9" y="10" width="14" height="12" rx="3"/><path d="M12 10V5h8v5M12 22v5h8v-5"/>`),
  earbuds: icon(`<circle cx="11" cy="11" r="4"/><path d="M13 14v11"/><circle cx="21" cy="11" r="4"/><path d="M19 14v11"/>`),
};

/** The drawing for a select's value, as one `if` chain (nothing for an unknown value). */
const drawing = <K extends string>(setting: string, art: Record<K, string>) =>
  `${(Object.keys(art) as K[]).map((kind, i) => `{%- ${i === 0 ? "if" : "elsif"} ${setting} == "${kind}" -%}${art[kind]}`).join("\n")}{%- endif -%}`;

/** `k_url`: the first category whose name holds `label`, else the store's search for it. */
const target = (label: string) => `{%- assign k_url = "" -%}
{%- for c in s.categories -%}{%- if c.title contains ${label} -%}{%- assign k_url = c.url -%}{%- break -%}{%- endif -%}{%- endfor -%}
{%- if k_url == blank -%}{%- assign k_q = ${label} | url_encode -%}{%- assign k_url = routes.search_url | append: "?search=" | append: k_q -%}{%- endif -%}`;

/**
 * The tiles and chips are one loop each over their numbered settings
 * (`s[k_key]`), so every drawing is written once in the file.
 */
const TILES = `{%- for n in (1..${CONNECTOR_TILES}) -%}
{%- assign k_key = "label_" | append: n -%}{%- assign k_label = s[k_key] -%}
{%- if k_label != blank -%}
{%- assign k_kind_key = "kind_" | append: n -%}{%- assign k_kind = s[k_kind_key] -%}
{%- assign k_line_key = "line_" | append: n -%}{%- assign k_line = s[k_line_key] -%}
${target("k_label")}
<li class="cn__item"${MO.item}><a class="cn__tile cn__tile--{{ k_kind }}" href="{{ k_url }}">
<span class="cn__face">${drawing("k_kind", FACES)}</span>
<span class="cn__cord" aria-hidden="true"></span>
<span class="cn__name" data-setting="{{ k_key }}">{{ k_label }}</span>
{%- if k_line != blank -%}<span class="cn__line" data-setting="{{ k_line_key }}">{{ k_line }}</span>{%- endif -%}
</a></li>{%- endif -%}
{%- endfor -%}`;

const CHIPS = `{%- for n in (1..${DEVICE_CHIPS}) -%}
{%- assign k_key = "device_" | append: n | append: "_label" -%}{%- assign k_label = s[k_key] -%}
{%- if k_label != blank -%}
{%- assign k_kind_key = "device_" | append: n -%}{%- assign k_kind = s[k_kind_key] -%}
${target("k_label")}
<li><a class="cn__chip" href="{{ k_url }}">${drawing("k_kind", DEVICES)}<span data-setting="{{ k_key }}">{{ k_label }}</span></a></li>{%- endif -%}
{%- endfor -%}`;

const anyOf = (count: number, setting: (n: number) => string) => range(count).map((n) => `${setting(n)} != blank`).join(" or ");

const MARKUP = `{%- assign s = section.settings -%}
{%- assign has_tiles = false -%}{%- if ${anyOf(CONNECTOR_TILES, (n) => `s.label_${n}`)} -%}{%- assign has_tiles = true -%}{%- endif -%}
{%- assign has_chips = false -%}{%- if ${anyOf(DEVICE_CHIPS, (n) => `s.device_${n}_label`)} -%}{%- assign has_chips = true -%}{%- endif -%}
{%- if s.heading != blank or has_tiles -%}
<section class="cn cn--{{ s.tone }}" dir="{{ shop.dir }}" aria-label="${tr("أطراف التوصيل", "Connectors")}">
<div class="wrap cn__wrap">
{%- if s.eyebrow != blank or s.heading != blank or s.line != blank -%}<div class="cn__head">
{%- if s.eyebrow != blank -%}<p class="cn__eyebrow" data-setting="eyebrow"${MO.text}>{{ s.eyebrow }}</p>{%- endif -%}
{%- if s.heading != blank -%}<h2 class="cn__heading" data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}
{%- if s.line != blank -%}<p class="cn__intro" data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}
</div>{%- endif -%}
{%- if has_tiles -%}<ul class="cn__list">
${TILES}
</ul>{%- endif -%}
{%- if has_chips -%}<nav class="cn__devices" aria-label="{% if s.devices_heading != blank %}{{ s.devices_heading }}{% else %}${tr("حسب الجهاز", "By device")}{% endif %}"${MO.text}>
{%- if s.devices_heading != blank -%}<p class="cn__dev-title" data-setting="devices_heading">{{ s.devices_heading }}</p>{%- endif -%}
<ul class="cn__chips">
${CHIPS}
</ul>
</nav>{%- endif -%}
</div>
</section>
{%- endif -%}`;

const PAPER = "var(--sf-paper, #fff)";

const CSS = `${BASE_CSS}
.cn { --cn-bg: var(--sf-ink); --cn-fg: ${PAPER}; --cn-soft: color-mix(in srgb, ${PAPER} 76%, var(--sf-ink)); --cn-line: color-mix(in srgb, ${PAPER} 20%, transparent); --cn-draw: var(--sf-sun, ${PAPER}); box-sizing: border-box; background: var(--cn-bg); color: var(--cn-fg); }
.cn--shelf, .cn--page { --cn-fg: var(--sf-ink); --cn-soft: var(--sf-muted); --cn-line: var(--sf-line, color-mix(in srgb, var(--sf-ink) 18%, transparent)); --cn-draw: var(--sf-brand); }
.cn--shelf { --cn-bg: var(--sf-shelf, color-mix(in srgb, var(--sf-ink) 6%, ${PAPER})); }
.cn--page { --cn-bg: ${PAPER}; }
.cn *, .cn *::before, .cn *::after { box-sizing: border-box; }
.cn h2 { color: var(--cn-fg); }
.cn a:focus-visible { outline: 3px solid var(--cn-fg); outline-offset: 3px; }
.cn__wrap { display: flex; flex-direction: column; gap: clamp(28px, 4vw, 48px); }
.cn__head { display: flex; flex-direction: column; align-items: flex-start; gap: 10px; max-inline-size: 40rem; }
.cn__eyebrow { color: var(--cn-draw); font-size: 15px; font-weight: 700; }
.cn__heading { font-weight: 800; }
.cn__intro { color: var(--cn-soft); font-size: clamp(15px, 1.15vw, 17px); }
.cn__list { display: flex; gap: 12px; margin: 0; padding: 0 0 4px; list-style: none; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; }
.cn__list::-webkit-scrollbar { display: none; }
.cn__item { flex: 0 0 auto; inline-size: clamp(148px, 42vw, 210px); scroll-snap-align: start; }
.cn__tile { display: flex; flex-direction: column; align-items: center; block-size: 100%; padding-block: clamp(20px, 2.6vw, 32px) clamp(18px, 2vw, 24px); padding-inline: 12px; border: 1px solid var(--cn-line); border-radius: var(--sf-radius); color: inherit; text-align: center; text-decoration: none; transition: border-color 0.2s ease; }
.cn__tile:hover { border-color: var(--cn-draw); }
.cn__face { display: grid; place-items: center; inline-size: 100%; aspect-ratio: 3 / 2; color: var(--cn-draw); transition: transform 0.25s ease; }
.cn__tile:hover .cn__face { transform: translateY(-3px); }
.cn__svg { inline-size: min(100%, 136px); block-size: auto; }
.cn__cord { display: block; inline-size: 0; block-size: clamp(22px, 2.4vw, 32px); border-inline-start: 2px solid color-mix(in srgb, var(--cn-draw) 70%, transparent); }
.cn__tile--wireless .cn__cord { border-inline-start-style: dashed; }
.cn__name { margin-block-start: 12px; font-family: var(--sf-font-heading); font-size: clamp(18px, 1.7vw, 23px); font-weight: 800; line-height: 1.3; overflow-wrap: anywhere; }
.cn__line { margin-block-start: 6px; color: var(--cn-soft); font-size: 14px; line-height: 1.55; }
.cn__devices { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 18px; padding-block-start: clamp(20px, 2.4vw, 28px); border-block-start: 1px solid var(--cn-line); }
.cn__dev-title { font-family: var(--sf-font-heading); font-size: 16px; font-weight: 700; }
.cn__chips { display: flex; flex-wrap: wrap; gap: 8px; margin: 0; padding: 0; list-style: none; }
.cn__chip { display: inline-flex; align-items: center; gap: 8px; min-block-size: 44px; padding-inline: 14px 18px; border: 1px solid var(--cn-line); border-radius: 999px; color: var(--cn-fg); font-size: 15px; font-weight: 600; text-decoration: none; transition: border-color 0.2s ease; }
.cn__chip:hover { border-color: var(--cn-draw); }
.cn__ico { flex: none; color: var(--cn-draw); }
@media (min-width: 700px) {
  .cn__list { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: clamp(12px, 1.6vw, 20px); padding: 0; overflow-x: visible; scroll-snap-type: none; }
  .cn__item { inline-size: auto; }
}
@media (prefers-reduced-motion: reduce) { .cn__tile, .cn__chip, .cn__face { transition: none; } .cn__tile:hover .cn__face { transform: none; } }`;

const TEXT = (id: string, ar: string, en: string, value: [string, string] = ["", ""]) => ({ id, type: "text", label: bi(ar, en), default: bi(...value) });

const KIND_LABELS: Record<ConnectorKind, [string, string]> = {
  "usb-c": ["USB-C", "USB-C"],
  lightning: ["Lightning", "Lightning"],
  "micro-usb": ["Micro-USB", "Micro-USB"],
  "usb-a": ["USB-A", "USB-A"],
  wireless: ["لاسلكي", "Wireless"],
  dc: ["طرف دائري DC", "Round DC plug"],
};
const DEVICE_LABELS: Record<DeviceKind, [string, string]> = {
  phone: ["هاتف", "Phone"],
  tablet: ["جهاز لوحي", "Tablet"],
  laptop: ["حاسوب محمول", "Laptop"],
  car: ["سيارة", "Car"],
  watch: ["ساعة ذكية", "Smartwatch"],
  earbuds: ["سماعات", "Earbuds"],
};

/** The board's default tiles and chips: the five common connectors and four devices, names only. */
const TILE_DEFAULTS: readonly ConnectorKind[] = ["usb-c", "lightning", "micro-usb", "usb-a", "wireless"];
const CHIP_DEFAULTS: readonly DeviceKind[] = ["phone", "tablet", "laptop", "car"];

const kindChoice = (id: string, ar: string, en: string, fallback: ConnectorKind) =>
  choice(id, [ar, en], CONNECTOR_KINDS.map((kind) => [kind, ...KIND_LABELS[kind]] as const), fallback);
const deviceChoice = (id: string, ar: string, en: string, fallback: DeviceKind) =>
  choice(id, [ar, en], DEVICE_KINDS.map((kind) => [kind, ...DEVICE_LABELS[kind]] as const), fallback);

export function connectors(): KitSection {
  return {
    markup: MARKUP,
    css: CSS,
    schema: {
      name: bi("أطراف التوصيل", "Connectors"),
      settings: [
        choice("tone", ["اللون", "Colour"], [["ink", "داكن", "Dark"], ["shelf", "لون هادئ", "Soft"], ["page", "لون الصفحة", "Page"]]),
        TEXT("eyebrow", "سطر صغير فوق العنوان", "Small line above the heading"),
        TEXT("heading", "العنوان", "Heading", ["اختر الطرف المناسب لجهازك", "Find your connector"]),
        { id: "line", type: "textarea", label: bi("سطر تحت العنوان", "Line under the heading"), default: bi("", "") },
        {
          id: "categories", type: "collection_list", limit: 24, default: { source: "all", limit: 24 },
          label: bi("الأقسام: يفتح كل طرف أول قسم يحمل اسمه، وإلا البحث عنه", "Categories: each connector opens the first one named after it, else a search for it"),
        },
        ...TILE_DEFAULTS.flatMap((kind, i) => {
          const n = i + 1;
          return [
            kindChoice(`kind_${n}`, `الطرف ${n}: الشكل`, `Connector ${n}: shape`, kind),
            TEXT(`label_${n}`, `الطرف ${n}: الاسم`, `Connector ${n}: name`, KIND_LABELS[kind]),
            TEXT(`line_${n}`, `الطرف ${n}: سطر قصير`, `Connector ${n}: short line`),
          ];
        }),
        TEXT("devices_heading", "عنوان الأجهزة", "Devices: heading", ["حسب الجهاز", "By device"]),
        ...CHIP_DEFAULTS.flatMap((kind, i) => {
          const n = i + 1;
          return [
            deviceChoice(`device_${n}`, `الجهاز ${n}: الأيقونة`, `Device ${n}: icon`, kind),
            TEXT(`device_${n}_label`, `الجهاز ${n}: الاسم`, `Device ${n}: name`, DEVICE_LABELS[kind]),
          ];
        }),
      ],
    },
  };
}
