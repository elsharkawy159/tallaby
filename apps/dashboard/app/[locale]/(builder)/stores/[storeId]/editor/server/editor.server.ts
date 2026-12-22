"use server";

import { revalidateDashboardPath } from "@/lib/i18n/revalidate-dashboard-path.server";
import { applyInvalidation, invalidateStoreSite } from "@workspace/cache";
import { logServerError } from "@workspace/db/log";
import {
  createStorePage,
  deleteStorePage,
  discardStoreDrafts,
  collectStoreSiteUntranslated,
  fillStoreSiteTranslations,
  getStoreDraftVersions,
  getStoreSiteStatus,
  listStoreRevisions,
  publishStoreSite,
  reorderStorePages,
  restoreRevisionToDraft,
  saveStoreChrome,
  saveStoreDesignSystem,
  saveStorePageDraft,
  unpublishStoreSite,
  updateStorePage,
  type StoreRevisionRow,
  getStoreDraftKey,
} from "@workspace/lib/store-sites/server";
import { signStorePreviewToken, storePreviewSecret } from "@workspace/lib/store-sites/preview";
import { getStorePreviewProduct } from "@workspace/lib/store-sites/preview-product";
import type { ProductDetail } from "@workspace/store-sections/render";
import { storeUrl } from "@workspace/lib/storefront";
import { findActiveCustomDomainForSubdomain } from "@workspace/lib/storefront/server";
import { storeSectionRegistry } from "@workspace/store-sections/render";
import { isAccessError } from "@/lib/auth/require-seller.server";
import { requireStoreOrStaff } from "@/lib/auth/store-or-staff.server";
import { createRateLimiter } from "@/lib/rate-limit.lib";
import { listStoreForms } from "@workspace/lib/store-forms/server";
import { getStoreCatalog } from "@workspace/lib/stores/server";
import { grantWelcomeGiftSafely } from "@workspace/lib/store-wallet/server";
import { loadEditorForms, loadEditorLogo, loadEditorSnapshot, type EditorCatalogSnapshot, type EditorForm } from "./editor.data";
import { EDITOR_ERRORS, type EditorErrorKey, type EditorFormSummary, type EditorResult, type FillTranslationsSummary } from "@workspace/store-editor/editor.dto";
import { aiConfigured } from "@workspace/ai";
import { isSwitchOn } from "@/lib/stores/platform-switches.server";
import { DRAG_DROP_AI_AVAILABLE } from "../editor-entry.lib";
import { getAiCreditStatus } from "@workspace/lib/billing/credits";
import { getBillingState } from "@workspace/lib/billing/server";
import { siteTranslateBatchCount, siteTranslateCredits } from "@workspace/lib/store-sites/ai-translate";

/**
 * Website editor actions (PLAN.md P4-04). Every action takes the store id
 * from the editor URL and re-checks it with requireStore; nothing trusts a
 * seller or store id from the client. Staff of a shared store (F-09d) pass with
 * `website.manage` (publish and unpublish: `website.publish`); `seller.sellerId`
 * is then the store OWNER's account and `seller.userId` the member. Content is validated against the
 * section library in @workspace/lib. Publish is rate-limited and only
 * invalidates this store's storefront.
 */

const ALLOWED = storeSectionRegistry.allowedSections();
const saveLimiter = createRateLimiter({ limit: 240, windowMs: 10 * 60_000 });
const publishLimiter = createRateLimiter({ limit: 20, windowMs: 10 * 60_000 });
const previewLimiter = createRateLimiter({ limit: 30, windowMs: 10 * 60_000 });

type Access = Awaited<ReturnType<typeof requireStoreOrStaff>>;

/** What a staff member of the store needs for the action (F-09d). */
type Need = { staff: "website.manage" | "website.publish" };

function fail<T>(error: string | EditorErrorKey): EditorResult<T> {
  return { success: false, error: EDITOR_ERRORS[error] ?? (error as EditorErrorKey) ?? "generic" };
}

async function withStore<T>(
  storeId: string,
  options: Need & { forWrite?: boolean; forPublish?: boolean; publishAction?: "publish" | "unpublish" },
  run: (access: Access) => Promise<EditorResult<T>>,
): Promise<EditorResult<T>> {
  try {
    const { staff, publishAction: _publishAction, ...guard } = options;
    const access = await requireStoreOrStaff(String(storeId), staff, guard);
    return await run(access);
  } catch (error) {
    if (isAccessError(error)) return fail(error.code === "store_read_only" ? "readOnly" : error.code === "publish_blocked" ? "publishBlocked" : "notFound");
    if (options.publishAction) {
      // P9-03: publish failures are searchable as [publish] (ids only).
      logServerError("publish", `${options.publishAction} failed`, { storeId: String(storeId) }, error);
    } else {
      console.error("[store-editor] action failed", (error as Error)?.message);
    }
    return fail("generic");
  }
}

async function invalidateStore(access: Access) {
  await applyInvalidation(invalidateStoreSite(access.seller.sellerId, access.store.id, access.store.subdomain), {
    from: "dashboard",
    mode: "action",
  });
}

export async function saveDraft(storeId: string, pageId: string, content: unknown, clientVersion: number) {
  return withStore<{ draftVersion: number }>(storeId, { staff: "website.manage", forWrite: true }, async ({ seller, store }) => {
    if (!saveLimiter.check(`editor:${seller.sellerId}`)) return fail("rateLimited");
    const result = await saveStorePageDraft(seller.sellerId, store.id, String(pageId), content, Number(clientVersion), { allowedSections: ALLOWED });
    return result.success ? result : fail(result.error);
  });
}

/**
 * More › Fill missing translations: the drafts' template text gets the
 * language it is missing from the code templates (free, no AI). Drafts only;
 * the seller reviews and publishes. When text is still untranslated, `ai`
 * offers the AI step (`translateSiteWithAi`) with the seller's credits.
 */
export async function fillTranslations(storeId: string) {
  return withStore<FillTranslationsSummary>(storeId, { staff: "website.manage", forWrite: true }, async ({ seller, store }) => {
    if (!saveLimiter.check(`editor:${seller.sellerId}`)) return fail("rateLimited");
    const result = await fillStoreSiteTranslations(seller.sellerId, store.id);
    if (!result.success) return fail(result.error);
    const ai = result.data.untranslated > 0 ? await aiTranslateOffer(seller.sellerId, store.id) : null;
    return { success: true, data: { ...result.data, ai } };
  });
}

/**
 * The AI step's price and the seller's credits (null when credits don't apply); null when AI is off.
 * The price is the most the run can cost (F-136): one per planned model batch. Not exported: never a client-callable action.
 */
async function aiTranslateOffer(sellerId: string, storeId: string): Promise<{ credits: number | null; cost: number } | null> {
  if (!DRAG_DROP_AI_AVAILABLE || !aiConfigured() || !(await isSwitchOn("editor_agent").catch(() => false))) return null;
  const billing = await getBillingState().catch(() => null);
  if (!billing) return null;
  const collected = await collectStoreSiteUntranslated(sellerId, storeId).catch(() => null);
  if (!collected?.success) return null;
  const cost = siteTranslateCredits(siteTranslateBatchCount(collected.data.texts));
  if (!billing.billingLive) return { credits: null, cost };
  const status = await getAiCreditStatus(sellerId).catch(() => null);
  return status ? { credits: status.total, cost } : null;
}

export async function saveDesignSystem(storeId: string, designSystem: unknown, clientVersion: number) {
  return withStore<{ version: number }>(storeId, { staff: "website.manage", forWrite: true }, async ({ seller, store }) => {
    if (!saveLimiter.check(`editor:${seller.sellerId}`)) return fail("rateLimited");
    const result = await saveStoreDesignSystem(seller.sellerId, store.id, designSystem, Number(clientVersion));
    return result.success ? result : fail(result.error);
  });
}

export async function saveChrome(storeId: string, part: "header" | "footer", instance: unknown, clientVersion: number) {
  return withStore<{ version: number }>(storeId, { staff: "website.manage", forWrite: true }, async ({ seller, store }) => {
    if (!saveLimiter.check(`editor:${seller.sellerId}`)) return fail("rateLimited");
    const result = await saveStoreChrome(seller.sellerId, store.id, part, instance, Number(clientVersion), { allowedSections: ALLOWED });
    return result.success ? result : fail(result.error);
  });
}

/** Forms tab: the store's forms (for the canvas too) and their counts. Never cached. */
const refreshLimiter = createRateLimiter({ limit: 120, windowMs: 10 * 60_000 });

/**
 * Reloads the store data the canvas draws (products, categories, forms,
 * brands, reviews, coupons, units sold) when the seller comes back from
 * adding records in another tab. Read-only, never cached, store-checked.
 */
export async function draftVersions(storeId: string) {
  return withStore<NonNullable<Awaited<ReturnType<typeof getStoreDraftVersions>>>>(storeId, { staff: "website.manage" }, async ({ seller, store }) => {
    const versions = await getStoreDraftVersions(seller.sellerId, store.id);
    return versions ? { success: true, data: versions } : fail("notFound");
  });
}

export async function refreshEditorData(storeId: string) {
  return withStore<EditorCatalogSnapshot>(storeId, { staff: "website.manage" }, async ({ seller, store }) => {
    if (!refreshLimiter.check(`${seller.sellerId}:${store.id}`)) return fail("rateLimited");
    const catalog = await getStoreCatalog(seller.sellerId, store.id);
    if (!catalog) return fail("notFound");
    // The logo too: the canvas's "Upload logo" opens Brand identity in another tab.
    const [snapshot, logoUrl] = await Promise.all([loadEditorSnapshot(seller.sellerId, store.id), loadEditorLogo(seller.sellerId, store.id)]);
    return { success: true, data: { ...snapshot, logoUrl } };
  });
}

const previewProductLimiter = createRateLimiter({ limit: 120, windowMs: 10 * 60_000 });

/**
 * The product page canvas's product (template product page spec §5.5):
 * `productId`, or the newest product the store shows; null when the store
 * shows none (the canvas draws the demo product). Read-only, store-checked,
 * never cached; only products this store shows are returned.
 */
export async function previewProduct(storeId: string, productId: string | undefined, locale: string) {
  return withStore<ProductDetail | null>(storeId, { staff: "website.manage" }, async ({ seller, store }) => {
    if (!previewProductLimiter.check(`${seller.sellerId}:${store.id}`)) return fail("rateLimited");
    const id = typeof productId === "string" && productId ? productId : undefined;
    const detail = await getStorePreviewProduct(seller.sellerId, store.id, id, { locale: locale === "en" ? "en" : "ar" });
    // A picked product the store does not show is "not found", not the demo product.
    if (id && !detail) return fail("notFound");
    return { success: true, data: detail };
  });
}

export async function listForms(storeId: string) {
  return withStore<{ forms: EditorForm[]; summaries: EditorFormSummary[] }>(storeId, { staff: "website.manage" }, async ({ seller, store }) => {
    const [forms, summaries] = await Promise.all([loadEditorForms(seller.sellerId, store.id), listStoreForms(seller.sellerId, store.id)]);
    return {
      success: true,
      data: {
        forms,
        summaries: summaries.map((s) => ({ id: s.id, fieldCount: s.fieldCount, submissionCount: s.submissionCount, newCount: s.newCount })),
      },
    };
  });
}

export async function createPage(storeId: string, input: { name: { ar?: string; en?: string }; slug: string }) {
  return withStore<{ id: string; slug: string }>(storeId, { staff: "website.manage", forWrite: true }, async ({ seller, store }) => {
    const result = await createStorePage(seller.sellerId, store.id, input);
    return result.success ? result : fail(result.error);
  });
}

export async function updatePage(
  storeId: string,
  pageId: string,
  input: { name?: { ar?: string; en?: string }; slug?: string; seo?: unknown; showInNav?: boolean },
) {
  return withStore<null>(storeId, { staff: "website.manage", forWrite: true }, async ({ seller, store }) => {
    const result = await updateStorePage(seller.sellerId, store.id, String(pageId), input);
    return result.success ? result : fail(result.error);
  });
}

export async function deletePage(storeId: string, pageId: string) {
  return withStore<null>(storeId, { staff: "website.manage", forWrite: true }, async ({ seller, store }) => {
    const result = await deleteStorePage(seller.sellerId, store.id, String(pageId));
    return result.success ? result : fail(result.error);
  });
}

export async function reorderPages(storeId: string, pageIds: string[]) {
  return withStore<null>(storeId, { staff: "website.manage", forWrite: true }, async ({ seller, store }) => {
    const result = await reorderStorePages(seller.sellerId, store.id, pageIds);
    return result.success ? result : fail(result.error);
  });
}

export async function publish(storeId: string) {
  return withStore<{ revisionId: string; revisionNumber: number }>(storeId, { staff: "website.publish", forPublish: true, publishAction: "publish" }, async (access) => {
    if (!publishLimiter.check(`publish:${access.seller.sellerId}`)) return fail("rateLimited");
    // A store goes live only after its seller chose a template (owner 2026-10-27);
    // checked in the publish transaction for this seller's store. While the seller's
    // stores are offline for billing it is refused (`topUpRequired`) and the client
    // sends the seller to the wallet (owner 2026-11-17, docs/seller-top-up-rules.md §4).
    // A store that was never published also needs a published product (`noActiveProduct`,
    // owner 2026-11-25); a store that was ever live keeps publishing with none.
    const result = await publishStoreSite(access.seller.sellerId, access.store.id, access.seller.userId, {
      allowedSections: ALLOWED,
      requireTemplateChoice: true,
      requireActiveProductOnFirstPublish: true,
      refuseWhenBillingOffline: true,
    });
    if (!result.success) return fail(result.error);
    // A new seller who just finished setup gets the welcome gift (0119); never fails the publish.
    await grantWelcomeGiftSafely(access.seller.sellerId);
    await invalidateStore(access);
    revalidateDashboardPath(`/stores/${access.store.id}/website`);
    return result;
  });
}

export async function unpublish(storeId: string) {
  return withStore<null>(storeId, { staff: "website.publish", forWrite: true, publishAction: "unpublish" }, async (access) => {
    const result = await unpublishStoreSite(access.seller.sellerId, access.store.id);
    if (!result.success) return fail(result.error);
    await invalidateStore(access);
    revalidateDashboardPath(`/stores/${access.store.id}/website`);
    return result;
  });
}

export async function discardDraft(storeId: string) {
  return withStore<{ pages: number }>(storeId, { staff: "website.manage", forWrite: true }, async ({ seller, store }) => {
    const result = await discardStoreDrafts(seller.sellerId, store.id);
    return result.success ? result : fail(result.error);
  });
}

export async function listRevisions(storeId: string) {
  return withStore<StoreRevisionRow[]>(storeId, { staff: "website.manage" }, async ({ seller, store }) => {
    const rows = await listStoreRevisions(seller.sellerId, store.id);
    return rows ? { success: true, data: rows } : fail("notFound");
  });
}

export async function restoreRevision(storeId: string, revisionId: string) {
  return withStore<{ pages: number }>(storeId, { staff: "website.manage", forWrite: true }, async ({ seller, store }) => {
    const result = await restoreRevisionToDraft(seller.sellerId, store.id, String(revisionId));
    return result.success ? result : fail(result.error);
  });
}

export async function siteStatus(storeId: string) {
  return withStore<NonNullable<Awaited<ReturnType<typeof getStoreSiteStatus>>>>(storeId, { staff: "website.manage" }, async ({ seller, store }) => {
    const status = await getStoreSiteStatus(seller.sellerId, store.id);
    return status ? { success: true, data: status } : fail("notFound");
  });
}

/**
 * "Preview on my store" (PLAN.md P4-08): a signed link to the store host that
 * shows the CURRENT drafts for up to 15 minutes. The token is bound to this
 * store and to the drafts as they are now, so a later edit needs a new link.
 * Fails closed when STORE_PREVIEW_SECRET is not configured.
 */
export async function previewLink(storeId: string) {
  return withStore<{ url: string; expiresAt: number }>(storeId, { staff: "website.manage" }, async ({ seller, store }) => {
    const secret = storePreviewSecret();
    if (!secret) return fail("previewUnavailable");
    if (store.status !== "active") return fail("readOnly");
    if (!previewLimiter.check(`preview:${seller.sellerId}`)) return fail("rateLimited");
    const [draftKey, customDomain] = await Promise.all([
      getStoreDraftKey(seller.sellerId, store.id),
      findActiveCustomDomainForSubdomain(store.subdomain),
    ]);
    if (!draftKey) return fail("notFound");
    const { token, expiresAt } = signStorePreviewToken({ storeId: store.id, draftKey, secret });
    // The store host sets the preview cookie itself, so the link opens on the
    // address the store is served from (its own domain when one is active).
    const url = `${storeUrl(store.subdomain, customDomain)}/api/store-preview?token=${encodeURIComponent(token)}`;
    return { success: true, data: { url, expiresAt } };
  });
}
