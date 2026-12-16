/**
 * `defineTheme`: a niche theme in Liquid (spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md` §5).
 * A theme is its tokens, a home composition of kit sections (and library
 * designs between them), its content pages, a demo store, its own content in
 * the niche content kit's slots, and a `bind` map (`bind.ts`) from those slots
 * to its sections' settings.
 *
 * The theme's own build and a niche pack's build are one path: the content
 * (its own, or the pack's) is written into the bound settings, so the theme
 * takes packs exactly like a tree look (`editions/apply.ts`, `registerEditionLook`):
 * `applyEdition`, `packGaps`, `lookSlots`, `editionsForLook` and the industry
 * offers (F-139) work unchanged.
 *
 * The product page stays a library tree (kit README, "Product page"), built by
 * `libraryTemplate` as Noura's is. No React here.
 */
import type { SectionInstance, SiteConfig } from "../../config/schema";
import type { CodeNodeProps } from "../../code/code-node";
import { hasValue, normalizeSettings, normalizeSettingValue, type SettingDef, type StoredBlock } from "../../code/section-schema";
import type { StoreFontName } from "../../core/fonts";
import type { Localized } from "../../core/types";
import { getDesign } from "../../designs";
import type { Design } from "../../designs/builder";
import type { CardStyleId } from "../../designs/products/card-styles";
import { fromLibrary } from "../_library";
import { isLiquidSection, libraryPages, placeLiquid, type LiquidPage } from "../_liquid";
import type { Lib } from "../_pages";
import type { ProductPageSpec } from "../_product-page";
import { assertSlots, fitCategoryLists, primaryHref, isEditionReady, missingSlots, registerEditionLook, slotValue, withExtras, type BuildOptions, type EditionLook } from "../editions/apply";
import { isKitSlot, SHOP_NAME_SLOTS } from "../editions/kit";
import type { JourneySource, LookDefaults, LookJourney, LookSlot, ProductStage } from "../editions/types";
import { libraryTemplate } from "../library-template";
import type { ShopNameTarget } from "../prepare";
import type { TemplateStyle } from "../traits";
import type { TemplateDefinition, TemplateDemo, TemplatePreview } from "../types";
import { parseBind, slotKind, type Bind, type BindEntry } from "./bind";
import { kitBlockId, kitSections, type KitSection } from "./compose";
import { levelSettings, type MotionLevel } from "./section-motion";
import { placeChrome } from "./sections/header";

/** A home section: a kit section placed with `kitSections(key)`, or a library design (`fromLibrary`). */
export type ThemeSection = SectionInstance | Design;

/** The header or footer: a kit section, placed as `header` / `footer` with no settings, or one placed with `kitSections(key)`. */
export type ThemeChrome = KitSection | SectionInstance;

export type ThemeSpec = {
  key: string;
  version: number;
  name: Localized;
  description: Localized;
  /** A store industry id (`templates.category`). */
  category: string;
  /** Its look, main one first (1–2). */
  style: readonly TemplateStyle[];
  sortOrder: number;
  changelog: string;
  /** Gallery card swatches. */
  palette: readonly string[];
  colors: SiteConfig["designSystem"]["colors"];
  fonts: { heading: StoreFontName; body: StoreFontName };
  radius: number;
  containerMaxWidth?: number;
  /** One frame for every product photo (`designSystem.spacing.productStage`); a pack's replaces it. */
  productStage?: ProductStage;
  motion?: SiteConfig["designSystem"]["motion"];
  /**
   * The motion level of a new theme (F-148a, `./section-motion.ts` `MOTION_LEVEL_RULES`): every kit body
   * section on its pages (not the header, footer or library designs) gets the level's `motion_entrance` and
   * `motion_scroll`, unless `home.ts` wrote a motion setting on it. Omitted (every theme before F-148): none.
   */
  motionLevel?: MotionLevel;
  /** How the product page (a library tree) looks. */
  productPage?: ProductPageSpec;
  /** The product card style of the library product lists. */
  card?: CardStyleId;
  /** Default: library designs with the theme's corners (what `libraryTemplate` does). */
  lib?: Lib;
  header: ThemeChrome;
  footer: ThemeChrome;
  /** The home page, in order: one hero first (README "What a theme must declare"). */
  home: readonly ThemeSection[];
  /** The other pages (about, contact, FAQ), each a `LiquidPage`. */
  pages: readonly LiquidPage[];
  /** The demo store: categories with their photos (`photos.tiles`), products. */
  demo: TemplateDemo;
  /** The theme's own content: every slot `bind` reads, except `store` and `photos.tiles` (from `demo`). */
  content: LookDefaults;
  /** Slot → setting (`bind.ts`). */
  bind: Bind;
  /**
   * Copy the theme writes itself whose words name no trade, so it stays with
   * every pack (a menu label, "All products"): a kit setting
   * (`"<section>.<setting>"`) or a library design's patch
   * (`"<design>.text.<Arabic key>"`, `"<design>.photo.<n>"`,
   * `"<design>.nodes.<label>.<prop>"`, the design by the id after the key).
   * Any other copy or photo the theme writes must be bound.
   */
  neutral?: readonly string[];
  /**
   * What the section placed as `products` shows by default (its `items` source
   * and its link, `primaryHref`): default `newest`. A pack's journey, else what
   * its own approved look shows, replaces it, so the pack's heading stays true.
   */
  primary?: JourneySource;
  /** True when the page is dark: a pack's `photos.dark` replaces its light photos. */
  dark?: boolean;
  preview?: TemplatePreview;
};

const HOME_NAME: Localized = { ar: "الرئيسية", en: "Home" };
/** `libraryTemplate` needs a header and a footer design; the Liquid chrome replaces them in `config()`. */
const PLACEHOLDER_HEADER = getDesign("header-topbar")!;
const PLACEHOLDER_FOOTER = getDesign("footer-links")!;
/** The section whose `items` and `link` follow the journey (`ThemeSpec.primary`). */
const PRIMARY_SECTION = "products";

const COPY_TYPES = new Set(["text", "textarea", "inline_richtext", "richtext"]);
const KIND_TYPES = { photo: new Set(["image_picker"]), link: new Set(["url"]), copy: COPY_TYPES } as const;

const isKit = (chrome: ThemeChrome): chrome is KitSection => "markup" in chrome;
const isDesign = (item: ThemeSection): item is Design => "tree" in item;
const codeProps = (section: SectionInstance) => section.componentTree![0]!.children[0]!.props as CodeNodeProps;
const isLocalized = (value: unknown): value is Localized =>
  typeof value === "object" && value !== null && typeof (value as Localized).ar === "string" && typeof (value as Localized).en === "string";
const isEmpty = (value: unknown) => value === undefined || value === "" || (isLocalized(value) && !value.ar && !value.en);
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * A theme's default `lib`: library designs with its corners, and a product page
 * whose buy box makes no generic delivery or confirmation promises (as Noura's):
 * a theme says only what is true for every store.
 */
export function themeLib(key: string, radius: number): Lib {
  return (id, patch = {}) =>
    fromLibrary(key, getDesign(id)!, {
      corners: radius,
      ...patch,
      ...(id === "product-main" && { nodes: { ...patch.nodes, "زر الشراء": { props: { perks: false } }, "التفاصيل": { props: { showDelivery: false } } } }),
    });
}

/** A bind with the setting it writes. */
type Planned = BindEntry & { def: SettingDef };

/** Every bind checked against the section it names: the section, the setting (or block type and setting), and what the slot holds. */
function planBinds(bind: Bind, sections: ReadonlyMap<string, SectionInstance>, label: string): Planned[] {
  return parseBind(bind).map((entry) => {
    const fail = (why: string) => new Error(`${label}: bind "${entry.target}": ${why}`);
    const section = sections.get(entry.section);
    if (!section) throw fail(`no Liquid section "${entry.section}" (it has ${[...sections.keys()].join(", ")})`);
    const schema = codeProps(section).schema;
    let defs = schema.settings;
    if (entry.block) {
      const block = schema.blocks.find((b) => b.type === entry.block!.type);
      if (!block) throw fail(`section "${entry.section}" has no block "${entry.block.type}"`);
      defs = block.settings;
    }
    const def = defs.find((d) => hasValue(d) && d.id === entry.setting);
    if (!def) throw fail(`section "${entry.section}" has no setting "${entry.setting}"${entry.block ? ` in its "${entry.block.type}" block` : ""}`);
    for (const slot of entry.slots) {
      const kind = slotKind(slot);
      if (!KIND_TYPES[kind].has(def.type)) {
        throw fail(kind === "photo" ? `a photo slot needs an image_picker setting, "${def.id}" is ${def.type}` : `"${slot}" is ${kind === "link" ? "a link" : "copy"}, "${def.id}" is ${def.type}`);
      }
    }
    if (!entry.optional && !isKitSlot(entry.slot)) throw fail(`"${entry.slot}" is not a kit slot; a theme may require only kit slots (bind it with optional())`);
    return { ...entry, def };
  });
}

/**
 * The copy and photos a theme writes outside its content: a bound setting
 * written in home.ts (its value would be replaced), or an unbound one that is
 * not `neutral` (it would show with every pack). Links, toggles and lists are
 * the theme's own and stay.
 */
function checkWritten(sections: ReadonlyMap<string, SectionInstance>, plan: readonly Planned[], neutral: readonly string[], label: string): void {
  const bound = new Map(plan.map((entry) => [entry.target, entry.slot]));
  const check = (local: string, target: string, def: SettingDef, value: unknown) => {
    if (!hasValue(def) || !(COPY_TYPES.has(def.type) || def.type === "image_picker")) return;
    const fallback = "default" in def && def.default !== undefined ? normalizeSettingValue(def, def.default) : undefined;
    if (isEmpty(value) || same(value, fallback)) return;
    const slot = bound.get(target);
    if (slot) throw new Error(`${label}: section "${local}": "${target.slice(local.length + 1)}" is bound to "${slot}"; write its copy in content, not in home.ts`);
    if (!neutral.includes(target)) {
      throw new Error(`${label}: section "${local}": "${target.slice(local.length + 1)}" is written in the theme but not bound, so it would show with every niche pack (bind it, list it in neutral, or keep the kit default)`);
    }
  };
  for (const [local, section] of sections) {
    const props = codeProps(section);
    for (const def of props.schema.settings) if (hasValue(def)) check(local, `${local}.${def.id}`, def, props.settings[def.id]);
    const boundTypes = new Set(plan.filter((entry) => entry.section === local && entry.block).map((entry) => entry.block!.type));
    const seen = new Map<string, number>();
    for (const block of props.blocks) {
      if (boundTypes.has(block.type)) throw new Error(`${label}: section "${local}": its "${block.type}" blocks are bound; write them in content, not in home.ts`);
      const n = seen.get(block.type) ?? 0;
      seen.set(block.type, n + 1);
      const defs = props.schema.blocks.find((b) => b.type === block.type)?.settings ?? [];
      for (const def of defs) if (hasValue(def)) check(local, `${local}.${block.type}.${n}.${def.id}`, def, block.settings[def.id]);
    }
  }
}

/**
 * The copy and photos a library design's patch writes (`text`, `photo`, `person`,
 * string `nodes.*.props`), refused unless listed in `neutral`: they would show
 * with every pack. Links, lists, styles, toggles and the form kind are layout.
 */
function checkDesignPatches(designs: readonly Design[], key: string, neutral: readonly string[], label: string): void {
  for (const design of designs) {
    const patch = design.libraryRef?.patch;
    if (!patch) continue;
    const local = design.id.startsWith(`${key}-`) ? design.id.slice(key.length + 1) : design.id;
    const refuse = (field: string, at: string, what: string) => {
      const target = `${local}.${field}.${at}`;
      if (neutral.includes(target)) return;
      throw new Error(`${label}: library design "${local}": its ${field} patch "${at}" is ${what} that would show with every niche pack (list "${target}" in neutral if it names no trade, else leave the library's own)`);
    };
    for (const at of Object.keys(patch.text ?? {})) refuse("text", at, "copy");
    for (const field of ["photo", "person"] as const) (patch[field] ?? []).forEach((url, i) => url && refuse(field, String(i), "a photo"));
    for (const [node, value] of Object.entries(patch.nodes ?? {})) {
      for (const [prop, v] of Object.entries(value.props ?? {})) if (typeof v === "string") refuse("nodes", `${node}.${prop}`, "copy");
    }
  }
}

/** The section placed as `products` showing `primary`: its `items` source (limit kept) and its link. */
function withPrimary(section: SectionInstance, primary: JourneySource): SectionInstance {
  const out = structuredClone(section);
  const props = codeProps(out);
  for (const def of props.schema.settings) {
    if (!hasValue(def)) continue;
    if (def.type === "product_list" && def.id === "items") {
      const items = normalizeSettingValue(def, { ...(props.settings.items as object), source: primary });
      if (items !== undefined) props.settings.items = items;
    }
    if (def.type === "url" && def.id === "link") props.settings.link = primaryHref(primary);
  }
  return out;
}

/** A setting's value for a slot the content lacks: empty text, or no photo or link. */
const cleared = (def: SettingDef): unknown => (COPY_TYPES.has(def.type) ? { ar: "", en: "" } : undefined);

/** The section with the content written into its bound settings and blocks. */
function bindSection(section: SectionInstance, entries: readonly Planned[], content: object, label: string): SectionInstance {
  if (!entries.length) return section;
  const out = structuredClone(section);
  const props = codeProps(out);
  // The first of the bind's slots the content has (`firstOf`), or none.
  const slotOf = (entry: Planned) => entry.slots.find((slot) => !missingSlots(content, [slot]).length);
  const valueFor = (entry: Planned): unknown => {
    const slot = slotOf(entry);
    if (!slot) return cleared(entry.def);
    const raw = slotValue(content, slot);
    const value = normalizeSettingValue(entry.def, raw);
    if (value === undefined) throw new Error(`${label}: slot "${slot}" does not fit the ${entry.def.type} setting "${entry.target}" (${JSON.stringify(raw)?.slice(0, 80)})`);
    return value;
  };
  for (const entry of entries.filter((e) => !e.block)) {
    const value = valueFor(entry);
    if (value === undefined) delete props.settings[entry.setting];
    else props.settings[entry.setting] = value;
  }
  // Blocks of a bound type are made from the content: one per place, dropped when the content has none of its slots.
  const byType = new Map<string, Planned[]>();
  for (const entry of entries.filter((e) => e.block)) byType.set(entry.block!.type, [...(byType.get(entry.block!.type) ?? []), entry]);
  if (byType.size) {
    const blocks: StoredBlock[] = props.blocks.filter((block) => !byType.has(block.type));
    for (const [type, typed] of byType) {
      const defs = props.schema.blocks.find((b) => b.type === type)!.settings;
      const places = Math.max(...typed.map((e) => e.block!.index)) + 1;
      for (let index = 0; index < places; index++) {
        const at = typed.filter((e) => e.block!.index === index);
        if (!at.length || at.every((e) => !slotOf(e))) continue;
        const values = Object.fromEntries(at.map((e) => [e.setting, valueFor(e)]).filter(([, v]) => v !== undefined));
        blocks.push({ id: kitBlockId(type, index), type, settings: normalizeSettings(defs, values) });
      }
    }
    props.blocks = blocks;
  }
  return out;
}

/** Per theme key: the settings its binds fill from a slot that names the shop. */
const SHOP_NAME_TARGETS = new Map<string, readonly ShopNameTarget[]>();

const isShopNameSlot = (slot: string): boolean => (SHOP_NAME_SLOTS as readonly string[]).includes(slot.replace(/\.\d+(?=\.|$)/g, ".N"));

/**
 * The settings a theme binds to a slot that names the shop (`SHOP_NAME_SLOTS`),
 * as section instance ids and block ids: the only settings an install may write
 * the store's name into in place of the demo shop's (`prepareTemplateForStore`
 * `shopName`). A bind that may fall back to another slot (`firstOf`) counts
 * only when every slot it reads names the shop. Empty for any other key.
 */
export function shopNameTargets(themeKey: string): readonly ShopNameTarget[] {
  return SHOP_NAME_TARGETS.get(themeKey) ?? [];
}

/** Which kit variant a theme's header, footer and hero are (`headerSection("centered")` → `"centered"`). */
export type ThemeKitParts = { header: string; footer: string; hero: string };

const KIT_PARTS = new Map<string, ThemeKitParts>();

/** The first BEM modifier of a kit block in a section's code (`hd hd--centered` → `centered`), else "custom". */
const variantOf = (section: SectionInstance | undefined, block: string): string => {
  const source = section && isLiquidSection(section) ? codeProps(section).source : "";
  return new RegExp(`class="${block} ${block}--([a-z0-9-]+)`).exec(source)?.[1] ?? "custom";
};

/**
 * The kit variants of a theme's header, footer and first home section (its
 * hero), for the niche distinctness check (`niche-templates.test.ts`): two
 * templates of a niche must not share one. Undefined for any key that is not a
 * kit theme (a tree template is compared by its library designs instead).
 */
export function themeKitParts(themeKey: string): ThemeKitParts | undefined {
  return KIT_PARTS.get(themeKey);
}

/** The page with its kit body sections set to the theme's motion level (`levelSettings`); the page itself when there is none. */
function withMotionLevel(page: LiquidPage, level: MotionLevel | undefined): LiquidPage {
  if (!level) return page;
  const first = page.sections.findIndex((item) => !isDesign(item));
  return {
    ...page,
    sections: page.sections.map((item, i) => {
      if (isDesign(item) || !isLiquidSection(item)) return item;
      const settings = levelSettings(level, codeProps(item), i === first);
      if (!settings) return item;
      const out = structuredClone(item);
      Object.assign(codeProps(out).settings, settings);
      return out;
    }),
  };
}

/** A theme as a template, and as an edition-ready look (`registerEditionLook`). */
export function defineTheme(spec: ThemeSpec): TemplateDefinition {
  const { key } = spec;
  const label = `theme "${key}"`;
  const place = kitSections(key);
  const header = isKit(spec.header) ? place("header", spec.header) : spec.header;
  const footer = isKit(spec.footer) ? place("footer", spec.footer) : spec.footer;
  const pages: LiquidPage[] = [{ slug: "home", name: HOME_NAME, sections: spec.home }, ...spec.pages].map((page) => withMotionLevel(page, spec.motionLevel));

  // Every Liquid section by the id it was placed with.
  const sections = new Map<string, SectionInstance>();
  for (const section of [header, footer, ...pages.flatMap((page) => page.sections.filter((item): item is SectionInstance => !isDesign(item)))]) {
    if (!section.id.startsWith(`${key}-`)) throw new Error(`${label}: section "${section.id}" is not placed with kitSections("${key}")`);
    if (!isLiquidSection(section)) throw new Error(`${label}: section "${section.id}" is neither a kit section nor a library design`);
    const local = section.id.slice(key.length + 1);
    if (sections.has(local)) throw new Error(`${label}: two Liquid sections have the id "${local}"`);
    sections.set(local, section);
  }
  const plan = planBinds(spec.bind, sections, label);
  checkWritten(sections, plan, spec.neutral ?? [], label);
  checkDesignPatches(pages.flatMap((page) => page.sections.filter(isDesign)), key, spec.neutral ?? [], label);
  const journey: LookJourney = { primary: spec.primary ?? "newest", rows: [] };
  const slots = [...new Set(plan.filter((entry) => !entry.optional).map((entry) => entry.slot))] as LookSlot[];
  const lib: Lib = spec.lib ?? themeLib(key, spec.radius);
  const localOf = (section: SectionInstance) => section.id.slice(key.length + 1);

  const build = (content: object, shown: LookJourney, o: BuildOptions): TemplateDefinition => {
    assertSlots(content, slots, o.label, key);
    const bound = new Map(
      [...sections].map(([local, section]) => {
        const filled = bindSection(section, plan.filter((e) => e.section === local), content, o.label);
        return [section, local === PRIMARY_SECTION ? withPrimary(filled, shown.primary) : filled];
      }),
    );
    const live: LiquidPage[] = pages.map((page, i) => {
      let items: readonly ThemeSection[] = page.sections.map((item) => (isDesign(item) ? item : bound.get(item)!));
      if (i === 0 && o.extras?.length) items = withExtras<SectionInstance>(lib, items, o.extras, o.label, (item) => (isDesign(item) ? item.category : localOf(item)));
      // A pack's catalogue fits its library category rows, as on a tree look.
      if (o.fitCategoryRows) items = items.map((item) => (isDesign(item) ? fitCategoryLists(item, o.demo) : item));
      return { ...page, sections: items };
    });
    const base = libraryTemplate({
      key,
      version: spec.version,
      name: spec.name,
      description: spec.description,
      category: spec.category,
      style: spec.style,
      sortOrder: spec.sortOrder,
      changelog: spec.changelog,
      palette: spec.palette,
      colors: spec.colors,
      fonts: spec.fonts,
      radius: spec.radius,
      ...(spec.containerMaxWidth && { containerMaxWidth: spec.containerMaxWidth }),
      ...((o.productStage ?? spec.productStage) && { productStage: o.productStage ?? spec.productStage }),
      ...((o.productPage ?? spec.productPage) && { productPage: o.productPage ?? spec.productPage }),
      ...((o.card ?? spec.card) && { card: o.card ?? spec.card }),
      lib,
      header: PLACEHOLDER_HEADER,
      footer: PLACEHOLDER_FOOTER,
      pages: libraryPages(live),
      demo: o.demo,
    });
    const chrome = { header: bound.get(header)!, footer: bound.get(footer)! };
    return {
      ...base,
      designs: base.designs.filter((design) => design !== PLACEHOLDER_HEADER && design !== PLACEHOLDER_FOOTER),
      config() {
        const config = base.config();
        if (spec.motion) config.designSystem.motion = spec.motion;
        return placeChrome(placeLiquid(config, live), chrome);
      },
    };
  };

  const own = build(
    { ...spec.content, store: spec.demo.store, photos: { ...spec.content.photos, tiles: spec.demo.categories.map((category) => category.image) } },
    journey,
    { demo: spec.demo, label: `${label}: its default content` },
  );
  if (isEditionReady(key)) throw new Error(`defineTheme: theme "${key}" is defined twice`);
  const look: EditionLook = { key, slots, dark: spec.dark === true, journey, inheritsPackJourney: true, productPage: spec.productPage, preview: spec.preview, build };
  registerEditionLook(look);
  const hero = spec.home.find((item): item is SectionInstance => !isDesign(item));
  KIT_PARTS.set(key, { header: variantOf(header, "hd"), footer: variantOf(footer, "ft"), hero: variantOf(hero, "hr") });
  SHOP_NAME_TARGETS.set(
    key,
    plan
      .filter((entry) => entry.slots.every(isShopNameSlot))
      .map((entry) => ({ section: `${key}-${entry.section}`, setting: entry.setting, ...(entry.block && { block: kitBlockId(entry.block.type, entry.block.index) }) })),
  );
  return spec.preview ? { ...own, preview: spec.preview } : own;
}

