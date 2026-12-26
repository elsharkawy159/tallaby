"use server";

import { revalidatePath } from "next/cache";
import { applyInvalidation, invalidateFulfillmentPlans } from "@workspace/cache";
import {
  and,
  db,
  eq,
  fulfillmentPlans,
  sellerFulfillmentAgreements,
  sellerFulfillmentProfiles,
  sellerFulfillmentServices,
} from "@workspace/db";
import { ADMIN_DEFAULT_REASON, changedFields } from "@workspace/lib/admin";
import { writeAdminAudit } from "@workspace/lib/admin/server";
import { getCurrentAdminUser, validateAdminAccess } from "@/lib/auth/admin-auth";
import type { FulfillmentServiceStatus, FulfillmentServiceType } from "@workspace/lib/fulfillment";
import {
  FulfillmentError,
  activateSellerService,
  createFulfillmentPlan,
  getSellerFulfillmentOverview,
  listFulfillmentPlans,
  listOpenFulfillmentRequests,
  setFulfillmentPlanActive,
  setSellerServiceStatus,
  updateFulfillmentPlan,
  updateSellerFulfillmentReview,
  uniqueViolationConstraint,
  upsertSellerFulfillmentAgreement,
} from "@workspace/lib/fulfillment/server";
import {
  activateServiceSchema,
  agreementSchema,
  planFormSchema,
  reviewSchema,
  serviceStatusSchema,
  type PlanFormData,
} from "./fulfillment.dto";

type Result<T = undefined> =
  | { success: true; data?: T; message?: string }
  | { success: false; error: string };

function failure(error: unknown, fallback: string): { success: false; error: string } {
  if (error instanceof Error && error.message.startsWith("Insufficient permissions")) {
    return { success: false, error: "You don't have permission to change fulfillment." };
  }
  if (error instanceof FulfillmentError) return { success: false, error: error.message };
  if (uniqueViolationConstraint(error)?.includes("code")) {
    return { success: false, error: "A plan with this code already exists" };
  }
  console.error(`[admin/fulfillment] ${fallback}`, error);
  return { success: false, error: fallback };
}

function revalidateSeller(sellerId: string) {
  revalidatePath("/fulfillment");
  revalidatePath(`/fulfillment/${sellerId}`);
  revalidatePath(`/sellers/${sellerId}`);
}

// ---------------------------------------------------------------------------
// Catalog
// ---------------------------------------------------------------------------

export async function getFulfillmentPlans() {
  await getCurrentAdminUser();
  return listFulfillmentPlans();
}

function toPlanValues(data: PlanFormData) {
  const hasPricing =
    data.pricingAmount !== null || data.pricingNoteEn !== null || data.pricingNoteAr !== null;
  return {
    nameEn: data.nameEn,
    nameAr: data.nameAr,
    descriptionEn: data.descriptionEn,
    descriptionAr: data.descriptionAr,
    features: data.features,
    limits: data.limits,
    pricing: hasPricing
      ? {
          model: data.pricingModel ?? undefined,
          amount: data.pricingAmount,
          unit: data.pricingUnit,
          noteEn: data.pricingNoteEn,
          noteAr: data.pricingNoteAr,
        }
      : null,
    shippingSpeed: data.serviceType === "delivery" ? data.shippingSpeed : null,
    availability: data.availabilityGovernorates.length
      ? { governorates: data.availabilityGovernorates }
      : null,
    isActive: data.isActive,
    sortOrder: data.sortOrder,
  };
}

const PLAN_FIELDS = [
  "code", "serviceType", "nameEn", "nameAr", "descriptionEn", "descriptionAr", "features", "limits",
  "pricing", "shippingSpeed", "availability", "isActive", "sortOrder",
] as const;

/** Runs a plan change and writes its audit row in the same transaction. Plans belong to Tallaby, not a seller. */
async function withPlanAudit(adminId: string, planId: string | null, change: (tx: typeof db) => Promise<{ id: string }>) {
  await db.transaction(async (tx) => {
    const read = async (id: string) => (await tx.select().from(fulfillmentPlans).where(eq(fulfillmentPlans.id, id)).for("update"))[0];
    const before = planId ? await read(planId) : undefined;
    const { id } = await change(tx as unknown as typeof db);
    const after = await read(id);
    if (!after) return;
    const changed = before
      ? changedFields(before, after, PLAN_FIELDS)
      : { before: {}, after: { code: after.code, serviceType: after.serviceType, nameEn: after.nameEn, pricing: after.pricing, isActive: after.isActive } };
    if (!changed) return;
    await writeAdminAudit(tx, {
      actorId: adminId,
      sellerId: null,
      targetType: "fulfillment_plan",
      targetId: id,
      action: before ? "update_fulfillment_plan" : "create_fulfillment_plan",
      ...changed,
      reason: ADMIN_DEFAULT_REASON,
    });
  });
}

export async function savePlan(input: unknown, planId?: string): Promise<Result> {
  try {
    const admin = await validateAdminAccess("canManageUsers");
    const parsed = planFormSchema.safeParse(input);
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid plan" };
    }
    const { code, serviceType } = parsed.data;
    const values = toPlanValues(parsed.data);
    await withPlanAudit(admin.id, planId ?? null, (tx) =>
      planId ? updateFulfillmentPlan(planId, values, tx) : createFulfillmentPlan({ code, serviceType, ...values }, tx),
    );
    await applyInvalidation(invalidateFulfillmentPlans(), { from: "admin", mode: "action" });
    revalidatePath("/fulfillment/plans");
    return { success: true, message: planId ? "Plan updated" : "Plan created" };
  } catch (error) {
    return failure(error, "Failed to save plan");
  }
}

export async function togglePlanActive(planId: string, isActive: boolean): Promise<Result> {
  try {
    const admin = await validateAdminAccess("canManageUsers");
    await withPlanAudit(admin.id, planId, (tx) => setFulfillmentPlanActive(planId, isActive, tx));
    await applyInvalidation(invalidateFulfillmentPlans(), { from: "admin", mode: "action" });
    revalidatePath("/fulfillment/plans");
    return { success: true, message: isActive ? "Plan activated" : "Plan deactivated" };
  } catch (error) {
    return failure(error, "Failed to update plan");
  }
}

// ---------------------------------------------------------------------------
// Requests queue
// ---------------------------------------------------------------------------

export async function getFulfillmentRequests(filters: {
  status?: FulfillmentServiceStatus;
  serviceType?: FulfillmentServiceType;
}) {
  await getCurrentAdminUser();
  const [rows, plans] = await Promise.all([
    listOpenFulfillmentRequests(filters),
    listFulfillmentPlans(),
  ]);
  return { rows, plans };
}

// ---------------------------------------------------------------------------
// Per seller
// ---------------------------------------------------------------------------

/** Null when the id is malformed or the query fails, so the seller page still renders. */
export async function getSellerFulfillment(sellerId: string) {
  await getCurrentAdminUser();
  if (!/^[0-9a-f-]{36}$/i.test(sellerId)) return null;
  try {
    return await getSellerFulfillmentOverview(sellerId, { includeAgreements: true });
  } catch (error) {
    console.error("[admin/fulfillment] failed to load seller fulfillment", error);
    return null;
  }
}

const AGREEMENT_FIELDS = ["serviceType", "planId", "rates", "effectiveFrom", "effectiveTo", "status"];
const SERVICE_FIELDS = ["status", "activeProvider", "activePlanId"] as const;

/** Runs a change of one seller's service and writes its audit row in the same transaction. */
async function withServiceAudit(
  adminId: string,
  action: "activate_fulfillment_service" | "set_fulfillment_service_status",
  { sellerId, serviceType }: { sellerId: string; serviceType: FulfillmentServiceType },
  change: (tx: typeof db) => Promise<void>,
) {
  await db.transaction(async (tx) => {
    const read = async () => {
      const [row] = await tx
        .select({
          id: sellerFulfillmentServices.id,
          status: sellerFulfillmentServices.status,
          activeProvider: sellerFulfillmentServices.activeProvider,
          activePlanId: sellerFulfillmentServices.activePlanId,
          notes: sellerFulfillmentServices.notes,
        })
        .from(sellerFulfillmentServices)
        .where(and(eq(sellerFulfillmentServices.sellerId, sellerId), eq(sellerFulfillmentServices.serviceType, serviceType)))
        .for("update");
      return row;
    };
    const before = await read();
    // The library functions take a database; inside this transaction theirs is a savepoint.
    await change(tx as unknown as typeof db);
    const after = await read();
    if (!before || !after) return;
    const changed = changedFields(before, after, SERVICE_FIELDS);
    const notesChanged = (before.notes ?? "") !== (after.notes ?? "");
    if (!changed && !notesChanged) return;
    await writeAdminAudit(tx, {
      actorId: adminId,
      sellerId,
      targetType: "fulfillment_service",
      targetId: before.id,
      action,
      before: { ...changed?.before },
      // Notes can hold contact details, so only the fact that they changed is kept.
      after: { ...changed?.after, service: serviceType, ...(notesChanged ? { notes: "changed" } : {}) },
      reason: ADMIN_DEFAULT_REASON,
    });
  });
}

export async function activateService(input: unknown): Promise<Result> {
  try {
    const admin = await validateAdminAccess("canManageUsers");
    const parsed = activateServiceSchema.safeParse(input);
    if (!parsed.success) return { success: false, error: "Invalid request" };
    await withServiceAudit(admin.id, "activate_fulfillment_service", parsed.data, (tx) =>
      activateSellerService({ ...parsed.data, adminId: admin.id }, tx),
    );
    revalidateSeller(parsed.data.sellerId);
    return { success: true, message: "Service activated" };
  } catch (error) {
    return failure(error, "Failed to activate service");
  }
}

export async function updateServiceStatus(input: unknown): Promise<Result> {
  try {
    const admin = await validateAdminAccess("canManageUsers");
    const parsed = serviceStatusSchema.safeParse(input);
    if (!parsed.success) return { success: false, error: "Invalid request" };
    await withServiceAudit(admin.id, "set_fulfillment_service_status", parsed.data, (tx) =>
      setSellerServiceStatus({ ...parsed.data, adminId: admin.id }, tx),
    );
    revalidateSeller(parsed.data.sellerId);
    return { success: true, message: "Status updated" };
  } catch (error) {
    return failure(error, "Failed to update status");
  }
}

export async function updateReview(input: unknown): Promise<Result> {
  try {
    const admin = await validateAdminAccess("canManageUsers");
    const parsed = reviewSchema.safeParse(input);
    if (!parsed.success) return { success: false, error: "Invalid request" };
    const { sellerId } = parsed.data;
    await db.transaction(async (tx) => {
      const read = async () =>
        (
          await tx
            .select({ reviewStatus: sellerFulfillmentProfiles.reviewStatus, adminNotes: sellerFulfillmentProfiles.adminNotes })
            .from(sellerFulfillmentProfiles)
            .where(eq(sellerFulfillmentProfiles.sellerId, sellerId))
            .for("update")
        )[0];
      const before = await read();
      await updateSellerFulfillmentReview({ ...parsed.data, adminId: admin.id }, tx as unknown as typeof db);
      const after = await read();
      if (!before || !after) return;
      const changed = changedFields(before, after, ["reviewStatus"]);
      const notesChanged = (before.adminNotes ?? "") !== (after.adminNotes ?? "");
      if (!changed && !notesChanged) return;
      await writeAdminAudit(tx, {
        actorId: admin.id,
        sellerId,
        targetType: "fulfillment_profile",
        targetId: sellerId,
        action: "set_fulfillment_review",
        before: { ...changed?.before },
        after: { ...changed?.after, ...(notesChanged ? { notes: "changed" } : {}) },
        reason: ADMIN_DEFAULT_REASON,
      });
    });
    revalidateSeller(parsed.data.sellerId);
    return { success: true, message: "Review updated" };
  } catch (error) {
    return failure(error, "Failed to update review");
  }
}

export async function saveAgreement(input: unknown): Promise<Result<{ id: string }>> {
  try {
    const admin = await validateAdminAccess("canManageUsers");
    const parsed = agreementSchema.safeParse(input);
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid agreement" };
    }
    const { id: agreementId, sellerId } = parsed.data;
    const row = await db.transaction(async (tx) => {
      const read = async (id: string) =>
        (
          await tx
            .select()
            .from(sellerFulfillmentAgreements)
            .where(and(eq(sellerFulfillmentAgreements.id, id), eq(sellerFulfillmentAgreements.sellerId, sellerId)))
            .for("update")
        )[0];
      const before = agreementId ? await read(agreementId) : undefined;
      const saved = await upsertSellerFulfillmentAgreement({ ...parsed.data, adminId: admin.id }, tx as unknown as typeof db);
      const after = await read(saved.id);
      const changed = after && changedFields<Record<string, unknown>>(before ?? {}, after, AGREEMENT_FIELDS);
      const notesChanged = (before?.notes ?? "") !== (after?.notes ?? "");
      if (changed || notesChanged) {
        await writeAdminAudit(tx, {
          actorId: admin.id,
          sellerId,
          targetType: "fulfillment_agreement",
          targetId: saved.id,
          action: "save_fulfillment_agreement",
          before: { ...changed?.before },
          after: { ...changed?.after, ...(notesChanged ? { notes: "changed" } : {}) },
          reason: ADMIN_DEFAULT_REASON,
        });
      }
      return saved;
    });
    revalidateSeller(parsed.data.sellerId);
    return { success: true, data: row, message: "Agreement saved" };
  } catch (error) {
    return failure(error, "Failed to save agreement");
  }
}
