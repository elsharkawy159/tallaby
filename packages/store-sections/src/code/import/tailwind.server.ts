/**
 * Compiles the Tailwind classes of a pasted page (ROADMAP F-119c), in memory
 * with the repo's own Tailwind: no file, network or module access, and no
 * preflight (the storefront has it). The page's class names are the candidate
 * list, so Tailwind's native scanner isn't needed, and `tailwindcss` is plain
 * JavaScript that any server bundle can hold. It is loaded on first use.
 *
 * Most pages are written for Tailwind 3. Its colours, the sizes it names
 * differently (`shadow-sm`, `rounded-sm`, `blur-sm`, `ring`) and its border
 * colour are given to Tailwind 4 as theme values, so class names stay as the
 * page wrote them; only `bg-opacity-50` and its family are rewritten.
 */
import postcss, { type AtRule, type ChildNode, type Root } from "postcss";
import { splitTop, type CssStats, parseStylesheet } from "./css";
import { isLiteralObject, readObjectLiteral, type Literal } from "./literal";
import { TAILWIND_THEME_TEXT, TAILWIND_V3_COLORS } from "./tailwind-theme.generated";
import { ImportLimitError, keepWork, spend } from "./work";

export type TailwindVersion = 3 | 4;

/** Tailwind 4's default theme (`tailwindcss/theme.css`). */
export const tailwindThemeCss = (): string => TAILWIND_THEME_TEXT.replace(/§/g, "--");

// ---------------------------------------------------------------------------
// What the compiler may be asked to multiply
// ---------------------------------------------------------------------------

/**
 * `theme(x)` and `--theme(x)` put a theme value in place, and a value that
 * itself calls them, a call inside a call and a fallback (put inside every
 * `var()` of the value) multiply. So theme values hold no calls and are short,
 * and everything else may only use the plain one-argument call, a number of times.
 */
const THEME_CALL = /theme\(/gi;
const PLAIN_THEME_CALL = /theme\([^(),]{0,200}\)/gi;
const MAX_THEME_VALUE = 600;
const MAX_THEME_CALLS = 1000;
const MAX_THEME_VALUES = 2000;
/** `container` writes one rule per breakpoint, for every variant it is used with. */
const MAX_BREAKPOINTS = 20;
const MAX_CONTAINERS = 20;

const themeCalls = (text: string): number => text.match(THEME_CALL)?.length ?? 0;
const hasOnlyPlainCalls = (text: string): boolean => themeCalls(text) === (text.match(PLAIN_THEME_CALL)?.length ?? 0);
const isThemeValue = (value: string): boolean => value.length <= MAX_THEME_VALUE && themeCalls(value) === 0;
const isContainer = (name: string): boolean => /(?:^|:)!?container!?$/.test(name);

// ---------------------------------------------------------------------------
// tailwind.config
// ---------------------------------------------------------------------------

export type TailwindConfig = {
  /** `@theme` declarations. */
  theme: string[];
  /** Plain rules (`container`, the sans font). */
  css: string[];
  /** Keyframes, in `@theme`. */
  keyframes: string[];
  /** `darkMode: "class"`. */
  darkClass: boolean;
  /** Parts that aren't plain values. */
  skipped: number;
};

export const emptyConfig = (): TailwindConfig => ({ theme: [], css: [], keyframes: [], darkClass: false, skipped: 0 });

const NAME = /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,60}$/;
const SAFE_VALUE = /^[^;{}<>@\\]{1,600}$/;

/** Theme keys whose values are a name → value list, and Tailwind 4's namespace for each. */
const NAMESPACES: Record<string, string> = {
  spacing: "spacing", borderRadius: "radius", boxShadow: "shadow", dropShadow: "drop-shadow", screens: "breakpoint", animation: "animate",
  backgroundImage: "background-image", maxWidth: "max-width", minWidth: "min-width", width: "width", height: "height", minHeight: "min-height",
  maxHeight: "max-height", letterSpacing: "tracking", lineHeight: "leading", zIndex: "z-index", opacity: "opacity", blur: "blur",
  backdropBlur: "backdrop-blur", transitionDuration: "transition-duration", transitionTimingFunction: "ease", aspectRatio: "aspect",
  gridTemplateColumns: "grid-template-columns", fontWeight: "font-weight", transitionProperty: "transition-property", scale: "scale",
  rotate: "rotate", inset: "inset", margin: "margin", padding: "padding", gap: "gap", borderWidth: "border-width", translate: "translate",
  backgroundSize: "background-size", backgroundPosition: "background-position", gridTemplateRows: "grid-template-rows", columns: "columns",
};
const COLOR_KEYS: Record<string, string> = {
  colors: "color", backgroundColor: "background-color", textColor: "text-color", borderColor: "border-color", gradientColorStops: "color", ringColor: "ring-color",
};

function scalar(value: Literal | undefined): string | null {
  if (typeof value === "number") return String(value);
  if (typeof value !== "string") return null;
  const text = value.replace(/\s+/g, " ").replace(/ ?\/ ?<alpha-value>/g, "").trim();
  return SAFE_VALUE.test(text) && isThemeValue(text) ? text : null;
}

const list = (value: Literal | undefined): string | null => {
  if (!Array.isArray(value)) return scalar(value);
  const parts = value.map(scalar).filter((v): v is string => v !== null);
  return parts.length ? parts.join(", ") : null;
};

/** Font names with a space are quoted, as CSS wants before a digit and everyone writes. */
const family = (name: string) => (/[\s\d]/.test(name) && !/^["']|\(/.test(name) ? `"${name.replace(/"/g, "")}"` : name);

export function readTailwindConfig(script: string): TailwindConfig | null {
  const match = /tailwind\s{0,10}\.\s{0,10}config\s{0,10}=/.exec(script);
  const parsed = match && readObjectLiteral(script, match.index + match[0].length);
  if (!parsed) return null;
  const out = emptyConfig();
  out.skipped = parsed.skipped;
  const config = parsed.value;
  const dark = Array.isArray(config.darkMode) ? config.darkMode[0] : config.darkMode;
  out.darkClass = dark === "class" || dark === "selector";
  const theme = isLiteralObject(config.theme) ? config.theme : {};
  const extend = isLiteralObject(theme.extend) ? theme.extend : {};

  let breakpoints = 0;
  const add = (namespace: string, key: string, value: string | null) => {
    const name = key === "DEFAULT" ? "" : `-${key.replace(/\./g, "_")}`;
    if (value === null || !isThemeValue(value) || (name && !NAME.test(key)) || (namespace === "breakpoint" && ++breakpoints > MAX_BREAKPOINTS)) out.skipped++;
    else if (out.theme.length < MAX_THEME_VALUES) out.theme.push(`--${namespace}${name}: ${value};`);
  };
  const colors = (namespace: string, prefix: string, value: Literal, depth: number) => {
    if (!isLiteralObject(value)) return add(namespace, prefix || "DEFAULT", scalar(value));
    if (depth > 4) return void out.skipped++;
    for (const [key, next] of Object.entries(value)) {
      colors(namespace, key === "DEFAULT" ? prefix : prefix ? `${prefix}-${key}` : key, next, depth + 1);
    }
  };

  for (const source of [theme, extend]) {
    for (const [key, value] of Object.entries(source)) {
      if (key === "extend") continue;
      if (key === "container" && isLiteralObject(value)) {
        const padding = isLiteralObject(value.padding) ? scalar(value.padding.DEFAULT) : scalar(value.padding);
        const rules = [value.center === true ? "margin-inline: auto;" : "", padding ? `padding-inline: ${padding};` : ""].join(" ").trim();
        if (rules) out.css.push(`.container { ${rules} }`);
      } else if (!isLiteralObject(value)) {
        out.skipped++;
      } else if (key === "fontFamily") {
        for (const [name, fonts] of Object.entries(value)) {
          const names = (Array.isArray(fonts) ? fonts : typeof fonts === "string" ? splitTop(fonts, ",") : []).map((f) => scalar(f)).filter((f): f is string => f !== null);
          add("font", name, names.length ? names.map((f) => family(f.trim())).join(", ") : null);
        }
      } else if (key === "fontSize") {
        for (const [name, size] of Object.entries(value)) {
          const [first, second] = Array.isArray(size) ? size : [size];
          add("text", name, scalar(first));
          const details = isLiteralObject(second) ? second : second === undefined ? {} : { lineHeight: second };
          for (const [prop, css] of [["lineHeight", "line-height"], ["letterSpacing", "letter-spacing"], ["fontWeight", "font-weight"]] as const) {
            if (details[prop] !== undefined) add("text", `${name}--${css}`, scalar(details[prop]));
          }
        }
      } else if (key === "keyframes") {
        for (const [name, steps] of Object.entries(value)) {
          if (!isLiteralObject(steps) || !NAME.test(name)) {
            out.skipped++;
            continue;
          }
          const body = Object.entries(steps).flatMap(([step, props]) => {
            if (!isLiteralObject(props) || !/^[\w%,. ]{1,60}$/.test(step)) return [];
            const decls = Object.entries(props).flatMap(([prop, v]) => {
              const css = scalar(v);
              return css && /^[A-Za-z-]{1,40}$/.test(prop) ? [`${prop.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}: ${css};`] : [];
            });
            return [`${step} { ${decls.join(" ")} }`];
          });
          out.keyframes.push(`@keyframes ${name} { ${body.join(" ")} }`);
        }
      } else if (COLOR_KEYS[key]) {
        colors(COLOR_KEYS[key], "", value, 0);
      } else if (NAMESPACES[key]) {
        for (const [name, v] of Object.entries(value)) add(NAMESPACES[key], name, list(v));
      } else {
        out.skipped++;
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Tailwind 3 → 4
// ---------------------------------------------------------------------------

/** What Tailwind 4 named or sized differently, as it was in 3.4. */
const V3_THEME = [
  "--shadow-sm: 0 1px 2px 0 rgb(0 0 0 / 0.05);",
  "--radius-sm: 0.125rem;",
  "--blur-sm: 4px;",
  "--drop-shadow-sm: 0 1px 1px rgb(0 0 0 / 0.05);",
  "--drop-shadow-md: 0 4px 3px rgb(0 0 0 / 0.07), 0 2px 2px rgb(0 0 0 / 0.06);",
  "--drop-shadow-lg: 0 10px 8px rgb(0 0 0 / 0.04), 0 4px 3px rgb(0 0 0 / 0.1);",
  "--drop-shadow-xl: 0 20px 13px rgb(0 0 0 / 0.03), 0 8px 5px rgb(0 0 0 / 0.08);",
  "--default-ring-width: 3px;",
  "--default-ring-color: rgb(59 130 246 / 0.5);",
];

const v3Theme = (): string => {
  const colors = Object.entries(TAILWIND_V3_COLORS).flatMap(([name, shades]) => Object.entries(shades).map(([shade, hex]) => `--color-${name}-${shade}: ${hex};`));
  return `@theme default { ${colors.join(" ")} }\n@theme { ${V3_THEME.join(" ")} }`;
};

const OPACITY_CLASS = /^(.{0,80}:)?(bg|text|border|ring|divide|placeholder|from)-opacity-(\d{1,3}|\[[\d.%]{1,8}\])$/;
const COLOR_CLASS = /^(bg|text|border|ring|divide|placeholder|from)-(?:(?:black|white|current|transparent|[a-z]{1,30}(?:-[a-z]{1,30}){0,3}(?:-\d{2,3})?)|\[#[0-9a-fA-F]{3,8}\])$/;

/** `bg-black bg-opacity-50` → `bg-black/50` (Tailwind 4 has no opacity classes). */
export function mergeOpacityClasses(classes: readonly string[]): string[] {
  if (!classes.some((c) => c.includes("-opacity-"))) return [...classes];
  const out = classes.filter((c) => !OPACITY_CLASS.test(c));
  for (const name of classes) {
    const match = OPACITY_CLASS.exec(name);
    if (!match) continue;
    spend(out.length * 10);
    const [, variant = "", kind, amount] = match;
    const isColor = (c: string) => c.startsWith(`${kind}-`) && COLOR_CLASS.test(c) && !/-(?:xs|sm|base|lg|xl|center|left|right|start|end|justify|cover|contain|fixed|none|wrap|nowrap|balance|clip|ellipsis|solid|dashed|dotted|inset|reverse|repeat|bottom|top|t|b|l|r|x|y|s|e|\d)$/.test(c);
    const own = out.findIndex((c) => variant !== "" && c.startsWith(variant) && isColor(c.slice(variant.length)));
    const base = out.findIndex(isColor);
    if (own >= 0) out[own] = `${out[own]}/${amount}`;
    else if (base >= 0 && variant) out.push(`${variant}${out[base]!.replace(/\/.*$/, "")}/${amount}`);
    else if (base >= 0) out[base] = `${out[base]}/${amount}`;
  }
  return out;
}

/** Utility names no hand-written stylesheet shares, to tell a Tailwind page that lost its `<head>`. */
const UTILITY =
  /^(?:(?:sm|md|lg|xl|2xl|hover|focus|dark|group-hover):){0,3}-?(?:(?:p|m)[xytrblse]?-(?:\d+(?:\.5)?|auto|px)|(?:w|h)-(?:\d+|full|screen|\d\/\d)|(?:min|max)-[wh]-[\w-]+|gap-\d+|grid-cols-\d+|text-(?:xs|sm|base|lg|[2-9]?xl|center|left|right|white|black|[a-z]+-\d{2,3})|bg-(?:white|black|[a-z]+-\d{2,3}|gradient-to-[trbl]{1,2})|(?:from|via|to|border)-[a-z]+-\d{2,3}|font-(?:medium|semibold|bold|extrabold)|rounded-(?:sm|md|lg|xl|2xl|3xl|full)|shadow-(?:sm|md|lg|xl|2xl)|items-center|justify-(?:center|between)|flex-(?:col|row|wrap)|space-[xy]-\d+|tracking-\w+|leading-\w+|inset-0|object-cover|overflow-hidden|transition(?:-\w+)?|duration-\d+)$/;

export function looksLikeTailwind(classes: ReadonlySet<string>, own: ReadonlySet<string>): boolean {
  let found = 0;
  for (const name of classes) if (name.length < 60 && !own.has(name) && UTILITY.test(name)) found++;
  return found >= 6 && found >= classes.size * 0.25;
}

// ---------------------------------------------------------------------------
// The page's own Tailwind CSS (`<style type="text/tailwindcss">`)
// ---------------------------------------------------------------------------

const MAX_APPLIED = 3000;

/** Takes out the `theme()` calls and theme values that could multiply. Comments go too: the compiler reads `th/**\/eme(` as one word. */
function limitTheme(root: Root, stats: CssStats): void {
  let calls = 0;
  let values = 0;
  let breakpoints = 0;
  const drop = (node: ChildNode) => {
    stats.removed++;
    node.remove();
  };
  root.walk((node) => {
    if (node.type === "comment") node.remove();
    else if (node.type === "atrule") {
      delete node.raws.params;
      if (!hasOnlyPlainCalls(node.params) || (calls += themeCalls(node.params)) > MAX_THEME_CALLS) drop(node);
    } else if (node.type === "rule") delete node.raws.selector;
    else {
      delete node.raws.value;
      const parent = node.parent;
      if (parent?.type === "atrule" && (parent as AtRule).name.toLowerCase() === "theme") {
        if (!isThemeValue(node.value) || ++values > MAX_THEME_VALUES || (/^--breakpoint-/i.test(node.prop) && ++breakpoints > MAX_BREAKPOINTS)) drop(node);
      } else if (!hasOnlyPlainCalls(node.value) || (calls += themeCalls(node.value)) > MAX_THEME_CALLS) drop(node);
    }
  });
}

/**
 * The page's source CSS in the form the compiler may have: nothing that loads
 * a file or runs code, and nothing whose expansion can multiply (`@utility`
 * becomes a plain class, `@custom-variant` only in its one-selector form,
 * `theme()` only as a plain call).
 */
function ownCss(css: string, stats: CssStats): { before: string; after: string } {
  const root: Root = parseStylesheet(css, stats);
  let variants = 0;
  let applied = 0;
  let containers = 0;
  limitTheme(root, stats);
  root.walkAtRules((at) => {
    const name = at.name.toLowerCase();
    if (name === "tailwind" || name === "import" || name === "charset" || name === "reference") {
      if (name === "import" && !/tailwindcss/.test(at.params)) stats.imports.push(at.params.replace(/^(?:url\()?["']?/, "").replace(/["')].*$/, "").slice(0, 500));
      at.remove();
    } else if (name === "plugin" || name === "config" || name === "source" || name === "slot") {
      stats.removed++;
      at.remove();
    } else if (name === "utility" && /^[a-z][\w-]{0,60}$/i.test(at.params) && at.nodes) {
      at.replaceWith(postcss.rule({ selector: `.${at.params}`, nodes: at.nodes.map((n) => n.clone()) }));
    } else if (name === "custom-variant") {
      const simple = /^[a-z][\w-]{0,40}\s*\([^{}@;]{1,200}\)$/i.test(at.params) && (at.params.match(/&/g) ?? []).length === 1;
      if (at.nodes || !simple || ++variants > 10) at.remove();
    } else if (name === "variant" || name === "utility") {
      stats.removed++;
      at.remove();
    } else if (name === "apply") {
      const classes = at.params.split(/\s+/).filter((c) => c && isCandidate(c) && variantCount(c) <= 4 && !(isContainer(c) && ++containers > MAX_CONTAINERS));
      applied += classes.length;
      if (!classes.length || applied > MAX_APPLIED) at.remove();
      else at.params = classes.join(" ");
    }
  });
  // Tailwind 3 order: base and components come before the utilities, the rest after.
  const before: ChildNode[] = [];
  const after: ChildNode[] = [];
  for (const node of [...root.nodes]) {
    if (node.type === "atrule" && node.name === "layer" && node.nodes) {
      const target = node.params.trim() === "utilities" ? after : before;
      const inner = [...node.nodes];
      if (node.params.trim() === "base") before.unshift(...inner);
      else target.push(...inner);
    } else if (node.type === "atrule" && node.name === "layer") continue;
    else after.push(node);
  }
  const text = (nodes: readonly ChildNode[]) => nodes.map((n) => (n.type === "atrule" && !n.nodes ? `${n.toString()};` : n.toString())).join("\n");
  return { before: text(before), after: text(after) };
}

function variantCount(name: string): number {
  return splitTop(name, ":").length - 1;
}

// ---------------------------------------------------------------------------
// Compile
// ---------------------------------------------------------------------------

/** Different class names of a page. A real one has some hundreds. */
export const MAX_CANDIDATES = 6000;
/** Characters of compiled CSS the importer goes on to read. */
const MAX_COMPILED = 1_500_000;

/** Class names Tailwind may be asked about: not absurdly long, no tower of variants, and no `theme()` that multiplies. */
export const isCandidate = (name: string): boolean =>
  name.length <= 200 && !/["'<>{}]{4,}/.test(name) && variantCount(name) <= 6 && themeCalls(name) <= 2 && hasOnlyPlainCalls(name);

async function refuse(): Promise<never> {
  throw new Error("not available");
}

export async function compileTailwind(input: {
  candidates: Iterable<string>;
  version: TailwindVersion;
  config: TailwindConfig;
  css: string;
  stats: CssStats;
}): Promise<string> {
  const { config, stats } = input;
  const resume = keepWork();
  const { compile } = await import("tailwindcss");
  resume();
  let own = ownCss(input.css, stats);
  let theme = config.theme;
  let keyframes = config.keyframes;

  const source = () =>
    [
      tailwindThemeCss(),
      input.version === 3 ? v3Theme() : "",
      theme.length || keyframes.length ? `@theme { ${theme.join("\n")}\n${keyframes.join("\n")} }` : "",
      config.darkClass ? "@custom-variant dark (&:where(.dark, .dark *));" : "",
      own.before,
      "@tailwind utilities;",
      config.css.join("\n"),
      own.after,
    ].join("\n");

  let containers = 0;
  const candidates = [...input.candidates].filter((name) => isCandidate(name) && !(isContainer(name) && ++containers > MAX_CONTAINERS));
  for (let tries = 0; tries < 40; tries++) {
    const text = source();
    spend(text.length * 8 + candidates.length * 2000);
    try {
      const compiler = await compile(text, { base: "/", loadModule: refuse, loadStylesheet: refuse });
      resume();
      const css = compiler.build(candidates);
      if (css.length > MAX_COMPILED) throw new ImportLimitError("too_complex");
      // Tailwind 3 mixed gradients in sRGB.
      return input.version === 3 ? css.replace(/(--tw-gradient-position: [a-z ]{1,30}) in oklab;/g, "$1;") : css;
    } catch (error) {
      resume();
      if (error instanceof ImportLimitError) throw error;
      const message = error instanceof Error ? error.message : "";
      // `@apply btn` of the page's own class, or of a utility that doesn't exist: that name goes.
      const unknown = /`([^`]{1,200})`/.exec(message)?.[1];
      const strip = (text: string) =>
        text.replace(/@apply([^;{}]{1,20000})/g, (_m, names: string) => {
          const kept = names.split(/\s+/).filter((n) => n && n !== unknown);
          return kept.length ? `@apply ${kept.join(" ")}` : "--tl-none: 0";
        });
      stats.removed++;
      const next = { before: strip(own.before), after: strip(own.after) };
      if (unknown && tries < 30 && (next.before !== own.before || next.after !== own.after)) own = next;
      else if (own.before || own.after) own = { before: "", after: "" };
      else if (theme.length || keyframes.length) {
        theme = [];
        keyframes = [];
      } else return "";
    }
  }
  return "";
}
