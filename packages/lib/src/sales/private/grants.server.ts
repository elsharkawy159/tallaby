/**
 * Giving and removing access to the sales team and its pay (ROADMAP.md F-202d, 0247).
 * Only an admin with `sales.compensation` may, and nobody gives it to themselves: the
 * first one is given in SQL at go-live.
 */
import { adminGrants, and, db, eq, users } from "@workspace/db";
import { z } from "zod";
import { isAdminWriteRole } from "../../admin/admin.lib";
import { writeAdminAudit } from "../../admin/guard.server";
import { hasGrant, parseInput, SALES_PERMISSIONS, salesChange, SalesError, type Queryable, type Result, type SalesPermission } from "../access.server";

const grantSchema = z.object({ userId: z.uuid(), permission: z.enum(SALES_PERMISSIONS) });

const audit = (q: Queryable, actorId: string, userId: string, action: "sales_access_granted" | "sales_access_revoked", permission: SalesPermission) =>
  writeAdminAudit(q, {
    actorId,
    sellerId: null,
    targetType: "admin_user",
    targetId: userId,
    action,
    before: {},
    after: { permission },
    reason: action === "sales_access_granted" ? "Sales access given" : "Sales access removed",
  });

export async function grantAccess(actorId: string, userId: string, permission: SalesPermission, q: Queryable = db): Promise<Result> {
  return salesChange(q, actorId, "sales.compensation", async (tx) => {
    parseInput(grantSchema, { userId, permission });
    if (userId === actorId) throw new SalesError("own_account");
    const [person] = await tx
      .select({ role: users.role, isVerified: users.isVerified, isSuspended: users.isSuspended })
      .from(users)
      .where(eq(users.id, userId));
    if (!person || !isAdminWriteRole(person.role) || !person.isVerified || person.isSuspended) throw new SalesError("not_admin");
    const given = await tx.insert(adminGrants).values({ userId, permission, grantedBy: actorId }).onConflictDoNothing().returning({ userId: adminGrants.userId });
    if (given.length > 0) await audit(tx, actorId, userId, "sales_access_granted", permission);
    return {};
  });
}

/** Also one's own, unless nobody would be left to give it back (`last_holder`). */
export async function revokeAccess(actorId: string, userId: string, permission: SalesPermission, q: Queryable = db): Promise<Result> {
  return salesChange(q, actorId, "sales.compensation", async (tx) => {
    parseInput(grantSchema, { userId, permission });
    if (permission === "sales.compensation") {
      // Locked, so two holders who remove each other can't both succeed.
      const holders = await tx
        .select({ userId: adminGrants.userId })
        .from(adminGrants)
        .where(eq(adminGrants.permission, permission))
        .orderBy(adminGrants.userId)
        .for("update");
      let left = 0;
      for (const holder of holders) if (holder.userId !== userId && (await hasGrant(tx, holder.userId, permission))) left += 1;
      if (left === 0) throw new SalesError("last_holder");
    }
    const removed = await tx
      .delete(adminGrants)
      .where(and(eq(adminGrants.userId, userId), eq(adminGrants.permission, permission)))
      .returning({ userId: adminGrants.userId });
    if (removed.length > 0) await audit(tx, actorId, userId, "sales_access_revoked", permission);
    return {};
  });
}
