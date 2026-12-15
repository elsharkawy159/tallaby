/**
 * The check before Publish (ROADMAP F-147g): a quick look at the site drafts
 * for things a seller would not want live. Pure and local (no network); it
 * runs when the seller presses Publish, and the editor shows its list in a
 * dialog only when there is at least one `problem`. Tips never stop a publish.
 *
 * Liquid sections are read through their schema (`code/code-file.lib.ts`);
 * element-tree sections through their nodes. Coded sections (no tree) are
 * skipped. The rules stay conservative: a false alarm costs the seller more
 * than a missed tip.
 */
import type { ComponentNode, SectionInstance, SiteLocale } from "@workspace/store-sections";
import { hasDangerousScheme, isHttpOrRelativeUrl } from "@workspace/store-sections/config";
import { codeSectionNode } from "@workspace/store-sections/agent";
import { getElementDefinition, safeHref } from "@workspace/store-sections/render";
import {
  LOCALIZED_SETTING_TYPES,
  asLocalized,
  labelText,
  readBlocks,
  readCodeSchema,
  readSettings,
  settingValue,
  type CodeSettingDef,
} from "../code/code-file.lib";
import type { EditorPage, EditorStore, SectionRef } from "../state/editor.store";
import { sectionNameOf } from "./editor-agent.lib";
import { nodeLabel } from "./editor-selection.lib";

export type PrePublishSeverity = "problem" | "tip";

export type PrePublishKind =
  | "buttonNoLink"
  | "unsafeLink"
  | "missingPhoto"
  | "placeholderText"
  | "missingAlt"
  | "emptyList"
  | "missingTranslation";

export const PRE_PUBLISH_SEVERITY: Readonly<Record<PrePublishKind, PrePublishSeverity>> = {
  buttonNoLink: "problem",
  unsafeLink: "problem",
  missingPhoto: "problem",
  placeholderText: "problem",
  missingAlt: "tip",
  emptyList: "tip",
  missingTranslation: "tip",
};

export type PrePublishIssue = {
  kind: PrePublishKind;
  severity: PrePublishSeverity;
  /** The page holding the section; null for the header and footer (every page). */
  pageId: string | null;
  ref: SectionRef;
  /** The section's name in the editor's UI language. */
  sectionName: string;
  /** A Liquid setting to focus (a `data-setting` mark: `<id>` or `<block id>.<id>`). */
  focusSetting?: string;
  /** An element of a tree section to select. */
  nodeId?: string;
  /** How many (photos without a description, untranslated texts). */
  count?: number;
  /** missingTranslation: the language the texts are missing in. */
  locale?: SiteLocale;
};

export type PrePublishInput = {
  pages: readonly EditorPage[];
  header: SectionInstance | null;
  footer: SectionInstance | null;
  defaultLocale: SiteLocale;
  /** The store's languages; more than one turns on the translation tip. */
  locales: readonly SiteLocale[];
  /** The editor UI language (section names). */
  uiLocale: string;
};

/** How many issues the dialog lists; the rest is one "and N more" line. */
export const PRE_PUBLISH_SHOWN = 20;

/**
 * Starter copy that asks the seller to write their own: the markers the
 * element placeholders (`elements/placeholders.ts`, `elements/presets.ts`),
 * the design library and the kit library entries actually use, plus the usual
 * lorem ipsum. Real template demo copy is meant to stay and is never matched.
 */
export const PLACEHOLDER_MARKERS: readonly RegExp[] = [
  /\blorem\b/i,
  /\bipsum\b/i,
  /نص تجريبي/,
  /اكتب هنا/,
  /\byour text here\b/i,
  /\bwrite a short text here\b/i,
  /\bwrite a line that explains\b/i,
  /\bsay what makes the product special in two lines\b/i,
];

export const hasPlaceholderText = (text: string): boolean => PLACEHOLDER_MARKERS.some((marker) => marker.test(text));

/** Visible text of a stored value (rich text loses its tags). */
const plain = (value: string) =>
  value
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .trim();

/** A Liquid `url` setting keeps http(s) links and store paths only (`section-schema.ts` isSafeUrl). */
const safeLiquidUrl = (value: string) => !hasDangerousScheme(value) && isHttpOrRelativeUrl(value);

/**
 * The button text setting that goes with a `url` setting, by the kit's
 * naming: `link` ↔ `button`, `link2`/`link_2` ↔ `button2`/`button_2`,
 * `<x>_link` ↔ `<x>_button`. A link whose label says empty means something
 * ("empty = the store's account") never pairs.
 */
export function pairedButtonId(urlId: string): string | null {
  if (urlId === "link") return "button";
  const numbered = /^link(_?\d)$/.exec(urlId);
  if (numbered) return `button${numbered[1]}`;
  const prefixed = /^([a-z][a-z0-9_]*)_link$/.exec(urlId);
  return prefixed ? `${prefixed[1]}_button` : null;
}

const EMPTY_MEANS_SOMETHING = /empty|فارغ/i;
const OPTIONAL_LABEL = /\(|optional|اختياري/i;
/** Settings whose value lists the store's records (a section with one needs no blocks). */
const LIST_TYPES = new Set(["product_list", "collection_list", "article_list", "collection", "product", "article"]);

const labelOf = (def: CodeSettingDef) => `${labelText(def.label, "ar")} ${labelText(def.label, "en")}`;

type Found = Omit<PrePublishIssue, "severity" | "pageId" | "ref" | "sectionName">;
/** Untranslated texts of one section: how many, and the first one to open. */
type Untranslated = { count: number; focusSetting?: string; nodeId?: string };

type Scan = { defaultLocale: SiteLocale; others: readonly SiteLocale[]; locales: readonly SiteLocale[] };

/**
 * One settings list of a Liquid section (the section's own, or one block's).
 * `inBlock`: the block id, and whether its `image` is its content (see `scanLiquid`).
 */
function scanSettings(defs: readonly CodeSettingDef[], values: Record<string, unknown>, scan: Scan, inBlock: { id: string; photoExpected: boolean } | null, out: Found[], untranslated: Untranslated): void {
  const mark = (id: string) => (inBlock ? `${inBlock.id}.${id}` : id);
  const byId = new Map(defs.filter((d) => d.id).map((d) => [d.id!, d]));
  const text = (def: CodeSettingDef | undefined, locale: SiteLocale) => {
    if (!def || !LOCALIZED_SETTING_TYPES.has(def.type)) return "";
    return plain(asLocalized(settingValue(def, values))[locale]);
  };
  let missingAlt = 0;
  let firstAlt: string | undefined;
  for (const def of defs) {
    if (!def.id) continue;
    if (def.type === "url") {
      const url = String(settingValue(def, values) ?? "").trim();
      if (url && !safeLiquidUrl(url)) {
        out.push({ kind: "unsafeLink", focusSetting: mark(def.id) });
        continue;
      }
      const button = byId.get(pairedButtonId(def.id) ?? "");
      const label = text(button, scan.defaultLocale);
      // A link with no default whose button still shows its default text is "hidden until set" by design
      // (a "View all" with no link); a cleared default link or a typed button text is the seller's.
      const chosen = (typeof def.default === "string" && def.default.trim() !== "") || label !== plain(asLocalized(button?.default)[scan.defaultLocale]);
      if (!url && button && label && chosen && !EMPTY_MEANS_SOMETHING.test(labelOf(def))) {
        out.push({ kind: "buttonNoLink", focusSetting: mark(def.id) });
      }
    } else if (def.type === "image_picker") {
      const image = String(settingValue(def, values) ?? "").trim();
      if (!image) {
        // Section photos are optional in the kit (each layout has a "no photo" look); a block's main photo can be its content.
        if (inBlock?.photoExpected && def.id === "image" && def.default === undefined && !OPTIONAL_LABEL.test(labelOf(def))) {
          out.push({ kind: "missingPhoto", focusSetting: mark(def.id) });
        }
        continue;
      }
      const alt = byId.get(`${def.id}_alt`) ?? (def.id === "image" ? byId.get("alt") : undefined);
      if (alt && !text(alt, scan.defaultLocale)) {
        missingAlt++;
        firstAlt ??= mark(alt.id!);
      }
    } else if (LOCALIZED_SETTING_TYPES.has(def.type)) {
      const own = text(def, scan.defaultLocale);
      if (scan.locales.some((locale) => hasPlaceholderText(text(def, locale)))) out.push({ kind: "placeholderText", focusSetting: mark(def.id) });
      if (own && scan.others.some((locale) => !text(def, locale))) {
        untranslated.count++;
        untranslated.focusSetting ??= mark(def.id);
      }
    }
  }
  if (missingAlt) out.push({ kind: "missingAlt", count: missingAlt, focusSetting: firstAlt });
}

function scanLiquid(code: ComponentNode, scan: Scan, out: Found[], untranslated: Untranslated) {
  const schema = readCodeSchema(code.props.schema);
  const settings = readSettings(code.props.settings);
  scanSettings(schema.settings, settings, scan, null, out, untranslated);
  const blocks = readBlocks(code.props.blocks);
  const defOf = (type: string) => schema.blocks.find((b) => b.type === type);
  // A block's photo is expected when another block of its kind has one (one tile of a gallery is
  // missing it), or when the block shows no text either (it would draw nothing). A chip's small
  // optional photo, unused by its siblings, is not.
  const typesWithPhoto = new Set(blocks.filter((b) => imageOf(defOf(b.type)?.settings, b.settings)).map((b) => b.type));
  for (const block of blocks) {
    const def = defOf(block.type);
    if (!def) continue;
    const hasText = def.settings.some((d) => LOCALIZED_SETTING_TYPES.has(d.type) && showsSomething(d, block.settings, scan.defaultLocale));
    scanSettings(def.settings, block.settings, scan, { id: block.id, photoExpected: typesWithPhoto.has(block.type) || !hasText }, out, untranslated);
  }
  // Blocks are often extras in the kit (a hero's badges, a footer's columns): only a section with
  // nothing of its own to show (no text, photo, list of the store's records or store details) and no blocks is empty.
  if (
    schema.blocks.length > 0 &&
    blocks.length === 0 &&
    !STORE_DATA.test(str(code.props.source)) &&
    !schema.settings.some((def) => showsSomething(def, settings, scan.defaultLocale))
  ) {
    out.push({ kind: "emptyList" });
  }
}

/** Liquid that draws the store's own details (contact, social, payment methods) or a store element. */
const STORE_DATA = /\bshop\.(?!dir\b|locale\b)[a-z_]+|\{%-?\s*store_element\b/;

/** A block's own `image` value. */
function imageOf(defs: readonly CodeSettingDef[] | undefined, values: Record<string, unknown>): string {
  const def = defs?.find((d) => d.id === "image" && d.type === "image_picker");
  const value = def ? settingValue(def, values) : undefined;
  return typeof value === "string" ? value.trim() : "";
}

function showsSomething(def: CodeSettingDef, values: Record<string, unknown>, locale: SiteLocale): boolean {
  if (!def.id) return false;
  const value = settingValue(def, values);
  if (LOCALIZED_SETTING_TYPES.has(def.type)) return plain(asLocalized(value)[locale]) !== "";
  if (def.type === "image_picker" || def.type === "video_url") return typeof value === "string" && value.trim() !== "";
  return LIST_TYPES.has(def.type) && holdsValue(value);
}

const holdsValue = (value: unknown) => (Array.isArray(value) ? value.length > 0 : typeof value === "string" ? value.trim() !== "" : value != null && typeof value === "object");

const str = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const EMPTY_LIST_ELEMENTS = new Set(["accordion", "carousel", "videoPlaylist"]);

function scanTree(nodes: readonly ComponentNode[], scan: Scan, out: Found[], untranslated: Untranslated) {
  let missingAlt = 0;
  let firstAlt: string | undefined;
  const walk = (node: ComponentNode) => {
    const props = node.props as Record<string, unknown> & { translations?: Record<string, Record<string, unknown> | undefined> };
    // Data-bound elements (a product's photo or name) take the store's records; code elements are checked as Liquid.
    if (node.type === "code" || props.bind) return;
    if (node.type === "button") {
      const href = str(props.href);
      if (href && !safeHref(href)) out.push({ kind: "unsafeLink", nodeId: node.id });
      else if (!href && str(props.label)) out.push({ kind: "buttonNoLink", nodeId: node.id });
    } else if (node.type === "image") {
      if (!str(props.src)) out.push({ kind: "missingPhoto", nodeId: node.id });
      else if (!str(props.alt)) {
        missingAlt++;
        firstAlt ??= node.id;
      }
    } else if (EMPTY_LIST_ELEMENTS.has(node.type) && node.children.length === 0) {
      out.push({ kind: "emptyList", nodeId: node.id });
    }
    const definition = getElementDefinition(node.type);
    let placeholder = false;
    for (const field of definition?.fields ?? []) {
      if (!field.translatable) continue;
      const own = typeof props[field.key] === "string" ? plain(props[field.key] as string) : "";
      const overlay = (locale: SiteLocale) => {
        const value = props.translations?.[locale]?.[field.key];
        return typeof value === "string" ? plain(value) : "";
      };
      if (!placeholder && (hasPlaceholderText(own) || scan.others.some((locale) => hasPlaceholderText(overlay(locale))))) {
        out.push({ kind: "placeholderText", nodeId: node.id });
        placeholder = true;
      }
      if (own && scan.others.some((locale) => !overlay(locale))) {
        untranslated.count++;
        untranslated.nodeId ??= node.id;
      }
    }
    node.children.forEach(walk);
  };
  nodes.forEach(walk);
  if (missingAlt) out.push({ kind: "missingAlt", count: missingAlt, nodeId: firstAlt });
}

/** The section's name: its Layers name, else a Liquid section's schema name, else its type's name. */
function nameOfSection(instance: SectionInstance, code: ComponentNode | null, uiLocale: string): string {
  const root = instance.componentTree?.[0];
  if (code && !nodeLabel(code, uiLocale).trim() && !(root && nodeLabel(root, uiLocale).trim())) {
    const schemaName = labelText(readCodeSchema(code.props.schema).name, uiLocale).trim();
    if (schemaName) return schemaName;
  }
  return sectionNameOf(instance, uiLocale);
}

const ORDER: readonly PrePublishKind[] = ["buttonNoLink", "unsafeLink", "missingPhoto", "placeholderText", "emptyList", "missingAlt", "missingTranslation"];

/**
 * Everything worth a look before publishing, problems first, each group in
 * page order. Untranslated texts are one tip per page (header and footer: one
 * each) with a count, never one line per field.
 */
export function prePublishIssues(input: PrePublishInput): PrePublishIssue[] {
  const locales = [...new Set([input.defaultLocale, ...input.locales])];
  const scan: Scan = { defaultLocale: input.defaultLocale, others: locales.filter((l) => l !== input.defaultLocale), locales };
  const issues: PrePublishIssue[] = [];

  const check = (instance: SectionInstance, ref: SectionRef, pageId: string | null, untranslated: Untranslated & { first?: Omit<PrePublishIssue, "kind" | "severity"> }) => {
    if (!instance.componentTree?.length) return;
    const code = codeSectionNode(instance.componentTree);
    const found: Found[] = [];
    const own: Untranslated = { count: 0 };
    if (code) scanLiquid(code, scan, found, own);
    else scanTree(instance.componentTree, scan, found, own);
    if (!found.length && !own.count) return;
    const sectionName = nameOfSection(instance, code, input.uiLocale);
    for (const item of found) {
      // The header and footer always show the store's own details (name, menu, contact).
      if (item.kind === "emptyList" && ref.target !== "page") continue;
      issues.push({ ...item, severity: PRE_PUBLISH_SEVERITY[item.kind], pageId, ref, sectionName });
    }
    if (own.count) {
      untranslated.count += own.count;
      untranslated.first ??= {
        pageId,
        ref,
        sectionName,
        ...(own.focusSetting && { focusSetting: own.focusSetting }),
        ...(own.nodeId && { nodeId: own.nodeId }),
      };
    }
  };
  const flushUntranslated = (untranslated: Untranslated & { first?: Omit<PrePublishIssue, "kind" | "severity"> }) => {
    if (!untranslated.count || !untranslated.first) return;
    issues.push({ kind: "missingTranslation", severity: "tip", ...untranslated.first, count: untranslated.count, locale: scan.others[0] });
  };

  for (const part of ["header", "footer"] as const) {
    const instance = input[part];
    if (!instance) continue;
    const untranslated = { count: 0 };
    check(instance, { target: part }, null, untranslated);
    flushUntranslated(untranslated);
  }
  for (const page of input.pages) {
    const untranslated = { count: 0 };
    for (const section of page.content.sections) check(section, { target: "page", sectionId: section.id }, page.id, untranslated);
    flushUntranslated(untranslated);
  }
  // A stable sort keeps page order inside each kind.
  return issues.sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
}

/** True when the dialog should open before publishing. */
export const needsReview = (issues: readonly PrePublishIssue[]): boolean => issues.some((issue) => issue.severity === "problem");

/** The dialog's list: at most `max` lines, and how many more there are. */
export function capIssues<T>(issues: readonly T[], max: number = PRE_PUBLISH_SHOWN): { shown: T[]; more: number } {
  return { shown: issues.slice(0, max), more: Math.max(0, issues.length - max) };
}

/**
 * Publish: straight away when nothing needs fixing, else `review` with the
 * issues (the dialog). The check is local and quick, so it runs on every click.
 */
export function requestPublish(issues: readonly PrePublishIssue[], actions: { publish: () => void; review: (issues: PrePublishIssue[]) => void }): void {
  if (needsReview(issues)) actions.review([...issues]);
  else actions.publish();
}

/** Fix: opens the issue's page and selects its section (and the setting or element) in the inspector's Content tab. */
export function selectIssue(store: EditorStore, issue: PrePublishIssue): void {
  const state = store.getState();
  if (issue.pageId && state.activePageId !== issue.pageId) state.setActivePage(issue.pageId);
  store.getState().setInspectorTab("content");
  store.getState().select({
    ...issue.ref,
    ...(issue.nodeId && { nodeId: issue.nodeId }),
    ...(issue.focusSetting && { focusSetting: issue.focusSetting }),
  });
}
