"use server";

import { logServerError } from "@workspace/db/log";
import type { ApiKeySummary } from "@workspace/lib/agents/api-keys";
import { createApiKey, revokeApiKey } from "@workspace/lib/agents/server";
import { createWebhookSchema, type WebhookDelivery, type WebhookSummary } from "@workspace/lib/webhooks";
import {
  createWebhook,
  deleteWebhook,
  listWebhookDeliveries,
  resendWebhookDelivery,
  setWebhookEnabled,
  testWebhook,
  type WebhookErrorCode,
  type WebhookResult,
} from "@workspace/lib/webhooks/server";
import { isAccessError, requireStore, type RequireSellerOptions } from "@/lib/auth/require-seller.server";
import { revalidateDashboardPath } from "@/lib/i18n/revalidate-dashboard-path.server";
import { createRateLimiter } from "@/lib/rate-limit.lib";
import { appsSaveLimiter } from "../../apps-action.lib";
import { createKeyInputSchema, idSchema, type DeliveryRow, type DeveloperApiError, type DeveloperApiResult } from "./developer-api.dto";
import { keyExpiresAt } from "./developer-api.lib";

/**
 * Store › Apps › API and webhooks (ROADMAP.md F-17d). The store comes from
 * `requireStore` (rule 5) and the lib filters every query by seller and store
 * again. A key or signing secret is in the answer of its own create call and
 * nowhere else: never logged, cached or listed. Stopping a key or a webhook
 * works on an archived store too, because its keys still do.
 */

/** Reading deliveries, and stopping things: kept apart so a busy seller can always stop a key. */
const lightLimiter = createRateLimiter({ limit: 60, windowMs: 60_000 });

const WEBHOOK_ERRORS: Record<WebhookErrorCode, DeveloperApiError> = {
  not_available: "notAvailable",
  not_found: "notFound",
  invalid_input: "invalidInput",
  invalid_url: "invalidUrl",
  limit_reached: "limitReached",
  rate_limited: "testLimit",
  webhook_off: "webhookOff",
  in_progress: "inProgress",
  plan_required: "planRequired",
};

const KEY_ERRORS = { invalid_input: "invalidInput", store_not_found: "notFound", limit_reached: "limitReached", plan_required: "planRequired" } as const;

const fail = (error: DeveloperApiError) => ({ success: false as const, error });

function fromWebhook<T>(result: WebhookResult<T>): DeveloperApiResult<T> {
  if (result.success) return result;
  return { ...fail(WEBHOOK_ERRORS[result.error]), ...(result.problem && { problem: result.problem }) };
}

const withoutBody = ({ responseBody: _body, ...row }: WebhookDelivery): DeliveryRow => row;

/** The shared frame: the store check, the rate limit, then errors as plain keys. */
async function inStore<T>(
  what: string,
  storeId: string,
  { light = false, ...access }: RequireSellerOptions & { light?: boolean },
  run: (owner: { sellerId: string; userId: string; storeId: string }) => Promise<DeveloperApiResult<T>>,
): Promise<DeveloperApiResult<T>> {
  try {
    const { seller, store } = await requireStore(String(storeId), access);
    const allowed = light ? lightLimiter.check(seller.sellerId) : appsSaveLimiter.check(`apps:${seller.sellerId}`);
    if (!allowed) return fail("rateLimited");
    return await run({ sellerId: seller.sellerId, userId: seller.userId, storeId: store.id });
  } catch (error) {
    if (isAccessError(error)) return fail(error.code === "store_read_only" ? "readOnly" : "notFound");
    logServerError("integration", `developer api: ${what} failed`, { storeId: String(storeId) }, error);
    return fail("generic");
  }
}

const refreshScreen = (storeId: string) => revalidateDashboardPath(`/stores/${storeId}/settings/api-keys`);

/** `token` is shown once. The full Auth check: a revoked session must not make a key. */
export async function createStoreApiKey(storeId: string, input: unknown): Promise<DeveloperApiResult<{ key: ApiKeySummary; token: string }>> {
  return inStore("create key", storeId, { forWrite: true, verifiedSession: true }, async (owner) => {
    const parsed = createKeyInputSchema.safeParse(input);
    if (!parsed.success) return fail("invalidInput");
    const { expiresInDays, ...key } = parsed.data;
    const result = await createApiKey(owner, { ...key, expiresAt: keyExpiresAt(expiresInDays, new Date()) });
    if (!result.success) return fail(KEY_ERRORS[result.error]);
    refreshScreen(owner.storeId);
    return result;
  });
}

/** `webhooksOff`: the webhooks this key had made, which are off now too. */
export async function revokeStoreApiKey(storeId: string, keyId: string): Promise<DeveloperApiResult<{ webhooksOff: number }>> {
  return inStore("revoke key", storeId, { light: true }, async (owner) => {
    const id = idSchema.safeParse(keyId);
    const result = id.success ? await revokeApiKey(owner, id.data) : null;
    if (!result?.success) return fail("notFound");
    refreshScreen(owner.storeId);
    return { success: true, data: { webhooksOff: result.webhooksOff } };
  });
}

/** `secret` is shown once. */
export async function createStoreWebhook(storeId: string, input: unknown): Promise<DeveloperApiResult<{ webhook: WebhookSummary; secret: string }>> {
  return inStore("create webhook", storeId, { forWrite: true, verifiedSession: true }, async (owner) => {
    const parsed = createWebhookSchema.safeParse(input);
    if (!parsed.success) return fail("invalidInput");
    const result = fromWebhook(await createWebhook(owner, parsed.data));
    if (result.success) refreshScreen(owner.storeId);
    return result;
  });
}

export async function deleteStoreWebhook(storeId: string, webhookId: string): Promise<DeveloperApiResult<null>> {
  return inStore("delete webhook", storeId, { light: true }, async (owner) => {
    const id = idSchema.safeParse(webhookId);
    if (!id.success) return fail("notFound");
    const result = fromWebhook(await deleteWebhook(owner, id.data));
    if (!result.success) return result;
    refreshScreen(owner.storeId);
    return { success: true, data: null };
  });
}

/** Turning on needs a store that can be changed; turning off doesn't. */
export async function setStoreWebhookEnabled(storeId: string, webhookId: string, enabled: boolean): Promise<DeveloperApiResult<WebhookSummary>> {
  const on = enabled === true;
  return inStore("switch webhook", storeId, on ? { forWrite: true } : { light: true }, async (owner) => {
    const id = idSchema.safeParse(webhookId);
    if (!id.success || typeof enabled !== "boolean") return fail("invalidInput");
    const result = fromWebhook(await setWebhookEnabled(owner, id.data, on));
    if (result.success) refreshScreen(owner.storeId);
    return result;
  });
}

/** Sends a test event now and waits for the answer (up to 10 s). */
export async function testStoreWebhook(storeId: string, webhookId: string): Promise<DeveloperApiResult<DeliveryRow>> {
  return inStore("test webhook", storeId, { forWrite: true }, async (owner) => {
    const id = idSchema.safeParse(webhookId);
    if (!id.success) return fail("notFound");
    const result = fromWebhook(await testWebhook(owner, id.data));
    return result.success ? { success: true, data: withoutBody(result.data) } : result;
  });
}

export async function loadStoreWebhookDeliveries(storeId: string, webhookId: string): Promise<DeveloperApiResult<DeliveryRow[]>> {
  return inStore("load deliveries", storeId, { light: true }, async (owner) => {
    const id = idSchema.safeParse(webhookId);
    if (!id.success) return fail("notFound");
    const result = fromWebhook(await listWebhookDeliveries(owner, id.data, { limit: 20 }));
    return result.success ? { success: true, data: result.data.map(withoutBody) } : result;
  });
}

export async function resendStoreWebhookDelivery(storeId: string, webhookId: string, deliveryId: string): Promise<DeveloperApiResult<DeliveryRow>> {
  return inStore("resend delivery", storeId, { forWrite: true }, async (owner) => {
    const webhook = idSchema.safeParse(webhookId);
    const delivery = idSchema.safeParse(deliveryId);
    if (!webhook.success || !delivery.success) return fail("notFound");
    const result = fromWebhook(await resendWebhookDelivery(owner, webhook.data, delivery.data));
    return result.success ? { success: true, data: withoutBody(result.data) } : result;
  });
}
