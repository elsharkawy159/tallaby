import { and, asc, db, desc, eq, mediaBuyerReports, mediaBuyers, sellers, sql, users } from "@workspace/db";
import {
  mediaBuyerRejectReasonSchema,
  type MediaBuyerChargeModel,
  type MediaBuyerLinks,
  type MediaBuyerPlatform,
  type MediaBuyerReportStatus,
  type MediaBuyerStatus,
} from "../media-buyers/media-buyers.lib";
import { AdminActorError, assertAdminActor, type Queryable } from "./guard.server";

/**
 * Admin › Media buyers (ROADMAP.md F-151, 0215). Approve, reject (with a
 * reason), pause; list and resolve seller reports. Every write re-checks the
 * admin actor inside its transaction; `reviewed_by` records who decided.
 */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type AdminMediaBuyerRow = {
  userId: string;
  displayName: string;
  photoPath: string | null;
  yearsExperience: number;
  about: string;
  chargeModel: MediaBuyerChargeModel;
  email: string;
  phone: string;
  links: MediaBuyerLinks;
  platforms: MediaBuyerPlatform[];
  status: MediaBuyerStatus;
  rejectReason: string | null;
  pausedBy: "buyer" | "admin" | null;
  approvedAt: string | null;
  reviewedByEmail: string | null;
  openReports: number;
  createdAt: string;
  updatedAt: string;
};

/** Pending profiles, the longest wait first (one sent again waits from then); any other list newest first. */
export async function listMediaBuyersAdmin(status?: MediaBuyerStatus, q: Queryable = db): Promise<AdminMediaBuyerRow[]> {
  const rows = await q
    .select({
      userId: mediaBuyers.userId,
      displayName: mediaBuyers.displayName,
      photoPath: mediaBuyers.photoPath,
      yearsExperience: mediaBuyers.yearsExperience,
      about: mediaBuyers.about,
      chargeModel: mediaBuyers.chargeModel,
      email: mediaBuyers.email,
      phone: mediaBuyers.phone,
      links: mediaBuyers.links,
      platforms: mediaBuyers.platforms,
      status: mediaBuyers.status,
      rejectReason: mediaBuyers.rejectReason,
      pausedBy: mediaBuyers.pausedBy,
      approvedAt: mediaBuyers.approvedAt,
      reviewedByEmail: users.email,
      openReports: sql<number>`(select count(*)::int from ${mediaBuyerReports} r where r.buyer_user_id = ${mediaBuyers.userId} and r.status = 'open')`,
      createdAt: mediaBuyers.createdAt,
      updatedAt: mediaBuyers.updatedAt,
    })
    .from(mediaBuyers)
    .leftJoin(users, eq(users.id, mediaBuyers.reviewedBy))
    .where(status ? eq(mediaBuyers.status, status) : undefined)
    .orderBy(status === "pending" ? asc(mediaBuyers.updatedAt) : desc(mediaBuyers.updatedAt))
    .limit(200);
  return rows.map((row) => ({
    ...row,
    chargeModel: row.chargeModel as MediaBuyerChargeModel,
    links: (row.links ?? {}) as MediaBuyerLinks,
    platforms: row.platforms as MediaBuyerPlatform[],
    status: row.status as MediaBuyerStatus,
    pausedBy: row.pausedBy === "buyer" || row.pausedBy === "admin" ? row.pausedBy : null,
    openReports: Number(row.openReports),
  }));
}

export type SetMediaBuyerStatusError = "not_admin" | "invalid_input" | "reason_required" | "not_found";
export type SetMediaBuyerStatusResult =
  | { success: true; status: MediaBuyerStatus; changed: boolean; email: string; displayName: string }
  | { success: false; error: SetMediaBuyerStatusError };

class StatusError extends Error {
  constructor(readonly code: "not_found") {
    super(code);
  }
}

/**
 * Approve, reject (reason required) or pause a profile. `changed` is false
 * when it already had that status (so the caller sends no second email). The
 * result carries the buyer's email and name for the caller's notification.
 */
export async function setMediaBuyerStatus(
  adminUserId: string,
  userId: string,
  status: "approved" | "rejected" | "paused",
  reason?: string | null,
  q: Queryable = db,
): Promise<SetMediaBuyerStatusResult> {
  if (!UUID_RE.test(userId) || !["approved", "rejected", "paused"].includes(status)) {
    return { success: false, error: "invalid_input" };
  }
  let rejectReason: string | null = null;
  if (status === "rejected") {
    const parsed = mediaBuyerRejectReasonSchema.safeParse(reason ?? "");
    if (!parsed.success) return { success: false, error: "reason_required" };
    rejectReason = parsed.data;
  }

  try {
    return await q.transaction(async (tx) => {
      await assertAdminActor(tx, adminUserId);
      const [row] = await tx
        .select({ status: mediaBuyers.status, email: mediaBuyers.email, displayName: mediaBuyers.displayName })
        .from(mediaBuyers)
        .where(eq(mediaBuyers.userId, userId))
        .for("update");
      if (!row) throw new StatusError("not_found");
      const now = new Date().toISOString();
      const changed = row.status !== status;
      if (changed || status === "rejected") {
        await tx
          .update(mediaBuyers)
          .set({
            status,
            rejectReason,
            pausedBy: status === "paused" ? "admin" : null,
            reviewedBy: adminUserId,
            updatedAt: now,
            ...(status === "approved" ? { approvedAt: now } : {}),
          })
          .where(eq(mediaBuyers.userId, userId));
      }
      return { success: true, status, changed, email: row.email, displayName: row.displayName } as const;
    });
  } catch (error) {
    if (error instanceof AdminActorError) return { success: false, error: "not_admin" };
    if (error instanceof StatusError) return { success: false, error: error.code };
    throw error;
  }
}

export type AdminMediaBuyerReportRow = {
  id: string;
  status: MediaBuyerReportStatus;
  reason: string;
  createdAt: string;
  resolvedAt: string | null;
  sellerId: string;
  sellerName: string | null;
  buyerUserId: string;
  buyerName: string;
  buyerStatus: MediaBuyerStatus;
};

/** Open seller reports (the default), oldest first; any other list newest first. */
export async function listMediaBuyerReports(
  status: MediaBuyerReportStatus | "all" = "open",
  q: Queryable = db,
): Promise<AdminMediaBuyerReportRow[]> {
  const rows = await q
    .select({
      id: mediaBuyerReports.id,
      status: mediaBuyerReports.status,
      reason: mediaBuyerReports.reason,
      createdAt: mediaBuyerReports.createdAt,
      resolvedAt: mediaBuyerReports.resolvedAt,
      sellerId: mediaBuyerReports.sellerId,
      sellerName: sql<string | null>`coalesce(nullif(${sellers.displayName}, ''), ${sellers.businessName})`,
      buyerUserId: mediaBuyerReports.buyerUserId,
      buyerName: mediaBuyers.displayName,
      buyerStatus: mediaBuyers.status,
    })
    .from(mediaBuyerReports)
    .innerJoin(mediaBuyers, eq(mediaBuyers.userId, mediaBuyerReports.buyerUserId))
    .innerJoin(sellers, eq(sellers.id, mediaBuyerReports.sellerId))
    .where(status === "all" ? undefined : eq(mediaBuyerReports.status, status))
    .orderBy(status === "open" ? asc(mediaBuyerReports.createdAt) : desc(mediaBuyerReports.createdAt))
    .limit(200);
  return rows.map((row) => ({
    ...row,
    status: row.status as MediaBuyerReportStatus,
    buyerStatus: row.buyerStatus as MediaBuyerStatus,
  }));
}

export type ResolveMediaBuyerReportResult = { success: true; changed: boolean } | { success: false; error: "not_admin" | "invalid_input" | "not_found" };

/** Marks a report resolved. Resolving twice is a no-op (`changed: false`). */
export async function resolveMediaBuyerReport(adminUserId: string, reportId: string, q: Queryable = db): Promise<ResolveMediaBuyerReportResult> {
  if (!UUID_RE.test(reportId)) return { success: false, error: "invalid_input" };
  try {
    return await q.transaction(async (tx) => {
      await assertAdminActor(tx, adminUserId);
      const [row] = await tx.select({ status: mediaBuyerReports.status }).from(mediaBuyerReports).where(eq(mediaBuyerReports.id, reportId)).for("update");
      if (!row) return { success: false, error: "not_found" } as const;
      if (row.status === "resolved") return { success: true, changed: false } as const;
      await tx
        .update(mediaBuyerReports)
        .set({ status: "resolved", resolvedBy: adminUserId, resolvedAt: new Date().toISOString() })
        .where(and(eq(mediaBuyerReports.id, reportId), eq(mediaBuyerReports.status, "open")));
      return { success: true, changed: true } as const;
    });
  } catch (error) {
    if (error instanceof AdminActorError) return { success: false, error: "not_admin" };
    throw error;
  }
}
