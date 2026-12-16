"use server";

import { z } from "zod";
import { revalidateDashboardPath } from "@/lib/i18n/revalidate-dashboard-path.server";
import { MAX_SHIPPING_RULES_PER_STORE, shippingRuleInputSchema, shippingRulesSettingsSchema } from "@workspace/lib/shipping/rules-dto";
import {
  deleteShippingRule as deleteRule,
  reorderShippingRules as reorderRules,
  saveShippingRule as saveRule,
  saveShippingRulesSettings as saveRulesSettings,
} from "@workspace/lib/stores/shipping-rules/server";
import { isAccessError } from "@/lib/auth/require-seller.server";
import { requireStoreOrStaff } from "@/lib/auth/store-or-staff.server";
import { shippingLimiter } from "./shipping-rate-limit.server";
import type { StoreShippingResult } from "./shipping.dto";

/**
 * Store shipping rules (ROADMAP.md F-150d). Same guard as the zone actions
 * (`store.settings`, for write): storeId is explicit and re-checked, the
 * OWNER's account goes to the library, and every query there checks the store
 * belongs to it. Ids inside conditions are re-checked by the library too.
 */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const orderSchema = z.array(z.guid()).max(MAX_SHIPPING_RULES_PER_STORE);

async function run<T>(
  storeId: string,
  fn: (sellerId: string, actorId: string, id: string) => Promise<StoreShippingResult<T>>,
): Promise<StoreShippingResult<T>> {
  try {
    const { seller, store } = await requireStoreOrStaff(String(storeId), "store.settings", { forWrite: true });
    if (!shippingLimiter.check(`shipping:${seller.sellerId}`)) return { success: false, error: "rateLimited" };
    const result = await fn(seller.sellerId, seller.userId, store.id);
    if (result.success) revalidateDashboardPath(`/stores/${store.id}/settings/delivery`);
    return result;
  } catch (error) {
    if (isAccessError(error)) return { success: false, error: error.code === "store_read_only" ? "readOnly" : "notFound" };
    console.error("[store-shipping-rules] save failed", (error as Error)?.message);
    return { success: false, error: "generic" };
  }
}

/** Creates (`ruleId` null) or updates one rule. */
export async function saveShippingRule(
  storeId: string,
  ruleId: string | null,
  input: unknown,
): Promise<StoreShippingResult<{ id: string }>> {
  const parsed = shippingRuleInputSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "invalidInput" };
  if (ruleId !== null && !UUID_RE.test(String(ruleId))) return { success: false, error: "notFound" };
  const target = ruleId === null ? null : String(ruleId).toLowerCase();
  return run(storeId, async (sellerId, actorId, id) => {
    const res = await saveRule(sellerId, id, target, parsed.data, { actorId });
    if (res.ok) return { success: true, data: { id: res.id } };
    const error = { store_not_found: "notFound", rule_not_found: "notFound", limit_reached: "tooManyRules", invalid: "invalidInput" } as const;
    return { success: false, error: error[res.error] };
  });
}

export async function deleteShippingRule(storeId: string, ruleId: string): Promise<StoreShippingResult<{ id: string }>> {
  if (!UUID_RE.test(String(ruleId))) return { success: false, error: "notFound" };
  const target = String(ruleId).toLowerCase();
  return run(storeId, async (sellerId, actorId, id) =>
    (await deleteRule(sellerId, id, target, { actorId })).ok
      ? { success: true, data: { id: target } }
      : { success: false, error: "notFound" },
  );
}

/** `orderedIds` must be exactly the store's rules (the library refuses a partial list). */
export async function reorderShippingRules(storeId: string, orderedIds: unknown): Promise<StoreShippingResult<null>> {
  const parsed = orderSchema.safeParse(orderedIds);
  if (!parsed.success) return { success: false, error: "invalidInput" };
  return run(storeId, async (sellerId, actorId, id) =>
    (await reorderRules(sellerId, id, parsed.data.map((x) => x.toLowerCase()), { actorId })).ok
      ? { success: true, data: null }
      : { success: false, error: "invalidInput" },
  );
}

/** Default weight and price limits (`stores.settings.shippingRules`). */
export async function saveShippingRulesSettings(storeId: string, input: unknown): Promise<StoreShippingResult<null>> {
  const parsed = shippingRulesSettingsSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "invalidInput" };
  return run(storeId, async (sellerId, actorId, id) =>
    (await saveRulesSettings(sellerId, id, parsed.data, { actorId })).ok
      ? { success: true, data: null }
      : { success: false, error: "notFound" },
  );
}
