"use server";

import { getLocale } from "next-intl/server";
import { effectivePlanId } from "@workspace/lib/billing";
import { sendStoreStaffAddedEmail } from "@workspace/lib/orders";
import type { StoreStaffMember } from "@workspace/lib/staff";
import { addStoreStaff, removeStoreStaff, updateStoreStaffAccess } from "@workspace/lib/staff/server";
import { isAccessError, loadSeller, requireStore } from "@/lib/auth/require-seller.server";
import { revalidateDashboardPath } from "@/lib/i18n/revalidate-dashboard-path.server";
import { createRateLimiter } from "@/lib/rate-limit.lib";
import { isStaffTableMissing, pgCode } from "@/lib/staff/staff-access.lib";
import {
  addStaffInputSchema,
  changeStaffAccessInputSchema,
  removeStaffInputSchema,
  type StaffActionError,
  type StaffActionResult,
  staffErrorKey,
  type StaffMemberView,
} from "./staff.dto";

/**
 * Store settings › Team members (ROADMAP.md F-09c, F-196,
 * docs/superpowers/specs/2026-10-30-staff-accounts-design.md §0). OWNER ONLY:
 * every action runs `requireStore(storeId, …)`, which accepts only the
 * session seller's own (not deleted) store, so a staff member (of this store
 * or any other) gets "not found", like a stranger. Adding needs an active
 * store (`forWrite`); changing access and removing also work in an archived
 * or suspended store, so the owner can always take access away (staff can't
 * open such a store anyway: checkStaffStoreAccess). The owner account and the actor
 * come from the session, never from the client; the service re-checks the
 * store and every row in SQL and writes the audit row.
 */

const limiter = createRateLimiter({ limit: 30, windowMs: 10 * 60_000 });

function fail(error: StaffActionError): { success: false; error: StaffActionError } {
  return { success: false, error };
}

function failure(error: unknown, what: string): { success: false; error: StaffActionError } {
  if (isAccessError(error)) return fail(error.code === "store_read_only" ? "readOnly" : "notFound");
  if (isStaffTableMissing(error)) return fail("unavailable");
  console.error(`[store-staff] ${what} failed`, pgCode(error));
  return fail("generic");
}

function view(member: StoreStaffMember): StaffMemberView {
  return { id: member.id, email: member.email, name: member.name, role: member.role, switches: member.switches, custom: member.custom, status: member.status };
}

export async function addStaffMemberAction(storeId: string, input: unknown): Promise<StaffActionResult<{ member: StaffMemberView }>> {
  try {
    const { seller, store } = await requireStore(String(storeId), { forWrite: true });
    const parsed = addStaffInputSchema.safeParse(input);
    if (!parsed.success) {
      const roleBad = parsed.error.issues.some((issue) => issue.path[0] === "role" || issue.path[0] === "switches");
      return fail(roleBad ? "invalidRole" : "invalidEmail");
    }
    if (!limiter.check(`store-staff:${seller.sellerId}`)) return fail("rateLimited");

    // The plan that applies now: a lapsed paid plan gets Free's seat limit (sellers.id = the owner's account).
    const account = await loadSeller(seller.sellerId);
    const plan = account ? effectivePlanId(account) : "free";
    const result = await addStoreStaff({
      ownerSellerId: seller.sellerId,
      actorUserId: seller.userId,
      storeId: store.id,
      email: parsed.data.email,
      role: parsed.data.role,
      switches: parsed.data.switches,
      plan,
    });
    if (!result.ok) return fail(staffErrorKey(result.code));

    // Best effort: a failed email never fails the add (the backend sends once per row).
    // None when this email was already added to this store in the last 24 hours (no repeat mail).
    if (result.notify) {
      try {
        await sendStoreStaffAddedEmail({ staffId: result.member.id, locale: await getLocale() });
      } catch (error) {
        console.error("[store-staff] member email failed", error instanceof Error ? error.name : "error");
      }
    }
    revalidateDashboardPath(`/stores/${store.id}/settings/staff`);
    return { success: true, member: view(result.member) };
  } catch (error) {
    return failure(error, "add");
  }
}

export async function changeStaffAccessAction(storeId: string, input: unknown): Promise<StaffActionResult<{ changed: boolean }>> {
  try {
    // No forWrite: the owner may change access in an archived or suspended store too.
    const { seller, store } = await requireStore(String(storeId));
    const parsed = changeStaffAccessInputSchema.safeParse(input);
    if (!parsed.success) return fail("invalidRole");
    if (!limiter.check(`store-staff:${seller.sellerId}`)) return fail("rateLimited");
    const result = await updateStoreStaffAccess({
      ownerSellerId: seller.sellerId,
      actorUserId: seller.userId,
      storeId: store.id,
      staffId: parsed.data.staffId,
      role: parsed.data.role,
      switches: parsed.data.switches,
    });
    if (!result.ok) return fail(staffErrorKey(result.code));
    revalidateDashboardPath(`/stores/${store.id}/settings/staff`);
    return { success: true, changed: result.changed };
  } catch (error) {
    return failure(error, "change access");
  }
}

export async function removeStaffMemberAction(storeId: string, input: unknown): Promise<StaffActionResult> {
  try {
    // No forWrite: the owner can always remove a member, even from an archived or suspended store.
    const { seller, store } = await requireStore(String(storeId));
    const parsed = removeStaffInputSchema.safeParse(input);
    if (!parsed.success) return fail("notFound");
    if (!limiter.check(`store-staff:${seller.sellerId}`)) return fail("rateLimited");
    const result = await removeStoreStaff({
      ownerSellerId: seller.sellerId,
      actorUserId: seller.userId,
      storeId: store.id,
      staffId: parsed.data.staffId,
    });
    if (!result.ok) return fail(staffErrorKey(result.code));
    revalidateDashboardPath(`/stores/${store.id}/settings/staff`);
    return { success: true };
  } catch (error) {
    return failure(error, "remove");
  }
}
