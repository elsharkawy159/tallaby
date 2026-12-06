/**
 * "Convert to code" for the store's header and footer (ROADMAP F-121). What
 * visitors see is the stored tree with the seller's options drawn in
 * (`drawChrome`): the logo, the phone menu, the language switch and the tools.
 * So that is what is converted. The platform credit is never part of it: the
 * storefront draws it after a code footer, where the seller's CSS can't reach
 * (removing it is a paid app, F-110).
 */
import { chromeOptionOn, drawChrome, flushHeaderOnMobile, withoutTopBars, type ChromePart } from "../../config/header";
import { withoutNavElements } from "../../config/chrome-draw";
import type { ComponentNode, SectionInstance } from "../../config/schema";
import { treeToCode, type TreeToCodeResult } from "./index";
import type { Locale } from "./types";

export type ChromeToCodeOptions = {
  defaultLocale: Locale;
  name?: string;
  /** The store has more than one language. */
  translated: boolean;
  hasLogo: boolean;
  /** The store shows its app's download button in the footer. */
  appInstall?: boolean;
};

type Tree = ComponentNode[];

export function chromeToCode(part: ChromePart, instance: SectionInstance, options: ChromeToCodeOptions): TreeToCodeResult {
  const { defaultLocale, name, translated, hasLogo, appInstall } = options;
  const stored = part === "header" ? flushHeaderOnMobile(withoutTopBars(instance)) : instance;
  const draw = (from: SectionInstance, logo: boolean, locale: Locale = defaultLocale) =>
    withoutNavElements(drawChrome(from, part, { translated, hasLogo: logo, locale, appInstall, hideTallabyCredit: true })?.componentTree ?? []);
  const other: Locale = defaultLocale === "ar" ? "en" : "ar";
  const now = inBothLanguages(draw(stored, hasLogo), draw(stored, hasLogo, other), other);
  const { tree, withoutLogo } = withLogoAndName(now, stored, part, hasLogo, () => draw({ ...stored, props: { ...stored.props, storeName: true } }, true));
  return treeToCode(
    { componentTree: tree, style: instance.style, customCss: instance.customCss },
    { defaultLocale, name, still: true, withoutLogo },
  );
}

/**
 * The store shows its logo, else its name. The tree as it is drawn now has one
 * of them; the other is put in its place too, so the code follows the store
 * when a logo is uploaded or removed later. `withoutLogo`: the name's id, when
 * it is only for a store with no logo.
 */
function withLogoAndName(now: Tree, stored: SectionInstance, part: ChromePart, hasLogo: boolean, withBoth: () => Tree): { tree: Tree; withoutLogo?: string } {
  if (!chromeOptionOn(stored, part, "logo")) return { tree: now };
  const logoId = `${stored.id}-logo`;
  const box = parentOf(withBoth(), logoId);
  // No place for a logo, or the design holds its own.
  if (!box) return { tree: now };
  const storeName = box.children.find((child) => child.props.role === "storeName");
  const nameStays = chromeOptionOn(stored, part, "storeName");
  const missing = hasLogo ? (nameStays ? undefined : storeName) : box.children.find((child) => child.id === logoId);
  const tree = missing ? insertInto(now, box.id, missing, box.children.indexOf(missing)) : now;
  return { tree, withoutLogo: nameStays ? undefined : storeName?.id };
}

/**
 * What is drawn in one language at a time (the seller's own names in the phone
 * menu) gets the other language's text as a translation. Nodes that need none
 * stay the same objects, so a link and its copy in the phone menu still share
 * their fields (`treeToCode`).
 */
function inBothLanguages(nodes: Tree, others: Tree, locale: Locale): Tree {
  return nodes.map((node, i) => {
    const twin = others[i];
    if (twin?.id !== node.id) return node;
    const changed = (["text", "label"] as const).filter((prop) => textIn(twin, prop, locale) !== textIn(node, prop, locale));
    const children = inBothLanguages(node.children, twin.children, locale);
    if (!changed.length) return children.every((child, at) => child === node.children[at]) ? node : { ...node, children };
    const translations = (node.props.translations ?? {}) as Record<string, Record<string, unknown>>;
    const texts = Object.fromEntries(changed.map((prop) => [prop, textIn(twin, prop, locale)]));
    return { ...node, children, props: { ...node.props, translations: { ...translations, [locale]: { ...translations[locale], ...texts } } } };
  });
}

const textIn = (node: ComponentNode, prop: string, locale: Locale): unknown => (node.props.translations as Record<string, Record<string, unknown> | undefined> | undefined)?.[locale]?.[prop] ?? node.props[prop];

function parentOf(nodes: Tree, id: string): ComponentNode | null {
  for (const node of nodes) {
    const found = node.children.some((child) => child.id === id) ? node : parentOf(node.children, id);
    if (found) return found;
  }
  return null;
}

const insertInto = (nodes: Tree, boxId: string, added: ComponentNode, at: number): Tree =>
  nodes.map((node) => (node.id === boxId ? { ...node, children: [...node.children.slice(0, at), added, ...node.children.slice(at)] } : { ...node, children: insertInto(node.children, boxId, added, at) }));
