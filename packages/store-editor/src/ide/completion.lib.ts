/**
 * What the Code Editor suggests while typing Liquid (ROADMAP F-119f). Pure:
 * the text before the cursor and the whole file in, names out. Every list is
 * the engine's own (`@workspace/store-sections/code-vocabulary`), plus the
 * settings of the file's own `{% schema %}`.
 */
import { splitSectionFile } from "@workspace/store-sections/code-file";
import {
  ALLOWED_TAGS,
  BLOCK_END_TAGS,
  CODE_ACTION_ATTR,
  CODE_ACTIONS,
  CODE_MARKS,
  CODE_MOTION_ATTR,
  CODE_MOTION_MARK,
  CODE_REVEALS,
  CODE_SCROLL_EFFECTS,
  CODE_TL_ATTRS,
  INNER_TAGS,
  LIQUID_FILTER_NAMES,
  LIQUID_OBJECT_FIELDS,
  SETTING_TYPES,
  STOREFRONT_STRINGS,
  STORE_ELEMENT_TYPES,
  isStoreElementType,
  storeElementArgs,
} from "@workspace/store-sections/code-vocabulary";

/** The motion attributes code may write (F-148a), with their values (empty for a mark without one). */
const MOTION_VALUES: Record<string, readonly string[]> = {
  [CODE_MOTION_ATTR]: [CODE_MOTION_MARK],
  "data-reveal": CODE_REVEALS,
  "data-sf-scroll": CODE_SCROLL_EFFECTS,
  "data-sf-depth": CODE_MARKS["data-sf-depth"]!,
  "data-sf-frame": [],
  "data-sf-swap": [],
};

export type Suggestion ={ label: string; type: "keyword" | "function" | "variable" | "property" | "constant"; detail?: string };
/** `length`: how many characters before the cursor the choice replaces. */
export type Suggestions = { length: number; options: Suggestion[] };

/** What the fields that hold an object or a list hold. A trailing `[]` is a list of them. */
const FIELD_TYPES: Record<string, string> = {
  "section.blocks": "block[]",
  "product.featured_image": "image",
  "product.images": "image[]",
  "product.variants": "product.variants[][]",
  "article.image": "image",
  "collection.image": "image",
  "collection.products": "product[]",
  "shop.logo": "image",
  "shop.social": "shop.social[][]",
  "shop.payment_methods": "shop.payment_methods[][]",
  "menu.links": "menu.links[][]",
};
const SETTING_VALUE_TYPES: Record<string, string> = { image_picker: "image", product: "product", product_list: "product[]", collection: "collection", collection_list: "collection[]", article_list: "article[]" };
type ObjectName = keyof typeof LIQUID_OBJECT_FIELDS;
type RootObject = Exclude<ObjectName, `${string}.${string}` | "image">;
/** The names a template starts from (`image` is only ever a field). */
export const ROOT_OBJECTS = (Object.keys(LIQUID_OBJECT_FIELDS) as ObjectName[]).filter((name): name is RootObject => !name.includes(".") && name !== "image");
const FORLOOP = ["index", "index0", "first", "last", "length", "rindex", "rindex0"];

type Def = { id: string; type: string };
const defsOf = (value: unknown): Def[] =>
  (Array.isArray(value) ? value : []).filter((d): d is Def => typeof d?.id === "string" && typeof d?.type === "string" && d.type !== "header" && d.type !== "paragraph");

function schemaDefs(file: string): { section: Def[]; block: Def[] } {
  const schema = splitSectionFile(file).schema as { settings?: unknown; blocks?: unknown } | null;
  const blocks = Array.isArray(schema?.blocks) ? (schema.blocks as { settings?: unknown }[]) : [];
  return { section: defsOf(schema?.settings), block: blocks.flatMap((b) => defsOf(b?.settings)) };
}

/** The `{% for x in y %}` and `{% assign x = y %}` names before the cursor, with what they were made from. */
function localNames(before: string): Map<string, { path: string; item: boolean }> {
  const names = new Map<string, { path: string; item: boolean }>();
  for (const m of before.matchAll(/\{%-?\s*(?:for\s+(\w+)\s+in\s+([\w.]+)|assign\s+(\w+)\s*=\s*([\w.]+)?|capture\s+(\w+))/g)) {
    if (m[1]) names.set(m[1], { path: m[2]!, item: true });
    else names.set((m[3] ?? m[5])!, { path: m[4] ?? "", item: false });
  }
  return names;
}

/** What `path` ("section.settings.hero", a loop variable…) is: an object of `LIQUID_OBJECT_FIELDS`, or a settings list. */
function typeOf(path: string, names: ReturnType<typeof localNames>, defs: ReturnType<typeof schemaDefs>, depth = 0): string | null {
  const [root = "", ...fields] = path.split(".");
  let type: string | null = null;
  const local = names.get(root);
  if (local && depth < 5) {
    type = local.path ? typeOf(local.path, names, defs, depth + 1) : null;
    if (local.item) type = type?.endsWith("[]") ? type.slice(0, -2) : null;
  } else if ((ROOT_OBJECTS as string[]).includes(root)) type = root;
  else if (root === "store") type = "shop";
  for (const field of fields) {
    if (!type) return null;
    if ((type === "section" || type === "block") && field === "settings") type = `${type}.settings`;
    else if (type === "section.settings" || type === "block.settings") {
      const def = defs[type === "section.settings" ? "section" : "block"].find((d) => d.id === field);
      type = (def && SETTING_VALUE_TYPES[def.type]) || null;
    } else type = FIELD_TYPES[`${type}.${field}`] ?? null;
  }
  return type;
}

function fieldsOf(type: string | null, defs: ReturnType<typeof schemaDefs>): Suggestion[] {
  if (type === "section.settings" || type === "block.settings") {
    const list = defs[type === "section.settings" ? "section" : "block"];
    return [...new Map(list.map((d) => [d.id, { label: d.id, type: "property" as const, detail: d.type }])).values()];
  }
  if (type?.endsWith("[]") && !(type in LIQUID_OBJECT_FIELDS)) return ["size", "first", "last"].map((label) => ({ label, type: "property" }));
  const fields = type ? (LIQUID_OBJECT_FIELDS as Record<string, readonly string[]>)[type] : undefined;
  return (fields ?? []).map((label) => ({ label, type: "property" }));
}

const options = (labels: readonly string[], type: Suggestion["type"]): Suggestion[] => labels.map((label) => ({ label, type }));

/** Block tags opened before the cursor and not closed, the innermost first. */
function openBlocks(before: string): string[] {
  const open: string[] = [];
  for (const [, tag] of before.matchAll(/\{%-?\s*(\w+)/g)) {
    if (tag! in BLOCK_END_TAGS) open.unshift(tag!);
    else if (open[0] && tag === `end${open[0]}`) open.shift();
  }
  return open;
}

export function liquidSuggestions(before: string, file: string): Suggestions | null {
  const inSchema = before.lastIndexOf("schema %}") > before.lastIndexOf("endschema");
  if (inSchema) {
    const type = /"type"\s*:\s*"(\w*)$/.exec(before);
    return type ? { length: type[1]!.length, options: options(SETTING_TYPES, "constant") } : null;
  }

  const tagAt = before.lastIndexOf("{%");
  const outputAt = before.lastIndexOf("{{");
  const inTag = tagAt > before.lastIndexOf("%}");
  if (!inTag && outputAt <= before.lastIndexOf("}}")) {
    // Markup: our own attributes, inside a tag.
    const action = new RegExp(`${CODE_ACTION_ATTR}="([\\w-]*)$`).exec(before);
    if (action) return { length: action[1]!.length, options: options(CODE_ACTIONS, "constant") };
    // Motion (F-148a): the values the cleaner keeps for each mark.
    const mark = /\s(data-[\w-]+)="([\w-]*)$/.exec(before);
    const values = mark && MOTION_VALUES[mark[1]!];
    if (mark && values?.length) return { length: mark[2]!.length, options: options(values, "constant") };
    const attribute = /<[a-z][^<>]*\s(data-[\w-]*)$/i.exec(before);
    return attribute ? { length: attribute[1]!.length, options: options([...CODE_TL_ATTRS, ...Object.keys(MOTION_VALUES)], "property") } : null;
  }

  const code = before.slice(inTag ? tagAt + 2 : outputAt + 2).replace(/^-/, "");
  const element = inTag ? /^\s*store_element\s+(?:['"](\w*)$|['"](\w+)['"]([\s\S]*)$)/.exec(code) : null;
  if (element?.[1] !== undefined) return { length: element[1].length, options: options(STORE_ELEMENT_TYPES, "constant") };
  if (element && isStoreElementType(element[2])) {
    // A new argument, or the value of one with a fixed list.
    const args = storeElementArgs(element[2]);
    const name = /,\s*(\w*)$/.exec(element[3]!);
    if (name) return { length: name[1]!.length, options: options(Object.keys(args).filter((arg) => !new RegExp(`,\\s*${arg}\\s*:`).test(element[3]!)), "property") };
    const value = /,\s*(\w+)\s*:\s*['"]([\w-]*)$/.exec(element[3]!);
    const arg = value && Object.hasOwn(args, value[1]!) ? args[value[1]!] : undefined;
    if (value && arg?.type === "choice") return { length: value[2]!.length, options: options(arg.values, "constant") };
  }
  const key = /^\s*(['"])(\w*)$/.exec(code);
  if (key) return { length: key[2]!.length, options: options(Object.keys(STOREFRONT_STRINGS), "constant") };
  // Inside any other text.
  if ((code.replace(/"[^"]*"/g, "").match(/['"]/g)?.length ?? 0) % 2) return null;

  const filter = /\|\s*(\w*)$/.exec(code);
  if (filter) return { length: filter[1]!.length, options: options(LIQUID_FILTER_NAMES, "function") };

  if (inTag) {
    const tag = /^\s*(\w*)$/.exec(code);
    if (tag) {
      const open = openBlocks(before.slice(0, tagAt));
      const ends = open[0] ? [BLOCK_END_TAGS[open[0] as keyof typeof BLOCK_END_TAGS]!] : [];
      const inner = open.some((name) => name === "if" || name === "unless" || name === "case" || name === "for") ? INNER_TAGS : [];
      return { length: tag[1]!.length, options: options([...ends, ...inner, ...ALLOWED_TAGS.filter((name) => name !== "#"), "stylesheet", "schema"], "keyword") };
    }
  }

  const names = localNames(before);
  const path = /([A-Za-z_][\w.]*)\.(\w*)$/.exec(code);
  if (path) {
    const found = path[1] === "forloop" ? options(FORLOOP, "property") : fieldsOf(typeOf(path[1]!, names, schemaDefs(file)), schemaDefs(file));
    return found.length ? { length: path[2]!.length, options: found } : null;
  }
  const word = /(?:^|[^\w.])(\w*)$/.exec(code);
  if (!word) return null;
  const roots = [...names.keys(), ...ROOT_OBJECTS.filter((name) => !names.has(name)), ...(/\{%-?\s*for\s/.test(before) ? ["forloop"] : [])];
  return { length: word[1]!.length, options: options(roots, "variable") };
}
