"use server";

import { revalidatePath } from "next/cache";
import { revalidateDashboardPath } from "@/lib/i18n/revalidate-dashboard-path.server";
import { sendStoreCreatedEmail } from "@workspace/lib/orders";
import { cookies, headers } from "next/headers";
import { applyInvalidation, invalidateStorefront } from "@workspace/cache";
import {
  archiveStore,
  checkStoreSubdomain,
  createStore,
  deleteStore,
  getStore,
  restoreDeletedStore,
  restoreStore,
} from "@workspace/lib/stores/server";
import { wholeStoreInvalidation } from "@workspace/lib/stores/cache/server";
import { requireSeller, isAccessError } from "@/lib/auth/require-seller.server";
import { createRateLimiter } from "@/lib/rate-limit.lib";
import { SELECTED_STORE_COOKIE } from "@/lib/stores/current-store.server";
import type { SubdomainCheckResult } from "@/components/stores/subdomain-field.client";
import type { StoreActionResult } from "./stores.dto";
import { newStoreIndustry } from "./new-store-industry.lib";
import { getClientIp } from "@workspace/lib/http/client-ip";

/**
 * My stores (PLAN.md §8.0, P3-02). The seller comes from the session; the
 * plan limit, ownership and subdomain rules are enforced in
 * @workspace/lib/stores/server, never in the UI.
 */

const checkLimiter = createRateLimiter({ limit: 60, windowMs: 60_000 });
const createLimiter = createRateLimiter({ limit: 10, windowMs: 60 * 60_000 });

async function clientKey(prefix: string): Promise<string> {
  const h = await headers();
  return `${prefix}:${getClientIp(h) ?? "unknown"}`;
}

/**
 * The storefront caches the store lookup by subdomain, including "not found",
 * so creating, archiving or restoring a store must clear that entry.
 */
async function refresh(subdomain?: string) {
  if (subdomain) {
    await applyInvalidation(invalidateStorefront([subdomain]), { from: "dashboard", mode: "action" });
  }
  revalidateDashboardPath("/stores");
  // The sidebar switcher lives in the (main) layout.
  revalidatePath("/", "layout");
}

async function guard<T>(run: () => Promise<StoreActionResult<T>>): Promise<StoreActionResult<T>> {
  try {
    return await run();
  } catch (error) {
    if (isAccessError(error)) return { success: false, error: "forbidden" };
    console.error("[stores] action failed", error);
    return { success: false, error: "generic" };
  }
}

export async function checkNewStoreSubdomain(input: string): Promise<SubdomainCheckResult> {
  const seller = await requireSeller();
  if (!checkLimiter.check(await clientKey(seller.sellerId))) {
    return { status: "rateLimited", subdomain: input, suggestions: [] };
  }
  return checkStoreSubdomain(seller.sellerId, String(input ?? "").slice(0, 64));
}

export async function createStoreAction(input: {
  name: string;
  subdomain: string;
  /** Required: a STORE_INDUSTRIES id, and a niche of that industry (checked by newStoreIndustry). */
  industry: string;
  niche: string;
}): Promise<StoreActionResult<{ id: string }>> {
  return guard(async () => {
    const seller = await requireSeller({ forWrite: true });
    const choice = newStoreIndustry({ industry: input?.industry, niche: input?.niche });
    if (!choice.ok) return { success: false, error: choice.error };
    if (!createLimiter.check(await clientKey(seller.sellerId))) return { success: false, error: "rateLimited" };

    const result = await createStore(seller.sellerId, {
      name: String(input?.name ?? ""),
      subdomain: String(input?.subdomain ?? ""),
      // The industry and niche (checked above) go in with the row, so the starting site
      // already uses the niche's photos and words (ROADMAP F-139).
      storeCategory: choice.industry.en,
      storeCategoryAr: choice.industry.ar,
      niche: choice.niche,
    });
    if (!result.success) {
      const map = { limit_reached: "limitReached", taken: "subdomainTaken", invalid_input: "invalidInput" } as const;
      const error = map[result.error as keyof typeof map] ?? (result.error === "no_seller" ? "forbidden" : "invalidSubdomain");
      return { success: false, error };
    }

    // Seller onboarding mail for the new store (best-effort, once per store).
    await sendStoreCreatedEmail(result.data.id);

    // The new store becomes the active one in the sidebar (navigation preference
    // only): always the id createStore just returned for this seller.
    (await cookies()).set(SELECTED_STORE_COOKIE, result.data.id, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
    await refresh(result.data.subdomain);
    return { success: true, data: { id: result.data.id } };
  });
}

export async function archiveStoreAction(storeId: string): Promise<StoreActionResult<null>> {
  return guard(async () => {
    const seller = await requireSeller({ forWrite: true, verifiedSession: true });
    const store = await getStore(seller.sellerId, String(storeId));
    const result = await archiveStore(seller.sellerId, String(storeId));
    if (!result.success) return { success: false, error: result.error === "primary_store" ? "primaryStore" : "notFound" };
    await refresh(store?.subdomain);
    return { success: true, data: null };
  });
}

export async function restoreStoreAction(storeId: string): Promise<StoreActionResult<null>> {
  return guard(async () => {
    const seller = await requireSeller({ forWrite: true });
    const store = await getStore(seller.sellerId, String(storeId));
    const result = await restoreStore(seller.sellerId, String(storeId));
    if (!result.success) return { success: false, error: "notFound" };
    await refresh(store?.subdomain);
    return { success: true, data: null };
  });
}

/** Store settings › General › Delete store (F-192): the owner's own store only, with its name typed. */
export async function deleteStoreAction(storeId: string, typedName: string): Promise<StoreActionResult<null>> {
  return guard(async () => {
    const seller = await requireSeller({ forWrite: true, verifiedSession: true });
    const result = await deleteStore(seller.sellerId, String(storeId), String(typedName ?? "").slice(0, 200));
    if (!result.success) {
      const map = { primary_store: "primaryStoreDelete", name_mismatch: "nameMismatch", store_read_only: "readOnly", not_found: "notFound" } as const;
      return { success: false, error: map[result.error] };
    }
    const { id, subdomain } = result.data;
    await applyInvalidation(await wholeStoreInvalidation({ id, sellerId: seller.sellerId, subdomain }), { from: "dashboard", mode: "action" });
    await refresh();
    return { success: true, data: null };
  });
}

export async function restoreDeletedStoreAction(storeId: string): Promise<StoreActionResult<null>> {
  return guard(async () => {
    const seller = await requireSeller({ forWrite: true });
    const result = await restoreDeletedStore(seller.sellerId, String(storeId));
    if (!result.success) return { success: false, error: result.error === "limit_reached" ? "limitReached" : "notFound" };
    const { id, subdomain } = result.data;
    await applyInvalidation(await wholeStoreInvalidation({ id, sellerId: seller.sellerId, subdomain }), { from: "dashboard", mode: "action" });
    await refresh();
    return { success: true, data: null };
  });
}
