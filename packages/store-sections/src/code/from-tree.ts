/**
 * Drag & Drop section → code section (ROADMAP F-121, "Convert to code"). Writes
 * the section's element tree as one readable Liquid file that looks the same:
 * semantic HTML with named classes, a stylesheet and a field for every text,
 * link and image, holding the section's own values in both languages.
 *
 * - The look comes from two places, as in `elements/render.tsx`: what each
 *   element type always has (`BASE`, that file's utility classes written as
 *   CSS) and the node's own styles (`collectPageCss`, not a copy of it).
 *   `from-tree.test.ts` compares both outputs; change `BASE` with the renderer.
 * - Exact or refused: an element type, or a role the host draws, that static
 *   HTML can't do the same (carousel, video, countdown, search, product
 *   lists…) gives `unsupported` with its names. Nothing is silently lost.
 * - Section-level settings (colours, width, padding, animation) stay on the
 *   section itself, so `style` is not read here.
 *
 * - Not kept, and said in the dialog: word-by-word text reveals (the text fades
 *   up whole), the section's scroll effect and motion v2's hover details.
 *
 * Pure: no I/O, no AI, safe in the browser.
 */
import type { ComponentNode, SectionInstance } from "../config/schema";
import { isExternalHref, safeHref } from "../core/links";
import type { RenderContext } from "../core/types";
import { resolvePhotoSlot } from "../designs/photo-slots";
import { revealAttrs } from "../elements/render";
import { contactHref, contactText } from "../elements/store-contact";
import { collectPageCss } from "../elements/style";
import type { CodeNodeProps } from "./code-node";
import { ICON_SHAPES } from "./import/icons.generated";
import { LIQUID_API_VERSION } from "./liquid-objects";
import { MAX_SECTION_SETTINGS, parseSectionSchema } from "./section-schema";

export type ConvertBlocker = "carousel" | "video" | "countdown" | "search" | "products" | "storeData" | "motion" | "form" | "element" | "tooBig";
export type TreeToCodeResult = { ok: true; props: CodeNodeProps } | { ok: false; blockers: ConvertBlocker[] };

type Locale = "ar" | "en";
type Text = { ar: string; en: string };
type Decls = Record<string, string>;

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

/** Why an element can't be written as static HTML; any other unknown type is `element`. */
const BLOCKED_TYPES: Record<string, ConvertBlocker> = {
  carousel: "carousel", slide: "carousel", video: "video", videoPlaylist: "video", videoItem: "video", countdown: "countdown",
  productList: "products", categoryList: "products", postList: "products", addToCart: "products", wishlistButton: "products", hotspot: "products",
  marquee: "motion", beforeAfter: "motion", storeForm: "form",
};

/** Field names of the content roles the library designs use. */
const ROLE_LABELS: Record<string, Text> = {
  title: { ar: "العنوان", en: "Title" },
  subtitle: { ar: "النص", en: "Text" },
  eyebrow: { ar: "السطر الصغير", en: "Small line" },
  cta: { ar: "الزر", en: "Button" },
  cta2: { ar: "الزر الثاني", en: "Second button" },
  cta3: { ar: "الزر الثالث", en: "Third button" },
  image: { ar: "الصورة", en: "Image" },
};
const TYPE_LABELS: Record<string, Text> = {
  heading: { ar: "عنوان", en: "Heading" },
  image: { ar: "صورة", en: "Image" },
  button: { ar: "زر", en: "Button" },
  badge: { ar: "شارة", en: "Badge" },
  linkBlock: { ar: "رابط", en: "Link" },
  textLink: { ar: "رابط", en: "Link" },
};
const TEXT_LABEL: Text = { ar: "نص", en: "Text" };

const str = (value: unknown) => (typeof value === "string" ? value : "");
const slug = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 24).replace(/-+$/, "");

/** A localized prop: the node's own value is the store's default language, the other sits in `translations`. */
function textOf(node: ComponentNode, prop: string, defaultLocale: Locale): Text {
  const own = str(node.props[prop]);
  const other: Locale = defaultLocale === "ar" ? "en" : "ar";
  const translated = str((node.props.translations as Record<string, Record<string, unknown>> | undefined)?.[other]?.[prop]) || own;
  return defaultLocale === "ar" ? { ar: own, en: translated } : { ar: translated, en: own };
}

const englishLabel = (node: ComponentNode) => {
  const translations = node.props.translations as Record<string, Record<string, unknown>> | undefined;
  return slug(str(translations?.en?.label)) || slug(str(node.props.label));
};

/** A store with no contact details: a demo phone or link answers null then, any other text undefined. */
const NO_CONTACT = { store: { name: "", contact: {} } } as unknown as RenderContext;

/** Why this section can't be converted; empty when it can. */
export function convertBlockers(section: Pick<SectionInstance, "componentTree" | "customCss">): ConvertBlocker[] {
  const found = new Set<ConvertBlocker>();
  const roots = section.componentTree ?? [];
  // A section's own CSS names the elements it would lose.
  if (roots.length !== 1 || roots[0]!.type !== "section" || section.customCss) return ["element"];
  const visit = (node: ComponentNode, depth: number) => {
    const { props, type } = node;
    if (BLOCKED_TYPES[type]) found.add(BLOCKED_TYPES[type]);
    else if (type === "heading" ? false : !BASE[type]) found.add("element");
    if (depth > 0 && type === "section") found.add("element");
    if (props.bind) found.add("products");
    // Rows the host fills with the store's own links, payment methods or contact details.
    if (props.role === "social" || props.role === "payments") found.add("storeData");
    if (contactText(str(props.text), NO_CONTACT) !== undefined || contactHref(str(props.href), NO_CONTACT) !== undefined) found.add("storeData");
    if (props.collapse || props.split || props.group || node.customCss) found.add("element");
    if (type === "icon" && !ICON_SHAPES[iconShape(str(props.name))]) found.add("element");
    // Counts up, or pins and moves with the scroll.
    if (props.countUp === true) found.add("motion");
    // A search box is drawn from a link to the shop page that holds one search icon.
    if (type === "linkBlock" && /^\/products\/?$/.test(str(props.href)) && holdsSearchIcon(node)) found.add("search");
    for (const child of node.children) visit(child, depth + 1);
  };
  visit(roots[0]!, 0);
  return [...found];
}

const holdsSearchIcon = (node: ComponentNode): boolean => (node.type === "icon" && node.props.name === "search") || node.children.some(holdsSearchIcon);

/** Splits the flat output of `collectPageCss` into rules and one level of `@media`. */
type Rule = { selectors: string[]; decls: string[] };
type CssBlock = { media: string | null; rules: Rule[] };

function parseRules(css: string): Rule[] {
  return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ selectors: splitTop(m[1]!, ","), decls: splitTop(m[2]!, ";") }));
}

function splitTop(text: string, at: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i <= text.length; i++) {
    if (text[i] === "(") depth++;
    else if (text[i] === ")") depth--;
    else if (i === text.length || (text[i] === at && depth === 0)) {
      const piece = text.slice(start, i).trim();
      if (piece) out.push(piece);
      start = i + 1;
    }
  }
  return out;
}

function parseCss(css: string): CssBlock[] {
  const blocks: CssBlock[] = [];
  let at = 0;
  while (at < css.length) {
    const media = css.indexOf("@media", at);
    const plain = css.slice(at, media < 0 ? css.length : media);
    if (plain.trim()) blocks.push({ media: null, rules: parseRules(plain) });
    if (media < 0) break;
    const open = css.indexOf("{", media);
    let depth = 1;
    let end = open + 1;
    for (; end < css.length && depth > 0; end++) depth += css[end] === "{" ? 1 : css[end] === "}" ? -1 : 0;
    blocks.push({ media: css.slice(media, open).trim(), rules: parseRules(css.slice(open + 1, end - 1)) });
    at = end;
  }
  return blocks;
}

const declOf = (decl: string): [string, string] => {
  const colon = decl.indexOf(":");
  return [decl.slice(0, colon).trim(), decl.slice(colon + 1).trim()];
};

/** Own declarations win over the type's: a longhand also drops the base shorthand's hover and phone value. */
const overrides = (own: Iterable<string>, prop: string) => {
  const set = new Set(own);
  if (set.has(prop)) return true;
  if (prop === "background") return set.has("background-color") || set.has("background-image");
  return prop === "border-color" && set.has("border");
};

export function treeToCode(section: Pick<SectionInstance, "componentTree" | "style" | "customCss">, options: { defaultLocale: Locale; name?: string; first?: boolean }): TreeToCodeResult {
  const blockers = convertBlockers(section);
  if (blockers.length) return { ok: false, blockers };
  const root = section.componentTree![0]!;
  const block = englishLabel(root) || "section";

  // ---- Fields -----------------------------------------------------------------
  const defs: Record<string, unknown>[] = [];
  const settings: Record<string, unknown> = {};
  const taken = new Set<string>();
  const unique = (wanted: string, join: string, used: Set<string>) => {
    let id = wanted;
    for (let n = 2; used.has(id); n++) id = `${wanted}${join}${n}`;
    used.add(id);
    return id;
  };
  const typeCount = new Map<string, number>();
  /** The field name and label of a node's content: its role, else its type with a number. */
  const fieldBase = (node: ComponentNode): { id: string; label: Text } => {
    const role = str(node.props.role);
    const known = ROLE_LABELS[role];
    const wanted = (role && slug(role).replace(/-/g, "_")) || (node.type === "linkBlock" || node.type === "textLink" ? "link" : node.type.toLowerCase());
    const named = /^[a-z]/.test(wanted) ? wanted : `field_${wanted}`;
    const count = (typeCount.get(named) ?? 0) + 1;
    typeCount.set(named, count);
    const label = known ?? TYPE_LABELS[node.type] ?? TEXT_LABEL;
    return {
      id: count === 1 ? named : `${named}_${count}`,
      label: count === 1 ? label : { ar: `${label.ar} ${count}`, en: `${label.en} ${count}` },
    };
  };
  const addField = (id: string, def: Record<string, unknown>, value: unknown) => {
    const name = unique(id, "_", taken);
    defs.push({ type: def.type, id: name, label: def.label, ...(def.type !== "image_picker" && { default: value }) });
    settings[name] = value;
    return `section.settings.${name}`;
  };
  const suffix = (label: Text, ar: string, en: string): Text => ({ ar: `${label.ar}: ${ar}`, en: `${label.en} ${en}` });

  // ---- Markup -----------------------------------------------------------------
  const classes = new Map<string, string>();
  // The converter's own helper classes: no element may take their names.
  const usedClasses = new Set<string>([block, ...["button-box", "link", "text-link", "svg"].map((part) => `${block}__${part}`)]);
  const baseOf = new Map<string, { css: Decls; phone: Decls; hover: Decls }>();
  const shared = new Set<"button-box" | "link" | "text-link" | "icon" | "arrow">();

  const classFor = (node: ComponentNode): string => {
    const role = slug(str(node.props.role));
    const part = node === root ? "" : role || englishLabel(node) || slug(node.type.replace(/[A-Z]/g, (c) => `-${c}`));
    const name = part ? unique(`${block}__${part}`, "-", usedClasses) : block;
    classes.set(node.id, name);
    const kind = node.type === "heading" ? headingTag(node) : node.type;
    const base = BASE[kind]!;
    const variant = node.type === "button" ? (BUTTON_VARIANT[str(node.props.variant)] ?? BUTTON_VARIANT.solid!) : null;
    const only = node.children.length === 1 && node.children[0]!.type === "icon";
    baseOf.set(name, {
      css: { ...base.css, ...variant?.css, ...(only && (node.type === "div" || node.type === "linkBlock") && { display: "grid", "place-items": "center" }) },
      phone: { ...base.phone },
      hover: { ...base.hover, ...variant?.hover },
    });
    return name;
  };

  // The first section never hides behind a reveal, and its photos must not wait (as `render/render.tsx`).
  const first = options.first === true || holdsMainHeading(root);
  const preset = section.style && typeof section.style === "object" ? (section.style as { shell?: { animation?: string } }).shell?.animation : undefined;
  type Reveal = Parameters<typeof revealAttrs>[2];
  const linkAttrs = (node: ComponentNode, href: string) => `href="{{ ${href} }}"${isExternalHref(str(node.props.href)) ? ` target="_blank" rel="noopener"` : ""}`;

  const draw = (node: ComponentNode, depth: number, reveal: Reveal): string => {
    const pad = "  ".repeat(depth);
    const name = classFor(node);
    const moved = revealAttrs(node, first ? "none" : preset, reveal);
    const attrs = `class="${name}"${Object.entries(moved.attrs).map(([key, value]) => ` ${key}="${value}"`).join("")}`;
    const kids = (at: number) => node.children.map((child, index) => draw(child, at, moved.children === "items" ? index : moved.children)).filter(Boolean).join("\n");
    const box = (tag: string) => (node.children.length ? `${pad}<${tag} ${attrs}>\n${kids(depth + 1)}\n${pad}</${tag}>` : `${pad}<${tag} ${attrs}></${tag}>`);
    const text = (type: "text" | "textarea") => {
      const { id, label } = fieldBase(node);
      return `{{ ${addField(id, { type, label }, textOf(node, "text", options.defaultLocale))} }}`;
    };

    switch (node.type) {
      case "section":
      case "container":
      case "div":
      case "card":
      case "vFlex":
      case "hFlex":
      case "grid":
        return box("div");
      case "heading": {
        const tag = headingTag(node);
        return `${pad}<${tag} ${attrs}>${text("text")}</${tag}>`;
      }
      case "paragraph":
        return `${pad}<p ${attrs}>${text("textarea")}</p>`;
      case "text":
        return `${pad}<p ${attrs}>${text("text")}</p>`;
      case "badge":
        return `${pad}<span ${attrs}>${text("text")}</span>`;
      case "blockQuote":
        return `${pad}<blockquote ${attrs}>${text("textarea")}</blockquote>`;
      case "divider":
        return `${pad}<hr ${attrs}>`;
      case "spacer":
        return `${pad}<div ${attrs} aria-hidden="true"></div>`;
      case "icon": {
        shared.add("icon");
        const icon = str(node.props.name);
        const svg = iconSvg(icon, `${block}__svg${icon === "arrow" ? ` ${block}__svg--arrow` : ""}`);
        if (icon === "arrow") shared.add("arrow");
        return `${pad}<span ${attrs}>${svg}</span>`;
      }
      case "image": {
        const { id, label } = fieldBase(node);
        const image = addField(id, { type: "image_picker", label }, resolvePhotoSlot(str(node.props.src), undefined));
        const alt = addField(`${id}_alt`, { type: "text", label: suffix(label, "الوصف", "description") }, textOf(node, "alt", options.defaultLocale));
        const loading = first ? "eager" : "lazy";
        return `${pad}{% if ${image} %}\n${pad}  <img ${attrs} src="{{ ${image} | image_url }}" alt="{{ ${alt} }}" loading="${loading}" decoding="async">\n${pad}{% endif %}`;
      }
      case "button": {
        // The renderer draws nothing for a button with no text or no valid link.
        if (!str(node.props.label) || !safeHref(str(node.props.href))) return "";
        shared.add("button-box");
        const { id, label } = fieldBase(node);
        const caption = addField(`${id}_label`, { type: "text", label: suffix(label, "النص", "text") }, textOf(node, "label", options.defaultLocale));
        const href = addField(`${id}_link`, { type: "url", label: suffix(label, "الرابط", "link") }, str(node.props.href));
        const motion = Object.entries(moved.attrs).map(([key, value]) => ` ${key}="${value}"`).join("");
        return `${pad}<div class="${block}__button-box"${motion}>\n${pad}  <a class="${name}" ${linkAttrs(node, href)}>{{ ${caption} }}</a>\n${pad}</div>`;
      }
      case "linkBlock": {
        shared.add("link");
        if (!safeHref(str(node.props.href))) return `${pad}<span class="${block}__link">\n${pad}  <span ${attrs}>\n${kids(depth + 2)}\n${pad}  </span>\n${pad}</span>`;
        const { id, label } = fieldBase(node);
        const href = addField(`${id}_link`, { type: "url", label: node.props.role ? suffix(label, "الرابط", "link") : label }, str(node.props.href));
        const only = node.children.length === 1 && node.children[0]!.type === "icon" && str(node.props.label);
        const aria = only ? ` aria-label="{{ ${addField(`${id}_label`, { type: "text", label: suffix(label, "الاسم", "name") }, textOf(node, "label", options.defaultLocale))} }}"` : "";
        return `${pad}<a class="${block}__link" ${linkAttrs(node, href)}${aria}>\n${pad}  <span ${attrs}>\n${kids(depth + 2)}\n${pad}  </span>\n${pad}</a>`;
      }
      case "textLink": {
        shared.add("text-link");
        const { id, label } = fieldBase(node);
        const caption = addField(`${id}_label`, { type: "text", label: suffix(label, "النص", "text") }, textOf(node, "text", options.defaultLocale));
        if (!safeHref(str(node.props.href))) return `${pad}<span class="${block}__text-link"><span ${attrs}>{{ ${caption} }}</span></span>`;
        const href = addField(`${id}_link`, { type: "url", label: suffix(label, "الرابط", "link") }, str(node.props.href));
        return `${pad}<a class="${block}__text-link" ${linkAttrs(node, href)}><span ${attrs}>{{ ${caption} }}</span></a>`;
      }
      default:
        return "";
    }
  };
  const source = draw(root, 0, "auto");
  if (defs.length > MAX_SECTION_SETTINGS) return { ok: false, blockers: ["tooBig"] };

  // ---- Stylesheet -------------------------------------------------------------
  // A valid id of our own: the selectors are rewritten to classes, so it never shows.
  const drawn = parseCss(collectPageCss([{ id: "s", sectionId: "custom-section", version: 1, props: {}, componentTree: section.componentTree }]));
  const toClass = (selector: string): string | null => {
    const match = /\[data-node-id="([^"]+)"\](?:>\*)?(.*)$/.exec(selector);
    const name = match && classes.get(match[1]!);
    // A node that isn't drawn (a button with no link) has a class but no base rule use; its CSS is harmless and left out.
    return name && source.includes(name) ? `.${name}${match[2]}` : null;
  };
  const own = new Map<string, Decls>();
  for (const rule of drawn.filter((b) => b.media === null).flatMap((b) => b.rules)) {
    const selector = rule.selectors.length === 1 ? toClass(rule.selectors[0]!) : null;
    if (!selector) continue;
    // Declarations stay in order: the same property twice is a fallback (100vh, then 100svh).
    const decls = own.get(selector) ?? {};
    for (const [prop, value] of rule.decls.map(declOf)) decls[prop in decls && prop === "max-height" ? `${prop} ` : prop] = value;
    own.set(selector, decls);
  }

  const lines: string[] = [];
  const write = (selector: string, decls: Decls, indent = "") => {
    const entries = Object.entries(decls);
    if (entries.length) lines.push(`${indent}${selector} {\n${entries.map(([prop, value]) => `${indent}  ${prop.trim()}: ${value};`).join("\n")}\n${indent}}`);
  };
  const phone: [string, Decls][] = [];
  for (const name of classes.values()) {
    if (!source.includes(name)) continue;
    const base = baseOf.get(name)!;
    const mine = own.get(`.${name}`) ?? {};
    const merged: Decls = Object.fromEntries(Object.entries(base.css).filter(([prop]) => !overrides(Object.keys(mine), prop)));
    write(`.${name}`, { ...merged, ...mine });
    const keep = (decls: Decls) => Object.fromEntries(Object.entries(decls).filter(([prop]) => !overrides(Object.keys(mine), prop)));
    write(`.${name}:hover`, { ...keep(base.hover), ...own.get(`.${name}:hover`) });
    for (const [selector, decls] of own) if (selector.startsWith(`.${name}:`) && selector !== `.${name}:hover`) write(selector, decls);
    const small = keep(base.phone);
    if (Object.keys(small).length) phone.push([`.${name}`, small]);
  }
  if (shared.has("button-box")) write(`.${block}__button-box`, { display: "flex" });
  if (shared.has("link")) write(`.${block}__link`, { display: "block", "min-width": "0" });
  if (shared.has("text-link")) write(`.${block}__text-link`, { color: "var(--sf-brand)", "font-weight": "500", "text-decoration-line": "underline", "text-underline-offset": "4px" });
  if (shared.has("icon")) write(`.${block}__svg`, { width: "1em", height: "1em" });
  // The arrow points forward: left in Arabic, right in English.
  if (shared.has("arrow")) write(`.${block}__svg--arrow:dir(ltr)`, { scale: "-1 1" });
  const writeMedia = (media: string, rules: [string, Decls][]) => {
    if (!rules.length) return;
    lines.push(`${media} {`);
    for (const [selector, decls] of rules) write(selector, decls, "  ");
    lines.push("}");
  };
  writeMedia("@media (max-width: 767px)", phone);
  for (const { media, rules } of drawn) {
    if (media === null) continue;
    writeMedia(
      media.replace(/:\s*/g, ": "),
      rules.flatMap((rule): [string, Decls][] => {
        const selectors = rule.selectors.map(toClass).filter((s): s is string => s !== null);
        return selectors.length ? [[selectors.join(", "), Object.fromEntries(rule.decls.map(declOf))]] : [];
      }),
    );
  }

  const rootLabel = textOf(root, "label", options.defaultLocale);
  const schema = parseSectionSchema({ name: rootLabel.ar ? rootLabel : { ar: "قسم", en: "Section" }, settings: defs });
  if (schema.issues.length) return { ok: false, blockers: ["element"] };
  return {
    ok: true,
    props: {
      apiVersion: LIQUID_API_VERSION,
      ...(options.name && { name: options.name }),
      source,
      css: lines.join("\n"),
      schema: schema.schema,
      settings,
      blocks: [],
    },
  };
}

const headingTag = (node: ComponentNode) => (["h1", "h2", "h3", "h4"] as const).find((level) => level === node.props.level) ?? "h2";
/** A section with the page's h1 is its first screen. */
const holdsMainHeading = (node: ComponentNode): boolean => (node.type === "heading" && node.props.level === "h1") || node.children.some(holdsMainHeading);

/** The renderer's icon names that lucide spells differently. */
const ICON_NAMES: Record<string, string> = {
  shield: "shield-check", arrow: "arrow-left", chat: "message-circle", rotate: "rotate-ccw",
};

/** The renderer draws a star for an icon it doesn't know. */
const iconShape = (name: string) => ICON_NAMES[name] ?? (name || "star");

function iconSvg(name: string, className: string): string {
  const shapes = ICON_SHAPES[iconShape(name)]!;
  // Rating stars are filled, like the renderer's.
  return `<svg class="${className}" viewBox="0 0 24 24" fill="${name === "star" ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shapes.replace(/><\/(?:path|circle|rect|line|polyline|polygon|ellipse)>/g, "/>")}</svg>`;
}
