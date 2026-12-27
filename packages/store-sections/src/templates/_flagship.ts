/**
 * What the flagship themes share (ROADMAP F-179): only plumbing. Never a
 * layout: each flagship theme draws its own hero, category, product and
 * signature sections (`<key>/sections.ts`), which is what keeps two of them
 * from looking alike. Rules: `.claude/skills/store-templates/references/flagship-themes.md`.
 *
 * Every product or category part is a list setting, so "Use template" keeps
 * it with the store's own records (`templateEssentials`). No React here.
 */
import type { Localized } from "../core/types";
import { L } from "../designs/_kit";
import { textSetting } from "./_digital";
import type { LiquidPage } from "./_liquid";
import { editionPhoto } from "./editions/media";
import type { LookDefaults } from "./editions/types";
import { aboutBinds, contactBinds, faqBinds, footerBinds, headerBinds, newsletterBinds, type Bind } from "./kit/bind";
import { kitSections, type KitSection } from "./kit/compose";
import { aboutPage } from "./kit/sections/about-page";
import { contactPage } from "./kit/sections/contact-page";
import { faqPage } from "./kit/sections/faq-page";
import { bi } from "./kit/snippets/i18n";
import { themeLib } from "./kit/theme";
import { demoStore, type DemoProductRow } from "./library-template";

export { ownCopy, textSetting as T } from "./_digital";
export { bi, tr } from "./kit/snippets/i18n";
export { MO, moWords } from "./kit/snippets/motion-parts";
export { BASE_CSS } from "./kit/styles/base";
export { edge } from "./kit/snippets/edges";
export { choice } from "./kit/snippets/hero-parts";

/** The page's side space. */
export const PAD = "clamp(18px, 4vw, 64px)";
/** A full-bleed band's inline padding that lines its content up with the container. */
export const GUTTER = `max(${PAD}, calc((100% - var(--sf-max-width)) / 2 + ${PAD}))`;
/** A colour mixed into a base (transparent by default). */
export const mix = (color: string, percent: number, base = "transparent") => `color-mix(in srgb, ${color} ${percent}%, ${base})`;

/**
 * A header's markup whose brand link carries `hb__brand--mark` only while the
 * store has no logo of its own. A theme's drawn emblem goes on that class
 * (`.hb .hb__brand--mark::before`): on `.hb__brand` it would stay beside the
 * store's logo, and `:has()` cannot hide it (the scoper drops it).
 */
export const markedBrand = (markup: string): string => markup.replace('class="hb__brand', 'class="hb__brand{% unless shop.logo %} hb__brand--mark{% endunless %}');

// ── Schema ──────────────────────────────────────────────────────────────────

export const photoSetting = (id: string, ar: string, en: string) => ({ id, type: "image_picker", label: bi(ar, en) });
export const linkSetting = (id = "link", value = "/products") => ({ id, type: "url", label: bi("الرابط", "Link"), default: value });

/** A product list: `newest` (default), `best-sellers`, `featured`, or the store's Nth category (`category: n`). */
export const productsSetting = (limit: number, o: { id?: string; source?: string; offset?: number; category?: number; label?: [string, string] } = {}) => ({
  id: o.id ?? "items",
  type: "product_list",
  label: bi(...(o.label ?? (["المنتجات", "Products"] as [string, string]))),
  limit: Math.max(limit, 12),
  default: { source: o.category ? "category" : (o.source ?? "newest"), limit, ...(o.offset && { offset: o.offset }), ...(o.category && { category_index: o.category }) },
});
export const categoriesSetting = (limit: number) => ({ id: "categories", type: "collection_list", label: bi("الأقسام", "Categories"), limit: 12, default: { source: "all", limit } });

/** The words of the buy action: every section that draws `buy()` takes them. */
export const BUY_SETTINGS = [
  textSetting("add", "نص الإضافة للسلة", "Add-to-cart text", ["أضف إلى السلة", "Add to cart"]),
  textSetting("choose", "نص زر الخيارات", "Options button text", ["اختر", "Choose"]),
  textSetting("sold", "نص نفاد الكمية", "Out-of-stock text", ["نفدت الكمية", "Sold out"]),
];

// ── Markup of one product: `p` in a loop, `s` the section's settings ────────

/** The add-to-cart (or choose-options) action. `icon` goes before the words; `bare` shows the icon alone, the words for screen readers. */
export const buy = (cls: string, o: { icon?: string; bare?: boolean } = {}): string => {
  const link = (word: "add" | "choose") =>
    `<a class="${cls}" href="{{ p.url }}" data-tl-action="add-to-cart" data-tl-product="{{ p.id }}"${o.bare ? ` aria-label="{{ s.${word} }}: {{ p.title }}">${o.icon ?? PLUS}` : ` data-setting="${word}">${o.icon ?? ""}<span>{{ s.${word} }}</span>`}</a>`;
  return `{%- if p.available == false -%}<span class="${cls} is-sold">{{ s.sold }}</span>{%- elsif p.has_options -%}${link("choose")}{%- else -%}${link("add")}{%- endif -%}`;
};

/** The price, and the product's own old price when it is on sale. */
export const price = (cls: string): string => `<span class="${cls}"><bdi>{{ p.price | money }}</bdi>{%- if p.on_sale -%} <s><bdi>{{ p.compare_at_price | money }}</bdi></s>{%- endif -%}</span>`;

/** The product's photo. `sizes` is how wide it shows (the storefront's `srcset` reads it). */
export const photo = (sizes: string, o: { eager?: boolean } = {}): string =>
  `{%- if p.featured_image -%}<img src="{{ p.featured_image | image_url }}" alt="{{ p.featured_image.alt }}" loading="${o.eager ? "eager" : "lazy"}" decoding="async" sizes="${sizes}">{%- endif -%}`;

/** One of the section's own pictures (`image_picker`), hidden when empty. `alt` is the id of its description setting. */
export const picture = (id: string, cls: string, sizes: string, o: { eager?: boolean; alt?: string; attrs?: string } = {}): string =>
  `{%- if s.${id} -%}<img class="${cls}" src="{{ s.${id} | image_url }}" alt="${o.alt ? `{{ s.${o.alt} }}` : ""}" loading="${o.eager ? "eager" : "lazy"}" decoding="async" sizes="${sizes}"${o.attrs ?? ""}>{%- endif -%}`;

const icon = (inner: string, cls = "") =>
  `<svg${cls && ` class="${cls}"`} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
export const PLUS = icon(`<path d="M12 5v14"/><path d="M5 12h14"/>`);
export const BASKET = icon(`<path d="M4 10h16l-1.6 9.2a1 1 0 0 1-1 .8H6.6a1 1 0 0 1-1-.8L4 10Z"/><path d="M8 10l3-6"/><path d="M16 10l-3-6"/>`);
/** Points to the reading direction's end; needs `ARROW_CSS`. */
export const ARROW = icon(`<path d="M5 12h14"/><path d="M13 6l6 6-6 6"/>`, "arrow");
export const ARROW_CSS = `.arrow { flex: none; }
[dir="rtl"] .arrow { transform: scaleX(-1); }`;

/**
 * White packshots on a coloured stage: the white paper disappears into the
 * colour, so a seller's own white-background photos look cut out. For light
 * stages only; the stage needs its own background and `isolation: isolate`.
 */
export const CUTOUT = "mix-blend-mode: multiply;";

/** A sideways row that snaps and hides its bar; size its items so the next one peeks. */
export const RAIL = "display: flex; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; overscroll-behavior-x: contain;";

/** Endless sideways text: `.x` holds `.x__run`, which holds the same row twice (the second `aria-hidden`). */
export const marqueeCss = (cls: string, seconds = 32): string => `
.${cls} { overflow: hidden; }
.${cls}__run { display: flex; inline-size: max-content; animation: ${cls}-run ${seconds}s linear infinite; }
.${cls}:hover .${cls}__run { animation-play-state: paused; }
[dir="rtl"] .${cls}__run { animation-name: ${cls}-run-rtl; }
@keyframes ${cls}-run { to { transform: translateX(-50%); } }
@keyframes ${cls}-run-rtl { to { transform: translateX(50%); } }
@media (prefers-reduced-motion: reduce) { .${cls}__run { animation: none; } }`;

// ── Theme parts ─────────────────────────────────────────────────────────────

/**
 * A kit content page under a flagship theme: its title stands very large on a
 * band of the accent colour, edge to edge, and its words and photo grow with
 * it, so About, Contact and FAQ belong to the same shop as the home. CSS only:
 * the page keeps its markup and settings.
 */
const bandPage = (page: KitSection, pre: string, extra = ""): KitSection => ({
  ...page,
  css: `${page.css}
.${pre} { overflow: hidden; }
.${pre}__inner { padding-block-start: 0; }
.${pre}__head { padding-block: clamp(34px, 5vw, 84px); border: 0; background: var(--sf-sun); color: var(--sf-ink); box-shadow: 0 0 0 100vmax var(--sf-sun); clip-path: inset(0 -100vmax); }
.${pre}__title { font-size: clamp(46px, 7.6vw, 122px); line-height: 1.16; }
.${pre}__line { color: inherit; font-size: clamp(18px, 1.6vw, 24px); font-weight: 600; }
@media (min-width: 900px) { .ct__title { inline-size: max-content; max-inline-size: calc(100vw - ${PAD} * 2); } .fq__inner { grid-template-columns: minmax(0, 1fr); } .fq__head { position: static; } .fq__list { inline-size: 100%; max-inline-size: 1000px; } .ab__story:not(.ab__story--noimg):not(.ab__story--notext) { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); } }
.ab__text { font-size: clamp(18px, 1.5vw, 23px); }
.ab__text p:first-child { font-size: clamp(25px, 2.7vw, 44px); line-height: 1.45; }${extra && `
.${pre} { ${extra} }`}`,
});

/**
 * The library's contact form without its promises to read and answer every
 * message: a neutral line, and the three points hidden. The line names no
 * trade, so it goes in through the tree and no theme has to list it as `neutral`.
 */
const contactForm = (lib: ReturnType<typeof themeLib>) => {
  const hidden = { style: { hidden: true }, tablet: { hidden: true }, mobile: { hidden: true } };
  const patch = { form: "contact", nodes: { "النقاط": hidden } };
  const text = {
    "املأ البيانات وسنتواصل معك في أقرب وقت.": L("اكتب رسالتك هنا", "Write your message here"),
    // Hidden, and neutral if a seller shows them.
    "نقرأ كل رسالة تصلنا": L("سؤال عن منتج", "A question about a product"),
    "نرد في أقرب وقت ممكن": L("سؤال عن طلب", "A question about an order"),
    "نستخدم بياناتك للرد عليك فقط": L("أي موضوع آخر", "Anything else"),
  };
  const { tree } = lib("contact-form", { ...patch, text });
  return { ...lib("contact-form", patch), tree };
};

/** The section placer, the library binder and the three content pages every store needs. `pageStyle`: declarations of the theme's own for those pages. */
export function flagshipParts(key: string, radius: number, pageStyle?: string) {
  const section = kitSections(key);
  const lib = themeLib(key, radius);
  const pages: readonly LiquidPage[] = [
    { slug: "about", name: L("من نحن", "About us"), sections: [section("about", bandPage(aboutPage(), "ab", pageStyle))] },
    { slug: "contact", name: L("تواصل معنا", "Contact"), sections: [section("contact", bandPage(contactPage(), "ct", pageStyle)), contactForm(lib)] },
    { slug: "faq", name: L("الأسئلة الشائعة", "FAQ"), sections: [section("faq", bandPage(faqPage(), "fq", pageStyle))] },
  ];
  return { section, lib, pages };
}

/** The binds every flagship theme has: the header line, newsletter, footer and the three content pages. */
export const PAGE_BINDS: Bind = { ...headerBinds(), ...newsletterBinds(), ...footerBinds(), ...aboutBinds(), ...contactBinds(), ...faqBinds() };

/** Questions whose answers are true for every store: they say where to look and promise nothing. A theme puts its trade's own first. */
export const ORDER_QUESTIONS = [
  { question: L("كيف أطلب؟", "How do I order?"), answer: L("أضف ما تريده إلى السلة، ثم أكمل بياناتك في صفحة الطلب.", "Add what you want to the cart, then fill in your details at checkout.") },
  { question: L("كم تكلفة التوصيل؟", "How much is delivery?"), answer: L("تظهر تكلفة التوصيل إلى عنوانك قبل تأكيد الطلب.", "The delivery cost to your address shows before you confirm the order.") },
  { question: L("كيف أدفع؟", "How do I pay?"), answer: L("تجد وسائل الدفع المتاحة في صفحة الطلب.", "The available payment methods are shown at checkout.") },
] satisfies NonNullable<LookDefaults["faq"]>["items"];

/** One demo product: slug (also its photo), category, both names, price, both descriptions, and what is special about it. */
export type FlagshipItem = [
  slug: string, category: string, ar: string, en: string, price: number, detailAr: string, detailEn: string,
  more?: { was?: number; sold?: number; featured?: boolean },
];

/** A demo store with no ratings (no invented figures). A category's photo is its 4th value, by slug. */
export function flagshipDemo(o: {
  key: string;
  name: Localized;
  description: Localized;
  categories: readonly [id: string, ar: string, en: string, photo: string][];
  items: readonly FlagshipItem[];
}) {
  const demo = demoStore({
    name: o.name,
    description: o.description,
    categories: o.categories.map(([id, ar, en, slug]) => [id, ar, en, editionPhoto(o.key, slug)]),
    products: o.items.map(
      ([slug, category, ar, en, amount, detailAr, detailEn, more = {}]): DemoProductRow => [
        slug, category, ar, en, editionPhoto(o.key, slug), amount,
        { description: L(detailAr, detailEn), isFeatured: more.featured ?? false, ...(more.was && { compareAtPrice: more.was }), ...(more.sold && { sold90: more.sold }) },
      ],
    ),
  });
  return { ...demo, products: demo.products.map((product) => ({ ...product, rating: null })) };
}
