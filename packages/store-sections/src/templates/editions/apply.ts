/**
 * Edition-ready looks (ROADMAP F-90, plan §4.3). `editionTemplate` is
 * `libraryTemplate` for a look whose copy and photos come from a content
 * object: the exported template is the look built with its own default
 * content (the same template as before its conversion; `look-guard.test.ts`
 * holds the proof), and `applyEdition` builds the same look with an
 * edition's content, catalog, photos, product stage, journey and extras.
 * Both go through the look's `lib`, so every swap is the strict
 * `fromLibrary` patch and no section design is copied.
 *
 * With an edition, a product list that shows one category (a category row)
 * is limited to what that category of the pack holds, in full rows
 * (`categoryListFit`); the look's own build keeps its limits. No React here.
 */
import type { Localized } from "../../core/types";
import { getDesign } from "../../designs";
import { createTreeBuilder, defineDesign, type Design } from "../../designs/builder";
import type { NodeTemplate } from "../../elements/tree";
import type { Lib } from "../_pages";
import { libraryTemplate, type LibraryTemplatePage, type LibraryTemplateSpec } from "../library-template";
import type { TemplateDefinition, TemplateDemo, TemplatePreview } from "../types";
import { sameIndustry, withDerivedSlots, withKitDerivations } from "./industry";
import { editionForLook } from "./per-look";
import type { Edition, EditionExtra, EditionPhotos, JourneySource, LookContent, LookDefaults, LookJourney, LookSlot, ProductStage } from "./types";

/** What a look builds from a content object. */
export type LookParts = { header: Design; footer: Design; pages: readonly LibraryTemplatePage[] };

export type EditionLookSpec = Omit<LibraryTemplateSpec, "header" | "footer" | "pages" | "lib"> & {
  /** The look's `fromLibrary` bound to its key and corners: its sections, its product page and an edition's extras are built with it. */
  lib: Lib;
  /** Every slot the look reads. An edition without one of them cannot be applied; reading a slot not listed here (or in `optional`) throws. */
  slots: readonly LookSlot[];
  /** Slots the look uses when they are there (a hero video, a fourth promise). */
  optional?: readonly LookSlot[];
  /** True when the page is dark: an edition's `photos.dark` replaces its light photos. */
  dark?: boolean;
  /** What the main product section and the category rows show by default. `rows` has one place per category row of the look. */
  journey: LookJourney;
  /** The look's own content: every slot in `slots`, except `store` and `photos.tiles` (read from `demo`). */
  defaultContent: LookDefaults;
  /** The look: header, footer and pages from a content object. Pure, and it reads nothing but `content` and `journey` for copy and photos. */
  look: (content: LookContent, journey: LookJourney) => LookParts;
  /** Gallery card screenshots (`templatePreview` in `../preview.ts`): kept on the template, never in its config. */
  preview?: TemplatePreview;
};

/**
 * What the edition machinery needs of an edition-ready look, whatever it is
 * built from: a tree look (`editionTemplate`) or a Liquid theme (`defineTheme`,
 * `../kit/theme.ts`). `applyEdition`, `packGaps`, `lookSlots` and the
 * gallery helpers read only this, so both kinds take packs the same way.
 */
export type EditionLook = {
  key: string;
  /** The slots it needs (kit slots only, `kit.test.ts`). */
  slots: readonly LookSlot[];
  /** True when the page is dark: an edition's `photos.dark` replaces its light photos. */
  dark: boolean;
  /** What its main product section and its category rows show by default. */
  journey: LookJourney;
  /**
   * A pack with no `journey` shows what its own approved look shows by default
   * (the main section's heading was written for it), not this look's default.
   * Liquid themes only: a tree look keeps its own default (unchanged).
   */
  inheritsPackJourney?: boolean;
  /** Its product page spec, under an edition's `productPage`. */
  productPage?: LibraryTemplateSpec["productPage"];
  preview?: TemplatePreview;
  /**
   * The look built with a content object (copy, `store`, `photos`): every
   * slot in `slots` is there (`assertSlots`), the rest of the edition comes
   * in `o`. Throws a clear error for anything else it cannot build.
   */
  build: (content: object, journey: LookJourney, o: BuildOptions) => TemplateDefinition;
};

const LOOKS = new Map<string, EditionLook>();

/** Makes a look edition-ready. `editionTemplate` and `defineTheme` call it once their default build has worked. */
export function registerEditionLook(look: EditionLook): void {
  if (LOOKS.has(look.key)) throw new Error(`registerEditionLook: look "${look.key}" is registered twice`);
  LOOKS.set(look.key, look);
}

/** True for a template built with `editionTemplate` or `defineTheme` (by its key). */
export function isEditionReady(templateKey: string): boolean {
  return LOOKS.has(templateKey);
}

/** The slots an edition-ready look needs (empty for any other template). */
export function lookSlots(templateKey: string): readonly LookSlot[] {
  return LOOKS.get(templateKey)?.slots ?? [];
}

/** The look's default journey, or undefined when the template is not edition-ready. */
export function lookJourney(templateKey: string): LookJourney | undefined {
  return LOOKS.get(templateKey)?.journey;
}

// ── Small helpers for look files ────────────────────────────────────────────

/** The first letter of a store name in each language (a logo mark). */
export const initialOf = (name: Localized): Localized => ({ ar: [...name.ar][0] ?? "", en: [...name.en][0] ?? "" });

/** The footer's copyright line for a store name. */
export const copyrightLine = (name: Localized): Localized => ({ ar: `© ٢٠٢٦ ${name.ar}. كل الحقوق محفوظة.`, en: `© 2026 ${name.en}. All rights reserved.` });

const PRIMARY_HREF: Record<JourneySource, string> = { "best-sellers": "/products?sort=popularity", newest: "/products?sort=newest", featured: "/products" };

/** Where the main product section's "view all" goes for what it shows. */
export const primaryHref = (source: JourneySource): string => PRIMARY_HREF[source];

// ── Slots ───────────────────────────────────────────────────────────────────

const isLeaf = (value: unknown): boolean =>
  typeof value !== "object" || value === null || (typeof (value as Localized).ar === "string" && typeof (value as Localized).en === "string");

/** The value of a slot path in a content object (`hero.title`, `trust.2.line`), or undefined. */
export function slotValue(content: unknown, slot: string): unknown {
  let value = content;
  for (const key of slot.split(".")) {
    if (typeof value !== "object" || value === null) return undefined;
    value = (value as Record<string, unknown>)[key];
  }
  return value;
}

const present = (value: unknown): boolean => value !== undefined && value !== null && value !== "" && !(Array.isArray(value) && value.length === 0);

/** The slots of `slots` that `content` does not hold. */
export function missingSlots(content: unknown, slots: readonly string[]): string[] {
  return slots.filter((slot) => !present(slotValue(content, slot)));
}

/** Throws `<label> lacks slot(s) "…" for look "<key>"` when `content` misses any of `slots`. */
export function assertSlots(content: unknown, slots: readonly string[], label: string, key: string): void {
  const missing = missingSlots(content, slots);
  if (missing.length) throw new Error(`${label} lacks ${missing.length === 1 ? "slot" : "slots"} ${missing.map((s) => `"${s}"`).join(", ")} for look "${key}"`);
}

const covers = (declared: readonly string[], path: string) => declared.some((slot) => path === slot || path.startsWith(`${slot}.`));

/** Keys a runtime may probe on any object; never slots. */
const PROBES = new Set(["toJSON", "then", "constructor"]);

/**
 * `content` for a look's code: a read of a slot the look did not declare
 * throws, so `slots` is always the whole list of what the look needs and an
 * edition can be checked against it before anything is built.
 */
function guarded<T extends object>(content: T, declared: readonly string[], label: string, base = ""): T {
  return new Proxy(content, {
    get(target, key, receiver) {
      const value: unknown = Reflect.get(target, key, receiver);
      if (typeof key !== "string" || PROBES.has(key)) return value;
      // Array methods and `length` are not slots; an element (a numeric key) is.
      if (Array.isArray(target) && !/^\d+$/.test(key)) return value;
      const path = base ? `${base}.${key}` : key;
      if (value === undefined || isLeaf(value)) {
        // An absent group above an optional slot (`photos.look` over `photos.look.src`) reads as absent.
        const above = value === undefined && declared.some((slot) => slot.startsWith(`${path}.`));
        if (!above && !covers(declared, path)) throw new Error(`${label} reads slot "${path}" that it does not declare (add it to slots or optional)`);
        return value;
      }
      return guarded(value as object, declared, label, path);
    },
  });
}

// ── Category rows ───────────────────────────────────────────────────────────

/** A list node as the rule reads it: a tree node of a design, or of a built page. */
type ListNode = { type: string; props?: Record<string, unknown> | null; style?: unknown };

/** What a category-bound list shows of a catalog. */
export type CategoryListFit = {
  /** The category's id, or null when the store has no category at that place. */
  categoryId: string | null;
  /** Products the pack has in that category. */
  count: number;
  /** The look's own limit. */
  limit: number;
  /** The list's desktop columns (1 when it has none). */
  columns: number;
  /** Products to show: full rows only, at most `limit`. Less than one full row: all the category has (`validateEdition` refuses that pack). */
  shown: number;
};

/**
 * The row rule (README §3). A product list bound to one category by its
 * place (`source: "category"` with `categoryIndex`) shows what that category
 * holds, rounded down to full rows of the list's columns, and never more than
 * the look's limit: 16 products in 4 categories give rows of 4 where the look
 * asks for 4 or 8. Null for any other list (best sellers, newest, featured,
 * related, a picked category): those keep their limit.
 */
export function categoryListFit(node: ListNode, demo: TemplateDemo): CategoryListFit | null {
  const props = node.props ?? {};
  if (node.type !== "productList" || props.source !== "category" || props.paginate === true) return null;
  if (typeof props.categoryId === "string" && props.categoryId) return null;
  const place = props.categoryIndex;
  if (typeof place !== "number" || !Number.isInteger(place) || place < 1) return null;
  const categoryId = demo.categories[place - 1]?.id ?? null;
  const count = categoryId ? demo.products.filter((p) => p.categoryId === categoryId).length : 0;
  const limit = typeof props.limit === "number" ? props.limit : 8;
  const styleColumns = (node.style as { columns?: unknown } | null | undefined)?.columns;
  const columns = typeof styleColumns === "number" && styleColumns > 1 ? styleColumns : 1;
  const most = Math.min(limit, count);
  const fullRows = Math.floor(most / columns) * columns;
  return { categoryId, count, limit, columns, shown: Math.max(1, fullRows || most) };
}

const isList = (type: string) => type === "productList" || type === "categoryList" || type === "postList";

/**
 * A design with its category-bound lists limited to the pack's catalog
 * (`categoryListFit`); the same design when nothing changes. The limit is
 * set on the built tree (after the look's own retouches) and in the stored
 * patch (`libraryRef.patch.lists`, the design's lists in tree order).
 */
export function fitCategoryLists(design: Design, demo: TemplateDemo): Design {
  const limits = new Map<number, number>();
  let index = 0;
  const find = (node: NodeTemplate): void => {
    if (isList(node.type)) {
      const fit = categoryListFit(node, demo);
      if (fit && fit.shown !== fit.limit) limits.set(index, fit.shown);
      index += 1;
    }
    node.children?.forEach(find);
  };
  find(design.tree(createTreeBuilder()));
  if (!limits.size) return design;

  const ownTree = design.tree;
  const tree: Design["tree"] = (t) => {
    let at = 0;
    const visit = (node: NodeTemplate): NodeTemplate => {
      const limit = isList(node.type) ? limits.get(at++) : undefined;
      const next = limit === undefined ? node : { ...node, props: { ...node.props, limit } as NodeTemplate["props"] };
      return next.children ? { ...next, children: next.children.map(visit) } : next;
    };
    return visit(ownTree(t));
  };
  const ref = design.libraryRef;
  if (!ref?.patch) return defineDesign({ ...design, tree });
  const lists = [...(ref.patch.lists ?? [])];
  for (const [i, limit] of limits) {
    while (lists.length < i) lists.push(null);
    lists[i] = { ...lists[i], limit };
  }
  return defineDesign({ ...design, tree, libraryRef: { ...ref, patch: { ...ref.patch, lists } } });
}

// ── Building ────────────────────────────────────────────────────────────────

/** What an edition adds to a look build (`EditionLook.build`). */
export type BuildOptions = {
  demo: TemplateDemo;
  productStage?: ProductStage;
  productPage?: LibraryTemplateSpec["productPage"];
  extras?: readonly EditionExtra[];
  /** True for an edition: category rows are limited to what the pack's categories hold (`categoryListFit`). */
  fitCategoryRows?: boolean;
  /** An edition's product card style, over the look's. */
  card?: LibraryTemplateSpec["card"];
  label: string;
};

/**
 * The home sections with an edition's extras in their two fixed places:
 * after the first products section, before the last newsletter. `category`
 * names an item's library category (a Liquid theme names its kit sections by
 * id); the extras are built with the look's `lib`.
 */
export function withExtras<T>(lib: Lib, home: readonly (T | Design)[], extras: readonly EditionExtra[], label: string, category: (item: T | Design) => string | undefined): (T | Design)[] {
  const out = [...home];
  for (const extra of extras) {
    if (!getDesign(extra.design)) throw new Error(`${label}: extra "${extra.design}" is not a section library design`);
    const design = lib(extra.design, { as: `edition-${extra.design}`, ...extra.patch });
    if (extra.slot === "after-products") {
      const at = out.findIndex((d) => category(d) === "products");
      out.splice(at === -1 ? Math.min(2, out.length) : at + 1, 0, design);
    } else {
      const at = out.map(category).lastIndexOf("newsletter");
      out.splice(at === -1 ? out.length : at, 0, design);
    }
  }
  return out;
}

function build(spec: EditionLookSpec, content: object, journey: LookJourney, o: BuildOptions): TemplateDefinition {
  const { slots, optional = [], dark: _dark, journey: _journey, defaultContent: _defaults, look, preview: _preview, ...base } = spec;
  assertSlots(content, slots, o.label, spec.key);
  if (journey.rows.length !== spec.journey.rows.length) {
    throw new Error(`${o.label}: journey.rows has ${journey.rows.length} places, look "${spec.key}" has ${spec.journey.rows.length} category rows`);
  }
  const outside = journey.rows.filter((place) => !Number.isInteger(place) || place < 1 || place > o.demo.categories.length);
  if (outside.length) throw new Error(`${o.label}: journey.rows ${outside.join(", ")} is outside its ${o.demo.categories.length} categories`);

  // The store and the tiles are in every content, so a look never declares them.
  const parts = look(guarded(content, [...slots, ...optional, "store", "photos.tiles"], `look "${spec.key}"`) as LookContent, journey);
  const withHome = o.extras?.length ? parts.pages.map((page, i) => (i === 0 ? { ...page, sections: withExtras<Design>(spec.lib, page.sections, o.extras!, o.label, (d) => d.category) } : page)) : parts.pages;
  // The look's own build keeps its limits (and its bytes): only an edition's catalog is fitted.
  const pages = o.fitCategoryRows ? withHome.map((page) => ({ ...page, sections: page.sections.map((design) => fitCategoryLists(design, o.demo)) })) : withHome;
  return libraryTemplate({
    ...base,
    ...(o.productStage && { productStage: o.productStage }),
    ...(o.productPage && { productPage: o.productPage }),
    ...(o.card && { card: o.card }),
    header: parts.header,
    footer: parts.footer,
    pages,
    demo: o.demo,
  });
}

/**
 * A look that takes editions. The result is the look with its default
 * content: the template its key has always meant.
 */
export function editionTemplate(spec: EditionLookSpec): TemplateDefinition {
  if (LOOKS.has(spec.key)) throw new Error(`editionTemplate: look "${spec.key}" is defined twice`);
  const content = {
    ...spec.defaultContent,
    store: spec.demo.store,
    photos: { ...spec.defaultContent.photos, tiles: spec.demo.categories.map((c) => c.image) },
  };
  const template = build(spec, content, spec.journey, { demo: spec.demo, label: `look "${spec.key}": its default content` });
  registerEditionLook({
    key: spec.key,
    slots: spec.slots,
    dark: spec.dark === true,
    journey: spec.journey,
    productPage: spec.productPage,
    preview: spec.preview,
    build: (content, journey, o) => build(spec, content, journey, o),
  });
  return spec.preview ? { ...template, preview: spec.preview } : template;
}

/** What the main product section shows for a pack on a look (`EditionLook.inheritsPackJourney`). */
function primaryFor(edition: Edition, look: EditionLook): JourneySource {
  if (edition.journey?.primary) return edition.journey.primary;
  if (look.inheritsPackJourney) {
    const own = edition.looks.find((key) => key !== look.key && LOOKS.has(key));
    if (own) return LOOKS.get(own)!.journey.primary;
  }
  return look.journey.primary;
}

/** An edition's photos for a look: its dark set over its light one when the look's page is dark. */
function photosFor(edition: Edition, dark: boolean): EditionPhotos {
  const { dark: darkSet, ...light } = edition.photos;
  if (!dark || !darkSet) return light;
  const custom = light.custom || darkSet.custom ? { custom: { ...light.custom, ...darkSet.custom } } : {};
  return { ...light, ...darkSet, hero: { ...light.hero, ...darkSet.hero }, ...custom };
}

/**
 * The slots a look declares that a pack does not hold as that look shows it
 * (`perLook`, its dark photos and, on a look outside its `looks`, the
 * derivations of `industry.ts`). Builds nothing. Undefined when the template
 * is not edition-ready.
 */
export function packGaps(pack: Edition, templateKey: string): string[] | undefined {
  const spec = LOOKS.get(templateKey);
  if (!spec) return undefined;
  const edition = editionForLook(pack, templateKey);
  const lookPhotos = photosFor(edition, spec.dark);
  const derived = edition.looks.includes(templateKey) ? withKitDerivations(edition.copy, lookPhotos, edition.demo, spec.slots) : withDerivedSlots(edition.copy, lookPhotos, edition.demo, spec.slots, primaryFor(edition, spec));
  return missingSlots({ ...derived.copy, store: edition.demo.store, photos: derived.photos }, spec.slots);
}

/**
 * The look built with an edition: its copy, catalog, photos, product stage,
 * journey and extras. The key stays the look's; `edition` names the niche.
 * Throws when the template is not edition-ready, the pack is neither approved
 * on it nor of its industry (F-139: then `industry.ts` fills the slots it
 * safely can), or the pack lacks a slot the look needs. A copy or link the look's
 * sections do not hold throws when a page is built (`config()`), as for any
 * library template.
 */
export function applyEdition(template: TemplateDefinition, pack: Edition): TemplateDefinition {
  const spec = LOOKS.get(template.key);
  // The pack as this look shows it: its `perLook` entry for the look applied.
  const edition = editionForLook(pack, template.key);
  const label = `edition "${edition.niche}"`;
  if (!spec) throw new Error(`applyEdition: template "${template.key}" is not edition-ready (it is not built with editionTemplate or defineTheme)`);
  // An approved look (in `looks`), or a look of the pack's industry (F-139, `industry.ts`).
  const approved = edition.looks.includes(template.key);
  if (!approved && !sameIndustry(edition.niche, template.key)) throw new Error(`applyEdition: ${label} is not approved on look "${template.key}"`);

  const lookPhotos = photosFor(edition, spec.dark);
  // The safe derivations fill the slots the pack lacks, never over pack content: on an approved look only the kit's (F-139e), on an industry look all of them.
  const derived = approved ? withKitDerivations(edition.copy, lookPhotos, edition.demo, spec.slots) : withDerivedSlots(edition.copy, lookPhotos, edition.demo, spec.slots, primaryFor(edition, spec));
  const photos = derived.photos;
  // A category's photo is its tile.
  const demo: TemplateDemo = { ...edition.demo, categories: edition.demo.categories.map((c, i) => ({ ...c, image: photos.tiles[i] ?? c.image })) };
  const content = { ...derived.copy, store: demo.store, photos };
  const journey: LookJourney = { primary: primaryFor(edition, spec), rows: edition.journey?.rows ?? spec.journey.rows };
  const productPage = edition.productPage
    ? { ...spec.productPage, ...edition.productPage, copy: { ...spec.productPage?.copy, ...edition.productPage.copy } }
    : undefined;
  const built = spec.build(content, journey, { demo, productStage: edition.productStage, productPage, extras: edition.extras, fitCategoryRows: true, card: edition.card, label });
  return { ...built, edition: edition.niche, ...(spec.preview && { preview: spec.preview }) };
}
