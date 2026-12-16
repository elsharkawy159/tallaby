"use server";

import { revalidateDashboardPath } from "@/lib/i18n/revalidate-dashboard-path.server";
import { applyInvalidation, invalidateStorefront } from "@workspace/cache";
import { updateStoreSeo } from "@workspace/lib/stores/server";
import { isAccessError } from "@/lib/auth/require-seller.server";
import { requireStoreOrStaff } from "@/lib/auth/store-or-staff.server";
import type { DomainSeoResult } from "./seo.dto";

/**
 * Website › SEO (PLAN.md §7.3, P4-14; own page since 2026-11-09). The storeId is explicit
 * and ownership is re-checked with requireStore; the payload is validated by
 * the strict storeSeoSchema. Applies at once: only this store's storefront
 * profile tag is invalidated (the storefront layout reads the SEO from it).
 * The Google Search Console code isn't this form's: it is dropped here, so it
 * can only be saved in its own app, which needs a top-up (F-126).
 */
export async function saveStoreSeo(storeId: string, input: unknown): Promise<DomainSeoResult> {
  try {
    const { seller, store } = await requireStoreOrStaff(String(storeId), "store.settings", { forWrite: true });
    const { googleSiteVerification: _ownApp, ...form } = (input ?? {}) as Record<string, unknown>;
    const result = await updateStoreSeo(seller.sellerId, store.id, form as never);
    if (!result.success) {
      const map = { invalid_input: "invalidInput", store_read_only: "readOnly", not_found: "notFound" } as const;
      return { success: false, error: map[result.error] };
    }
    await applyInvalidation(invalidateStorefront([store.subdomain]), { from: "dashboard", mode: "action" });
    revalidateDashboardPath("/stores/[storeId]/settings/seo", "layout");
    return { success: true };
  } catch (error) {
    if (isAccessError(error)) {
      return { success: false, error: error.code === "store_read_only" ? "readOnly" : "notFound" };
    }
    console.error("[seo] save failed", error);
    return { success: false, error: "generic" };
  }
}
