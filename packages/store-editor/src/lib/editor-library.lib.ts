/**
 * Section library in the editor (P4B-05): turning presets into instances and
 * switching an existing section to another preset of the same section. Pure.
 *
 * Switching keeps content and data: only design props (a `layout` picker, or
 * props in the `layout`/`appearance` groups) and the section shell change, so
 * texts, images, items, product sources and picks survive a layout change.
 */
import type { ComponentNode, SectionInstance, SiteLocale } from "@workspace/store-sections";
import {
  BOTTOM_NAV_ITEMS_PROP,
  CHROME_DESIGN_PROP,
  CHROME_OPTIONS,
  LOGO_HEIGHT_MOBILE_PROP,
  LOGO_HEIGHT_PROP,
  getDesign,
  getPreset,
  instantiateDesign,
  instantiatePreset,
  normalizeShell,
  storeSectionRegistry,
  type SectionShellStyle,
  type AnySectionDefinition,
  type DataNeed,
  type PropDefinition,
  type SectionPreset,
} from "@workspace/store-sections/render";
import { CHROME_FILE_VALUES_PROP, withOwnDesign } from "@workspace/store-sections/config";

/** Props a design change may overwrite. Data (`group: "data"`) and content props never are. */
export function isDesignProp(definition: PropDefinition): boolean {
  return definition.type === "layout" || definition.group === "layout" || definition.group === "appearance";
}

function designKeys(definition: AnySectionDefinition): Set<string> {
  return new Set(definition.propDefinitions.filter(isDesignProp).map((p) => p.key));
}

export type FieldGroups = { design: PropDefinition[]; data: PropDefinition[]; content: PropDefinition[]; options: PropDefinition[] };

/**
 * The inspector's field groups for a section, in display order, without the
 * fields whose `showWhen` does not hold for the current props:
 * design (layout pickers), data (source, filters, picks), content (texts and
 * images), options (other layout/appearance settings).
 */
export function fieldGroups(definition: AnySectionDefinition, props: Record<string, unknown>): FieldGroups {
  const values = { ...definition.defaultProps, ...props } as Record<string, unknown>;
  const visible = definition.propDefinitions.filter((p) => !p.showWhen || p.showWhen.equals.includes(values[p.showWhen.key] as string | boolean));
  return {
    design: visible.filter((p) => p.type === "layout"),
    data: visible.filter((p) => p.type !== "layout" && p.group === "data"),
    content: visible.filter((p) => p.type !== "layout" && (p.group === undefined || p.group === "content")),
    options: visible.filter((p) => p.type !== "layout" && (p.group === "layout" || p.group === "appearance")),
  };
}

/**
 * Presets that differ in design, first of each kind. Presets that only
 * differ in data (New arrivals vs Featured on the same grid) are one design,
 * so the inspector does not offer a "design" switch that changes nothing.
 */
export function distinctDesigns(presets: readonly SectionPreset[]): SectionPreset[] {
  const seen = new Set<string>();
  return presets.filter((preset) => {
    const definition = storeSectionRegistry.get(preset.sectionId);
    if (!definition) return false;
    const props = (preset.props ?? {}) as Record<string, unknown>;
    const defaults = definition.defaultProps as Record<string, unknown>;
    const signature = JSON.stringify([
      [...designKeys(definition)].sort().map((key) => [key, key in props ? props[key] : defaults[key]]),
      (preset.style as { shell?: unknown } | undefined)?.shell ?? null,
    ]);
    if (seen.has(signature)) return false;
    seen.add(signature);
    return true;
  });
}

/** The library preset whose design the instance currently has (all its design props match), if any. */
export function currentPreset(instance: SectionInstance, presets: readonly SectionPreset[]): SectionPreset | undefined {
  const definition = storeSectionRegistry.get(instance.sectionId);
  if (!definition) return undefined;
  const keys = designKeys(definition);
  const values = { ...definition.defaultProps, ...instance.props } as Record<string, unknown>;
  return presets.find((preset) => {
    const design = Object.entries(preset.props ?? {}).filter(([key]) => keys.has(key));
    const defaults = [...keys].filter((key) => !(preset.props && key in preset.props));
    return (
      design.every(([key, value]) => JSON.stringify(values[key]) === JSON.stringify(value)) &&
      defaults.every((key) => JSON.stringify(values[key]) === JSON.stringify((definition.defaultProps as Record<string, unknown>)[key]))
    );
  });
}

/**
 * The instance with its section shell patched (`undefined` clears a key).
 * The result is normalized like the sanitizer does, and an empty shell is
 * removed, so the section renders exactly as without one.
 */
export function setShell(instance: SectionInstance, patch: Partial<SectionShellStyle>): SectionInstance {
  const style = { ...((instance.style ?? {}) as Record<string, unknown>) };
  const merged: Record<string, unknown> = { ...((style.shell as Record<string, unknown> | undefined) ?? {}), ...patch };
  for (const key of Object.keys(merged)) if (merged[key] === undefined) delete merged[key];
  const shell = normalizeShell(merged);
  if (shell) style.shell = shell;
  else delete style.shell;
  return { ...instance, style: Object.keys(style).length ? style : undefined };
}

/** The normalized shell of an instance. */
export function readShell(instance: SectionInstance): SectionShellStyle {
  return normalizeShell((instance.style as { shell?: unknown } | undefined)?.shell) ?? {};
}

/**
 * A new instance of a preset with a fresh id (design text in the store default
 * locale, default photos for the store's industry); null for an unknown section or design.
 */
export function presetInstance(preset: SectionPreset, id: string, defaultLocale?: SiteLocale, industry?: string): SectionInstance | null {
  return instantiatePreset(preset, storeSectionRegistry, id, { defaultLocale, industry });
}

/** The design the Forms tab inserts (`designs/contact/contact-form.ts`). */
export const FORM_SECTION_DESIGN = "contact-form";

/**
 * Forms tab: a form section bound to one of the store's forms, its title set
 * to the form's name in every locale (the name is the seller's own text). Null
 * when the design is missing.
 */
export function formSectionInstance(
  form: { id: string; name: string },
  id: string,
  opts: { defaultLocale?: SiteLocale; industry?: string; makeId?: () => string } = {},
): SectionInstance | null {
  const design = getDesign(FORM_SECTION_DESIGN);
  if (!design) return null;
  const instance = instantiateDesign(design, { id, ...opts });
  const title = form.name.trim().slice(0, 120);
  const bind = (node: ComponentNode): ComponentNode => {
    let props = node.props;
    if (node.type === "storeForm") props = { ...props, formId: form.id };
    else if (props.role === "title" && title) {
      const { translations: _overlay, ...rest } = props;
      props = { ...rest, text: title };
    }
    return { ...node, props, children: node.children.map(bind) };
  };
  return { ...instance, componentTree: instance.componentTree?.map(bind) };
}

/**
 * The instance with the preset's design applied: its design props and its
 * shell. Everything else stays. Unchanged when the preset is for another section.
 */
export function applyPresetDesign(instance: SectionInstance, preset: SectionPreset): SectionInstance {
  // Tree sections have no design props to switch; carrying content by role comes later (tree-sections plan 4).
  if (preset.sectionId !== instance.sectionId || preset.designId || preset.tree) return instance;
  const definition = storeSectionRegistry.get(instance.sectionId);
  if (!definition) return instance;
  // Every design prop takes the preset's value, or the section default when the preset relies on it.
  const presetProps = (preset.props ?? {}) as Record<string, unknown>;
  const defaults = definition.defaultProps as Record<string, unknown>;
  const design = Object.fromEntries([...designKeys(definition)].map((key) => [key, key in presetProps ? presetProps[key] : defaults[key]]));
  const shell = (preset.style as { shell?: unknown } | undefined)?.shell;
  const { shell: _old, ...style } = (instance.style ?? {}) as Record<string, unknown>;
  const nextStyle = shell ? { ...style, shell: structuredClone(shell) } : style;
  return {
    ...instance,
    props: { ...instance.props, ...structuredClone(design) },
    ...(Object.keys(nextStyle).length ? { style: nextStyle } : { style: undefined }),
  };
}

/**
 * The shared part a library preset is for. Header and footer designs are
 * ordinary `custom-section` trees, so their library category says it.
 */
export function presetChromePart(preset: Pick<SectionPreset, "category">): "header" | "footer" | null {
  return preset.category === "headers" ? "header" : preset.category === "footers" ? "footer" : null;
}

/** The seller's settings of a header or footer, which a new design keeps. (The phone menu's list follows the old design's links.) */
const KEPT_CHROME_PROPS = [...CHROME_OPTIONS, BOTTOM_NAV_ITEMS_PROP, LOGO_HEIGHT_PROP, LOGO_HEIGHT_MOBILE_PROP, CHROME_DESIGN_PROP, CHROME_FILE_VALUES_PROP];

/** The library designs' placeholder store name, in both languages. */
const PLACEHOLDER_STORE_NAMES = ["اسم متجرك", "Your store"];

/** The tree with the placeholder store name swapped for the real one, in every language (templates get this on apply). */
function withStoreName(nodes: readonly ComponentNode[], name: string): ComponentNode[] {
  const fill = (text: unknown) => (typeof text === "string" ? PLACEHOLDER_STORE_NAMES.reduce((out, placeholder) => out.split(placeholder).join(name), text) : text);
  return nodes.map((node) => {
    const props = { ...node.props } as Record<string, unknown> & { translations?: Record<string, Record<string, unknown>> };
    if ("text" in props) props.text = fill(props.text);
    if (props.translations) {
      props.translations = Object.fromEntries(
        Object.entries(props.translations).map(([locale, values]) => [locale, "text" in values ? { ...values, text: fill(values.text) } : values]),
      );
    }
    return { ...node, props, children: withStoreName(node.children, name) };
  });
}

/**
 * The header or footer after choosing a preset. A design replaces the current
 * tree (fitted to the store, keeping the seller's header/footer options and
 * the instance id); a coded preset of the same section only restyles it.
 */
export function chromeFromPreset(
  current: SectionInstance | null,
  preset: SectionPreset,
  id: string,
  store: { defaultLocale?: SiteLocale; industry?: string; storeName?: string } = {},
): SectionInstance | null {
  if (current && current.sectionId === preset.sectionId && !preset.designId && !preset.tree) return withOwnDesign(applyPresetDesign(current, preset));
  const next = presetInstance(preset, current?.id ?? id, store.defaultLocale, store.industry);
  if (!next) return null;
  const options = Object.fromEntries(KEPT_CHROME_PROPS.filter((option) => current && option in current.props).map((option) => [option, current!.props[option]]));
  const name = store.storeName?.trim().slice(0, 80);
  // Drawn itself, not the theme's file.
  return withOwnDesign({
    ...next,
    props: { ...next.props, ...options },
    ...(name && next.componentTree && { componentTree: withStoreName(next.componentTree, name) }),
  });
}

/** Whether a card preset can restyle this instance (its section has the card prop). */
export function acceptsCardPreset(instance: SectionInstance | null, preset: SectionPreset): boolean {
  if (!instance || preset.kind !== "card") return false;
  const definition = storeSectionRegistry.get(instance.sectionId);
  const keys = Object.keys(preset.props ?? {});
  return Boolean(definition && keys.length && keys.every((key) => definition.propDefinitions.some((p) => p.key === key && isDesignProp(p))));
}

/** A card preset applied to a product section: only the card props change. */
export function applyCardPreset(instance: SectionInstance, preset: SectionPreset): SectionInstance {
  if (!acceptsCardPreset(instance, preset)) return instance;
  return { ...instance, props: { ...instance.props, ...structuredClone(preset.props ?? {}) } };
}

/** The data a preset depends on and how much of it the store has (for the card chip). */
export function presetDataStatus(
  preset: SectionPreset,
  counts: Partial<Record<DataNeed, number>> | undefined,
): { need: DataNeed; count: number | null } | null {
  const need = preset.dataNeeds?.[0];
  if (!need) return null;
  const count = counts?.[need];
  return { need, count: typeof count === "number" ? count : null };
}

/**
 * How many records the store has per data need, from what the editor loaded
 * (library chips, and "none at all" versus "none match" in empty states).
 */
export function storeDataCounts(input: {
  products: readonly unknown[];
  categories: readonly unknown[];
  forms?: readonly unknown[];
  contact?: { phone?: string | null; email?: string | null; whatsapp?: string | null } | null;
  navPages: number;
  /** Lists that failed to load are null and get no count (the chip then says "uses your store data"). */
  brands?: readonly unknown[] | null;
  reviews?: number | null;
  coupons?: readonly unknown[] | null;
  /** Published blog posts. */
  posts?: readonly unknown[] | null;
}): Partial<Record<DataNeed, number>> {
  const contact = input.contact ?? {};
  return {
    products: input.products.length,
    categories: input.categories.length,
    ...(input.forms && { forms: input.forms.length }),
    ...(input.brands && { brands: input.brands.length }),
    ...(typeof input.reviews === "number" && { reviews: input.reviews }),
    ...(input.coupons && { promotions: input.coupons.length }),
    ...(input.posts && { articles: input.posts.length }),
    storeInfo: [contact.phone, contact.email, contact.whatsapp].filter((v) => typeof v === "string" && v.trim()).length,
    navigation: input.navPages,
  };
}

/**
 * The preset a library drag carries, when it still matches its section: from
 * the editor's list (`library_sections`), else the built-in library, so an id
 * the database hides or lacks still inserts its code design.
 */
export function payloadPreset(sectionId: string, presetId: string | undefined, presets?: readonly SectionPreset[]): SectionPreset | undefined {
  const preset = presetId ? ((presets && getPreset(presetId, presets)) ?? getPreset(presetId)) : undefined;
  return preset && preset.sectionId === sectionId ? preset : undefined;
}
