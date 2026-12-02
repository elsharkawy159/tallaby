/**
 * Reads what a page's scripts do to its classes, so the importer can keep the
 * result without the script. Nothing here runs: it looks for the few shapes
 * AI-written pages use (`classList.toggle`, click handlers, observers), with
 * patterns whose repeats are bounded.
 */

import { spend } from "./work";

export type ClickHandler = { selector: string; body: string };

export type ScriptInfo = {
  text: string;
  /** Where the body of each function the page declares begins (`functionBody`). */
  functions: ReadonlyMap<string, number>;
  /** Classes scripts add or toggle. */
  added: Set<string>;
  /** Classes scripts remove. */
  removed: Set<string>;
  clicks: ClickHandler[];
  /** JavaScript variable → the CSS selector it was looked up with. */
  variables: Map<string, string>;
  /** Selectors and ids looked up anywhere. */
  lookups: Set<string>;
  /** Selectors of elements moved with `transform: translate…` (slider tracks). */
  moved: Set<string>;
};

const MAX_SCRIPT = 400_000;

const LOOKUP = /(?:getElementById|querySelector(?:All)?|getElementsByClassName)\(\s{0,10}(["'`])([^"'`\n]{1,120})\1/g;
const VARIABLE =
  /(?<![\w$])([A-Za-z_$][\w$]{0,40})\s{0,5}=\s{0,5}(?:document|[\w$]{1,40})\s{0,5}\.\s{0,5}(getElementById|querySelector(?:All)?|getElementsByClassName)\(\s{0,10}(["'`])([^"'`\n]{1,120})\3/g;
const CLASS_CALL = /classList\s{0,3}\.\s{0,3}(add|toggle|remove)\(([^)\n]{1,300})\)/g;

/** The element lookup as a selector. */
const selectorOf = (method: string, value: string): string =>
  method === "getElementById" ? `#${value}` : method === "getElementsByClassName" ? `.${value.trim().split(/\s+/).join(".")}` : value;

/** The `{ … }` that opens at or after `from`, at most `max` characters of it. */
export function bodyAfter(text: string, from: number, max = 4000): string {
  const open = from + text.slice(from, from + 201).indexOf("{");
  if (open < from) return text.slice(from, from + 300);
  let depth = 0;
  const end = Math.min(text.length, open + max);
  for (let i = open; i < end; i++) {
    if (text[i] === "{") depth++;
    else if (text[i] === "}" && --depth === 0) return text.slice(open, i + 1);
  }
  return text.slice(open, end);
}

/** `function name(`, `name = (`, `name = function`, `name = async`, `name = e`: the first of each name, declarations before variables. */
function readFunctions(text: string): Map<string, number> {
  const out = new Map<string, number>();
  for (const pattern of [/function ([\w$]{1,60}) ?\(/g, /(?<![\w$])([\w$]{1,60}) = (?:\(|function|async|e)/g]) {
    for (const match of text.matchAll(pattern)) if (!out.has(match[1]!)) out.set(match[1]!, match.index + match[0].length);
  }
  return out;
}

/** The body of a function the page declares, or "". */
export function functionBody(info: Pick<ScriptInfo, "text" | "functions">, name: string): string {
  const at = info.functions.get(name);
  return at === undefined ? "" : bodyAfter(info.text, at);
}

const classNames = (args: string): string[] => [...args.matchAll(/["'`]([A-Za-z0-9_:[\]/.-]{1,60})["'`]/g)].map((m) => m[1]!);

export type ClassChange = { target: string | null; method: "add" | "toggle" | "remove" | "style"; classes: string[] };

/** The class and display changes in a handler, with the element as a selector when the script names one. */
export function classChanges(body: string, info: Pick<ScriptInfo, "variables">): ClassChange[] {
  const out: ClassChange[] = [];
  spend(body.length);
  const target = (before: string): string | null => {
    const lookup = /(getElementById|querySelector)\(\s{0,5}["'`]([^"'`\n]{1,120})["'`]\s{0,5}\)\??$/.exec(before);
    if (lookup) return selectorOf(lookup[1]!, lookup[2]!);
    const variable = /(?:^|[^\w$.])([A-Za-z_$][\w$]{0,40})\??$/.exec(before);
    return (variable && info.variables.get(variable[1]!)) ?? null;
  };
  for (const match of body.matchAll(/\.\s{0,3}classList\s{0,3}\.\s{0,3}(add|toggle|remove)\(([^)\n]{1,300})\)/g)) {
    out.push({ target: target(body.slice(Math.max(0, match.index - 200), match.index)), method: match[1] as ClassChange["method"], classes: classNames(match[2]!) });
  }
  for (const match of body.matchAll(/\.style\.(?:display|maxHeight|right|left|transform|visibility|opacity)\s{0,5}=/g)) {
    out.push({ target: target(body.slice(Math.max(0, match.index - 200), match.index)), method: "style", classes: [] });
  }
  return out;
}

export function readScripts(scripts: readonly string[]): ScriptInfo {
  const text = scripts.join("\n;\n").slice(0, MAX_SCRIPT);
  const info: ScriptInfo = { text, functions: readFunctions(text), added: new Set(), removed: new Set(), clicks: [], variables: new Map(), lookups: new Set(), moved: new Set() };
  if (!text.trim()) return info;

  for (const match of text.matchAll(LOOKUP)) if (info.lookups.size < 2000) info.lookups.add(match[0].startsWith("getElementById") ? `#${match[2]}` : match[2]!);
  for (const match of text.matchAll(VARIABLE)) if (info.variables.size < 2000) info.variables.set(match[1]!, selectorOf(match[2]!, match[4]!));
  for (const match of text.matchAll(CLASS_CALL)) {
    for (const name of classNames(match[2]!)) (match[1] === "remove" ? info.removed : info.added).add(name);
  }

  // `x.addEventListener("click", …)`, `document.querySelectorAll(".q").forEach(q => q.addEventListener("click", …))`.
  let at = 0;
  for (let i = 0; i < 300; i++) {
    const click = text.slice(at).search(/\.\s{0,3}(?:addEventListener\(\s{0,5}["'`]click["'`]|onclick\s{0,5}=)/);
    if (click < 0) break;
    const index = at + click;
    at = index + 10;
    const before = text.slice(Math.max(0, index - 200), index);
    const direct = /(getElementById|querySelector(?:All)?)\(\s{0,5}["'`]([^"'`\n]{1,120})["'`]\s{0,5}\)\??$/.exec(before);
    const name = /([A-Za-z_$][\w$]{0,40})\??$/.exec(before)?.[1];
    let selector = direct ? selectorOf(direct[1]!, direct[2]!) : name ? info.variables.get(name) : undefined;
    if (!selector && name) {
      // The loop variable: `items.forEach((name) =>` or `for (const name of items)`.
      const loops = [...before.matchAll(/(?:(getElementById|querySelector(?:All)?)\(\s{0,5}["'`]([^"'`\n]{1,120})["'`]\s{0,5}\)|([A-Za-z_$][\w$]{0,40}))\s{0,5}\.forEach\(/g)].pop();
      if (loops) selector = loops[1] ? selectorOf(loops[1], loops[2]!) : info.variables.get(loops[3]!);
    }
    if (!selector) continue;
    const called = /^[^{]{0,60},\s{0,5}([A-Za-z_$][\w$]{0,60})\s{0,5}[,)]/.exec(text.slice(index, index + 150))?.[1];
    info.clicks.push({ selector, body: (called && functionBody(info, called)) || bodyAfter(text, index) });
  }

  for (const match of text.matchAll(/(?<![\w$])([A-Za-z_$][\w$]{0,40})\.style\.transform\s{0,5}=\s{0,5}[^;\n]{0,80}translate/g)) {
    const selector = info.variables.get(match[1]!);
    if (selector) info.moved.add(selector);
  }
  return info;
}
