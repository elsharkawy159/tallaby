/**
 * Templates gallery and apply (PLAN.md §8.1, §12 step 10, P4-05).
 *
 * `applyStoreTemplate` writes only this store's DRAFTS (design system,
 * header/footer, page drafts) through the pure merge in
 * @workspace/store-sections, so the live revision stays up until the seller
 * publishes. It never touches products, orders, settings, domains,
 * integrations, forms, CMS or other stores. The drafts as they were just
 * before go into `template_installs.previous_draft` (0064), so
 * `undoStoreTemplate` puts back exactly that.
 *
 * Templates come from the code catalog only (owner, 2026-10-27;
 * `template-rows.server.ts`): the store gets the template's plain tree
 * sections, so later template edits never change its site.
 *
 * Before the merge the template is fitted to the store (`prepareTemplateForStore`):
 * its ready-made forms (newsletter, contact…) are found by name or created in
 * the store and bound, the store's name goes into the header and footer, and
 * an English-default store gets English first. Forms created this way stay
 * when the install is undone (they are ordinary store forms).
 *
 * A seller who signed up since the `liquid_templates` switch was turned on gets
 * the page sections as Liquid code (F-121f, `liquid-template.lib.ts`).
 *
 * Every function takes the session's sellerId and checks store ownership.
 */
import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  and,
  asc,
  db,
  desc,
  eq,
  inArray,
  isNull,
  ne,
  platformSwitches,
  savedBlocks,
  sellers,
  sql,
  storeDesignSystems,
  storeForms,
  storePages,
  stores,
  templateInstalls,
} from "@workspace/db";
import {
  MAX_PAGES,
  designSystemSchema,
  mergeTemplateIntoDraft,
  pageContentSchema,
  prepareTemplateForStore,
  sectionInstanceSchema,
  siteConfigSchema,
  templateEssentials,
  templateFormNeeds,
  templateLibraryKeys,
  templateOutline,
  validateSiteConfig,
  type OverrideKeys,
  type DesignSystem,
  type PageContent,
  type SectionInstance,
  type SiteConfig,
  isTemplatePage,
  pageKindOf,
  storedTheme,
  withThemeFiles,
  withoutThemeFiles,
} from "@workspace/store-sections";
import { DEFAULT_TEMPLATE, editionOptions, getCodeTemplate, templateMeta, themeShopName, type NicheOption, type TemplateStoreDetails, type TemplateMeta, type TemplatePreview } from "@workspace/store-sections/templates";
import { createStoreForm } from "../store-forms/server";
import type { FormInput } from "../store-forms/store-forms.lib";
import { ensureStoreSiteScaffold } from "../stores/server";
import { designSystemColumns, withStoredMotion } from "./design-system.lib";
import { designSystemForInstall } from "./template-design.lib";
import { codeTemplateConfig, getPublicTemplate, offeredTemplates, storedTemplateConfig, templateEditionId, themeTemplateConfig } from "./template-rows.server";
import { storeTemplateChosen } from "./template-choice.server";
import { ORIGINAL_BLOCK_TYPES } from "./blocks.lib";
import { emptyShopPage, themeKeptFor } from "./theme-files.server";
import { isSwitchOn } from "../stores/platform-switches.server";
import { pageAsLiquid, startsWithLiquid } from "./liquid-template.lib";

export { getPublicTemplate, getTemplateMeta, loadDefaultTemplate, templateEditionId, type DbTemplate } from "./template-rows.server";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Queryable = Tx | typeof db;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TEMPLATE_KEY_RE = /^[a-z0-9][a-z0-9-]{0,62}$/;

export type TemplateResult<T, E extends string> = { success: true; data: T } | { success: false; error: E };

export type TemplateOptions = {
  /** Section registry (id → newest version), from storeSectionRegistry.allowedSections(). */
  allowedSections?: Readonly<Record<string, number>>;
  /** Seller-content prop keys per section, from contentOverrideKeys(storeSectionRegistry). */
  overrideKeys?: OverrideKeys;
  /**
   * Builds a ready-made form the template needs (`newsletter`, `contact`…)
   * in the store's default language. A kind it returns nothing for leaves its
   * form section unset (hidden on the storefront until the seller picks one).
   */
  formInput?: (kind: string, locale: "ar" | "en") => FormInput | undefined | Promise<FormInput | undefined>;
  /**
   * A niche id (niche editions, ROADMAP F-90): `applyStoreTemplate` installs
   * the template built with that niche's edition (its sections, photos, copy
   * and design system). Checked on the server, never trusted: an unknown
   * niche or a pack not approved on the template fails with
   * `edition_not_found`. The edition's demo catalog is preview data and is
   * never written to the store.
   */
  editionId?: string | null;
  /**
   * Sellers who start with Liquid get it from this call (F-121f). `isNotHero`:
   * `isNotHeroDesign`, which needs the design catalog. Left out by the AI Store
   * Builder, which writes its copy into the sections' elements.
   */
  liquid?: { isNotHero: (designId: string) => boolean };
  /**
   * Keep the seller's own colours and fonts (owner, 2026-12-08; ROADMAP F-139):
   * the template's design system is written only while the store's is still
   * the one its current template wrote (`keptDesignSystem`). Left out (the AI
   * builder, Admin): the template's design system is always written.
   */
  keepSellerDesign?: boolean;
};

class TemplateError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}

type Localized = { ar?: string; en?: string };
const localized = (value: unknown): Localized => {
  const v = (value ?? {}) as Record<string, unknown>;
  return {
    ...(typeof v.ar === "string" && { ar: v.ar }),
    ...(typeof v.en === "string" && { en: v.en }),
  };
};

async function ownStore(q: Queryable, sellerId: string, storeId: string, lock = false) {
  if (!UUID_RE.test(storeId)) return null;
  const query = q
    .select({
      id: stores.id,
      name: stores.name,
      status: stores.status,
      templateKey: stores.templateKey,
      previousTemplateKey: stores.previousTemplateKey,
      defaultLocale: stores.defaultLocale,
      sharedHeader: stores.sharedHeader,
      sharedFooter: stores.sharedFooter,
    })
    .from(stores)
    .innerJoin(sellers, eq(sellers.id, stores.sellerId))
    .where(and(eq(stores.id, storeId), eq(stores.sellerId, sellerId), isNull(stores.deletedAt)))
    .limit(1);
  const [row] = lock ? await query.for("update", { of: stores }) : await query;
  return row ?? null;
}

// ---------------------------------------------------------------------------
// Gallery
// ---------------------------------------------------------------------------

export type StoreTemplateCard = {
  id: string;
  key: string;
  name: Localized;
  description: Localized;
  category: string;
  thumbnailUrl: string | null;
  isDefault: boolean;
  isPremium: boolean;
  version: number;
  /** Gallery position: templates are numbered as they are added, so a higher one is newer. */
  sortOrder: number;
  /** Colour swatches (`templates.meta`, code fallback). */
  palette: string[];
  /** Page names in both languages by slug (`templates.meta`, code fallback). */
  pageNames: TemplateMeta["pageNames"];
  /** Ready-made forms "Use template" adds (`newsletter`, `contact`…), from the current version. */
  formKinds: string[];
  /** Section ids per page, for the card's outline preview. */
  outline: { slug: string; isHome: boolean; name: string; sections: string[] }[];
  /** Card screenshots of its home page (the template's `preview`), or null: the card draws the page live. */
  preview?: TemplatePreview | null;
  /** The niche editions the template can be previewed and installed with (empty for a template with none). */
  editions: NicheOption[];
};

export type StoreTemplateInstall = {
  id: string;
  templateKey: string;
  installedAt: string;
  /** The latest install, not undone, with its saved drafts. */
  canUndo: boolean;
};

export type StoreTemplateGallery = {
  /** The template the store's drafts started from or last applied (`stores.template_key`; Tallaby Classic for a new store's placeholder). */
  currentKey: string;
  /** The seller picked a template (an install not undone) or the site was ever live (storeTemplateChosen). */
  templateChosen: boolean;
  templates: StoreTemplateCard[];
  lastInstall: StoreTemplateInstall | null;
};

/** Loads the offered template cards; apps pass a cached one (`templateTags.catalog()`). */
export type TemplateCardsLoader = () => Promise<StoreTemplateCard[]>;
/**
 * Loads an offered template's current config by key; apps pass a cached one
 * (`templateTags.catalog()`). `editionId` is left out or a niche id already
 * checked by `templateEditionId`; a cached loader makes it part of its key.
 */
export type TemplateConfigLoader = (templateKey: string, editionId?: string) => Promise<SiteConfig | null>;

/**
 * Every offered template as a gallery card, from the code catalog. Each card
 * is built from a ~95 KB config, so apps still cache the list.
 */
export async function listTemplateCards(_q?: Queryable): Promise<StoreTemplateCard[]> {
  const cards: StoreTemplateCard[] = [];
  for (const template of offeredTemplates()) {
    const config = codeTemplateConfig(template.key);
    if (!config) continue; // A broken template is never offered.
    const meta = templateMeta(template);
    cards.push({
      id: template.key,
      key: template.key,
      name: localized(template.name),
      description: localized(template.description),
      category: template.category,
      thumbnailUrl: null,
      isDefault: !!template.isDefault,
      isPremium: false,
      version: template.version,
      sortOrder: template.sortOrder,
      palette: meta.palette,
      pageNames: meta.pageNames,
      formKinds: [...templateFormNeeds(config)],
      outline: templateOutline(config),
      editions: editionOptions(template.key),
      preview: template.preview ?? null,
    });
  }
  return cards;
}

/** Active templates with their current version, plus this store's last install. Null for a foreign store. */
export async function listStoreTemplates(
  sellerId: string,
  storeId: string,
  q: Queryable = db,
  loadCards: TemplateCardsLoader = () => listTemplateCards(q),
): Promise<StoreTemplateGallery | null> {
  const store = await ownStore(q, sellerId, storeId);
  if (!store) return null;

  const cards = await loadCards();
  const [install] = await q
    .select({
      id: templateInstalls.id,
      templateKey: templateInstalls.templateKey,
      installedAt: templateInstalls.installedAt,
      undoneAt: templateInstalls.undoneAt,
      hasDraft: sql<boolean>`${templateInstalls.previousDraft} IS NOT NULL`,
    })
    .from(templateInstalls)
    .where(eq(templateInstalls.storeId, storeId))
    .orderBy(desc(templateInstalls.installedAt))
    .limit(1);

  return {
    currentKey: store.templateKey,
    templateChosen: await storeTemplateChosen(q, store.id),
    templates: cards,
    lastInstall: install
      ? { id: install.id, templateKey: install.templateKey, installedAt: install.installedAt, canUndo: !install.undoneAt && install.hasDraft }
      : null,
  };
}

/**
 * One active template's current config, for the editor's preview dialog
 * (owner request 2026-10-18). Null for a foreign store, an unknown or
 * inactive key, or a broken version (the gallery hides those too). With
 * `editionId` it is the look with that niche's edition; an edition the
 * template does not offer, or one that does not build, gives the template's
 * own content.
 */
export async function getStoreTemplateConfig(
  sellerId: string,
  storeId: string,
  templateKey: string,
  q: Queryable = db,
  loadConfig: TemplateConfigLoader = (key, edition) => loadOfferedTemplateConfig(key, q, edition),
  editionId?: string | null,
  options: { keepSellerDesign?: boolean } = {},
): Promise<SiteConfig | null> {
  if (!TEMPLATE_KEY_RE.test(templateKey)) return null;
  const store = await ownStore(q, sellerId, storeId);
  if (!store) return null;
  // Only a checked niche id reaches the loader (and its cache key).
  const edition = templateEditionId(templateKey, editionId);
  // Re-parsed: a cached loader hands back plain JSON.
  const withEdition = edition ? siteConfigSchema.safeParse(await loadConfig(templateKey, edition)) : null;
  const config = withEdition?.success ? withEdition : siteConfigSchema.safeParse(await loadConfig(templateKey));
  if (!config.success) return null;
  if (!options.keepSellerDesign) return config.data;
  // The design system `applyStoreTemplate` with `keepSellerDesign` would write (F-139), so the preview matches the result.
  const kept = await keptDesignSystem(q, store.id, await storeDesignSystem(q, store.id), config.data.designSystem);
  return { ...config.data, designSystem: kept.designSystem };
}

/**
 * An offered template's config by key (code catalog), with no store involved.
 * Null for an unknown key or a broken config, and for an edition the template
 * does not offer.
 */
export async function loadOfferedTemplateConfig(templateKey: string, _q?: Queryable, editionId?: string | null): Promise<SiteConfig | null> {
  return codeTemplateConfig(templateKey, editionId);
}

/**
 * The library design keys of the store's current template, first use first,
 * so the editor's Add › Sections lists them first in each category (owner,
 * 2026-10-23; `preferTemplatePresets`). Empty for a foreign store, a store
 * with no offered template or a broken version.
 */
export async function getStoreTemplateLibraryKeys(
  sellerId: string,
  storeId: string,
  templateKey: string,
  q: Queryable = db,
  loadConfig?: TemplateConfigLoader,
): Promise<string[]> {
  if (!templateKey) return [];
  const config = await getStoreTemplateConfig(sellerId, storeId, templateKey, q, loadConfig);
  return config ? templateLibraryKeys(config, templateKey) : [];
}

/**
 * One active template's current config with no store involved, for the
 * public template gallery on tallaby.com. Templates are global and
 * admin-authored, so nothing here belongs to a seller. Null for an unknown,
 * inactive or deleted key, or a broken version.
 */
export async function getPublicTemplateConfig(templateKey: string, q: Queryable = db): Promise<SiteConfig | null> {
  return (await getPublicTemplate(templateKey, q))?.config ?? null;
}

// ---------------------------------------------------------------------------
// The seller's own design system (owner, 2026-12-08; ROADMAP F-139)
// ---------------------------------------------------------------------------

/**
 * The design systems the store's current template would have written: its
 * latest install that was not undone (none: the default template, which
 * `seedStarterSite` writes), alone and with each niche edition it offers (the
 * install does not record the edition). Code data only, built once per key.
 */
async function currentTemplateDesignSystems(q: Queryable, storeId: string): Promise<DesignSystem[]> {
  const [install] = await q
    .select({ templateKey: templateInstalls.templateKey })
    .from(templateInstalls)
    .where(and(eq(templateInstalls.storeId, storeId), isNull(templateInstalls.undoneAt)))
    .orderBy(desc(templateInstalls.installedAt))
    .limit(1);
  const key = install?.templateKey ?? DEFAULT_TEMPLATE.key;
  const configs = [storedTemplateConfig(key), ...editionOptions(key).map((edition) => codeTemplateConfig(key, edition.id))];
  return configs.flatMap((config) => (config ? [config.designSystem] : []));
}

/** The store's saved design system (null: no row yet, or one that does not parse). */
async function storeDesignSystem(q: Queryable, storeId: string): Promise<DesignSystem | null> {
  const [ds] = await q
    .select({ colors: storeDesignSystems.colors, typography: storeDesignSystems.typography, spacing: storeDesignSystems.spacing, motion: storeDesignSystems.motion })
    .from(storeDesignSystems)
    .where(eq(storeDesignSystems.storeId, storeId));
  if (!ds) return null;
  const parsed = designSystemSchema.safeParse(withStoredMotion(ds));
  return parsed.success ? parsed.data : null;
}

/**
 * What a `keepSellerDesign` install does with the design system: the
 * template's while the store's own is untouched (or missing), else the
 * store's (`keep`). The caller has checked that the store is the seller's.
 */
async function keptDesignSystem(q: Queryable, storeId: string, current: DesignSystem | null, template: DesignSystem) {
  if (!current) return { designSystem: template, keep: false };
  return designSystemForInstall(current, template, await currentTemplateDesignSystems(q, storeId));
}

// ---------------------------------------------------------------------------
// Apply / undo
// ---------------------------------------------------------------------------

/** What `previous_draft` holds: the store's drafts just before an install. */
const previousDraftSchema = z.object({
  templateKey: z.string(),
  previousTemplateKey: z.string().nullable(),
  designSystem: designSystemSchema,
  header: sectionInstanceSchema.nullable(),
  footer: sectionInstanceSchema.nullable(),
  pages: z.array(z.object({ id: z.string().regex(UUID_RE), content: pageContentSchema })),
  createdPageIds: z.array(z.string().regex(UUID_RE)),
  /** The theme's files (F-148); absent when the store had none. */
  theme: z.unknown().optional(),
  /** What "Back to original" held for parts replaced by code (F-119); absent from installs made before it. */
  originals: z.array(z.object({ type: z.enum(ORIGINAL_BLOCK_TYPES), content: z.unknown() })).optional(),
});
export type PreviousDraft = z.output<typeof previousDraftSchema>;

export type ApplyTemplateError =
  | "not_found"
  | "store_read_only"
  | "template_not_found"
  | "edition_not_found"
  | "premium_template"
  | "invalid_template"
  | "too_many_pages";

export type ApplyTemplateResult = { installId: string; templateKey: string; pagesUpdated: number; pagesCreated: number };

const asContent = (value: unknown): PageContent => {
  const parsed = pageContentSchema.safeParse(value);
  return parsed.success ? parsed.data : { sections: [] };
};
const asInstance = (value: unknown): SectionInstance | null => {
  const parsed = sectionInstanceSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
};

async function sellerStartsWithLiquid(tx: Tx, sellerId: string): Promise<boolean> {
  const switches = await tx
    .select({ key: platformSwitches.key, enabled: platformSwitches.enabled, changedAt: platformSwitches.changedAt })
    .from(platformSwitches)
    .where(inArray(platformSwitches.key, ["code_sections", "code_blocks", "liquid_templates"]));
  if (switches.length < 3) return false;
  const [seller] = await tx.select({ createdAt: sellers.createdAt }).from(sellers).where(eq(sellers.id, sellerId)).limit(1);
  return startsWithLiquid(switches, seller?.createdAt);
}

const makeNodeId = () => `n-${randomUUID().replace(/-/g, "").slice(0, 14)}`;

/**
 * What a template is fitted to on install (`prepareTemplateForStore`): the store's
 * language, name and forms, and for a Liquid theme its shop name swap
 * (`themeShopName`): the demo shop name (the installed edition's pack's, else
 * the theme's own), which the store's name replaces only in the settings the
 * theme binds to a slot that names the shop. Trees keep their copy. Pure.
 */
export function installStoreDetails(
  templateKey: string,
  editionId: string | null,
  store: { name: string; locale: "ar" | "en"; formIds: Readonly<Record<string, string>> },
): TemplateStoreDetails {
  const shopName = themeShopName(templateKey, editionId);
  return { defaultLocale: store.locale, storeName: store.name, formIds: store.formIds, ...(shopName && { shopName }) };
}

export async function applyStoreTemplate(
  sellerId: string,
  storeId: string,
  templateKey: string,
  installedBy: string,
  options: TemplateOptions = {},
  q: Queryable = db,
): Promise<TemplateResult<ApplyTemplateResult, ApplyTemplateError>> {
  if (typeof templateKey !== "string" || !TEMPLATE_KEY_RE.test(templateKey)) return { success: false, error: "template_not_found" };
  // An edition asked for must be one the template offers: an install never falls back to another content silently.
  const wantsEdition = options.editionId !== undefined && options.editionId !== null && options.editionId !== "";
  const editionId = wantsEdition ? templateEditionId(templateKey, options.editionId) : null;
  if (wantsEdition && !editionId) return { success: false, error: getCodeTemplate(templateKey) ? "edition_not_found" : "template_not_found" };
  try {
    const data = await q.transaction(async (tx) => {
      const store = await ownStore(tx, sellerId, storeId, true);
      if (!store) throw new TemplateError("not_found");
      if (store.status !== "active") throw new TemplateError("store_read_only");

      // Templates come from the code catalog; the theme store (paid templates, §8.1) is not built yet.
      const template = getCodeTemplate(templateKey);
      // With an edition: the look built with it (sections, photos, copy, design system). Its demo catalog is not part of a config.
      // Theme files (F-148), for the callers that take Liquid: the AI Store Builder writes its copy into elements.
      const filesOn = Boolean(template && options.liquid) && (await isSwitchOn("theme_files", tx)) && (await isSwitchOn("code_sections", tx));
      const code = template && ((filesOn && themeTemplateConfig(template.key, editionId)) || codeTemplateConfig(template.key, editionId));
      if (!template) throw new TemplateError("template_not_found");
      if (!code) throw new TemplateError("invalid_template");
      const config = validateSiteConfig(code, { allowedSections: options.allowedSections });
      if (!config.success) throw new TemplateError("invalid_template");

      await ensureStoreSiteScaffold(tx, storeId);
      const locale = store.defaultLocale === "en" ? "en" : "ar";
      // Only the hero and the sections with the store's own data (owner, 2026-10-23); forms only for sections kept.
      const essentials = templateEssentials(withThemeFiles(config.data));
      const formIds = await ensureTemplateForms(tx, sellerId, storeId, templateFormNeeds(essentials), (kind) => options.formInput?.(kind, locale));
      const fitted = withoutThemeFiles(prepareTemplateForStore(essentials, installStoreDetails(template.key, editionId, { name: store.name, locale, formIds })));
      const pageNames = templateMeta(template).pageNames;
      const [ds] = await tx
        .select({ colors: storeDesignSystems.colors, typography: storeDesignSystems.typography, spacing: storeDesignSystems.spacing, motion: storeDesignSystems.motion, theme: storeDesignSystems.theme })
        .from(storeDesignSystems)
        .where(eq(storeDesignSystems.storeId, storeId));
      const pages = await tx
        .select({ id: storePages.id, slug: storePages.slug, isHome: storePages.isHome, kind: storePages.kind, draftContent: storePages.draftContent, orderIndex: storePages.orderIndex })
        .from(storePages)
        .where(eq(storePages.storeId, storeId))
        .orderBy(asc(storePages.orderIndex), asc(storePages.createdAt));

      const designSystem = designSystemSchema.safeParse(ds ? withStoredMotion(ds) : {});
      const current = {
        designSystem: designSystem.success ? designSystem.data : { colors: {}, typography: {}, spacing: {} },
        header: asInstance(store.sharedHeader),
        footer: asInstance(store.sharedFooter),
        pages: pages.map((p) => ({ slug: p.slug, isHome: p.isHome, kind: pageKindOf(p.kind), content: asContent(p.draftContent) })),
      };
      const merged = mergeTemplateIntoDraft(current, fitted, options.overrideKeys ?? {});
      // The seller's own colours and fonts stay once they changed them (F-139); an undo puts back `current` either way.
      const keepDesign =
        options.keepSellerDesign === true &&
        (await keptDesignSystem(tx, storeId, ds && designSystem.success ? designSystem.data : null, merged.designSystem)).keep;
      if (options.liquid && !fitted.theme && (await sellerStartsWithLiquid(tx, sellerId))) {
        const homeSlug = current.pages.find((p) => p.isHome)?.slug;
        const { isNotHero } = options.liquid;
        for (const page of merged.pages) {
          if (isTemplatePage(page)) continue;
          page.content = pageAsLiquid(page.content, { defaultLocale: locale, isHome: page.targetSlug !== null && page.targetSlug === homeSlug, makeId: makeNodeId, isNotHero });
        }
      }

      const created = merged.pages.filter((p) => p.targetSlug === null);
      if (pages.length + created.length > MAX_PAGES) throw new TemplateError("too_many_pages");

      // The template's files, or none. The old ones stay only for a page of the store's own that draws them.
      const replaced = new Set(merged.pages.map((p) => p.targetSlug));
      const kept = pages.filter((p) => !replaced.has(p.slug)).map((p) => ({ id: p.id, kind: p.kind, content: p.draftContent }));
      const theme = fitted.theme ?? (await themeKeptFor(tx, storeId, kept));
      for (const page of kept.filter((p) => p.kind !== "product" && isTemplatePage(p))) await emptyShopPage(tx, storeId, page.id);
      await tx
        .update(storeDesignSystems)
        .set({ ...(!keepDesign && designSystemColumns(merged.designSystem)), theme, version: sql`${storeDesignSystems.version} + 1`, updatedAt: sql`now()` })
        .where(eq(storeDesignSystems.storeId, storeId));
      await tx
        .update(stores)
        .set({
          sharedHeader: merged.header,
          sharedFooter: merged.footer,
          chromeVersion: sql`${stores.chromeVersion} + 1`,
          templateKey: template.key,
          previousTemplateKey: store.templateKey,
          updatedAt: sql`now()`,
        })
        .where(eq(stores.id, storeId));

      const bySlug = new Map(pages.map((p) => [p.slug, p]));
      let order = pages.reduce((m, p) => Math.max(m, p.orderIndex), 0);
      const createdPageIds: string[] = [];
      let updated = 0;
      for (const page of merged.pages) {
        const target = page.targetSlug ? bySlug.get(page.targetSlug) : undefined;
        if (target) {
          // Only the content changes; the store keeps its page names, SEO and menu.
          await tx
            .update(storePages)
            .set({ draftContent: page.content, draftVersion: sql`${storePages.draftVersion} + 1`, updatedAt: sql`now()` })
            .where(and(eq(storePages.id, target.id), eq(storePages.storeId, storeId)));
          updated += 1;
        } else {
          order += 1;
          const [row] = await tx
            .insert(storePages)
            .values({
              storeId,
              slug: page.slug,
              isHome: false,
              kind: page.kind,
              name: pageNames[page.slug] ?? fitted.pages.find((p) => p.slug === page.slug)?.names ?? { [store.defaultLocale]: page.name },
              seo: page.seo,
              showInNav: page.showInNav,
              orderIndex: order,
              draftContent: page.content,
            })
            .onConflictDoNothing()
            .returning({ id: storePages.id });
          if (row) createdPageIds.push(row.id);
        }
      }

      // The new template's header, footer and cards are the originals now; an undo brings the old ones back.
      const isOriginal = and(eq(savedBlocks.storeId, storeId), inArray(savedBlocks.blockType, [...ORIGINAL_BLOCK_TYPES]));
      const originals = await tx.delete(savedBlocks).where(isOriginal).returning({ type: savedBlocks.blockType, content: savedBlocks.content });

      const previous: PreviousDraft = {
        templateKey: store.templateKey,
        previousTemplateKey: store.previousTemplateKey,
        designSystem: current.designSystem,
        header: current.header,
        footer: current.footer,
        pages: pages.map((p) => ({ id: p.id, content: asContent(p.draftContent) })),
        createdPageIds,
        ...(ds?.theme != null && { theme: ds.theme }),
        ...(originals.length && { originals: originals as PreviousDraft["originals"] }),
      };
      const [install] = await tx
        .insert(templateInstalls)
        // The edition is not recorded yet: `template_installs.edition_id` (plan §4.5, decision 5) would be written here, from `editionId`.
        .values({ templateKey: template.key, templateVersion: template.version, storeId, installedBy, previousDraft: previous })
        .returning({ id: templateInstalls.id });

      return { installId: install!.id, templateKey: template.key, pagesUpdated: updated, pagesCreated: createdPageIds.length };
    });
    return { success: true, data };
  } catch (error) {
    if (error instanceof TemplateError) return { success: false, error: error.code as ApplyTemplateError };
    throw error;
  }
}

/**
 * This store's form of each needed kind: one with the same name if the store
 * has it (a re-apply reuses it), else a new one. A kind with no input, or a
 * store at its form limit, gets none. Runs inside the caller's transaction.
 */
export async function ensureTemplateForms(
  tx: Tx,
  sellerId: string,
  storeId: string,
  needs: readonly string[],
  build: (kind: string) => FormInput | undefined | Promise<FormInput | undefined>,
): Promise<Record<string, string>> {
  const ids: Record<string, string> = {};
  for (const kind of needs) {
    const input = await build(kind);
    if (!input) continue;
    const [existing] = await tx
      .select({ id: storeForms.id })
      .from(storeForms)
      .where(and(eq(storeForms.storeId, storeId), eq(storeForms.name, input.name)))
      .orderBy(asc(storeForms.createdAt))
      .limit(1);
    if (existing) {
      ids[kind] = existing.id;
      continue;
    }
    const created = await createStoreForm(sellerId, storeId, input, tx);
    if (created.success) ids[kind] = created.data.id;
  }
  return ids;
}

export type UndoTemplateError = "not_found" | "store_read_only" | "nothing_to_undo";

/**
 * Puts back the drafts saved by this store's latest install (changes made
 * after it are replaced too; the UI says so). Pages the install created are
 * removed, except the product page (a store keeps one; it keeps the
 * template's content). Only the latest install can be undone, once.
 */
export async function undoStoreTemplate(
  sellerId: string,
  storeId: string,
  q: Queryable = db,
): Promise<TemplateResult<{ templateKey: string }, UndoTemplateError>> {
  try {
    const data = await q.transaction(async (tx) => {
      const store = await ownStore(tx, sellerId, storeId, true);
      if (!store) throw new TemplateError("not_found");
      if (store.status !== "active") throw new TemplateError("store_read_only");

      const [install] = await tx
        .select({ id: templateInstalls.id, undoneAt: templateInstalls.undoneAt, previousDraft: templateInstalls.previousDraft })
        .from(templateInstalls)
        .where(eq(templateInstalls.storeId, storeId))
        .orderBy(desc(templateInstalls.installedAt))
        .limit(1);
      const previous = previousDraftSchema.safeParse(install?.previousDraft);
      if (!install || install.undoneAt || !previous.success) throw new TemplateError("nothing_to_undo");
      const saved = previous.data;

      await tx
        .update(storeDesignSystems)
        .set({ ...designSystemColumns(saved.designSystem), theme: storedTheme(saved.theme), version: sql`${storeDesignSystems.version} + 1`, updatedAt: sql`now()` })
        .where(eq(storeDesignSystems.storeId, storeId));
      await tx
        .update(stores)
        .set({
          sharedHeader: saved.header,
          sharedFooter: saved.footer,
          chromeVersion: sql`${stores.chromeVersion} + 1`,
          templateKey: saved.templateKey,
          previousTemplateKey: saved.previousTemplateKey,
          updatedAt: sql`now()`,
        })
        .where(eq(stores.id, storeId));
      for (const page of saved.pages) {
        await tx
          .update(storePages)
          .set({ draftContent: page.content, draftVersion: sql`${storePages.draftVersion} + 1`, updatedAt: sql`now()` })
          .where(and(eq(storePages.id, page.id), eq(storePages.storeId, storeId)));
      }
      if (saved.createdPageIds.length) {
        await tx
          .delete(storePages)
          .where(
            and(
              eq(storePages.storeId, storeId),
              eq(storePages.isHome, false),
              // The product page stays: a store always keeps one (spec §8); one that existed
              // before the install had its content restored above with the other pages.
              ne(storePages.kind, "product"),
              inArray(storePages.id, saved.createdPageIds),
            ),
          );
      }
      await tx.delete(savedBlocks).where(and(eq(savedBlocks.storeId, storeId), inArray(savedBlocks.blockType, [...ORIGINAL_BLOCK_TYPES])));
      if (saved.originals?.length) {
        await tx.insert(savedBlocks).values(saved.originals.map(({ type, content }) => ({ storeId, name: type, blockType: type, content })));
      }
      await tx.update(templateInstalls).set({ undoneAt: sql`now()` }).where(eq(templateInstalls.id, install.id));
      return { templateKey: saved.templateKey };
    });
    return { success: true, data };
  } catch (error) {
    if (error instanceof TemplateError) return { success: false, error: error.code as UndoTemplateError };
    throw error;
  }
}
