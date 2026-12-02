/**
 * Header, footer, contact, search, accordions and other page parts (ROADMAP
 * F-121): rows of the store's social links and payment methods, the store
 * logo, the phone menu, questions, lists and patterns, with what the renderer
 * gives each (`elements/render.tsx`, `elements/store-payments.tsx`,
 * `store-cart-badge.client.tsx`) written as CSS.
 */
import { clampLogoHeight, defaultLogoHeight, logoMaxWidth } from "../../config/logo-size";
import type { ComponentNode } from "../../config/schema";
import { IMAGE_SIZES } from "../../core/types";
import { PATTERN_VARIANTS } from "../../elements/registry";
import { safeHref } from "../../core/links";
import { contactBlocked, contactLink, contactShown } from "./contact";
import { iconSvg } from "./icons";
import { linkAttrs } from "./still";
import { str, textOf, type BaseCss, type Decls, type DrawContext, type Handlers, type Text } from "./types";

const FLEX: Decls = { display: "flex", "min-width": "0" };
const ROW: Decls = { ...FLEX, "flex-direction": "row", "flex-wrap": "wrap" };
const RESET_BUTTON: Decls = { padding: "0", border: "0", background: "none", color: "inherit", cursor: "pointer" };

// ---- Rows the store fills --------------------------------------------------------------------

/** The first icon inside a link, whose size the store's own icons take. */
function firstIcon(node: ComponentNode, depth = 0): ComponentNode | null {
  if (node.type === "icon") return node;
  if (depth > 4) return null;
  for (const child of node.children) {
    const found = firstIcon(child, depth + 1);
    if (found) return found;
  }
  return null;
}

const stencilOf = (node: ComponentNode) => node.children.find((child) => child.type === "linkBlock");

/** A row of the store's social links or payment methods, drawn from the store; false for any other node. */
export const isStoreRow = (node: ComponentNode): boolean => node.props.role === "payments" || (node.props.role === "social" && stencilOf(node) !== undefined);

/** Every social link in the style of the row's first one; nothing for a store without any. */
function socialRow(node: ComponentNode, d: DrawContext): string {
  const stencil = stencilOf(node)!;
  const icon = firstIcon(stencil);
  const { pad } = d;
  const link = d.helper("social-link", { display: "block", "flex-shrink": "0", "border-radius": "999px" });
  const circle = d.classOf(stencil, {
    css: {
      display: "grid", "aspect-ratio": "1 / 1", "min-width": "36px", "flex-shrink": "0", "place-items": "center", "border-radius": "999px",
      "background-color": "color-mix(in oklab, currentColor 8%, transparent)", transition: "translate .2s, background-color .2s",
    },
    hover: { translate: "0 -2px", "background-color": "color-mix(in oklab, currentColor 15%, transparent)" },
  });
  const drawing = icon ? ` class="${d.classOf(icon, { css: { display: "inline-flex" } })}"` : "";
  return [
    `${pad}{% if shop.social.size > 0 %}`,
    `${pad}<div ${d.attrs}>`,
    `${pad}  {% for link in shop.social %}`,
    `${pad}    <a class="${link}" href="{{ link.url }}" target="_blank" rel="noopener" aria-label="{{ link.name }}">`,
    `${pad}      <span class="${circle}"><span${drawing}>{{ link.icon }}</span></span>`,
    `${pad}    </a>`,
    `${pad}  {% endfor %}`,
    `${pad}</div>`,
    `${pad}{% endif %}`,
  ].join("\n");
}

/** The methods the store's checkout offers, as small white cards. */
function paymentsRow(_node: ComponentNode, d: DrawContext): string {
  const { pad } = d;
  const card = d.helper("payment", {
    display: "inline-flex", height: "32px", "flex-shrink": "0", "align-items": "center", gap: "6px", "padding-inline": "8px", overflow: "hidden", "border-radius": "6px",
    background: "#fff", "box-shadow": "0 0 0 1px rgb(0 0 0 / 0.1)", color: "#262626", "font-size": "11px", "font-weight": "600", "line-height": "1", "white-space": "nowrap",
  });
  d.helper("payment", { padding: "0" }, "--logo");
  d.helper("payment", { display: "block", width: "auto", height: "22px" }, " img");
  d.helper("payment", { height: "32px" }, "--logo img");
  d.helper("payment", { width: "16px", height: "16px", color: "#007a55" }, " svg");
  return [
    `${pad}{% if shop.payment_methods.size > 0 %}`,
    `${pad}<div ${d.attrs}>`,
    `${pad}  {% for method in shop.payment_methods %}`,
    `${pad}    <span class="${card}{% if method.is_card %} ${card}--logo{% endif %}" title="{{ method.name }}">`,
    `${pad}      {% if method.image %}<img src="{{ method.image }}" alt="{{ method.name }}" loading="lazy" decoding="async">{% else %}{{ method.icon }}<span>{{ method.name }}</span>{% endif %}`,
    `${pad}    </span>`,
    `${pad}  {% endfor %}`,
    `${pad}</div>`,
    `${pad}{% endif %}`,
  ].join("\n");
}

export const drawStoreRow = (node: ComponentNode, d: DrawContext): string => (node.props.role === "social" ? socialRow(node, d) : paymentsRow(node, d));
export const storeRowBase = (node: ComponentNode): BaseCss => ({ css: node.props.role === "payments" ? { ...ROW, "align-items": "center" } : ROW });

// ---- The phone menu ------------------------------------------------------------------------------

/** A menu link that is only its text: one plain line of the sheet. */
function plainLine(node: ComponentNode): ComponentNode | null {
  const [text, ...more] = node.children;
  const plain = node.type === "linkBlock" && text?.type === "text" && !more.length && safeHref(str(node.props.href));
  return plain && !contactShown(node) && !contactShown(text) && !contactLink(node) ? text : null;
}

/**
 * The burger button and its sheet (the renderer's own, without a host): a
 * `toggle` panel, so the store's runtime opens it, closes it with Esc, a tap
 * beside it or the close button, and keeps it closed on a computer.
 */
function mobileMenu(node: ComponentNode, d: DrawContext): string {
  const { pad } = d;
  const id = "phone-menu";
  const toggle = `data-tl-action="toggle" data-tl-target="${id}"`;
  const button = d.helper("menu-button", { ...RESET_BUTTON, display: "inline-grid", "place-items": "center", width: "44px", height: "44px", "flex-shrink": "0", "border-radius": "999px" });
  d.helper("menu-button", { background: "color-mix(in oklab, currentColor 10%, transparent)" }, ":hover");
  d.helper("menu-button", { outline: "2px solid currentColor", "outline-offset": "2px" }, ":focus-visible");
  d.helper("menu-button", { width: "24px", height: "24px" }, " svg");
  const panel = d.helper("menu-panel", { display: "none", position: "fixed", "z-index": "60", inset: "0" });
  const backdrop = d.helper("menu-backdrop", { ...RESET_BUTTON, position: "absolute", inset: "0", width: "100%", background: "rgb(0 0 0 / 0.45)", cursor: "default", "touch-action": "none" });
  const sheet = d.helper("menu-sheet", {
    position: "absolute", "inset-block": "0", "inset-inline-start": "0", width: "85%", "max-width": "24rem", height: "100dvh", "overflow-y": "auto", padding: "20px",
    background: "var(--sf-paper)", "box-shadow": "0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)", color: "var(--sf-ink)",
  });
  const top = d.helper("menu-top", { display: "flex", "align-items": "center", "justify-content": "space-between", gap: "12px", "padding-bottom": "12px" });
  const title = d.helper("menu-title", { "min-width": "0", overflow: "hidden", "font-size": "1.125rem", "font-weight": "700", "line-height": "calc(1.75 / 1.125)", "text-overflow": "ellipsis", "white-space": "nowrap" });
  const links = d.helper("menu-links", { display: "flex", "flex-direction": "column", color: "var(--sf-ink)", "font-size": "1rem", "font-weight": "500", "line-height": "1.5" });
  d.helper("menu-links", { display: "flex", "min-height": "48px", "align-items": "center", "border-bottom": "1px solid var(--sf-line)" }, " a");
  d.helper("menu-links", { color: "var(--sf-brand)" }, " a:hover");
  const lines = node.children.length > 0 ? node.children.map((child, index) => menuLine(child, index, d)) : [`${pad}        {% for link in menu.links %}\n${pad}          <a href="{{ link.url }}">{{ link.title }}</a>\n${pad}        {% endfor %}`];
  return [
    `${pad}<div ${d.attrs}>`,
    `${pad}  <button class="${button}" ${toggle} aria-label="{{ 'open_menu' | t }}">${iconSvg("menu", d, null)}</button>`,
    `${pad}  <div class="${panel}" id="${id}">`,
    `${pad}    <button class="${backdrop}" ${toggle} aria-label="{{ 'close_menu' | t }}"></button>`,
    `${pad}    <div class="${sheet}">`,
    `${pad}      <div class="${top}">`,
    `${pad}        <p class="${title}">{{ shop.name }}</p>`,
    `${pad}        <button class="${button}" ${toggle} aria-label="{{ 'close_menu' | t }}">${iconSvg("x", d, null)}</button>`,
    `${pad}      </div>`,
    `${pad}      <nav class="${links}" aria-label="{{ 'menu' | t }}">`,
    ...lines,
    `${pad}      </nav>`,
    account(d),
    `${pad}    </div>`,
    `${pad}  </div>`,
    `${pad}</div>`,
  ].join("\n");
}

/** One line of the sheet. It shares its fields with the same link in the header's menu, so the seller changes both at once. */
function menuLine(node: ComponentNode, index: number, d: DrawContext): string {
  const text = plainLine(node);
  if (!text) return d.draw(node, d.depth + 4);
  d.helper("menu-links", { "font-size": "0.875rem", "line-height": "calc(1.25 / 0.875)" }, " > a");
  const label: Text = { ar: `رابط القائمة ${index + 1}`, en: `Menu link ${index + 1}` };
  const caption = d.addFieldOf(text, `menu_${index + 1}`, { type: "text", label }, textOf(text, "text", d.options.defaultLocale));
  const href = d.addFieldOf(node, `menu_${index + 1}_link`, { type: "url", label: { ar: `${label.ar}: الرابط`, en: `${label.en} link` } }, str(node.props.href));
  return `${d.pad}        <a ${linkAttrs(node, href)}>{{ ${caption} }}</a>`;
}

/** The shopper's account at the end of the sheet. */
function account(d: DrawContext): string {
  const box = d.helper("menu-account", { "margin-top": "12px", "border-top": "1px solid var(--sf-line)", "padding-top": "12px" });
  d.helper("menu-account", { display: "block" }, " > *");
  return `${d.pad}      <div class="${box}">{% store_element 'account_button' %}</div>`;
}

// ---- Questions, lists, patterns, the logo -------------------------------------------------------------

/** The renderer's fixed backgrounds (`PATTERN_CLASS`). */
const PATTERNS: Record<(typeof PATTERN_VARIANTS)[number], Decls> = {
  grid: {
    "background-image": "linear-gradient(var(--sf-line) 1px, transparent 1px), linear-gradient(90deg, var(--sf-line) 1px, transparent 1px)",
    "background-size": "44px 44px",
    "mask-image": "radial-gradient(ellipse at center, black 30%, transparent 80%)",
  },
  dots: {
    "background-image": "radial-gradient(var(--sf-line) 1.5px, transparent 1.5px)",
    "background-size": "20px 20px",
    "mask-image": "radial-gradient(ellipse at center, black 35%, transparent 80%)",
  },
  glow: { background: "radial-gradient(60% 50% at 50% 0%, color-mix(in srgb, var(--sf-brand) 18%, transparent), transparent 70%)" },
};

function logoBase(node: ComponentNode): BaseCss {
  const part = node.props.size === "lg" ? "footer" : "header";
  const [own, ownPhone] = [clampLogoHeight(node.props.height, "desktop"), clampLogoHeight(node.props.heightMobile, "mobile")];
  const [height, phone] = [own ?? defaultLogoHeight(part, "desktop"), ownPhone ?? defaultLogoHeight(part, "mobile")];
  const sized = own !== null || ownPhone !== null;
  return {
    css: { display: "block", width: "auto", height: `${height}px`, "max-width": `${sized ? logoMaxWidth(height) : 160}px`, "flex-shrink": "0", "object-fit": "contain" },
    phone: { ...(phone !== height && { height: `${phone}px` }), ...(sized && { "max-width": `min(${logoMaxWidth(phone)}px, 50vw)` }) },
  };
}

/** A store element with nothing to fill in, in the node's own box. */
const element = (type: string): Handlers[string] => ({ base: { css: { display: "flex" } }, draw: (_node, d) => `${d.pad}{% store_element '${type}', class: '${d.name}' %}` });

export const PARTS: Handlers = {
  languageSwitcher: element("language_switch"),
  themeToggle: element("theme_switch"),
  accountLink: element("account_button"),
  appInstall: element("app_button"),
  accordion: { base: { css: { display: "flex", "flex-direction": "column" } }, draw: (_node, d) => d.box("div") },
  accordionItem: {
    base: { css: { "padding-block": "16px", "border-bottom": "1px solid var(--sf-line)" } },
    draw: (node, d) => {
      const { pad } = d;
      const question = d.helper("question", {
        display: "flex", "align-items": "center", "justify-content": "space-between", gap: "16px", "font-weight": "600", "text-align": "start", cursor: "pointer", "list-style": "none",
      });
      d.helper("question", { display: "none" }, "::-webkit-details-marker");
      const answer = d.helper("answer", { "margin-top": "12px" });
      const chevron = d.helper("chevron", { width: "16px", height: "16px", "flex-shrink": "0", transition: "rotate .15s" });
      d.helper("chevron", { rotate: "180deg" }, "details[open] &");
      const { id, label } = d.fieldBase();
      const title = d.addField(id, { type: "text", label }, textOf(node, "title", d.options.defaultLocale));
      return [
        `${pad}<details ${d.attrs}${node.props.open === true ? " open" : ""}>`,
        `${pad}  <summary class="${question}">{{ ${title} }}${iconSvg("chevron-down", d, chevron)}</summary>`,
        `${pad}  <div class="${answer}">\n${d.kids(d.depth + 2)}\n${pad}  </div>`,
        `${pad}</details>`,
      ].join("\n");
    },
  },
  list: {
    base: (node) => ({ css: { "padding-inline-start": "20px", "list-style-type": node.props.ordered === true ? "decimal" : "disc" } }),
    // Space between the items, as the renderer's `space-y`: under each one but the last.
    blocker: (node) => (node.children.some((child) => child.type !== "listItem") ? "element" : null),
    draw: (node, d) => {
      const tag = node.props.ordered === true ? "ol" : "ul";
      const items = node.children.map((child, index) => {
        const { id, label } = d.fieldBase();
        const name = d.classOf(child, { css: index < node.children.length - 1 ? { "margin-block-end": "6px" } : {} });
        return `${d.pad}  <li class="${name}">{{ ${d.addFieldOf(child, id, { type: "text", label }, textOf(child, "text", d.options.defaultLocale))} }}</li>`;
      });
      return `${d.pad}<${tag} ${d.attrs}>\n${items.join("\n")}\n${d.pad}</${tag}>`;
    },
  },
  // Drawn by its list.
  listItem: { base: { css: {} }, blocker: (node) => (contactBlocked(node) ? "storeData" : null), draw: () => "" },
  pattern: {
    base: (node) => ({
      css: { position: "absolute", "z-index": "-10", inset: "0", "pointer-events": "none", ...PATTERNS[PATTERN_VARIANTS.find((variant) => variant === node.props.variant) ?? "grid"] },
    }),
    draw: (_node, d) => `${d.pad}<div ${d.attrs} aria-hidden="true"></div>`,
  },
  storeLogo: {
    base: logoBase,
    draw: (_node, d) => `${d.pad}{% if shop.logo %}\n${d.pad}  <img ${d.attrs} src="{{ shop.logo | image_url }}" sizes="${IMAGE_SIZES.logo}" alt="{{ shop.name }}" decoding="async">\n${d.pad}{% endif %}`,
  },
  mobileMenu: { base: { css: { display: "none", "flex-shrink": "0" }, phone: { display: "flex" } }, draw: mobileMenu },
};
