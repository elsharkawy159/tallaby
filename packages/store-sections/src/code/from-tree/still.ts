/**
 * Elements that never move or read store data: boxes, texts, photos, icons,
 * links and buttons. `BASE` is `elements/render.tsx`'s utility classes
 * written as CSS; change both together (a snapshot in `from-tree.test.tsx`
 * fails when the renderer's classes change).
 */
import type { ComponentNode } from "../../config/schema";
import { isExternalHref, safeHref } from "../../core/links";
import { resolvePhotoSlot } from "../../designs/photo-slots";
import { ICON_SHAPES } from "../import/icons.generated";
import { str, suffix, textOf, type BaseCss, type Decls, type DrawContext, type Handlers, type NodeHandler } from "./types";

const FLEX: Decls = { display: "flex", "min-width": "0" };

/** What `renderNode` always gives each element type, as CSS. `phone` is below 768px. */
const BASE: Record<string, { css: Decls; phone?: Decls; hover?: Decls }> = {
  section: { css: { position: "relative", isolation: "isolate", "overflow-x": "clip" } },
  container: { css: { width: "100%", "max-width": "var(--sf-max-width, 1280px)", "margin-inline": "auto", "padding-inline": "clamp(16px, 4vw, 48px)" } },
  div: { css: { "min-width": "0" } },
  card: { css: { "min-width": "0" } },
  vFlex: { css: { ...FLEX, "flex-direction": "column" } },
  hFlex: { css: { ...FLEX, "flex-direction": "row", "flex-wrap": "wrap" } },
  grid: { css: { display: "grid", "min-width": "0" } },
  h1: { css: { "font-size": "3rem", "font-weight": "800", "line-height": "1.25", "text-wrap": "balance" }, phone: { "font-size": "2.25rem" } },
  h2: { css: { "font-size": "1.875rem", "font-weight": "700", "line-height": "1.25", "text-wrap": "balance" }, phone: { "font-size": "1.5rem" } },
  h3: { css: { "font-size": "1.25rem", "font-weight": "600", "line-height": "1.375", "text-wrap": "balance" } },
  h4: { css: { "font-size": "1.125rem", "font-weight": "600", "line-height": "1.375", "text-wrap": "balance" } },
  paragraph: { css: { color: "var(--sf-muted)", "line-height": "1.625", "text-wrap": "pretty", "white-space": "pre-line" } },
  text: { css: { "font-size": "0.875rem", "line-height": "calc(1.25 / 0.875)" } },
  blockQuote: { css: { "border-inline-start": "4px solid var(--sf-brand)", "padding-inline-start": "1rem", "font-size": "1.125rem", "font-style": "italic", "line-height": "1.625" } },
  badge: {
    css: {
      display: "inline-flex", "align-items": "center", width: "fit-content", "padding-top": "4px", "padding-bottom": "4px", "padding-inline": "12px",
      "border-radius": "999px", background: "var(--sf-shelf)", "font-size": "0.75rem", "font-weight": "600", "line-height": "calc(1 / 0.75)",
    },
  },
  image: { css: { display: "block", width: "100%" } },
  icon: { css: { display: "inline-flex", "align-items": "center", "justify-content": "center", "flex-shrink": "0", "vertical-align": "middle", "line-height": "1" } },
  divider: { css: { "border-color": "var(--sf-line)" } },
  spacer: { css: {} },
  linkBlock: { css: { display: "block" } },
  textLink: { css: {} },
  button: {
    css: {
      display: "inline-flex", "align-items": "center", "justify-content": "center", height: "3rem", "padding-inline": "1.75rem",
      "border-radius": "var(--sf-radius, 12px)", "font-size": "0.875rem", "font-weight": "600", "line-height": "calc(1.25 / 0.875)",
      transition: "background-color .2s, border-color .2s, color .2s, translate .2s",
    },
    hover: { translate: "0 -2px" },
  },
};

const BUTTON_VARIANT: Record<string, { css: Decls; hover: Decls }> = {
  solid: { css: { background: "var(--sf-brand)", color: "var(--sf-brand-ink, #fff)" }, hover: { background: "color-mix(in srgb, var(--sf-brand) 86%, #000)" } },
  outline: { css: { border: "1px solid var(--sf-line)", background: "var(--sf-paper)", color: "var(--sf-ink)" }, hover: { "border-color": "var(--sf-ink)" } },
  light: { css: { background: "#fff", color: "#171717" }, hover: { background: "#f5f5f5" } },
};

/** `href` with its Liquid path; a link to another site opens in a new tab, as the renderer does. */
export const linkAttrs = (node: ComponentNode, href: string) => `href="{{ ${href} }}"${isExternalHref(str(node.props.href)) ? ` target="_blank" rel="noopener"` : ""}`;

const ownBase = (type: string) => BASE[type]!;
const box: NodeHandler["draw"] = (_node, d) => d.box("div");
const onlyIcon = (node: ComponentNode) => node.children.length === 1 && node.children[0]!.type === "icon";
/** A box or link holding one icon: the icon sits in its centre. */
const iconBox = (type: string) => (node: ComponentNode): BaseCss => (onlyIcon(node) ? { css: { ...ownBase(type).css, display: "grid", "place-items": "center" } } : ownBase(type));

/** The node's `text` as a field, printed. */
export function textField(node: ComponentNode, d: DrawContext, type: "text" | "textarea"): string {
  const { id, label } = d.fieldBase();
  return `{{ ${d.addField(id, { type, label }, textOf(node, "text", d.options.defaultLocale))} }}`;
}

const textTag = (tag: string, type: "text" | "textarea"): NodeHandler["draw"] => (node, d) => `${d.pad}<${tag} ${d.attrs}>${textField(node, d, type)}</${tag}>`;
const headingTag = (node: ComponentNode) => (["h1", "h2", "h3", "h4"] as const).find((level) => level === node.props.level) ?? "h2";

export const STILL: Handlers = {
  section: { base: ownBase("section"), draw: box },
  container: { base: ownBase("container"), draw: box },
  card: { base: ownBase("card"), draw: box },
  vFlex: { base: ownBase("vFlex"), draw: box },
  hFlex: { base: ownBase("hFlex"), draw: box },
  grid: { base: ownBase("grid"), draw: box },
  div: { base: iconBox("div"), draw: box },
  heading: { base: (node) => ownBase(headingTag(node)), draw: (node, d) => textTag(headingTag(node), "text")(node, d) },
  paragraph: { base: ownBase("paragraph"), draw: textTag("p", "textarea") },
  text: { base: ownBase("text"), draw: textTag("p", "text") },
  badge: { base: ownBase("badge"), draw: textTag("span", "text") },
  blockQuote: { base: ownBase("blockQuote"), draw: textTag("blockquote", "textarea") },
  divider: { base: ownBase("divider"), draw: (_node, d) => `${d.pad}<hr ${d.attrs}>` },
  spacer: { base: ownBase("spacer"), draw: (_node, d) => `${d.pad}<div ${d.attrs} aria-hidden="true"></div>` },
  icon: {
    base: ownBase("icon"),
    blocker: (node) => (ICON_SHAPES[iconShape(str(node.props.name))] ? null : "element"),
    draw: (node, d) => `${d.pad}<span ${d.attrs}>${iconSvg(str(node.props.name), d)}</span>`,
  },
  image: {
    base: ownBase("image"),
    draw: (node, d) => {
      const { pad } = d;
      const { id, label } = d.fieldBase();
      const image = d.addField(id, { type: "image_picker", label }, resolvePhotoSlot(str(node.props.src), undefined));
      const alt = d.addField(`${id}_alt`, { type: "text", label: suffix(label, "الوصف", "description") }, textOf(node, "alt", d.options.defaultLocale));
      return `${pad}{% if ${image} %}\n${pad}  <img ${d.attrs} src="{{ ${image} | image_url }}" alt="{{ ${alt} }}" loading="${d.first ? "eager" : "lazy"}" decoding="async">\n${pad}{% endif %}`;
    },
  },
  button: {
    base: (node) => {
      const own = ownBase("button");
      const variant = BUTTON_VARIANT[str(node.props.variant)] ?? BUTTON_VARIANT.solid!;
      return { css: { ...own.css, ...variant.css }, hover: { ...own.hover, ...variant.hover } };
    },
    draw: (node, d) => {
      // The renderer draws nothing for a button with no text or no valid link.
      if (!str(node.props.label) || !safeHref(str(node.props.href))) return "";
      const holder = d.helper("button-box", { display: "flex" });
      const { id, label } = d.fieldBase();
      const caption = d.addField(`${id}_label`, { type: "text", label: suffix(label, "النص", "text") }, textOf(node, "label", d.options.defaultLocale));
      const href = d.addField(`${id}_link`, { type: "url", label: suffix(label, "الرابط", "link") }, str(node.props.href));
      return `${d.pad}<div class="${holder}"${d.motion}>\n${d.pad}  <a class="${d.name}" ${linkAttrs(node, href)}>{{ ${caption} }}</a>\n${d.pad}</div>`;
    },
  },
  linkBlock: {
    base: iconBox("linkBlock"),
    draw: (node, d) => {
      const { pad } = d;
      const holder = d.helper("link", { display: "block", "min-width": "0" });
      const inside = `${pad}  <span ${d.attrs}>\n${d.kids(d.depth + 2)}\n${pad}  </span>`;
      if (!safeHref(str(node.props.href))) return `${pad}<span class="${holder}">\n${inside}\n${pad}</span>`;
      const { id, label } = d.fieldBase();
      const href = d.addField(`${id}_link`, { type: "url", label: node.props.role ? suffix(label, "الرابط", "link") : label }, str(node.props.href));
      const aria = onlyIcon(node) && str(node.props.label) ? ` aria-label="{{ ${d.addField(`${id}_label`, { type: "text", label: suffix(label, "الاسم", "name") }, textOf(node, "label", d.options.defaultLocale))} }}"` : "";
      return `${pad}<a class="${holder}" ${linkAttrs(node, href)}${aria}>\n${inside}\n${pad}</a>`;
    },
  },
  textLink: {
    base: ownBase("textLink"),
    draw: (node, d) => {
      const holder = d.helper("text-link", { color: "var(--sf-brand)", "font-weight": "500", "text-decoration-line": "underline", "text-underline-offset": "4px" });
      const { id, label } = d.fieldBase();
      const caption = d.addField(`${id}_label`, { type: "text", label: suffix(label, "النص", "text") }, textOf(node, "text", d.options.defaultLocale));
      if (!safeHref(str(node.props.href))) return `${d.pad}<span class="${holder}"><span ${d.attrs}>{{ ${caption} }}</span></span>`;
      const href = d.addField(`${id}_link`, { type: "url", label: suffix(label, "الرابط", "link") }, str(node.props.href));
      return `${d.pad}<a class="${holder}" ${linkAttrs(node, href)}><span ${d.attrs}>{{ ${caption} }}</span></a>`;
    },
  },
};

/** The renderer's icon names that lucide spells differently. */
const ICON_NAMES: Record<string, string> = {
  shield: "shield-check", arrow: "arrow-left", chat: "message-circle", rotate: "rotate-ccw",
};

/** The renderer draws a star for an icon it doesn't know. */
export const iconShape = (name: string) => ICON_NAMES[name] ?? (name || "star");

/** An icon of the renderer as inline SVG, sized by its text. */
export function iconSvg(name: string, d: Pick<DrawContext, "helper">): string {
  const shapes = ICON_SHAPES[iconShape(name)]!;
  const classes = [d.helper("svg", { width: "1em", height: "1em" })];
  // The arrow points forward: left in Arabic, right in English.
  if (name === "arrow") classes.push(d.helper("svg--arrow", { scale: "-1 1" }, ":dir(ltr)"));
  // Rating stars are filled, like the renderer's.
  return `<svg class="${classes.join(" ")}" viewBox="0 0 24 24" fill="${name === "star" ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shapes.replace(/><\/(?:path|circle|rect|line|polyline|polygon|ellipse)>/g, "/>")}</svg>`;
}
