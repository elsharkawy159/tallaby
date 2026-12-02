/**
 * What the page's scripts did, without the scripts (code-blocks design §4.7):
 * questions open as `<details>`, a menu button becomes a `toggle`, a slider
 * becomes a row to swipe, and whatever else waited for a script to show it is
 * shown. A pop-up that only a script opened goes, with a note.
 */
import { addClass, childEls, classList, createEl, elementBefore, elements, hasAncestor, hasClass, hints, isBlank, remove, removeClass, setClasses, textOf, wrap, type El, type Node } from "./dom";
import { addStyle, CHECKBOX_TOGGLE } from "./content";
import { CART_PLACE, note, renameTag, type Page } from "./page";
import { classChanges, functionBody } from "./scripts";
import { splitTop } from "./css";
import type { Hidden, StyleReader } from "./styles";
import { spend } from "./work";

/** Rules for the classes this file gives elements. Unused ones never reach a section. */
export const BEHAVIOUR_CSS = `
.tl-question { cursor: pointer; list-style: none; }
.tl-question::-webkit-details-marker { display: none; }
:where(.tl-question) { text-align: start; }
.tl-answer.tl-answer { max-height: none !important; height: auto !important; opacity: 1 !important; visibility: visible !important; overflow: visible !important; }
.tl-answer-grid.tl-answer-grid { grid-template-rows: 1fr !important; }
.tl-answer-block.tl-answer-block { display: block !important; }
.tl-visible.tl-visible { opacity: 1 !important; visibility: visible !important; }
.tl-still.tl-still { transform: none !important; translate: none !important; scale: none !important; }
.tl-block.tl-block { display: block !important; }
.tl-tall.tl-tall { max-height: none !important; height: auto !important; grid-template-rows: 1fr !important; }
.tl-track.tl-track { display: flex !important; flex-wrap: nowrap !important; overflow-x: auto !important; transform: none !important; scroll-snap-type: x mandatory; scrollbar-width: thin; width: 100% !important; max-width: 100%; }
.tl-slide.tl-slide { flex: 0 0 auto !important; scroll-snap-align: start; position: relative !important; inset: auto !important; opacity: 1 !important; visibility: visible !important; transform: none !important; }
.tl-slide-own.tl-slide-own { scroll-snap-align: start; flex-shrink: 0 !important; }
.tl-panel.tl-panel { position: static !important; transform: none !important; translate: none !important; inset: auto !important; width: 100% !important; max-width: none !important; height: auto !important; opacity: 1 !important; visibility: visible !important; }
.tl-sticky.tl-sticky { position: relative !important; }
`;

const CONTENT_TAGS = new Set(["img", "svg"]);
const hasContent = (el: El): boolean => textOf(el, 5) !== "" || elements(el).some((c) => CONTENT_TAGS.has(c.tag));

/** Utilities that hide, and those that only shift what is about to appear. */
const HIDING_UTILITY = /^(?:hidden|invisible|opacity-0|max-h-0|h-0|scale-0|grid-rows-\[0fr\]|d-none|collapse)$/;
const SHIFT_UTILITY = /^-?(?:translate-[xy]?-?[\w./[\]%]+|scale-[\w[\].]+|rotate-[\w[\]]+|blur(?:-\w+)?|opacity-0)$/;
const STATE_NAMES = ["active", "show", "shown", "visible", "open", "opened", "in-view", "inview", "is-visible", "is-active", "is-open", "revealed", "reveal-visible", "animate", "animated", "appear", "expanded", "in", "loaded", "fade-in", "current"];

// ---------------------------------------------------------------------------
// Showing one element
// ---------------------------------------------------------------------------

type StateMatch = { target: El; name: string };

/** The class that shows `el` when the script puts it on the element, an ancestor or the sibling before. */
function findState(page: Page, el: El, states: readonly string[]): StateMatch | null {
  const { styles } = page;
  const targets: El[] = [el];
  for (let at = el.parent, i = 0; at && i < 4; at = at.parent, i++) targets.push(at);
  const before = elementBefore(el);
  if (before) targets.push(before);
  for (const name of states) {
    for (const target of targets) {
      if (!hasClass(target, name) && !styles.hidden(el, { el: target, name })) return { target, name };
    }
  }
  return null;
}

function statesOf(page: Page): string[] {
  return [...new Set([...page.scripts.added, ...STATE_NAMES])].filter((name) => page.styles.classes.has(name)).slice(0, 24);
}

/** The one class that hides it, when a single-class rule does. */
function hidingClass(hidden: Hidden): string | null {
  const compound = hidden.applied?.sel?.compounds;
  return compound?.length === 1 && compound[0]!.classes.length === 1 && compound[0]!.tag === null ? compound[0]!.classes[0]! : null;
}

/** Makes a hidden element visible for good. */
function show(page: Page, el: El, first: Hidden, state: StateMatch | null): void {
  const moved = first.applied?.rule?.decls.some((d) => /^(?:transform|translate|scale)$/.test(d.prop)) ?? false;
  for (let hidden: Hidden | null = first, tries = 0; hidden && tries < 6; hidden = page.styles.hidden(el), tries++) {
    const name = hidingClass(hidden);
    if (hidden.by === "attribute") el.attrs.delete("hidden");
    else if (hidden.applied && !hidden.applied.rule) {
      const kept = splitTop(el.attrs.get("style") ?? "", ";").filter((part) => !/^\s*(?:display\s*:\s*none|visibility\s*:|opacity\s*:|max-height\s*:\s*0|height\s*:\s*0|transform\s*:)/i.test(part) && part.trim());
      if (kept.length) el.attrs.set("style", kept.join(";"));
      else el.attrs.delete("style");
    } else if (name && (HIDING_UTILITY.test(name) || page.scripts.removed.has(name))) {
      removeClass(el, (c) => c === name || (SHIFT_UTILITY.test(c) && page.scripts.removed.has(c)));
      // `opacity-0 translate-y-8` whose script only adds `opacity-100 translate-y-0`.
      if (name === "opacity-0") removeClass(el, (c) => /^-?translate-[xy]-/.test(c) && page.scripts.added.has(`${c.replace(/^-/, "").replace(/-[^-]+$/, "")}-0`));
    } else if (state && tries < 2) {
      addClass(state.target, state.name);
      state = null;
    } else {
      addClass(el, { opacity: "tl-visible", visibility: "tl-visible", display: "tl-block", size: "tl-tall" }[hidden.by]!);
      if (moved) addClass(el, "tl-still");
      return;
    }
  }
}

// ---------------------------------------------------------------------------
// Questions
// ---------------------------------------------------------------------------

const QUESTION_HINT = /question|accordion|toggle|trigger|collaps|faq|summary|__?head|header|title|btn|button/;
const MENU_HINT = /(?:^|[\s_-])(?:menu|nav|navbar|navigation|burger|hamburger|sidebar|drawer|links|navlinks)(?:$|[\s_-])|menu|hamburger|القائمة/;

const isButton = (el: El) => el.tag === "button" || el.attrs.get("role") === "button" || el.attrs.has("onclick");
const isMenu = (el: El) => el.tag === "nav" || MENU_HINT.test(hints(el)) || hasAncestor(el, (a) => a.tag === "header" || a.tag === "nav" || /(?:^|[\s_-])(?:navbar|header)(?:$|[\s_-])/.test(hints(a)));

function isQuestion(el: El): boolean {
  if (!textOf(el, 5)) return false;
  return isButton(el) || QUESTION_HINT.test(hints(el)) || elements(el).some(isButton) || (/^h[2-6]$/.test(el.tag) && el.attrs.has("class"));
}

function makeDetails(page: Page, item: El | null, question: El, answer: El, open: boolean, states: readonly string[]): void {
  const { styles } = page;
  const hidden = styles.hidden(answer);
  const state = hidden && findState(page, answer, states);
  let details = item;
  if (!details) {
    const siblings = question.parent!.children;
    const between: Node[] = siblings.slice(siblings.indexOf(question), siblings.indexOf(answer) + 1);
    details = createEl("details");
    wrap(between, details);
  } else {
    if (state && state.target === item) for (const name of classList(details)) if (name !== state.name) page.openStates.set(name, state.name);
    renameTag(page, details, "details");
  }
  spend(page.openStates.size);
  for (const name of states) if (page.openStates.size) removeClass(details, (c) => c === name && [...page.openStates.values()].includes(c));
  if (open) details.attrs.set("open", "");

  for (const inner of elements(question)) if (inner.tag === "button") renameTag(page, inner, "span");
  if (/^h[1-6]$/.test(question.tag)) {
    const summary = createEl("summary", { class: "tl-question" });
    wrap([question], summary);
  } else {
    renameTag(page, question, "summary");
    addClass(question, "tl-question");
  }
  for (const el of [question, ...elements(question)]) for (const name of ["onclick", "aria-expanded", "aria-controls", "role"]) el.attrs.delete(name);

  if (state && state.target === answer) addClass(answer, state.name);
  else if (hidden) {
    const name = hidingClass(hidden);
    if (name && HIDING_UTILITY.test(name)) removeClass(answer, (c) => c === name);
  }
  answer.attrs.delete("hidden");
  if (/display\s*:\s*none|max-height\s*:\s*0/i.test(answer.attrs.get("style") ?? "")) answer.attrs.delete("style");
  addClass(answer, "tl-answer");
  const left = styles.hidden(answer);
  if (left?.by === "display") addClass(answer, "tl-answer-block");
  if (styles.read(answer).has("grid-template-rows")) addClass(answer, "tl-answer-grid");
}

/** Question and answer pairs a script opened: `<div><button>Q</button><div hidden>A</div></div>`, or the pairs side by side. */
function convertQuestions(page: Page, states: readonly string[]): void {
  const { styles } = page;
  type Pair = { item: El | null; question: El; answer: El };
  const pairOf = (answer: El): Pair | null => {
    const parent = answer.parent;
    if (!parent || hasAncestor(answer, (a) => a.tag === "details")) return null;
    const question = elementBefore(answer);
    if (!question || !isQuestion(question) || isMenu(answer) || /^(?:a|li|tr|td|img|svg)$/.test(question.tag)) return null;
    return { item: childEls(parent).length === 2 && parent !== page.root && !/^(?:section|main|li|td|article)$/.test(parent.tag) ? parent : null, question, answer };
  };
  const done = new Set<El>();
  for (const answer of elements(page.root)) {
    if (done.has(answer) || !answer.parent || !textOf(answer, 5)) continue;
    const hidden = styles.hidden(answer);
    if (!hidden || hidden.by === "opacity" || styles.shownByCss(answer, hidden) || styles.isPopup(answer)) continue;
    const pair = pairOf(answer);
    if (!pair) continue;
    // The same rows around it, with the one that starts open.
    const container = pair.item?.parent ?? answer.parent;
    const pairs: Pair[] = [];
    if (pair.item) {
      const kind = classList(pair.item)[0] ?? "";
      for (const item of childEls(container)) {
        const own = childEls(item);
        if (item.tag === pair.item.tag && (classList(item)[0] ?? "") === kind && own.length === 2 && isQuestion(own[0]!) && textOf(own[1]!, 5)) pairs.push({ item, question: own[0]!, answer: own[1]! });
      }
    } else pairs.push(pair);
    let count = 0;
    for (const p of pairs) {
      if (done.has(p.answer)) continue;
      const open = !styles.hidden(p.answer);
      makeDetails(page, p.item, p.question, p.answer, open, states);
      done.add(p.answer);
      count++;
    }
    note(page, "faq_converted", container, count);
  }
}

// ---------------------------------------------------------------------------
// Menus and pop-ups
// ---------------------------------------------------------------------------

/** Elements a simple selector of a script means (`#id`, `.a.b`, the last part of a longer one). */
function find(page: Page, selector: string): El[] {
  const last = selector.trim().split(/[\s>+~]+/).pop() ?? "";
  const id = /^#([\w-]+)$/.exec(last)?.[1];
  const classes = [...last.matchAll(/\.([\w-]+)/g)].map((m) => m[1]!);
  const tag = /^[a-z][a-z0-9]*/i.exec(last)?.[0]?.toLowerCase();
  if (!id && !classes.length) return [];
  return elements(page.root).filter((el) => (id ? el.attrs.get("id") === id : classes.every((c) => hasClass(el, c)) && (!tag || el.tag === tag)));
}

type Trigger = { el: El; changes: ReturnType<typeof classChanges> };

function triggersOf(page: Page): Trigger[] {
  const out: Trigger[] = [];
  const { scripts } = page;
  const read = new Map<string, Trigger["changes"]>();
  for (const click of scripts.clicks) {
    const changes = classChanges(click.body, scripts);
    for (const el of find(page, click.selector).slice(0, 20)) out.push({ el, changes });
  }
  for (const el of elements(page.root)) {
    const handler = el.attrs.get("onclick")?.slice(0, 1000);
    if (!handler) continue;
    const called = /([A-Za-z_$][\w$]{0,60})\s*\(/.exec(handler)?.[1];
    const body = `${handler};${called ? functionBody(scripts, called) : ""}`;
    let changes = read.get(body);
    if (!changes) read.set(body, (changes = classChanges(body, scripts)));
    out.push({ el, changes });
  }
  return out;
}

const POPUP_HINT = /modal|popup|pop-up|overlay|lightbox|drawer|toast|offcanvas|backdrop|cart-?(?:sidebar|panel|drawer)|side-?cart|notification|snackbar|cookie|quick-?view|chat-?(?:box|window)/;

function convertMenus(page: Page, states: readonly string[]): Set<El> {
  const { styles } = page;
  const panels = new Set<El>();
  const connect = (trigger: El, panel: El, names: readonly string[]) => {
    if (!panel.attrs.get("id")) {
      const taken = new Set(elements(page.root).map((el) => el.attrs.get("id")));
      let id = "menu";
      for (let i = 2; taken.has(id); i++) id = `menu-${i}`;
      panel.attrs.set("id", id);
    }
    trigger.attrs.set("data-tl-action", "toggle");
    trigger.attrs.set("data-tl-target", panel.attrs.get("id")!);
    trigger.attrs.delete("onclick");
    trigger.attrs.delete("href");
    if (trigger.tag === "a") renameTag(page, trigger, "button");
    if (panels.has(panel)) return;
    panels.add(panel);
    const outOfView = styles.isOffScreen(panel);
    const hidden = styles.hidden(panel);
    // The state the script put it in; what opens it is the store's own runtime.
    for (const name of names) if (page.styles.classes.has(name) && !HIDING_UTILITY.test(name)) addClass(panel, name);
    if (hidden) {
      const still = styles.hidden(panel);
      if (still && !styles.shownByCss(panel, still)) show(page, panel, still, findState(page, panel, states));
      else if (still) removeClass(panel, (c) => c === hidingClass(still) && HIDING_UTILITY.test(c));
    }
    if (outOfView || styles.isPopup(panel)) addClass(panel, "tl-panel");
    note(page, "menu_converted", panel);
  };

  for (const { el, changes } of triggersOf(page)) {
    if (!el.parent || el.attrs.has("data-tl-action")) continue;
    for (const change of changes) {
      const panel = change.target ? find(page, change.target)[0] : undefined;
      if (!panel || panel === el || hasAncestor(panel, (a) => a === el)) continue;
      const closes = hasAncestor(el, (a) => a === panel);
      const name = hints(panel);
      if (CART_PLACE.test(name) || (POPUP_HINT.test(name) && !MENU_HINT.test(name))) continue;
      const waits = styles.hidden(panel) !== null || styles.isOffScreen(panel) || styles.hiddenOnSomeScreens(panel);
      if (!waits || !(isMenu(panel) || MENU_HINT.test(`${hints(el)} ${(el.attrs.get("aria-label") ?? "").toLowerCase()}`)) || !hasContent(panel)) continue;
      if (closes && !panels.has(panel)) continue;
      connect(el, panel, change.method === "remove" ? [] : change.classes);
      break;
    }
  }

  // A burger with no handler we could read, next to a menu that phones hide.
  for (const el of elements(page.root)) {
    if (el.attrs.has("data-tl-action") || !el.parent || textOf(el, 20).replace(/[☰≡]/g, "")) continue;
    if (!el.attrs.has(CHECKBOX_TOGGLE) && !/burger|menu-?(?:btn|button|toggle|icon)|nav-?toggle|navbar-toggler/.test(`${hints(el)} ${(el.attrs.get("aria-label") ?? "").toLowerCase().replace(/\s/g, "-")}`)) continue;
    let bar: El | null = el.parent;
    for (let i = 0; bar && i < 4; i++, bar = bar.parent) {
      const panel = elements(bar).find((c) => (c.tag === "ul" || c.tag === "nav" || MENU_HINT.test(hints(c))) && c !== el && !hasAncestor(el, (a) => a === c) && !hasAncestor(c, (a) => a === el) && hasContent(c) && (styles.hiddenOnSomeScreens(c) || styles.hidden(c)));
      if (!panel) continue;
      connect(el, panel, [...page.scripts.added].filter((s) => states.includes(s)).slice(0, 1));
      break;
    }
  }
  return panels;
}

function removePopups(page: Page, panels: ReadonlySet<El>): void {
  const { styles } = page;
  for (const el of elements(page.root)) {
    if (!el.parent || panels.has(el) || hasAncestor(el, (a) => panels.has(a))) continue;
    const named = POPUP_HINT.test(hints(el)) || CART_PLACE.test(hints(el));
    const fixed = styles.isPopup(el);
    if (!named && !fixed) continue;
    const position = styles.read(el).get("position")?.value;
    if (position !== "fixed" && !(position === "absolute" && named) && !(el.attrs.get("role") === "dialog")) continue;
    const hidden = styles.hidden(el);
    if (!(hidden && !styles.shownByCss(el, hidden)) && !styles.isOffScreen(el)) continue;
    // Card overlays (`absolute`, shown on hover) are not pop-ups; `shownByCss` kept those.
    const parent = el.parent;
    const real = hasContent(el) && (textOf(el, 30).length > 2 || named);
    remove(el);
    if (real) note(page, "popups_removed", parent === page.root ? null : parent);
  }
}

// ---------------------------------------------------------------------------
// Sliders
// ---------------------------------------------------------------------------

/** Track → slide class of the slider libraries AI pages load. */
const LIBRARY_TRACK = /^(?:swiper-wrapper|splide__list|glide__slides|carousel-inner|embla__container|keen-slider|owl-carousel|slick-slider|slick-track|flickity-slider)$/;
const CONTROL = /swiper-(?:button|pagination|scrollbar)|splide__(?:arrow|pagination)|glide__(?:arrow|bullet)|carousel-(?:control|indicators)|slick-(?:arrow|dots|prev|next)|(?:^|[\s_-])(?:prev|next|arrows?|dots?|bullets?|indicators?|pagination|slider-(?:btn|nav|controls?))(?:$|[\s_-])|(?:prev|next)(?:btn|button|slide)/;
const ARROW = /^[\s‹›❮❯←→<>«»◀▶◄►⟨⟩]*$/;

function convertSliders(page: Page): void {
  const { styles, scripts } = page;
  const tracks = new Map<El, "library" | "own" | "fade">();
  for (const el of elements(page.root)) {
    if (classList(el).some((c) => LIBRARY_TRACK.test(c)) && childEls(el).length > 1) tracks.set(el, "library");
  }
  for (const selector of scripts.moved) {
    for (const el of find(page, selector).slice(0, 3)) if (childEls(el).length > 1 && styles.read(el).get("display")?.value === "flex") tracks.set(el, "own");
  }
  for (const el of elements(page.root)) {
    if (tracks.has(el) || hasAncestor(el, (a) => tracks.has(a))) continue;
    const slides = childEls(el);
    if (slides.length < 2) continue;
    // `.slide { position: absolute; opacity: 0 }` `.slide.active { opacity: 1 }`
    const kind = classList(slides[0]!)[0];
    const same = kind ? slides.filter((s) => classList(s)[0] === kind) : [];
    const waiting = same.filter((s) => {
      const hidden = styles.hidden(s);
      return hidden && hidden.by !== "size" && !styles.shownByCss(s, hidden) && !styles.animated(s);
    });
    if (waiting.length && waiting.length >= same.length - 1 && same.length > 1 && /slide|carousel|testimonial|banner/.test(`${hints(el)} ${kind}`) && hasContent(waiting[0]!)) tracks.set(el, "fade");
  }

  for (const [track, kind] of tracks) {
    for (const el of childEls(track)) if (CONTROL.test(hints(el)) && textOf(el, 30).length <= 4 && !elements(el).some((c) => c.tag === "img")) remove(el);
    const slides = childEls(track);
    if (/transform/.test(track.attrs.get("style") ?? "")) track.attrs.delete("style");
    addClass(track, "tl-track");
    if (kind === "own") slides.forEach((slide) => addClass(slide, "tl-slide-own"));
    else {
      const perView = kind === "library" ? slidesPerView(scripts.text) : { phone: 1, desktop: 1, gap: 0 };
      for (const slide of slides) {
        const hidden = styles.hidden(slide);
        addClass(slide, "tl-slide");
        if (hidden?.by === "display" || hidden?.by === "attribute") {
          slide.attrs.delete("hidden");
          if (hidingClass(hidden) === "hidden") removeClass(slide, (c) => c === "hidden");
          else addClass(slide, "tl-block");
        }
        const width = (n: number) => (n <= 1 ? "100%" : `calc((100% - ${(Math.ceil(n) - 1) * perView.gap}px) / ${n})`);
        addStyle(slide, `--tl-w: ${width(perView.phone)}; --tl-w-md: ${width(perView.desktop)}`);
      }
      if (perView.gap) addStyle(track, `gap: ${perView.gap}px`);
    }
    // Arrows and dots have nothing left to move.
    let frame: El | null = track;
    for (let i = 0; frame && i < 3 && frame !== page.root; i++, frame = frame.parent) {
      for (const el of elements(frame)) {
        if (!el.parent || el === track || hasAncestor(el, (a) => a === track) || hasAncestor(track, (a) => a === el)) continue;
        if (CONTROL.test(hints(el)) && textOf(el, 30).replace(/\d|prev(?:ious)?|next|السابق|التالي/gi, "").trim().length <= 2) remove(el);
        else if (el.tag === "button" && ARROW.test(textOf(el, 20)) && (textOf(el, 20) || /arrow|chevron|prev|next/.test(`${hints(el)} ${el.attrs.get("aria-label") ?? ""}`))) remove(el);
      }
      if (/section|header|main/.test(frame.tag)) break;
    }
    note(page, "slider_converted", track);
  }
}

export const SLIDE_CSS = `.tl-slide.tl-slide { width: var(--tl-w) !important; }\n@media (min-width: 768px) { .tl-slide.tl-slide { width: var(--tl-w-md) !important; } }`;

/** How many slides a library showed at once, from its options. */
function slidesPerView(script: string): { phone: number; desktop: number; gap: number } {
  const numbers = [...script.matchAll(/(?:slidesPerView|slidesToShow|perView|perPage|items)\s{0,5}:\s{0,5}(\d(?:\.\d{1,2})?)/g)].map((m) => Number(m[1])).filter((n) => n >= 1 && n <= 8);
  const gap = Math.min(80, Number(/(?:spaceBetween|gap|margin)\s{0,5}:\s{0,5}["']?(\d{1,2})/.exec(script)?.[1] ?? 0));
  return { phone: numbers.length ? Math.min(...numbers) : 1, desktop: numbers.length ? Math.max(...numbers) : 1, gap };
}

// ---------------------------------------------------------------------------
// Everything else that waited
// ---------------------------------------------------------------------------

function showHidden(page: Page, states: readonly string[], panels: ReadonlySet<El>): void {
  const { styles } = page;
  const known = new Map<string, { up: number; name: string } | null>();
  for (const el of elements(page.root)) {
    // Slides and answers are shown by the classes they got.
    if (!el.parent || panels.has(el) || el.tag === "details" || /(?:^|\s)tl-(?:slide|answer)/.test(el.attrs.get("class") ?? "") || hasAncestor(el, (a) => a.tag === "svg")) continue;
    const hidden = styles.hidden(el);
    if (!hidden) continue;
    if (styles.shownByCss(el, hidden) || (hidden.by === "opacity" && styles.animated(el)) || !hasContent(el)) continue;
    if (/(?:^|\s)(?:sr-only|visually-hidden|screen-reader-text)(?:\s|$)/.test(hints(el))) continue;
    const ancestors = [el, ...[el.parent, el.parent.parent, el.parent.parent?.parent].filter((a): a is El => Boolean(a))];
    const key = ancestors.map((a) => `${a.tag}.${a.attrs.get("class") ?? ""}`).join("|");
    spend(key.length >> 2);
    let found = known.get(key);
    if (found === undefined) {
      const state = findState(page, el, states);
      const up = state ? ancestors.indexOf(state.target) : -1;
      found = state && up >= 0 ? { up, name: state.name } : null;
      known.set(key, found);
    }
    const parent = el.parent;
    show(page, el, hidden, found ? { target: ancestors[found.up]!, name: found.name } : null);
    note(page, hidden.by === "display" || hidden.by === "attribute" || hidden.by === "size" ? "hidden_content_shown" : "animations_shown", parent);
  }
}

/** Empty boxes a script filled: `document.getElementById("grid").innerHTML = …`. */
function noteScriptContent(page: Page): void {
  const { scripts } = page;
  if (!/innerHTML|appendChild|insertAdjacentHTML|textContent|innerText|\.append\(|\.html\(/.test(scripts.text)) return;
  // Read once: the first variable of each selector, the variables that are filled, and where each name is first quoted.
  const variables = new Map<string, string>();
  for (const [name, selector] of scripts.variables) if (!variables.has(selector)) variables.set(selector, name);
  const filled = new Set([...scripts.text.matchAll(/(?<![\w$])([A-Za-z_$][\w$]{0,40})\.(?:innerHTML|appendChild|insertAdjacentHTML|append)/g)].map((m) => m[1]!));
  const quoted = new Map<string, number>();
  for (const pattern of [/"(?=([\w-]{1,120})")/g, /'(?=([\w-]{1,120})')/g]) {
    for (const match of scripts.text.matchAll(pattern)) if (!quoted.has(match[1]!)) quoted.set(match[1]!, match.index);
  }
  for (const selector of scripts.lookups) {
    if (!/^[#.][\w-]+$/.test(selector)) continue;
    const variable = variables.get(selector);
    const at = quoted.get(selector.slice(1));
    const near = at === undefined ? "" : scripts.text.slice(at, at + 200);
    const fills = (variable !== undefined && filled.has(variable)) || /^[\s\S]{1,80}\)\s{0,5}\.(?:innerHTML|appendChild|insertAdjacentHTML|append)/.test(near);
    if (!fills) continue;
    for (const el of find(page, selector)) {
      if (!childEls(el).length && !el.children.some((c) => c.kind !== "text" || !isBlank(c.text))) note(page, "script_content_missing", el);
    }
  }
}

export function convertBehaviours(page: Page): void {
  const states = statesOf(page);
  const panels = convertMenus(page, states);
  removePopups(page, panels);
  convertSliders(page);
  convertQuestions(page, states);
  showHidden(page, states, panels);
  noteScriptContent(page);
  for (const el of elements(page.root)) {
    // A bar fixed to the top of the window would cover the store's own content.
    if (page.styles.isPopup(el) && (el.tag === "header" || el.tag === "nav" || el.parent === page.root) && /^0/.test(page.styles.read(el).get("top")?.value ?? "") && !panels.has(el)) addClass(el, "tl-sticky");
    if (el.attrs.has("class")) setClasses(el, classList(el));
  }
}

/** The scripts' click handlers of each element. */
export function clickHandlers(page: Page): Map<El, string[]> {
  const out = new Map<El, string[]>();
  for (const click of page.scripts.clicks) for (const el of find(page, click.selector).slice(0, 200)) out.set(el, [...(out.get(el) ?? []), click.body]);
  return out;
}

/** Where a click handler goes: a page, a place on this page, or nowhere we can tell. */
export function clickTarget(page: Page, el: El, clicks: ReadonlyMap<El, string[]>): string | null {
  const handlers = [el.attrs.get("onclick") ?? "", ...(clicks.get(el) ?? [])];
  for (const handler of handlers) {
    const called = /^\s*([A-Za-z_$][\w$]{0,60})\s*\(/.exec(handler)?.[1];
    const body = `${handler.slice(0, 2000)} ${called ? functionBody(page.scripts, called) : ""}`;
    spend(body.length);
    const url = /(?:location(?:\.href)?\s{0,5}=|location\.assign\(|window\.open\()\s{0,5}["'`]([^"'`\n$]{1,500})["'`]/.exec(body)?.[1];
    if (url) return url;
    const id = /(?:getElementById\(\s{0,5}["'`]|querySelector\(\s{0,5}["'`]#)([\w-]{1,80})["'`]\s{0,5}\)\??\.scrollIntoView/.exec(body)?.[1];
    if (id) return `#${id}`;
  }
  return null;
}
