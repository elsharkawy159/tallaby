/**
 * Parts that move or need our own components (ROADMAP F-121).
 *
 * - Sliders, marquees, before and after photos, photo dots and counting
 *   numbers stay readable HTML. The store's own runtimes move them through
 *   checked attributes (`code-actions.ts`), as in Drag & Drop, and the
 *   stylesheet is the renderer's classes of `elements/render-carousel.tsx`,
 *   `before-after.tsx`, `hotspot.tsx` and `render.tsx` written as CSS: change
 *   both together (`compare-code.mjs` shows a difference).
 * - Forms, videos and countdowns are store elements (`store-elements.ts`):
 *   their own root classes come with them, so only the node's styles are written.
 */
import type { ComponentNode } from "../../config/schema";
import { BEFORE_AFTER, BEFORE_AFTER_VAR, beforeAfterStart, beforeClip, handleShift } from "../../elements/before-after.lib";
import { countdownEnd } from "../../elements/countdown";
import { hotspotKind, hotspotPoint, hotspotPopoverStyle, hotspotProductIndex } from "../../elements/hotspot.lib";
import { MARQUEE_SPEED, marqueeSeconds } from "../../elements/motion";
import { CAROUSEL_INTERVAL, carouselInterval } from "../../elements/render-carousel";
import { planScroll } from "../../elements/scroll-plan";
import { normalizeShell } from "../../elements/shell";
import { normalizeStyle } from "../../elements/style";
import { VIDEO_PROVIDERS, parseVideoUrl, videoPageUrl } from "../../elements/video";
import { resolvePhotoSlot } from "../../designs/photo-slots";
import { splitCount } from "@workspace/motion/count";
import { CODE_SLIDE_PARTS } from "../code-actions";
import { iconSvg } from "./icons";
import { LISTS } from "./lists";
import { STILL, textField } from "./still";
import { str, suffix, textOf, type ConvertBlocker, type Decls, type DrawContext, type Handlers, type NodeHandler, type Text } from "./types";

const PHONE = "@media (max-width: 767px)";
const SMALL = "@media (max-width: 639px)";
const CALM = "@media (prefers-reduced-motion: reduce)";
const ROUND = "999px";
const COLORS = "color .15s, background-color .15s, border-color .15s";
const SHADOW_SM = "0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)";
const SHADOW_MD = "0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)";
const focusRing = (color: string, offset = true): Decls => ({ outline: `2px solid ${color}`, ...(offset && { "outline-offset": "2px" }) });

const holds = (node: ComponentNode, types: ReadonlySet<string>): boolean => types.has(node.type) || node.children.some((child) => holds(child, types));
const STORE_ELEMENT_NODES: ReadonlySet<string> = new Set(["storeForm", "video", "videoPlaylist", "countdown", "languageSwitcher", "themeToggle", "accountLink", "appInstall"]);

// ---------------------------------------------------------------------------
// Slider
// ---------------------------------------------------------------------------

/** What the runtimes do to a node inside a slide: its part of the slide's motion, and whether the slide waits off screen. */
export function slideMarks(root: ComponentNode): Map<string, { part?: string; late: boolean }> {
  const marks = new Map<string, { part?: string; late: boolean }>();
  const mark = (node: ComponentNode, late: boolean) => {
    marks.set(node.id, { late, ...((CODE_SLIDE_PARTS as readonly string[]).includes(node.type) && { part: node.type }) });
    for (const child of node.children) mark(child, late);
  };
  const visit = (node: ComponentNode) => {
    if (node.type !== "carousel") return node.children.forEach(visit);
    const first = node.children.findIndex((child) => child.type === "slide");
    node.children.forEach((child, index) => mark(child, index !== first));
  };
  visit(root);
  return marks;
}

const GLASS: Decls = { background: "rgb(0 0 0 / 0.25)", "backdrop-filter": "blur(8px)" };
const PAPER_GLASS: Decls = { background: "color-mix(in srgb, var(--sf-paper, #fff) 80%, transparent)", "backdrop-filter": "blur(8px)" };

const drawCarousel: NodeHandler["draw"] = (node, d) => {
  const { pad } = d;
  const count = node.children.length;
  const sides = node.props.controls === "sides";
  const autoplay = d.addField("autoplay", { type: "checkbox", label: { ar: "تتحرك الشرائح وحدها", en: "Slides move by themselves" } }, node.props.autoplay !== false);
  const { min, max } = CAROUSEL_INTERVAL;
  const interval = d.addField("interval", { type: "range", label: { ar: "مدة الشريحة", en: "Time per slide" }, min, max, step: 1, unit: "s" }, carouselInterval(node.props.interval));

  const track = d.helper("slides-track", { display: "flex", "overflow-x": "auto", "overscroll-behavior-x": "contain", "scroll-snap-type": "x mandatory", "scrollbar-width": "none" });
  d.helper("slides-track", { display: "none" }, "::-webkit-scrollbar");
  // The section's Width, when it isn't the full screen.
  if (d.width === "contained" || d.width === "wide") {
    d.rule(null, `:where(.${d.name})`, { "max-width": "var(--sf-max-width, 1280px)", "margin-inline": "auto", "padding-inline": "clamp(16px, 4vw, 48px)" });
    d.rule(null, `:where(.${d.name}) > .${track}`, { "border-radius": "var(--sf-radius, 12px)" });
  }

  const controls = count < 2 ? [] : sides ? sideControls(count, d) : barControls(count, d);
  return [
    `${pad}<div ${d.attrs} data-carousel data-interval="{{ ${interval} | times: 1000 }}" data-autoplay="{% if ${autoplay} %}1{% else %}0{% endif %}" style="--sf-slide: {{ ${interval} | plus: 1 }}s" role="region" aria-roledescription="carousel" aria-label="{{ 'slides' | t }}">`,
    `${pad}  <div class="${track}" data-carousel-track>`,
    d.kids(d.depth + 2),
    `${pad}  </div>`,
    ...controls.map((line) => `${pad}  ${line}`),
    `${pad}</div>`,
  ].join("\n");
};

/** The controls wait for the runtime: without it the slides are swiped. */
const whenReady = (d: DrawContext, css: Decls, part: string) => d.helper(part, css, `.${d.name}[data-carousel-ready] &`);

const dots = (count: number, d: DrawContext, line: string, fill: string, size: { dot: Decls; on: Decls; ring: string }) => {
  const dot = d.helper("slides-dot", { display: "grid", "place-items": "center", cursor: "pointer", transition: "width .3s", ...size.dot });
  d.helper("slides-dot", size.on, '[aria-current="true"]');
  d.helper("slides-dot", focusRing(size.ring, false), ":focus-visible");
  d.rule(CALM, `.${dot}`, { transition: "none" });
  const bar = d.helper("slides-line", { position: "relative", display: "block", width: "100%", height: "0.1875rem", overflow: "hidden", "border-radius": ROUND, background: line });
  // `--p`: how much of the slide's time has passed, written by the runtime.
  const progress = d.helper("slides-progress", { position: "absolute", "inset-block": "0", "inset-inline-start": "0", display: "block", width: "calc(var(--p, 0) * 100%)", background: fill });
  return [
    `    {% for i in (1..${count}) %}`,
    `      <button class="${dot}" data-carousel-dot="{{ forloop.index0 }}" aria-current="{{ forloop.first }}" aria-label="{{ 'slide' | t }} {{ i }}"><span class="${bar}"><span class="${progress}"></span></span></button>`,
    `    {% endfor %}`,
  ];
};

const playButton = (d: DrawContext, classes: string, icon: string) => {
  const pause = d.helper("slides-pause", {});
  const play = d.helper("slides-play", { display: "none" });
  d.helper("slides-pause", { display: "none" }, '[aria-pressed="true"] &');
  d.helper("slides-play", { display: "block" }, '[aria-pressed="true"] &');
  return `<button class="${classes}" data-carousel-play aria-pressed="false" aria-label="{{ 'pause_slides' | t }}">${iconSvg("pause", d, `${icon} ${pause}`)}${iconSvg("play", d, `${icon} ${play}`)}</button>`;
};

const arrow = (d: DrawContext, to: "previous" | "next", classes: string, icon: string) => {
  const back = to === "previous";
  // Back points to the start side: right in Arabic, left in English.
  const side = d.helper(`slides-${to}`, { scale: "-1 1" }, `${back ? ":dir(rtl)" : ":dir(ltr)"} .${icon}`);
  return `<button class="${classes} ${side}" data-carousel-go="${back ? -1 : 1}" aria-label="{{ '${to}' | t }}">${iconSvg("arrow-left", d, icon)}</button>`;
};

/** One bar at the bottom: the dots, pause, back and next. */
function barControls(count: number, d: DrawContext): string[] {
  const bar = d.helper("slides-bar", {
    position: "absolute", "inset-inline": "0", bottom: "1.75rem", display: "none", "align-items": "center", gap: "0.5rem", width: "100%", "max-width": "var(--sf-max-width, 1280px)",
    "margin-inline": "auto", "padding-inline": "4rem", "pointer-events": "none",
  });
  d.rule(PHONE, `.${bar}`, { bottom: "1.25rem", "padding-inline": "1.25rem" });
  whenReady(d, { display: "flex" }, "slides-bar");
  const group = d.helper("slides-dots", { display: "flex", "align-items": "center", gap: "0.375rem", "margin-inline-end": "auto", "padding-inline": "0.5rem", "border-radius": ROUND, ...GLASS, "pointer-events": "auto" });
  const button = d.helper("slides-button", {
    display: "inline-grid", "place-items": "center", width: "2.75rem", height: "2.75rem", border: "1px solid rgb(255 255 255 / 0.5)", "border-radius": ROUND, ...GLASS, color: "#fff", transition: COLORS, "pointer-events": "auto",
  });
  d.helper("slides-button", { background: "rgb(255 255 255 / 0.2)" }, ":hover");
  d.helper("slides-button", focusRing("#fff"), ":focus-visible");
  d.rule(SMALL, `.${button}[data-carousel-go]`, { display: "none" });
  const icon = d.helper("slides-icon", { width: "1rem", height: "1rem" });
  return [
    `<div class="${bar}" data-carousel-bar>`,
    `  <div class="${group}">`,
    ...dots(count, d, "rgb(255 255 255 / 0.4)", "#fff", { dot: { width: "1.75rem", height: "1.75rem" }, on: { width: "3.25rem" }, ring: "#fff" }),
    `  </div>`,
    `  ${playButton(d, button, icon)}`,
    `  ${arrow(d, "previous", button, icon)}`,
    `  ${arrow(d, "next", button, icon)}`,
    `</div>`,
  ];
}

/** Arrows at the two edges, and the dots with pause in the middle. */
function sideControls(count: number, d: DrawContext): string[] {
  const ink = "var(--sf-ink, #111)";
  const button = d.helper("slides-button", {
    position: "absolute", top: "50%", display: "none", "place-items": "center", width: "2.75rem", height: "2.75rem", translate: "0 -50%", "border-radius": ROUND, ...PAPER_GLASS, color: ink, "box-shadow": SHADOW_SM, transition: COLORS, "pointer-events": "auto",
  });
  d.helper("slides-button", { background: "var(--sf-paper, #fff)" }, ":hover");
  d.helper("slides-button", focusRing(ink), ":focus-visible");
  d.rule("@media (min-width: 640px)", `.${d.name}[data-carousel-ready] .${button}`, { display: "inline-grid" });
  const icon = d.helper("slides-icon", { width: "1rem", height: "1rem" });
  const arrows = [arrow(d, "previous", button, icon), arrow(d, "next", button, icon)];
  for (const [to, side] of [["previous", "inset-inline-start"], ["next", "inset-inline-end"]] as const) {
    d.rule(PHONE, `.${d.helper(`slides-${to}`, { [side]: "1.5rem" })}`, { [side]: "1rem" });
  }
  const bar = d.helper("slides-bar", { position: "absolute", "inset-inline": "0", bottom: "1.5rem", display: "none", "align-items": "center", "justify-content": "center", gap: "0.5rem", "pointer-events": "none" });
  d.rule(PHONE, `.${bar}`, { bottom: "1rem" });
  whenReady(d, { display: "flex" }, "slides-bar");
  const group = d.helper("slides-dots", { display: "flex", "align-items": "center", gap: "0.25rem", "padding-inline": "0.5rem", "border-radius": ROUND, ...PAPER_GLASS, "box-shadow": SHADOW_SM, "pointer-events": "auto" });
  const small = d.helper("slides-play-button", { display: "grid", "place-items": "center", width: "1.75rem", height: "1.75rem", color: ink, cursor: "pointer" });
  d.helper("slides-play-button", focusRing(ink, false), ":focus-visible");
  const playIcon = d.helper("slides-play-icon", { width: "0.875rem", height: "0.875rem" });
  return [
    ...arrows,
    `<div class="${bar}" data-carousel-bar>`,
    `  <div class="${group}">`,
    ...dots(count, d, `color-mix(in srgb, ${ink} 25%, transparent)`, "var(--sf-brand, #111)", { dot: { width: "1.5rem", height: "1.75rem" }, on: { width: "2.5rem" }, ring: ink }),
    `    ${playButton(d, small, playIcon)}`,
    `  </div>`,
    `</div>`,
  ];
}

// ---------------------------------------------------------------------------
// Steps beside a photo
// ---------------------------------------------------------------------------

/** The renderer's marks of steps and progress bars, by node id, and the step photos (they only fade into each other). */
export function stepMarks(root: ComponentNode): { marks: Map<string, string>; photos: ReadonlyMap<string, number> } {
  const plan = planScroll(root, undefined);
  const marks = new Map<string, string>();
  const add = (id: string, name: string, value?: string | number) => marks.set(id, `${marks.get(id) ?? ""} data-sf-${name}${value === undefined ? "" : `="${value}"`}`);
  if (!plan) return { marks, photos: new Map() };
  for (const [id, count] of plan.steps) add(id, "steps", count);
  for (const [id, step] of plan.stepItems) add(id, "step-item", step);
  for (const [id, step] of plan.stepMedia) add(id, "step-media", step);
  for (const id of plan.stepsMedia) add(id, "steps-media");
  for (const id of plan.stepOwn) add(id, "step-own");
  let bars = 0;
  const visit = (node: ComponentNode) => {
    if (plan.effects.get(node.id) === "progress") {
      bars++;
      add(node.id, "scroll", "progress");
      if (node.props.axis === "vertical") add(node.id, "axis", "y");
    }
    node.children.forEach(visit);
  };
  visit(root);
  if (bars && plan.track) add(root.id, "track");
  return { marks, photos: plan.stepMedia };
}

// ---------------------------------------------------------------------------
// Before and after
// ---------------------------------------------------------------------------

const drawBeforeAfter: NodeHandler["draw"] = (node, d) => {
  const { pad } = d;
  const start = d.addField("start", { type: "range", label: { ar: "مكان الفاصل", en: "Where the handle starts" }, min: BEFORE_AFTER.min, max: BEFORE_AFTER.max, step: 1, unit: "%" }, beforeAfterStart(node.props.start));
  const [before, after] = node.children as [ComponentNode, ComponentNode];
  const layer = d.helper("after", {});
  const over = d.helper("before", { position: "absolute", inset: "0", "z-index": "1" });
  // `:where`: the photos' own styles win, as over the renderer's classes.
  d.rule(null, `:where(.${layer}) > *, :where(.${over}) > *`, { width: "100%", height: "100%" });
  d.rule(null, `:where(.${over}) img`, { width: "100%", height: "100%", "object-fit": "cover" });
  const rail = d.helper("compare-rail", { position: "absolute", inset: "0", "z-index": "2", "pointer-events": "none" });
  for (const [dir, rtl] of [[":dir(ltr)", false], [":dir(rtl)", true]] as const) {
    d.helper("before", { "clip-path": beforeClip(rtl) }, dir);
    d.helper("compare-rail", { transform: handleShift(rtl) }, dir);
  }
  const handle = d.helper("compare-handle", {
    position: "absolute", "inset-block": "0", "inset-inline-start": "0", display: "grid", "place-items": "center", width: "2.75rem", "margin-inline-start": "-1.375rem", outline: "none", cursor: "ew-resize", "touch-action": "none", "pointer-events": "auto",
  });
  const line = d.helper("compare-line", { position: "absolute", "inset-block": "0", "inset-inline-start": "50%", width: "0.125rem", "margin-inline-start": "-1px", background: "#fff", "box-shadow": "0 0 0 1px rgb(0 0 0 / 0.15)" });
  const knob = d.helper("compare-knob", {
    position: "relative", display: "grid", "place-items": "center", width: "2.5rem", height: "2.5rem", "border-radius": ROUND, background: "#fff", color: "#000", "box-shadow": `0 0 0 1px rgb(0 0 0 / 0.1), ${SHADOW_MD}`,
  });
  d.helper("compare-knob", focusRing("var(--sf-brand, #111)"), ":focus-visible > &");
  const icon = d.helper("compare-icon", { width: "1.25rem", height: "1.25rem" });
  return [
    `${pad}<div ${d.attrs} data-sf-ba style="${BEFORE_AFTER_VAR}: {{ ${start} }}%">`,
    `${pad}  <div class="${layer}" data-sf-ba-layer="after">`,
    d.draw(after, d.depth + 2),
    `${pad}  </div>`,
    `${pad}  <div class="${over}" data-sf-ba-layer="before">`,
    d.draw(before, d.depth + 2),
    `${pad}  </div>`,
    `${pad}  <div class="${rail}" data-sf-ba-rail>`,
    `${pad}    <div class="${handle}" data-sf-ba-handle role="slider" tabindex="0" aria-orientation="horizontal" aria-label="{{ 'compare_handle' | t }}" aria-valuemin="${BEFORE_AFTER.min}" aria-valuemax="${BEFORE_AFTER.max}" aria-valuenow="{{ ${start} }}">`,
    `${pad}      <span class="${line}" aria-hidden="true"></span>`,
    `${pad}      <span class="${knob}" aria-hidden="true">${iconSvg("chevrons-left-right", d, icon)}</span>`,
    `${pad}    </div>`,
    `${pad}  </div>`,
    `${pad}</div>`,
  ].join("\n");
};

// ---------------------------------------------------------------------------
// Photo dots
// ---------------------------------------------------------------------------

/** A dot's text in Liquid: what it holds is its own, or a store product's. */
type Dot = { name: string; inside: (pad: string) => string[]; when: string; before?: string };

function noteDot(node: ComponentNode, d: DrawContext, id: string, label: Text): Dot {
  const { defaultLocale } = d.options;
  const title = d.addField(`${id}_title`, { type: "text", label: suffix(label, "العنوان", "title") }, textOf(node, "title", defaultLocale));
  const body = d.addField(`${id}_text`, { type: "textarea", label: suffix(label, "النص", "text") }, textOf(node, "body", defaultLocale));
  const heading = d.helper("dot-title", { "font-size": "0.875rem", "font-weight": "600", "line-height": "calc(1.25 / 0.875)" });
  const text = d.helper("dot-text", { "margin-top": "0.25rem", color: "var(--sf-muted)", "font-size": "0.875rem", "line-height": "1.625", "white-space": "pre-line" });
  return {
    when: `${title} != blank or ${body} != blank`,
    name: `{% if ${title} != blank %}{{ ${title} }}{% else %}{{ 'show_details' | t }}{% endif %}`,
    inside: (pad) => [`${pad}{% if ${title} != blank %}<p class="${heading}">{{ ${title} }}</p>{% endif %}`, `${pad}{% if ${body} != blank %}<p class="${text}">{{ ${body} }}</p>{% endif %}`],
  };
}

function productDot(node: ComponentNode, d: DrawContext, id: string, label: Text): Dot {
  const index = hotspotProductIndex(node.props.productIndex);
  const picked = str(node.props.productId);
  let product: string;
  if (picked) product = d.addField(`${id}_product`, { type: "product", label: suffix(label, "المنتج", "product") }, picked);
  else {
    // All dots of the section that show "the Nth newest" read one list.
    const value = { source: "newest", limit: 8 };
    const list = d.once("dot_products", () => d.addField("products", { type: "product_list", label: { ar: "منتجات النقاط", en: "Products on the photo" }, default: value }, value));
    product = `${list}[${index! - 1}]`;
  }
  const link = d.helper("dot-link", { display: "flex", "align-items": "center", gap: "0.75rem", "min-width": "0" });
  const frame = d.helper("dot-photo", { display: "block", "flex-shrink": "0", width: "3.5rem", height: "3.5rem", overflow: "hidden", "border-radius": "min(var(--sf-radius, 8px), 8px)", background: "var(--sf-shelf)" });
  const photo = d.helper("dot-image", { display: "block", width: "100%", height: "100%", "object-fit": "cover" });
  const info = d.helper("dot-info", { flex: "1", display: "block", "min-width": "0" });
  const title = d.helper("dot-name", { display: "block", overflow: "hidden", "font-size": "0.875rem", "font-weight": "600", "line-height": "calc(1.25 / 0.875)" });
  const price = d.helper("dot-price", { display: "block", "margin-top": "0.125rem", color: "var(--sf-brand)", "font-size": "0.875rem", "font-weight": "700", "line-height": "calc(1.25 / 0.875)" });
  const cart = d.helper("dot-cart", { display: "flex", "margin-top": "0.625rem" });
  const button = (pad: string) => LISTS.addToCart!.draw({ id: `${node.id}-cart`, type: "addToCart", props: {}, children: [] }, { ...d, attrs: `class="${cart}"`, pad });
  return {
    before: `{% assign product = ${product} %}`,
    when: "product",
    name: "{{ 'show_product' | t }}: {{ product.title }}",
    inside: (pad) => [
      `${pad}<a class="${link}" href="{{ product.url }}">`,
      `${pad}  {% if product.featured_image %}<span class="${frame}"><img class="${photo}" src="{{ product.featured_image | image_url }}" alt="" loading="lazy" decoding="async"></span>{% endif %}`,
      `${pad}  <span class="${info}"><span class="${title}">{{ product.title }}</span><span class="${price}">{{ product.price | money_with_symbol }}</span></span>`,
      `${pad}</a>`,
      button(pad),
    ],
  };
}

const drawHotspot: NodeHandler["draw"] = (node, d) => {
  const { pad } = d;
  const { id, label } = d.fieldBase();
  const kind = hotspotKind(node.props.kind);
  const dot = kind === "product" ? productDot(node, d, id, label) : noteDot(node, d, id, label);
  const point = hotspotPoint(node.props.x, node.props.y);
  const place = (axis: "x" | "y", ar: string, en: string) => d.addField(`${id}_${axis}`, { type: "number", label: suffix(label, ar, en), min: 0, max: 100 }, point[axis]);
  const x = place("x", "من اليسار %", "from the left, %");
  const y = place("y", "من الأعلى %", "from the top, %");

  const box = d.helper("dot", { display: "contents" });
  const pop = d.helper("dot-pop", { position: "absolute", "z-index": "20", display: "flex", "flex-direction": "column", "padding-block": "0.25rem", visibility: "hidden", opacity: "0", transition: "opacity .15s, visibility .15s" });
  const shown: Decls = { visibility: "visible", opacity: "1" };
  // Opened by the runtime; until it runs, by hover or focus.
  d.helper("dot-pop", shown, "[data-hs-open] > &");
  d.helper("dot-pop", shown, "[data-hs-static]:hover > &");
  d.helper("dot-pop", shown, "[data-hs-static]:focus-within > &");
  d.rule(CALM, `.${pop}`, { transition: "none" });
  // The note's place: `hotspot.lib.ts`, with the dot's place as variables. Under the dot in the photo's top half, over it below.
  const at = (px: number, py: number) => Object.entries(hotspotPopoverStyle({ x: px, y: py }));
  const css = (entries: [string, string][]): Decls => Object.fromEntries(entries.map(([key, value]) => [key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`), value]));
  const below = css(at(11, 22));
  const above = css(at(11, 88));
  const vary = (value: string, percent: string, by: string) => value.replace(percent, by);
  d.rule(null, `.${pop}`, { "--sf-hs-w": below["--sf-hs-w"]!, width: below.width!, left: vary(below.left!, "11%", "var(--x)") });
  const under = d.helper("dot-pop--below", { top: vary(below.top!, "22%", "var(--y)"), "max-height": vary(below["max-height"]!, "78%", "100% - var(--y)") });
  const over = d.helper("dot-pop--above", { bottom: vary(above.bottom!, "12%", "100% - var(--y)"), "max-height": vary(above["max-height"]!, "88%", "var(--y)") });
  const card = d.helper("dot-card", {
    "min-height": "0", "overflow-y": "auto", padding: "0.75rem", border: "1px solid var(--sf-line)", "border-radius": "var(--sf-radius, 12px)", background: "var(--sf-paper, #fff)", color: "var(--sf-ink, #111)",
    "box-shadow": "0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)", "text-align": "start",
  });
  const icon = d.helper("dot-icon", { width: "1rem", height: "1rem", transition: "rotate .15s" });
  d.helper("dot-icon", { rotate: "45deg" }, "[data-hs-open] &");
  d.rule(CALM, `.${icon}`, { transition: "none" });
  // A finger-sized target around the dot.
  d.rule(null, `.${d.name}::before`, { position: "absolute", inset: "-0.5rem", "border-radius": ROUND, content: '""' });
  d.rule(null, `.${d.name}:focus-visible`, focusRing("var(--sf-brand, #111)"));
  return [
    ...(dot.before ? [`${pad}${dot.before}`] : []),
    `${pad}{% if ${dot.when} %}`,
    `${pad}  <div class="${box}" data-sf-hotspot="${kind}" data-hs-static style="--x: {{ ${x} }}%; --y: {{ ${y} }}%">`,
    `${pad}    <button ${d.attrs} data-sf-hotspot-dot aria-label="${dot.name}" aria-expanded="false" aria-controls="${id}">${iconSvg("plus", d, icon)}</button>`,
    `${pad}    <div class="${pop} {% if ${y} > 50 %}${over}{% else %}${under}{% endif %}" id="${id}" data-sf-hotspot-pop role="group" aria-label="${dot.name}">`,
    `${pad}      <div class="${card}">`,
    ...dot.inside(`${pad}        `),
    `${pad}      </div>`,
    `${pad}    </div>`,
    `${pad}  </div>`,
    `${pad}{% endif %}`,
  ].join("\n");
};

// ---------------------------------------------------------------------------
// Marquee
// ---------------------------------------------------------------------------

const drawMarquee: NodeHandler["draw"] = (node, d) => {
  const { pad } = d;
  const speed = d.addField("speed", { type: "range", label: { ar: "مدة الدورة", en: "Time for one round" }, ...{ min: MARQUEE_SPEED.min, max: MARQUEE_SPEED.max }, step: 1, unit: "s" }, marqueeSeconds(node.props.speed));
  const track = d.helper("marquee-track", { display: "flex", gap: "var(--sf-mg)", width: "max-content" });
  const row = d.helper("marquee-row", { display: "flex", "flex-direction": "row", "align-items": "center", "justify-content": "space-around", gap: "var(--sf-mg)", "flex-shrink": "0", "min-width": "100vw" });
  // It stops under the pointer and while something in it has the focus.
  d.rule(null, `.${d.name}:hover .${track}, .${d.name}:focus-within .${track}`, { "animation-play-state": "paused" });
  return [
    `${pad}{% capture messages %}`,
    d.kids(d.depth + 1),
    `${pad}{% endcapture %}`,
    `${pad}<div ${d.attrs} style="--sf-marquee: {{ ${speed} }}s">`,
    `${pad}  <div class="${track}" data-marquee-track>`,
    `${pad}    <div class="${row}" data-marquee-row>{{ messages | raw }}</div>`,
    `${pad}    <div class="${row}" data-marquee-row data-marquee-copy aria-hidden="true" inert>{{ messages | raw }}</div>`,
    `${pad}  </div>`,
    `${pad}</div>`,
  ].join("\n");
};

// ---------------------------------------------------------------------------
// Counting numbers
// ---------------------------------------------------------------------------

/** A stat that counts up: its text for readers, a hidden copy that keeps the width, and the number that counts. */
const drawText: NodeHandler["draw"] = (node, d) => {
  const counts = node.props.role === "value" && node.props.countUp === true && !d.bound;
  const text = textOf(node, "text", d.options.defaultLocale);
  if (!counts || !(splitCount(text.ar) || splitCount(text.en))) return STILL.text!.draw(node, d);
  const value = textField(node, d, "text");
  const reader = d.helper("count-text", { position: "absolute", width: "1px", height: "1px", margin: "-1px", padding: "0", overflow: "hidden", "clip-path": "inset(50%)", "white-space": "nowrap" });
  const box = d.helper("count", { display: "inline-grid", "font-variant-numeric": "tabular-nums" });
  const space = d.helper("count-space", { "grid-area": "1/1", visibility: "hidden" });
  const live = d.helper("count-live", { "grid-area": "1/1" });
  return `${d.pad}<p ${d.attrs}><span data-sf-count><span class="${reader}">${value}</span><span class="${box}" aria-hidden="true"><span class="${space}">${value}</span><span class="${live}" data-sf-count-live>${value}</span></span></span></p>`;
};

// ---------------------------------------------------------------------------
// Store elements
// ---------------------------------------------------------------------------

/** `{% store_element 'type', name: value, … %}` with the node's class and entrance. */
function element(type: string, args: unknown[], d: DrawContext): string {
  const reveal = /data-reveal="([a-z-]+)"/.exec(d.motion)?.[1];
  return `${d.pad}{% store_element '${type}', ${[...args.filter(Boolean), `class: '${d.name}'`, reveal && `reveal: '${reveal}'`].filter(Boolean).join(", ")} %}`;
}

const VIDEO_SITES = { type: "video_url", accept: [...VIDEO_PROVIDERS] };

/** The link as the field holds it (a bare id or an address without https becomes the video's page); undefined without a video. */
function videoLink(value: unknown): string | undefined {
  const source = parseVideoUrl(value);
  if (!source) return undefined;
  const link = str(value).trim();
  return /^https?:\/\//i.test(link) ? link : videoPageUrl(source);
}

const seconds = (value: unknown) => (typeof value === "number" && Number.isInteger(value) && value > 0 ? value : undefined);

const drawVideo: NodeHandler["draw"] = (node, d) => {
  const { props } = node;
  const { id, label } = d.fieldBase();
  const poster = resolvePhotoSlot(str(props.poster), undefined);
  const url = d.addField(`${id}_url`, { ...VIDEO_SITES, label: suffix(label, "الرابط", "link") }, videoLink(props.url));
  const title = d.addField(`${id}_title`, { type: "text", label: suffix(label, "العنوان", "title") }, textOf(node, "title", d.options.defaultLocale));
  const image = d.addField(`${id}_image`, { type: "image_picker", label: suffix(label, "صورة الغلاف", "cover photo") }, poster || undefined);
  const args = [`url: ${url}`, `title: ${title}`, `poster: ${image}`];
  if (props.background === true) return element("video", [...args, "background: true"], d);
  const autoplay = d.addField(`${id}_autoplay`, { type: "checkbox", label: suffix(label, "يبدأ وحده بدون صوت", "starts by itself, muted") }, props.autoplay === true);
  return element(
    "video",
    [
      ...args,
      `autoplay: ${autoplay}`,
      (props.thumbnail === "custom" || props.thumbnail === "none") && `thumbnail: '${props.thumbnail}'`,
      props.muted === true && "muted: true",
      props.loop === true && "loop: true",
      props.controls === false && "controls: false",
      seconds(props.start) && `start: ${seconds(props.start)}`,
      seconds(props.end) && `end: ${seconds(props.end)}`,
    ],
    d,
  );
};

const drawPlaylist: NodeHandler["draw"] = (node, d) => {
  const label = (ar: string, en: string): Text => ({ ar, en });
  const videos = node.children.filter((child) => child.type === "videoItem");
  d.addBlocks({
    type: "video",
    name: label("فيديو", "Video"),
    settings: [
      { ...VIDEO_SITES, id: "url", label: label("الرابط", "Link") },
      { type: "text", id: "title", label: label("العنوان", "Title") },
      { type: "text", id: "duration", label: label("المدة", "Length") },
      { type: "image_picker", id: "poster", label: label("صورة الغلاف", "Cover photo") },
    ],
    values: videos.map((video) => ({
      url: videoLink(video.props.url),
      title: textOf(video, "title", d.options.defaultLocale),
      duration: textOf(video, "duration", d.options.defaultLocale),
      poster: resolvePhotoSlot(str(video.props.poster), undefined) || undefined,
    })),
  });
  const list = node.props.listPosition;
  return element("video_playlist", ["videos: section.blocks", (list === "start" || list === "below") && `list: '${list}'`, node.props.controls === false && "controls: false"], d);
};

const drawForm: NodeHandler["draw"] = (node, d) => {
  const form = d.addField("form", { type: "form", label: { ar: "النموذج", en: "Form" } }, str(node.props.formId) || undefined);
  // The renderer shows no section without its form; the editor shows it, so one can be picked.
  d.needs(`${form} or request.design_mode`);
  return element("form", [`form: ${form}`, node.props.layout === "inline" && "layout: 'inline'"], d);
};

const drawCountdown: NodeHandler["draw"] = (node, d) => {
  const ends = d.addField("ends_at", { type: "datetime", label: { ar: "ينتهي في", en: "Ends at" } }, countdownEnd(node.props.endsAt) === null ? undefined : new Date(str(node.props.endsAt)).toISOString());
  const caption = textOf(node, "caption", d.options.defaultLocale);
  const line = (caption.ar || caption.en) && d.addField("countdown_text", { type: "text", label: { ar: "نص العداد", en: "Countdown text" } }, caption);
  return element("countdown", [`ends_at: ${ends}`, line && `caption: ${line}`], d);
};

/**
 * What only the whole section shows: the runtimes' parts it can have once
 * (their helper classes, and the section's blocks), and the scroll effect that
 * pins the section and lays its cards out in one sliding row.
 */
export function interactiveBlockers(root: ComponentNode, style: unknown): ConvertBlocker[] {
  const count = (type: string, node = root): number => (node.type === type ? 1 : 0) + node.children.reduce((n, child) => n + count(type, child), 0);
  const found: ConvertBlocker[] = [];
  if (count("carousel") > 1) found.push("carousel");
  if (count("videoPlaylist") > 1) found.push("video");
  if (normalizeShell((style as { shell?: unknown } | undefined)?.shell)?.scrollEffect === "horizontal" && planScroll(root, "horizontal")?.horizontal) found.push("motion");
  return found;
}

const hasOwnStyle = (node: ComponentNode) => Boolean(Object.keys(node.style ?? {}).length || Object.keys(node.breakpointStyles ?? {}).length);

const DOT_LOOK: Decls = {
  position: "absolute", left: "var(--x)", top: "var(--y)", "z-index": "10", display: "grid", "place-items": "center", width: "1.75rem", height: "1.75rem", translate: "-50% -50%", "border-radius": ROUND,
  background: "var(--sf-paper, #fff)", color: "var(--sf-ink, #111)", "box-shadow": `0 0 0 2px var(--sf-brand, #111), ${SHADOW_MD}`, cursor: "pointer",
};

export const INTERACTIVE: Handlers = {
  carousel: {
    base: { css: { position: "relative", "min-width": "0", overflow: "hidden" } },
    // The runtime takes everything in the track for a slide.
    blocker: (node) => (node.children.length && node.children.every((child) => child.type === "slide") ? null : "carousel"),
    draw: drawCarousel,
  },
  slide: {
    base: { css: { position: "relative", display: "flex", "flex-direction": "column", "flex-shrink": "0", width: "100%", "min-width": "0", "scroll-snap-align": "start", "scroll-snap-stop": "always" } },
    draw: (_node, d) => d.box("div").replace(d.attrs, `${d.attrs} data-carousel-slide aria-roledescription="slide"`),
  },
  beforeAfter: {
    base: { css: { position: "relative", isolation: "isolate", "min-width": "0", overflow: "hidden", "touch-action": "pan-y", "user-select": "none" } },
    blocker: (node) => (node.children.length >= 2 && !node.children.slice(0, 2).some((child) => holds(child, STORE_ELEMENT_NODES)) ? null : "motion"),
    draw: drawBeforeAfter,
  },
  hotspot: {
    base: { css: DOT_LOOK },
    // A product dot with no product set up draws nothing.
    blocker: (node) => (hotspotKind(node.props.kind) === "product" && !str(node.props.productId) && !hotspotProductIndex(node.props.productIndex) ? "products" : null),
    draw: drawHotspot,
  },
  marquee: {
    base: (node) => {
      const gap = normalizeStyle(node.style).gap;
      return { css: { "--sf-mg": `${typeof gap === "number" ? Math.min(160, Math.max(0, gap)) : 40}px`, "min-width": "0", "overflow-x": "clip", "padding-block": "0.12em" } };
    },
    // Its row is printed twice: a form or a video can't be.
    blocker: (node) => (holds(node, STORE_ELEMENT_NODES) ? "motion" : null),
    draw: drawMarquee,
  },
  // A box holding photo dots is what they are placed in.
  div: {
    ...STILL.div!,
    base: (node) => {
      const own = STILL.div!.base;
      const { css, ...rest } = typeof own === "function" ? own(node) : own;
      return { ...rest, css: node.children.some((child) => child.type === "hotspot") ? { ...css, position: "relative" } : css };
    },
  },
  text: { ...STILL.text!, draw: drawText },
  storeForm: { base: { css: {} }, draw: drawForm },
  video: { base: { css: {} }, draw: drawVideo },
  videoPlaylist: {
    base: { css: {} },
    // A playlist in code never frames a "file" address (`draw-store-elements.tsx`).
    blocker: (node) => (node.children.some((child) => child.type !== "videoItem" || hasOwnStyle(child) || parseVideoUrl(str(child.props.url))?.provider === "file") ? "video" : null),
    draw: drawPlaylist,
  },
  // Drawn by its playlist; on its own the renderer shows nothing.
  videoItem: { base: { css: {} }, draw: () => "" },
  countdown: { base: { css: {} }, draw: drawCountdown },
};
