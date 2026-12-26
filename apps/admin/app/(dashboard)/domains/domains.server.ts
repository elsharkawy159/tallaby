"use server";

import { revalidatePath } from "next/cache";
import { applyInvalidation, invalidateCustomDomain } from "@workspace/cache";
import { logServerError } from "@workspace/db/log";
import { applyDomainAdminAction, assignDomainForAdmin } from "@workspace/lib/admin/server";
import { CustomDomainProviderError } from "@workspace/lib/storefront/custom-domain-provider";
import { makeDomainOrderDue } from "@workspace/lib/domains/admin/server";
import { advanceDomainOrder } from "@workspace/lib/domains/server";
import { adminActorId, saasError, type AdminActionResult } from "../_lib/saas-admin.server";

function providerError(error: CustomDomainProviderError): AdminActionResult {
  if (error.provider === "cloudflare") {
    return {
      success: false,
      error:
        error.code === "config"
          ? "Cloudflare is not configured for the admin app (CLOUDFLARE_SAAS_API_TOKEN, CLOUDFLARE_ZONE_ID)."
          : error.code === "taken"
            ? "That domain is already a custom hostname on another Cloudflare account. Its owner must remove it there first."
            : `Cloudflare refused the request (${error.code}).`,
    };
  }
  if (error.provider === null) {
    return { success: false, error: `Custom domain provider is misconfigured: ${error.message}` };
  }
  return {
    success: false,
    error:
      error.code === "config"
        ? "Vercel is not configured for the admin app (STOREFRONT_VERCEL_* env vars)."
        : error.code === "taken"
          ? "That domain is used by another Vercel account. Its owner must remove it there first."
          : `Vercel refused the request (${error.code}).`,
  };
}

/** Re-check a custom domain with its provider, or remove it with a logged reason (docs/admin-saas.md §3.7). */
export async function domainAdminAction(input: unknown): Promise<AdminActionResult> {
  const actorId = await adminActorId("canManageUsers");
  if (!actorId) return saasError("not_admin");
  try {
    const result = await applyDomainAdminAction(actorId, input);
    if (!result.success) return saasError(result.error);
    const { domain, subdomain, status, statusChanged } = result.data;
    if (statusChanged && subdomain) {
      await applyInvalidation(invalidateCustomDomain(subdomain, domain), { from: "admin", mode: "action" });
    }
    revalidatePath("/domains");
    if ((input as { action?: string }).action === "remove_domain") {
      return { success: true, message: `${domain} removed and logged` };
    }
    return { success: true, message: `${domain}: ${status ?? "checked"}` };
  } catch (error) {
    if (error instanceof CustomDomainProviderError) return providerError(error);
    logServerError("admin", "domain action failed", {}, error);
    return saasError("generic");
  }
}

/** Connect a custom domain to a store from its admin page, with a logged reason. */
export async function assignDomainAction(input: unknown): Promise<AdminActionResult> {
  const actorId = await adminActorId("canManageUsers");
  if (!actorId) return saasError("not_admin");
  try {
    const result = await assignDomainForAdmin(actorId, input);
    if (!result.success) return saasError(result.error);
    const { domain, subdomain, status } = result.data;
    await applyInvalidation(invalidateCustomDomain(subdomain, domain), { from: "admin", mode: "action" });
    revalidatePath("/domains");
    revalidatePath("/stores", "layout");
    return { success: true, message: `${domain} assigned (${status}) and logged` };
  } catch (error) {
    if (error instanceof CustomDomainProviderError) return providerError(error);
    logServerError("admin", "domain assign failed", {}, error);
    return saasError("generic");
  }
}

/**
 * Bought domains (F-133h): make an open name.com order due now and move it a
 * step. The order's own claims keep this from clashing with the cron. Logs nothing
 * sensitive; no money moves here (refunds happen only on name.com's clear refusal).
 */
export async function domainOrderRetryAction(input: unknown): Promise<AdminActionResult> {
  const actorId = await adminActorId("canManageUsers");
  if (!actorId) return saasError("not_admin");
  const orderId = String((input as { orderId?: unknown })?.orderId ?? "");
  try {
    const due = await makeDomainOrderDue(orderId);
    if (!due) return { success: false, error: "This order is not open." };
    const status = await advanceDomainOrder(due.id);
    revalidatePath("/domains");
    return { success: true, message: `${due.domain}: ${status ?? "checked"}` };
  } catch (error) {
    logServerError("admin", "domain order retry failed", { orderId }, error);
    return saasError("generic");
  }
}
