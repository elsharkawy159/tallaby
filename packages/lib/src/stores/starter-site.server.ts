/**
 * A new store's starting site: the default template, written into the store's DRAFTS the first time
 * its site scaffold is made. The seller sees it in the website builder right
 * away, can change anything or use another template, and the live storefront
 * changes only when they publish.
 *
 * The default template is the store's chosen template (owner, 2026-12-04; it
 * was only a placeholder from 2026-10-27): a `template_installs` row is
 * written, so the store goes live by itself with the seller's first published
 * product (store-sites/auto-publish.server.ts). The row has no
 * `installed_by` (nobody picked it; the welcome gift counts only the
 * seller's own installs) and no saved drafts (nothing to undo). Stores seeded
 * before this have no row and still need a pick.
 *
 * The default template is read from the database (`templates.is_default`
 * and its current version, owner 2026-10-20), in the caller's transaction,
 * so an admin's published edit reaches every store created afterwards and
 * switching the default in Admin changes what new stores get. The code
 * constant `DEFAULT_TEMPLATE` is only the fallback when the database has no
 * usable default (logged; it should never happen).
 *
 * The template is fitted to the store like "Use template" does
 * (`prepareTemplateForStore`): its newsletter and contact forms are created in
 * the store's language and bound, the store's name goes into the header and
 * footer, and an English-default store gets English first.
 *
 * Only for an active store that has never been published and has no home
 * page yet; the home row is claimed first, so two concurrent calls never
 * seed twice. Server-only; runs inside the caller's transaction when given one.
 */
import { isTemplatePage, pageKindOf, withThemeFiles } from "@workspace/store-sections";
import { logServerError } from "@workspace/db/log";
import { and, eq, isNull, sql, storeDesignSystems, storePages, stores, templateInstalls, type db } from "@workspace/db";
import type { SiteConfig } from "@workspace/store-sections";
import { designSystemColumns } from "../store-sites/design-system.lib";
import { DEFAULT_TEMPLATE, getCodeTemplate, templateFormNeeds, templateMeta, templateStarter, type TemplateMeta } from "@workspace/store-sections/templates";
import { asThemeFiles, loadDefaultTemplate } from "../store-sites/template-rows.server";
import { isSwitchOn } from "./platform-switches.server";
import { createStoreForm } from "../store-forms/server";
import { starterFormInput } from "../store-forms/starter-forms.lib";
import { fitStarterSite, starterLocale } from "./starter-site.lib";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Queryable = Tx | typeof db;

export type StarterStore = {
  id: string;
  sellerId: string;
  name: string;
  defaultLocale: string;
  sharedHeader: unknown;
  sharedFooter: unknown;
  /**
   * The store's niche (`effectiveStoreNiche` of its row, read on the server,
   * never sent by a client). With a pack for it, Classic starts with that
   * trade's hero, photos and lines (ROADMAP F-139); null or no pack: plain Classic.
   */
  niche?: string | null;
};

/** The default template (with the niche's content when it has a pack), or the code one (logged) when it does not validate. */
async function starterTemplate(q: Queryable, storeId: string, niche: string | null | undefined): Promise<{ key: string; config: SiteConfig; meta: TemplateMeta }> {
  const fromDb = await loadDefaultTemplate(q, niche);
  if (fromDb) {
    const theme = (await isSwitchOn("theme_files", q)) && (await isSwitchOn("code_sections", q)) ? asThemeFiles(fromDb.key, fromDb.config) : null;
    return theme ? { ...fromDb, config: withThemeFiles(theme) } : fromDb;
  }
  logServerError("publish", "default template missing in DB", { storeId, fallbackKey: DEFAULT_TEMPLATE.key });
  return { key: DEFAULT_TEMPLATE.key, config: DEFAULT_TEMPLATE.config(), meta: templateMeta(DEFAULT_TEMPLATE) };
}

/**
 * Claims the home page and fills the drafts from the default template.
 * Returns false when another call already made the home page.
 * `withDesignSystem`: the design-system row was just created (a new store),
 * so the template's colours and fonts become the store's.
 */
export async function seedStarterSite(q: Queryable, store: StarterStore, withDesignSystem: boolean): Promise<boolean> {
  const template = await starterTemplate(q, store.id, store.niche);
  const config = templateStarter(template.config);
  const pageNames = template.meta.pageNames;
  const home = config.pages.find((p) => p.isHome);
  const [claimed] = await q
    .insert(storePages)
    .values({ storeId: store.id, slug: home?.slug ?? "home", isHome: true, name: pageNames[home?.slug ?? "home"] ?? pageNames.home ?? { ar: "الرئيسية", en: "Home" } })
    .onConflictDoNothing()
    .returning({ id: storePages.id });
  if (!claimed) return false;

  const locale = starterLocale(store.defaultLocale);
  const formIds: Record<string, string> = {};
  for (const kind of templateFormNeeds(config)) {
    const input = starterFormInput(kind, locale);
    if (!input) continue;
    const created = await createStoreForm(store.sellerId, store.id, input, q);
    if (created.success) formIds[kind] = created.data.id;
  }
  const site = fitStarterSite(config, store, formIds);
  if (!site) throw new Error(`Default template ${template.key} is invalid`);

  if (withDesignSystem) {
    await q
      .update(storeDesignSystems)
      .set({ ...designSystemColumns(site.designSystem), version: sql`${storeDesignSystems.version} + 1`, updatedAt: sql`now()` })
      .where(eq(storeDesignSystems.storeId, store.id));
  }
  // The pages name these files, so they are stored even when the store keeps its own colours.
  if (site.theme) await q.update(storeDesignSystems).set({ theme: site.theme }).where(eq(storeDesignSystems.storeId, store.id));
  // A header or footer the store already has stays.
  if (!store.sharedHeader && site.header) {
    await q.update(stores).set({ sharedHeader: site.header, chromeVersion: sql`${stores.chromeVersion} + 1` }).where(and(eq(stores.id, store.id), isNull(stores.sharedHeader)));
  }
  if (!store.sharedFooter && site.footer) {
    await q.update(stores).set({ sharedFooter: site.footer, chromeVersion: sql`${stores.chromeVersion} + 1` }).where(and(eq(stores.id, store.id), isNull(stores.sharedFooter)));
  }

  // The store remembers which template it started from (the gallery's "current" one).
  await q.update(stores).set({ templateKey: template.key }).where(eq(stores.id, store.id));
  await q.insert(templateInstalls).values({ templateKey: template.key, templateVersion: getCodeTemplate(template.key)?.version ?? null, storeId: store.id });

  let order = 0;
  for (const page of site.pages) {
    if (page.isHome) {
      await q.update(storePages).set({ draftContent: page.content, seo: page.seo }).where(eq(storePages.id, claimed.id));
      continue;
    }
    order += 1;
    await q
      .insert(storePages)
      .values({
        storeId: store.id,
        slug: page.slug,
        isHome: false,
        kind: pageKindOf(page.kind),
        name: pageNames[page.slug] ?? page.names ?? { [locale]: page.name },
        seo: page.seo,
        showInNav: isTemplatePage(page) ? false : (page.showInNav ?? true),
        orderIndex: order,
        draftContent: page.content,
      })
      .onConflictDoNothing();
  }
  return true;
}
