"use server";

import { revalidateDashboardPath } from "@/lib/i18n/revalidate-dashboard-path.server";
import { getLocale } from "next-intl/server";
import { logServerError } from "@workspace/db/log";
import { isShipbluPackageSize } from "@workspace/lib/integrations";
import {
  cancelShipbluShipment,
  listShipbluPlaceOptions,
  listShipbluTimeline,
  previewShipbluShipment,
  requestShipbluCollection,
  shipOrderWithShipblu,
  type ShipbluPlaceOption,
  type ShipbluShipError,
  type ShipbluShipPreview,
  type ShipbluTimelineEvent,
} from "@workspace/lib/shipping/shipblu-ship";
import { isAccessError, requireOrdersStoreAccess } from "@/lib/auth/require-seller.server";
import { createRateLimiter } from "@/lib/rate-limit.lib";

/**
 * "Ship with ShipBlu" on /orders (F-210). Every call names the store the order
 * was placed on; the lib checks the order belongs to that store and seller.
 */

/** Each call reaches ShipBlu: far above a person's pace. */
const writeLimiter = createRateLimiter({ limit: 60, windowMs: 60_000 });
const readLimiter = createRateLimiter({ limit: 120, windowMs: 60_000 });

export type ShipbluActionError = ShipbluShipError | "rate_limited" | "read_only" | "generic";
export type ShipbluActionResult<T> = { success: true; data: T } | { success: false; error: ShipbluActionError; message?: string };
type LibResult = { ok: false; error: ShipbluShipError; message?: string };

const failed = ({ error, message }: LibResult) => ({ success: false as const, error, message });

/** Access, the rate limit and unexpected errors, the same for every action here. */
async function run<T>(
  storeId: string,
  mode: "read" | "write",
  work: (scope: { sellerId: string; storeId: string }) => Promise<ShipbluActionResult<T>>,
): Promise<ShipbluActionResult<T>> {
  try {
    const { seller, store } =
      mode === "write"
        ? await requireOrdersStoreAccess(String(storeId), "orders.manage", { forWrite: true })
        : await requireOrdersStoreAccess(String(storeId), "orders.view");
    if (!(mode === "write" ? writeLimiter : readLimiter).check(`shipblu:${seller.sellerId}`)) return { success: false, error: "rate_limited" };
    const result = await work({ sellerId: seller.sellerId, storeId: store.id });
    if (mode === "write") revalidateDashboardPath("/stores/[storeId]/orders", "layout");
    return result;
  } catch (error) {
    if (isAccessError(error)) return { success: false, error: error.code === "store_read_only" ? "read_only" : "not_found" };
    logServerError("integration", "shipblu action failed", { storeId: String(storeId) }, error);
    return { success: false, error: "generic" };
  }
}

export async function previewShipWithShipblu(storeId: string, orderId: string): Promise<ShipbluActionResult<ShipbluShipPreview>> {
  return run(storeId, "read", async (scope) => {
    const result = await previewShipbluShipment(scope.sellerId, scope.storeId, String(orderId), await getLocale());
    return result.ok ? { success: true, data: result.data } : failed(result);
  });
}

export async function loadShipbluPlaces(
  storeId: string,
  level: "cities" | "zones",
  parentId: number,
): Promise<ShipbluActionResult<ShipbluPlaceOption[]>> {
  return run(storeId, "read", async (scope) => {
    if ((level !== "cities" && level !== "zones") || !Number.isSafeInteger(parentId) || parentId <= 0) return { success: false, error: "not_found" };
    const result = await listShipbluPlaceOptions(scope.sellerId, scope.storeId, { level, parentId }, await getLocale());
    return result.ok ? { success: true, data: result.data } : failed(result);
  });
}

export async function shipWithShipblu(
  storeId: string,
  orderId: string,
  choice: { zoneId: number | null; size: number },
): Promise<ShipbluActionResult<{ trackingNumber: string; pickup: boolean }>> {
  return run(storeId, "write", async (scope) => {
    const result = await shipOrderWithShipblu(scope.sellerId, scope.storeId, String(orderId), {
      zoneId: typeof choice?.zoneId === "number" ? choice.zoneId : null,
      size: isShipbluPackageSize(choice?.size) ? choice.size : null,
    });
    return result.ok ? { success: true, data: { trackingNumber: result.trackingNumber, pickup: result.pickup } } : failed(result);
  });
}

export async function requestPickupWithShipblu(storeId: string, orderId: string): Promise<ShipbluActionResult<null>> {
  return run(storeId, "write", async (scope) => {
    const result = await requestShipbluCollection(scope.sellerId, scope.storeId, String(orderId));
    return result.ok ? { success: true, data: null } : failed(result);
  });
}

export async function cancelShipmentWithShipblu(storeId: string, orderId: string): Promise<ShipbluActionResult<null>> {
  return run(storeId, "write", async (scope) => {
    const result = await cancelShipbluShipment(scope.sellerId, scope.storeId, String(orderId));
    return result.ok ? { success: true, data: null } : failed(result);
  });
}

export async function loadShipbluTimeline(storeId: string, orderId: string): Promise<ShipbluActionResult<ShipbluTimelineEvent[]>> {
  return run(storeId, "read", async (scope) => {
    const events = await listShipbluTimeline(scope.sellerId, scope.storeId, String(orderId));
    return events ? { success: true, data: events } : { success: false, error: "not_found" };
  });
}
