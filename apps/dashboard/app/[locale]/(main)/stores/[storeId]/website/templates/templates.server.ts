"use server";

import { revalidateDashboardPath } from "@/lib/i18n/revalidate-dashboard-path.server";
import { getTranslations } from "next-intl/server";
import { buildTemplateForm, getFormTemplate } from "@workspace/lib/store-forms";
import {
  applyStoreTemplate,
  getStoreTemplateConfig,
  getTemplateMeta,
  listStoreTemplates,
  templateEditionId,
  undoStoreTemplate,
} from "@workspace/lib/store-sites/server";
import { effectiveStoreNiche } from "@workspace/lib/stores/niche";
import { getStore } from "@workspace/lib/stores/server";
import { contentOverrideKeys, isNotHeroDesign, storeSectionRegistry } from "@workspace/store-sections/render";
import { getStoredTemplate } from "@workspace/store-sections/templates";
import { storeBuilderEnabled } from "@/components/dashboard/sidebar.config";
import { isAccessError } from "@/lib/auth/require-seller.server";
import { requireStoreOrStaff } from "@/lib/auth/store-or-staff.server";
import { createRateLimiter } from "@/lib/rate-limit.lib";
import { autoPublishStore } from "@/lib/stores/auto-publish-store.server";
import type { LiveSite } from "@/app/[locale]/(main)/_components/publish-celebration.client";
import { loadCachedTemplateCards, loadCachedTemplateConfig } from "@/lib/store-templates.data";
import { findIndustry } from "@/lib/stores/industries.lib";
import {
  TEMPLATE_ERRORS,
  type TemplateActionResult,
  type TemplatePreviewView,
  type TemplatesPageQuery,
  type TemplatesPageView,
} from "./templates.dto";
import {
  galleryNiches,
  galleryTemplates,
  matchesTemplateSearch,
  nicheCards,
  pageTemplates,
  parseTemplatesCategory,
  parseTemplatesNiche,
  parseTemplatesPage,
  resolveNicheFilter,
  servedCategory,
  TEMPLATES_PAGE_SIZE,
  toTemplateCardView,
} from "./templates.lib";

/**
 * Website › Templates actions (PLAN.md §8.1, P4-05). Applying also creates the
 * ready-made forms the template uses (newsletter, contact) in the store's
 * language, or reuses the store's forms of the same name. The store id is explicit
 * and re-checked with requireStore; the template is chosen by key and must be
 * active. Applying writes drafts only, so the storefront is not invalidated:
 * the live site changes on the next Publish. A store that was never published
 * goes live here only when it already has a published product (owner,
 * 2026-11-17; `autoPublishStore`); without one it stays offline and goes live
 * when its first product is published. A niche edition (ROADMAP F-90) is
 * chosen by niche id and checked on the server (`templateEditionId`); its demo
 * catalog is preview data and is never written to the store.
 */

const ALLOWED = storeSectionRegistry.allowedSections();
const OVERRIDE_KEYS = contentOverrideKeys(storeSectionRegistry);
const limiter = createRateLimiter({ limit: 20, windowMs: 10 * 60_000 });

/** A ready-made form a template needs (Website › Forms templates), in the store's language. */
async function templateFormInput(kind: string, locale: "ar" | "en") {
  const template = getFormTemplate(kind);
  if (!template) return undefined;
  const t = await getTranslations({ locale, namespace: `storeForms.templates.${template.id}` });
  return buildTemplateForm(template, (key) => t(key as never));
}

type Access = Awaited<ReturnType<typeof requireStoreOrStaff>>;

async function withStore<T>(storeId: string, run: (access: Access) => Promise<TemplateActionResult<T>>): Promise<TemplateActionResult<T>> {
  try {
    const access = await requireStoreOrStaff(String(storeId), "website.manage", { forWrite: true });
    if (!limiter.check(`templates:${access.seller.sellerId}`)) return { success: false, error: "rateLimited" };
    const result = await run(access);
    if (result.success) {
      revalidateDashboardPath("/stores/[storeId]/website", "layout");
      revalidateDashboardPath(`/stores/${access.store.id}/editor`);
    }
    return result;
  } catch (error) {
    if (isAccessError(error)) return { success: false, error: error.code === "store_read_only" ? "readOnly" : "notFound" };
    console.error("[website-templates] action failed", (error as Error)?.message);
    return { success: false, error: "generic" };
  }
}

export async function applyTemplate(storeId: string, templateKey: string, editionId?: string | null) {
  return withStore<{ pagesUpdated: number; pagesCreated: number; published: boolean; needsProduct: boolean; live?: LiveSite }>(storeId, async ({ seller, store }) => {
    const result = await applyStoreTemplate(seller.sellerId, store.id, String(templateKey), seller.userId, {
      allowedSections: ALLOWED,
      overrideKeys: OVERRIDE_KEYS,
      formInput: templateFormInput,
      // New sellers start with Liquid (F-121f); who is new is decided on the server, by the switch.
      liquid: { isNotHero: isNotHeroDesign },
      // The seller's own colours and fonts stay once they changed them (owner, 2026-12-08; F-139).
      keepSellerDesign: true,
      // Checked by applyStoreTemplate: an edition the template does not offer fails the apply.
      ...(editionId != null && editionId !== "" && { editionId: String(editionId) }),
    });
    if (!result.success) return { success: false, error: TEMPLATE_ERRORS[result.error] ?? "generic" };
    // A new store with a published product goes live now; one without stays offline until its
    // first product is published (owner, 2026-11-17). Public for everyone, activated or not (F-84).
    // Never fails the template apply.
    const outcome = await autoPublishStore(seller.sellerId, store.id, seller.userId);
    return {
      success: true,
      data: {
        pagesUpdated: result.data.pagesUpdated,
        pagesCreated: result.data.pagesCreated,
        published: outcome.published,
        // Only a missing product keeps the new store offline: the gallery tells the seller so.
        needsProduct: !outcome.published && outcome.reason === "no_active_product",
        // The store went live just now: the page shows the "Your store is live!" dialog (owner, 2026-11-18).
        ...(outcome.published && outcome.live && { live: outcome.live }),
      },
    };
  });
}

/**
 * Read-only: one page of the gallery for the client (owner request 2026-10-24,
 * React Query). The store is re-checked with requireStore; the store's
 * industry comes from the database, never from the client. Filtering and
 * paging happen here, before the cards' section names are resolved, so only
 * one page of cards is built and sent.
 */
export async function listTemplatesPage(storeId: string, query: Partial<TemplatesPageQuery> = {}): Promise<TemplateActionResult<TemplatesPageView>> {
  try {
    const { seller, store } = await requireStoreOrStaff(String(storeId), "website.manage");
    if (!storeBuilderEnabled(seller.sellerId)) return { success: false, error: "notFound" };
    const [row, gallery] = await Promise.all([getStore(seller.sellerId, store.id), listStoreTemplates(seller.sellerId, store.id, undefined, loadCachedTemplateCards)]);
    if (!row || !gallery) return { success: false, error: "notFound" };

    const industry = findIndustry({ en: row.storeCategory, ar: row.storeCategoryAr });
    // A niche-only industry (ROADMAP F-90) leaves out its templates that serve no niche (none until one switches).
    const templates = galleryTemplates(gallery.templates);
    // A search looks through every category; the tabs always list the whole gallery.
    const q = typeof query?.q === "string" ? query.q.trim().slice(0, 60) : "";
    const requestedCategory = q ? "all" : query?.category == null ? null : parseTemplatesCategory(query.category);
    // The niche filter belongs to a category tab: its niches that have an edition (none today for most tabs, so no filter).
    const tab = servedCategory(requestedCategory);
    // A niche tab filters like a category (owner, 2026-11-11), so only niches with a look in this gallery get one.
    // A switched industry has one niche tab per niche template, each listing that one card.
    const filter = galleryNiches(tab, new Set(templates.map((tpl) => tpl.key)));
    const niches = filter.niches;
    // Only a niche the seller picks filters the list (owner, 2026-11-15). The store's own niche is the
    // cards' default edition instead (owner, 2026-12-08; F-139), worked out here, never sent by the client.
    const storeNiche = effectiveStoreNiche(row, industry?.id ?? null);
    const niche = resolveNicheFilter(niches, query?.niche == null ? null : parseTemplatesNiche(query.niche));
    const paged = pageTemplates(q ? templates.filter((tpl) => matchesTemplateSearch(tpl, q)) : templates, {
      page: parseTemplatesPage(query?.page),
      category: requestedCategory,
      industryId: industry?.id,
      nicheLooks: filter.looksOf(niche),
      tabLooks: q ? null : filter.tabLooks,
    });
    const categories = q ? pageTemplates(templates, { page: 1, category: "all", industryId: industry?.id }).categories : paged.categories;
    const currentKey = gallery.templateChosen ? gallery.currentKey : "";
    const install = gallery.lastInstall;
    return {
      success: true,
      data: {
        items: paged.items.map(toTemplateCardView),
        page: paged.page,
        pageCount: paged.pageCount,
        pageSize: TEMPLATES_PAGE_SIZE,
        total: paged.total,
        categories,
        category: paged.category,
        niches,
        niche,
        storeNiche,
        nicheCards: nicheCards(paged.items.map((tpl) => tpl.key)),
        // A new store's placeholder Tallaby Classic drafts are not the seller's
        // choice (owner 2026-10-27): no "current" template until one is picked.
        currentKey,
        currentName: (gallery.templates.find((tpl) => tpl.key === currentKey) ?? getStoredTemplate(currentKey))?.name ?? null,
        lastInstall: install
          ? {
              templateKey: install.templateKey,
              installedAt: install.installedAt,
              canUndo: install.canUndo,
              name: gallery.templates.find((tpl) => tpl.key === install.templateKey)?.name ?? null,
            }
          : null,
      },
    };
  } catch (error) {
    if (isAccessError(error)) return { success: false, error: "notFound" };
    console.error("[website-templates] list failed", (error as Error)?.message);
    return { success: false, error: "generic" };
  }
}

/** Read-only: the template's pages and look for the preview dialog (not rate-limited, no write access needed). */
export async function templatePreview(storeId: string, templateKey: string, editionId?: string | null): Promise<TemplateActionResult<TemplatePreviewView>> {
  try {
    const { seller, store } = await requireStoreOrStaff(String(storeId), "website.manage");
    // A niche edition the template offers, else null: the preview then shows the template's own content.
    const edition = templateEditionId(String(templateKey), editionId);
    // The design system "Use template" would write: the store's own once the seller changed it (F-139).
    const config = await getStoreTemplateConfig(seller.sellerId, store.id, String(templateKey), undefined, loadCachedTemplateConfig, edition, { keepSellerDesign: true });
    if (!config) return { success: false, error: "templateNotFound" };
    return {
      success: true,
      data: {
        designSystem: config.designSystem,
        header: config.header,
        footer: config.footer,
        pages: config.pages.map((page) => ({ slug: page.slug, isHome: page.isHome, kind: page.kind, name: page.name, sections: page.content.sections, content: page.content })),
        // Code templates bring a demo store, so the preview looks like the template's kind of shop.
        // With an edition, the edition's demo store (preview only: "Use template" never writes it).
        demo: (await getTemplateMeta(String(templateKey), undefined, edition))?.demo ?? null,
      },
    };
  } catch (error) {
    if (isAccessError(error)) return { success: false, error: "notFound" };
    console.error("[website-templates] preview failed", (error as Error)?.message);
    return { success: false, error: "generic" };
  }
}

export async function undoTemplate(storeId: string) {
  return withStore<{ templateKey: string }>(storeId, async ({ seller, store }) => {
    const result = await undoStoreTemplate(seller.sellerId, store.id);
    return result.success ? result : { success: false, error: TEMPLATE_ERRORS[result.error] ?? "generic" };
  });
}
