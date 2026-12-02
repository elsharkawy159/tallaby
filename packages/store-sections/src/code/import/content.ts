/**
 * Content a code section can't hold, turned into what it can: icon fonts into
 * drawings, forms into plain blocks, tags the cleaner doesn't know into ones
 * it does, embedded pages and videos out (with a note).
 */
import {
  addClass, childEls, classList, createEl, createText, elements, hasAncestor, hints, isBlank, parseFragment, remove, removeClass, replaceWith, setChildren, textOf, wrap, type El, type Node,
} from "./dom";
import { usableImageUrl, wasClass } from "./css";
import { ICON_ALIASES, ICON_SHAPES } from "./icons.generated";
import { getSocialPlatform } from "../../social/platforms";
import { BUY_WORDS, CART_WORDS, note, renameTag, type Page } from "./page";

/** Taken out with their content before anything else is read. */
const SILENT = new Set(["script", "style", "link", "meta", "title", "base", "noscript", "template", "head", "map", "datalist", "param"]);

export type Collected = { scripts: string[]; scriptCount: number; scriptSources: string[]; styles: { css: string; tailwind: boolean }[]; links: { rel: string; href: string }[] };

const DATA_SCRIPT = /json|text\/template|x-template|importmap/i;

/** Takes scripts, styles and other head content out of the tree. */
export function collect(root: El): Collected {
  const out: Collected = { scripts: [], scriptCount: 0, scriptSources: [], styles: [], links: [] };
  for (const el of elements(root)) {
    if (!SILENT.has(el.tag) || (el.tag === "title" && hasAncestor(el, (a) => a.tag === "svg"))) continue;
    const text = el.children.map((c) => (c.kind === "text" ? c.text : "")).join("");
    if (el.tag === "script") {
      const src = el.attrs.get("src");
      const type = el.attrs.get("type") ?? "";
      if (src) out.scriptSources.push(src.slice(0, 500));
      if (!DATA_SCRIPT.test(type)) {
        if (text.trim()) out.scripts.push(text);
        out.scriptCount++;
      }
    } else if (el.tag === "style") {
      if (!/print/i.test(el.attrs.get("media") ?? "")) out.styles.push({ css: text, tailwind: /tailwindcss/i.test(el.attrs.get("type") ?? "") });
    } else if (el.tag === "link") {
      out.links.push({ rel: (el.attrs.get("rel") ?? "").toLowerCase(), href: (el.attrs.get("href") ?? "").slice(0, 2000) });
    }
    remove(el);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Icons
// ---------------------------------------------------------------------------

const LIGATURE = /^material-(?:icons|symbols)/;
const ICON_SET = /^(?:fa[srlbd]?|fa-(?:solid|regular|light|brands|thin|duotone|sharp)|bi|bx[sl]?|ri|ti|ph(?:-\w+)?|la[srb]?|icon|iconify|lucide|feather|uil|mdi|ion)$/;
const ICON_CLASS = /^(?:fa|bi|bx|bxs|bxl|ri|ti|ph|la|uil|mdi|lucide|icon|ion)-([a-z0-9-]{1,40})$/;
/** Font Awesome's size and effect classes, not names. */
const ICON_MODIFIER = /^(?:xs|sm|lg|xl|2xs|2xl|\d{1,2}x|fw|ul|li|spin|pulse|beat|bounce|fade|shake|flip(?:-\w+)?|rotate-\d+|inverse|border|pull-\w+|solid|regular|light|brands|thin|duotone|sharp|fill|bold|stack(?:-\w+)?)$/;

const shapeName = (raw: string): string | null => {
  const base = raw.toLowerCase().replace(/_/g, "-").replace(/^(?:outline|regular|solid)-/, "");
  for (const name of [base, base.replace(/-(?:line|fill|outline|outlined|solid|alt|regular|bold|o|\d)$/, "")]) {
    const found = ICON_SHAPES[name] ? name : ICON_ALIASES[name];
    if (found) return found;
  }
  return null;
};

const SOCIAL_ALIASES: Record<string, string> = { "facebook-f": "facebook", "x-twitter": "x", twitter: "x", "linkedin-in": "linkedin", "tik-tok": "tiktok", "telegram-plane": "telegram", "snapchat-ghost": "snapchat", "pinterest-p": "pinterest" };

/** The names an icon element carries, or null when it isn't one. */
function iconNames(el: El): string[] | null {
  const data = el.attrs.get("data-lucide") ?? el.attrs.get("data-feather") ?? el.attrs.get("data-icon");
  if (data && el.tag !== "svg" && !textOf(el, 50)) return [data.replace(/^.*:/, "")];
  if (el.tag === "ion-icon") return [el.attrs.get("name") ?? ""];
  if (el.tag === "iconify-icon" || el.tag === "box-icon") return [(el.attrs.get("icon") ?? el.attrs.get("name") ?? "").replace(/^.*:/, "")];
  if (el.tag !== "i" && el.tag !== "span") return null;
  const classes = classList(el);
  if (classes.some((c) => LIGATURE.test(c))) return [textOf(el, 50)];
  if (!classes.some((c) => ICON_SET.test(c) || ICON_CLASS.test(c)) || textOf(el, 50)) return null;
  return classes.flatMap((c) => {
    const name = ICON_CLASS.exec(c)?.[1];
    return name && !ICON_MODIFIER.test(name) ? [name] : [];
  });
}

function drawIcon(el: El, names: readonly string[]): El | null {
  const filled = names.some((n) => /fill|star-s|solid/.test(n)) || classList(el).some((c) => /^(?:fas|fa-solid|bxs|material-icons)$/.test(c));
  const kept = classList(el).filter((c) => !ICON_SET.test(c) && !LIGATURE.test(c) && !ICON_CLASS.test(c));
  const lucide = el.attrs.has("data-lucide") || el.attrs.has("data-feather");
  const base: Record<string, string> = { xmlns: "http://www.w3.org/2000/svg", viewbox: "0 0 24 24" };
  if (kept.length) base.class = kept.join(" ");
  // Lucide draws 24px icons; icon fonts are as big as the text around them.
  base.width = base.height = lucide ? (el.attrs.get("width") ?? "24") : "1em";
  if (el.attrs.get("style")) base.style = el.attrs.get("style")!;
  base["aria-hidden"] = "true";
  for (const name of names) {
    const social = getSocialPlatform(SOCIAL_ALIASES[name.toLowerCase()] ?? name.toLowerCase());
    if (social) return createEl("svg", { ...base, fill: "currentColor" }, [createEl("path", { d: social.icon })]);
    const shape = shapeName(name);
    if (!shape) continue;
    const solid = filled && /^(?:star|heart|circle|play|zap|flame|moon|sun|bell|droplet)$/.test(shape);
    return createEl("svg", { ...base, fill: solid ? "currentColor" : "none", stroke: "currentColor", "stroke-width": el.attrs.get("stroke-width") ?? "2", "stroke-linecap": "round", "stroke-linejoin": "round" }, parseFragment(ICON_SHAPES[shape]!));
  }
  return null;
}

function replaceIcons(page: Page): void {
  for (const el of elements(page.root)) {
    const names = iconNames(el);
    if (!names || !el.parent) continue;
    const icon = drawIcon(el, names);
    if (icon) {
      // `.feature i { font-size: 36px }` sized the icon.
      renameTag(page, el, "svg");
      addClass(icon, ...classList(el).filter((name) => name.startsWith("tl-was-")));
      replaceWith(el, icon);
    } else {
      note(page, "icons_removed", el.parent);
      remove(el);
    }
  }
}

// ---------------------------------------------------------------------------
// Tags
// ---------------------------------------------------------------------------

/** Tags the cleaner keeps only the text of → the nearest it keeps. */
const RENAME: Record<string, string> = {
  del: "s", strike: "s", ins: "u", kbd: "code", samp: "code", tt: "code", var: "em", address: "div", hgroup: "div", search: "div", center: "div", menu: "ul", dir: "ul",
  label: "span", legend: "div", fieldset: "div", font: "span", big: "span", bdi: "span", bdo: "span", data: "span", output: "span", dfn: "em", marquee: "div", progress: "div", meter: "div",
  dialog: "div", nobr: "span", acronym: "abbr", colgroup: "", col: "", wbr: "", area: "", canvas: "", audio: "", form: "div",
};
const KNOWN = new Set([
  "div", "section", "article", "header", "footer", "aside", "nav", "main", "span", "p", "a", "h1", "h2", "h3", "h4", "h5", "h6", "ul", "ol", "li", "dl", "dt", "dd", "strong", "em", "b", "i", "u", "s",
  "small", "mark", "br", "hr", "blockquote", "figure", "figcaption", "img", "table", "thead", "tbody", "tfoot", "tr", "th", "td", "caption", "details", "summary", "time", "sup", "sub", "abbr", "cite",
  "code", "pre", "q", "button", "svg",
]);
const SVG_KNOWN = new Set(["g", "path", "circle", "ellipse", "rect", "line", "polyline", "polygon", "defs", "lineargradient", "radialgradient", "stop", "title"]);

/** Draws `<use href="#x">` in place: the cleaner keeps no references. */
function inlineSymbols(page: Page): void {
  const all = elements(page.root);
  const symbols = new Map(all.filter((el) => el.tag === "symbol" || el.tag === "g").map((el) => [el.attrs.get("id") ?? "", el]));
  let copied = 0;
  for (const use of all.filter((el) => el.tag === "use")) {
    const id = (use.attrs.get("href") ?? use.attrs.get("xlink:href") ?? "").replace(/^#/, "");
    const symbol = id ? symbols.get(id) : undefined;
    const shapes = symbol ? elements(symbol) : [];
    copied += shapes.length;
    if (!symbol || copied > 2000 || shapes.some((s) => s.tag === "use")) continue;
    const svg = use.parent;
    if (svg?.tag === "svg" && !svg.attrs.has("viewbox") && symbol.attrs.has("viewbox")) svg.attrs.set("viewbox", symbol.attrs.get("viewbox")!);
    const g = createEl("g");
    setChildren(g, childEls(symbol).map((c) => structuredCopy(c)));
    replaceWith(use, g);
  }
}
function structuredCopy(el: El): El {
  return createEl(el.tag, Object.fromEntries(el.attrs), childEls(el).map(structuredCopy));
}

function cleanSvg(page: Page, svg: El): void {
  let lost = 0;
  for (const el of elements(svg)) {
    if (SVG_KNOWN.has(el.tag.toLowerCase())) continue;
    if (!/^(?:desc|metadata|symbol|style|animate\w*|set|use|a)$/i.test(el.tag) && !el.tag.includes(":")) lost++;
    if (el.tag.toLowerCase() === "a") replaceWith(el, ...el.children);
    else remove(el);
  }
  if (lost) note(page, "svg_simplified", svg);
  // A sprite sheet that only held symbols.
  if (!childEls(svg).some((c) => c.tag.toLowerCase() !== "defs" && c.tag !== "title")) remove(svg);
}

/** A card, map or player of another site: its box goes too when nothing else is in it. */
function removeWithEmptyBox(el: El): El | null {
  let parent = el.parent;
  remove(el);
  while (parent?.parent && !textOf(parent, 10) && !childEls(parent).length) {
    const next: El = parent.parent;
    remove(parent);
    parent = next;
  }
  return parent;
}

function cleanTags(page: Page): void {
  for (const el of elements(page.root)) {
    if (!el.parent || hasAncestor(el, (a) => a.tag === "svg")) continue;
    if (el.tag === "svg") cleanSvg(page, el);
    else if (el.tag === "picture") {
      const img = childEls(el).find((c) => c.tag === "img");
      if (!img) remove(el);
      else {
        // The picture field replaces the one image, so other sizes of the old one can't stay.
        for (const name of classList(el)) addClass(img, name);
        replaceWith(el, img);
      }
    } else if (el.tag === "video") {
      const parent = el.parent;
      const poster = usableImageUrl(el.attrs.get("poster") ?? "");
      note(page, "videos_removed", parent);
      if (poster) replaceWith(el, createEl("img", { src: poster, alt: "", ...(el.attrs.get("class") && { class: el.attrs.get("class")! }), ...(el.attrs.get("style") && { style: el.attrs.get("style")! }) }));
      else removeWithEmptyBox(el);
    } else if (el.tag === "iframe" || el.tag === "object" || el.tag === "embed" || el.tag === "frame") {
      note(page, "embeds_removed", removeWithEmptyBox(el) ?? page.root);
    } else if (el.tag in RENAME) {
      const next = RENAME[el.tag]!;
      if (!next) remove(el);
      else {
        if (el.tag === "form") for (const name of [...el.attrs.keys()]) if (!/^(?:class|id|style|dir)$/.test(name)) el.attrs.delete(name);
        if (el.tag === "center") addStyle(el, "text-align: center");
        if (el.tag === "font" && /^[#\w]{1,20}$/.test(el.attrs.get("color") ?? "")) addStyle(el, `color: ${el.attrs.get("color")}`);
        if (el.tag === "font" || el.tag === "label") el.attrs.delete("for");
        renameTag(page, el, next);
      }
    } else if (!KNOWN.has(el.tag)) {
      // A custom element or a made-up tag: a browser shows its content inline.
      if (/^(?:slot|portal|applet|math|select|textarea|input|option|optgroup)$/.test(el.tag)) remove(el);
      else renameTag(page, el, childEls(el).some((c) => !/^(?:span|a|b|i|em|strong|img|svg|small)$/.test(c.tag)) ? "div" : "span");
    }
  }
}

export function addStyle(el: El, decls: string): void {
  const own = (el.attrs.get("style") ?? "").trim().replace(/;$/, "");
  el.attrs.set("style", own ? `${own}; ${decls}` : decls);
}

// ---------------------------------------------------------------------------
// Forms
// ---------------------------------------------------------------------------

const FIELD = new Set(["input", "select", "textarea"]);

const isBuyText = (text: string) => text.length <= 60 && (CART_WORDS.test(text) || BUY_WORDS.test(text));

/** Marks the label of a checkbox that opened a menu with CSS alone (`#toggle:checked ~ nav`): `behaviours.ts` makes it a toggle. */
export const CHECKBOX_TOGGLE = "data-checkbox-toggle";

function markCheckboxToggles(page: Page): void {
  const all = elements(page.root);
  const boxes = new Set(all.filter((el) => el.tag === "input" && /^checkbox$/i.test(el.attrs.get("type") ?? "") && !hasAncestor(el, (a) => a.tag === "form")).map((el) => el.attrs.get("id")));
  for (const label of all) {
    const id = label.tag === "label" ? label.attrs.get("for") : undefined;
    if (!id || !boxes.has(id) || textOf(label, 20).replace(/[☰≡✕×]/g, "").trim()) continue;
    label.attrs.set(CHECKBOX_TOGGLE, "");
    renameTag(page, label, "button");
  }
}

function cleanForms(page: Page): void {
  markCheckboxToggles(page);
  for (const el of elements(page.root)) {
    if (el.tag !== "input" || !/^(?:submit|button|reset|image)$/i.test(el.attrs.get("type") ?? "")) continue;
    const button = createEl("button", { ...(el.attrs.get("class") && { class: el.attrs.get("class")! }), ...(el.attrs.get("style") && { style: el.attrs.get("style")! }), type: "submit" }, [createText(el.attrs.get("value") ?? "")]);
    replaceWith(el, button);
  }
  for (const form of elements(page.root).filter((el) => el.tag === "form")) {
    const inside = elements(form);
    if (!inside.some((el) => FIELD.has(el.tag))) continue;
    note(page, "form_removed", form);
    for (const el of inside) {
      if (!el.parent) continue;
      if (el.tag === "button" && !isBuyText(textOf(el, 100))) removeWithin(el, form);
      else if (el.tag === "label" || el.tag === "legend") removeWithin(el, form);
      else if (FIELD.has(el.tag)) removeWithin(el, form);
    }
  }
  const cleaned = new Set<El>();
  for (const el of elements(page.root)) {
    if (!FIELD.has(el.tag) || !el.parent) continue;
    const parent = el.parent;
    if ((el.attrs.get("type") ?? "").toLowerCase() === "hidden") {
      remove(el);
      continue;
    }
    note(page, "fields_removed", parent.parent ?? parent);
    // "Subscribe" next to its input, or "+" and "-" around a quantity, do nothing alone.
    if (!cleaned.has(parent)) for (const button of elements(parent)) if (button.tag === "button" && !button.attrs.has(CHECKBOX_TOGGLE) && !isBuyText(textOf(button, 100))) remove(button);
    cleaned.add(parent);
    const label = parent.tag === "label" ? parent : null;
    remove(el);
    if (label && label.parent) remove(label);
    else if (parent.parent && parent !== page.root && !textOf(parent, 10) && !childEls(parent).length) remove(parent);
  }
}

/** Removes a field, and the rows that only held it, up to the form. */
function removeWithin(el: El, form: El): void {
  let at = el.parent;
  remove(el);
  while (at && at !== form && at.parent && !textOf(at, 10) && !elements(at).some((c) => c.tag === "img" || c.tag === "svg" || FIELD.has(c.tag))) {
    const next: El = at.parent;
    remove(at);
    at = next;
  }
}

// ---------------------------------------------------------------------------
// Small things a script did
// ---------------------------------------------------------------------------

/** Counters that run up to a number show it; an empty "year" gets the year. */
function fillScriptText(page: Page): void {
  for (const el of elements(page.root)) {
    if (childEls(el).length) continue;
    const text = textOf(el, 40);
    if (/^[+$%]?0[+%KkMm]?$/.test(text)) {
      const target = ["data-target", "data-count", "data-count-to", "data-to", "data-value", "data-number", "data-end"].map((name) => el.attrs.get(name)).find((v) => v && /^[\d.,]{1,12}$/.test(v));
      if (target) setChildren(el, [createText(text.replace("0", Number(target) >= 1000 ? Number(target).toLocaleString("en-US") : target))]);
    } else if (!text && /(?:^|[\s_-])year(?:$|[\s_-])/.test(hints(el)) && /getFullYear/.test(page.scripts.text)) {
      setChildren(el, [{ kind: "liquid", code: "{{ 'now' | date: '%Y' }}", parent: null }]);
    }
  }
}

/** Text straight in the page gets a paragraph, so it has an element like everything else. */
function wrapLooseText(page: Page): void {
  for (const child of [...page.root.children]) {
    if (child.kind !== "text") continue;
    if (isBlank(child.text)) remove(child);
    else wrap([child], createEl("p"));
  }
}

const DROPPED_ATTRS = /^(?:on|for$|x-|v-|:|@|ng-|wire:|aos|data-aos|data-wow|contenteditable|draggable|tabindex|itemprop|itemscope|itemtype|autofocus|loading$|fetchpriority|crossorigin|referrerpolicy|is$|slot$|part$|nonce)/;

/** Attributes that only a script or a form read. Click handlers stay until the buttons are done. */
export function cleanAttributes(page: Page): void {
  for (const el of elements(page.root)) {
    for (const name of [...el.attrs.keys()]) {
      if (name === "loading" && el.tag === "img") continue;
      if (DROPPED_ATTRS.test(name) || (el.tag === "button" && /^(?:type|name|value|form|disabled|formaction)/.test(name))) el.attrs.delete(name);
    }
    if (el.attrs.get("title") === "") el.attrs.delete("title");
  }
}

export function cleanContent(page: Page): void {
  inlineSymbols(page);
  replaceIcons(page);
  cleanForms(page);
  cleanTags(page);
  fillScriptText(page);
  wrapLooseText(page);
  for (const el of elements(page.root)) {
    // Bootstrap and Tailwind's "screen readers only" labels of controls that are gone stay; empty classes don't.
    if (el.attrs.has("class") && !classList(el).length) el.attrs.delete("class");
    removeClass(el, (name) => name.length > 300);
    if (el.tag === "a" && el.attrs.get("target") === "_self") el.attrs.delete("target");
  }
}
