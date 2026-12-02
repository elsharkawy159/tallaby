/**
 * Enough of the cascade to answer one question about a page without a browser:
 * is this element hidden until a script changes its classes, and which class
 * shows it? Only the properties that hide things are read.
 */
import { classList, type El } from "./dom";
import type { Compound, CssRule, Sel, Sheet } from "./css";

const WATCHED = new Set([
  "display", "visibility", "opacity", "max-height", "height", "grid-template-rows", "position", "transform", "translate", "scale", "left", "right", "top",
  "inset-inline-start", "inset-inline-end", "overflow", "overflow-x", "animation", "animation-name", "text-decoration", "text-decoration-line", "flex-direction", "background-image",
  "background", "min-height",
]);
const MAX_WATCHED_RULES = 1500;

type Entry = { rule: CssRule; sel: Sel; order: number; dynamic: boolean };
export type Applied = { value: string; rule: CssRule | null; sel: Sel | null };
/** A class an element is imagined to have. */
export type Virtual = { el: El; name: string };
export type Hidden = { by: "display" | "visibility" | "opacity" | "size" | "attribute"; applied: Applied | null };

const isZero = (value: string) => /^0(?:px|%|rem|em)?$/.test(value);

export class StyleReader {
  private readonly index = new Map<string, Entry[]>();
  /** Every class the page's CSS names. */
  readonly classes = new Set<string>();

  constructor(sheet: Sheet) {
    let order = 0;
    for (const rule of sheet.rules) {
      for (const sel of rule.selectors) for (const compound of sel.compounds) compound.classes.forEach((name) => this.classes.add(name));
      if (order >= MAX_WATCHED_RULES || !rule.decls.some((d) => WATCHED.has(d.prop))) continue;
      for (const sel of rule.selectors) {
        const subject = sel.compounds[sel.compounds.length - 1]!;
        if (subject.pseudoElement || sel.compounds.length > 6) continue;
        const key = subject.classes[0] ? `.${subject.classes[0]}` : subject.ids[0] ? `#${subject.ids[0]}` : (subject.tag ?? "*");
        const entry = { rule, sel, order: order++, dynamic: sel.compounds.some((c) => c.dynamic) };
        const list = this.index.get(key);
        if (list) list.push(entry);
        else this.index.set(key, [entry]);
      }
    }
  }

  private compoundMatches(el: El, c: Compound, virtual: Virtual | null): boolean {
    if (c.unknown || (c.tag !== null && c.tag !== el.tag)) return false;
    const has = (name: string) => classList(el).includes(name) || (virtual !== null && virtual.el === el && virtual.name === name);
    if (c.classes.length && !c.classes.every(has)) return false;
    if (c.ids.length && !c.ids.every((id) => el.attrs.get("id") === id)) return false;
    for (const attr of c.attrs) {
      const value = el.attrs.get(attr.name);
      if (value === undefined || (attr.operator === "=" && value !== attr.value)) return false;
    }
    return c.nested.every((n) => n.list.some((s) => this.matches(el, s, virtual)) !== n.not);
  }

  /** Right to left, taking the nearest ancestor that fits (no backtracking, so always linear). */
  matches(el: El, sel: Sel, virtual: Virtual | null = null): boolean {
    let at: El | null = el;
    let i = sel.compounds.length - 1;
    if (!this.compoundMatches(el, sel.compounds[i]!, virtual)) return false;
    while (i > 0) {
      const combinator = sel.combinators[i - 1];
      const want = sel.compounds[--i]!;
      if (combinator === " ") {
        do at = at!.parent;
        while (at && !this.compoundMatches(at, want, virtual));
      } else if (combinator === ">") {
        at = at!.parent;
        if (at && !this.compoundMatches(at, want, virtual)) return false;
      } else {
        const siblings: El[] = (at!.parent?.children ?? []).filter((n): n is El => n.kind === "el");
        const before = siblings.slice(0, siblings.indexOf(at!));
        at = (combinator === "+" ? before.slice(-1) : before).reverse().find((s) => this.compoundMatches(s, want, virtual)) ?? null;
      }
      if (!at) return false;
    }
    return true;
  }

  private entries(el: El, virtual: Virtual | null): Entry[] {
    const keys = ["*", el.tag, ...(el.attrs.get("id") ? [`#${el.attrs.get("id")}`] : []), ...classList(el).map((c) => `.${c}`)];
    if (virtual?.el === el) keys.push(`.${virtual.name}`);
    return keys.flatMap((key) => this.index.get(key) ?? []);
  }

  /** The element's own values: no media query, nothing the visitor does. */
  read(el: El, virtual: Virtual | null = null): Map<string, Applied> {
    const out = new Map<string, Applied>();
    const rank = new Map<string, number>();
    for (const { rule, sel, order, dynamic } of this.entries(el, virtual)) {
      if (dynamic || rule.at.some((at) => at.startsWith("@media")) || !this.matches(el, sel, virtual)) continue;
      for (const decl of rule.decls) {
        if (!WATCHED.has(decl.prop)) continue;
        const weight = (decl.important ? 1e15 : 0) + sel.specificity * 1e5 + order;
        if (weight < (rank.get(decl.prop) ?? -1)) continue;
        rank.set(decl.prop, weight);
        out.set(decl.prop, { value: decl.value.toLowerCase(), rule, sel });
      }
    }
    for (const part of (el.attrs.get("style") ?? "").slice(0, 4000).split(";")) {
      const colon = part.indexOf(":");
      const prop = part.slice(0, Math.max(0, colon)).trim().toLowerCase();
      if (WATCHED.has(prop) && (rank.get(prop) ?? 0) < 1e15) out.set(prop, { value: part.slice(colon + 1).trim().toLowerCase(), rule: null, sel: null });
    }
    return out;
  }

  hidden(el: El, virtual: Virtual | null = null): Hidden | null {
    const style = this.read(el, virtual);
    const display = style.get("display");
    if (display?.value === "none") return { by: "display", applied: display };
    if (el.attrs.has("hidden") && !display) return { by: "attribute", applied: null };
    const visibility = style.get("visibility");
    if (visibility && /^(?:hidden|collapse)/.test(visibility.value)) return { by: "visibility", applied: visibility };
    const opacity = style.get("opacity");
    if (opacity && Number.parseFloat(opacity.value) < 0.05) return { by: "opacity", applied: opacity };
    const maxHeight = style.get("max-height");
    if (maxHeight && isZero(maxHeight.value)) return { by: "size", applied: maxHeight };
    const height = style.get("height");
    if (height && isZero(height.value) && style.has("overflow")) return { by: "size", applied: height };
    const rows = style.get("grid-template-rows");
    if (rows && /^0fr$|^minmax\(0(?:px)?, ?0fr\)$/.test(rows.value)) return { by: "size", applied: rows };
    return null;
  }

  /** True when a screen size, or the visitor's pointer, shows it: that is CSS at work, not a missing script. */
  shownByCss(el: El, hidden: Hidden): boolean {
    const props = hidden.by === "size" ? ["max-height", "height", "grid-template-rows"] : hidden.by === "attribute" ? ["display"] : [hidden.by];
    return this.entries(el, null).some(
      ({ rule, sel, dynamic }) =>
        (dynamic || rule.at.some((at) => at.startsWith("@media") && !/prefers-/.test(at))) &&
        rule.decls.some((d) => props.includes(d.prop) && !/^(?:none|hidden|0|0px|0%)$/.test(d.value.toLowerCase())) &&
        this.matches(el, sel),
    );
  }

  /** True when some screen size hides it. */
  hiddenOnSomeScreens(el: El): boolean {
    return this.entries(el, null).some(
      ({ rule, sel, dynamic }) =>
        !dynamic && rule.at.some((at) => at.startsWith("@media")) && rule.decls.some((d) => d.prop === "display" && d.value === "none") && this.matches(el, sel),
    );
  }

  isPopup(el: El): boolean {
    const style = this.read(el);
    return style.get("position")?.value === "fixed";
  }

  /** Moved out of view (a drawer at `right: -400px` or `translateX(100%)`). */
  isOffScreen(el: El): boolean {
    const style = this.read(el);
    if (!/^(?:fixed|absolute)$/.test(style.get("position")?.value ?? "")) return false;
    if (["left", "right", "top", "inset-inline-start", "inset-inline-end"].some((p) => /^-(?:100%|100v[wh]|[2-9]\d{2,3}px|1\d{3}px|\d{2,3}rem)/.test(style.get(p)?.value ?? ""))) return true;
    if (/translate(?:x|y|3d)?\(\s*-?1[0-5]\d%/.test(style.get("transform")?.value ?? "")) return true;
    return classList(el).some((c) => /^-?translate-[xy]-full$/.test(c));
  }

  animated(el: El): boolean {
    const style = this.read(el);
    const value = (style.get("animation") ?? style.get("animation-name"))?.value ?? "";
    return value !== "" && value !== "none" && !/paused/.test(value);
  }
}
