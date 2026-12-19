import { randomUUID } from "node:crypto";
import { and, db, desc, eq, gte, mediaBuyerReports, mediaBuyers, sql } from "@workspace/db";
import { getServiceClient } from "@workspace/db/supabase/service";
import {
  buildMediaBuyerPhotoPath,
  isOwnMediaBuyerPhotoPath,
  MEDIA_BUYER_BUCKET,
  MEDIA_BUYERS_PAGE_SIZE,
  mediaBuyerPhotoProblem,
  mediaBuyerProfileInputSchema,
  mediaBuyerReportReasonSchema,
  needsReReview,
  whatsappUrl,
  type MediaBuyerCard,
  type MediaBuyerChargeModel,
  type MediaBuyerFilters,
  type MediaBuyerLinks,
  type MediaBuyerPlatform,
  type MediaBuyerStatus,
  type OwnMediaBuyerProfile,
} from "./media-buyers.lib";

/**
 * Media Buyers directory (ROADMAP.md F-149, 0215). Server-only. Every function
 * takes the caller's id from the SESSION (never from client input). Contact
 * details (email, phone, links) leave this module only for `approved` rows,
 * through `listApprovedMediaBuyers`, and for the owner of the row.
 */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function photoUrl(path: string | null): string | null {
  if (!path) return null;
  return getServiceClient().storage.from(MEDIA_BUYER_BUCKET).getPublicUrl(path).data.publicUrl;
}

type OwnRow = typeof mediaBuyers.$inferSelect;

function toOwnProfile(row: OwnRow): OwnMediaBuyerProfile {
  return {
    userId: row.userId,
    displayName: row.displayName,
    photoPath: row.photoPath,
    photoUrl: photoUrl(row.photoPath),
    yearsExperience: row.yearsExperience,
    about: row.about,
    chargeModel: row.chargeModel as MediaBuyerChargeModel,
    email: row.email,
    phone: row.phone,
    links: (row.links ?? {}) as MediaBuyerLinks,
    platforms: row.platforms as MediaBuyerPlatform[],
    status: row.status as MediaBuyerStatus,
    rejectReason: row.rejectReason,
    pausedBy: row.pausedBy === "buyer" || row.pausedBy === "admin" ? row.pausedBy : null,
    approvedAt: row.approvedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/** The signed-in buyer's own profile, or null when they have none yet. */
export async function getOwnMediaBuyerProfile(userId: string): Promise<OwnMediaBuyerProfile | null> {
  if (!UUID_RE.test(userId)) return null;
  const [row] = await db.select().from(mediaBuyers).where(eq(mediaBuyers.userId, userId)).limit(1);
  return row ? toOwnProfile(row) : null;
}

export type SaveMediaBuyerProfileError = "email_not_confirmed" | "invalid_input" | "invalid_photo";
export type SaveMediaBuyerProfileResult =
  | { success: true; status: MediaBuyerStatus }
  | { success: false; error: SaveMediaBuyerProfileError; issues?: string[] };

/**
 * Creates or updates the caller's profile. First save: `pending`. Later:
 * - text, photo or contact changed: back to `pending` (a buyer-paused or
 *   rejected profile too; only an admin-paused one stays paused),
 * - only years, charge model or platforms changed: the status is kept.
 * `sessionEmailConfirmed` must be true (the caller's Supabase session email is
 * confirmed), and the photo path must be in the caller's own folder.
 * Saved under a per-user advisory lock so a double submit can't race.
 */
export async function saveOwnMediaBuyerProfile(
  userId: string,
  sessionEmailConfirmed: boolean,
  input: unknown,
): Promise<SaveMediaBuyerProfileResult> {
  if (!UUID_RE.test(userId)) return { success: false, error: "invalid_input" };
  if (sessionEmailConfirmed !== true) return { success: false, error: "email_not_confirmed" };
  const parsed = mediaBuyerProfileInputSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: "invalid_input", issues: parsed.error.issues.map((issue) => issue.message) };
  }
  const value = parsed.data;
  if (value.photoPath !== null && !isOwnMediaBuyerPhotoPath(userId, value.photoPath)) {
    return { success: false, error: "invalid_photo" };
  }

  const status = await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${`media-buyers:${userId}`}, 0))`);
    const [existing] = await tx.select().from(mediaBuyers).where(eq(mediaBuyers.userId, userId)).for("update");

    const fields = {
      displayName: value.displayName,
      photoPath: value.photoPath,
      yearsExperience: value.yearsExperience,
      about: value.about,
      chargeModel: value.chargeModel,
      email: value.email,
      phone: value.phone,
      links: value.links,
      platforms: value.platforms,
      updatedAt: new Date().toISOString(),
    };

    if (!existing) {
      await tx.insert(mediaBuyers).values({ userId, ...fields, status: "pending" });
      return "pending" as MediaBuyerStatus;
    }

    const reReview = needsReReview(
      {
        displayName: existing.displayName,
        photoPath: existing.photoPath,
        about: existing.about,
        email: existing.email,
        phone: existing.phone,
        links: (existing.links ?? {}) as MediaBuyerLinks,
      },
      value,
    );
    const current = existing.status as MediaBuyerStatus;
    let next: MediaBuyerStatus = current;
    if (current === "rejected") next = "pending"; // fixing a rejected profile is a new submission
    else if (reReview && (current === "approved" || (current === "paused" && existing.pausedBy !== "admin"))) next = "pending";

    const toPending = next === "pending" && current !== "pending";
    await tx
      .update(mediaBuyers)
      .set({
        ...fields,
        status: next,
        ...(toPending ? { approvedAt: null, rejectReason: null, pausedBy: null } : {}),
      })
      .where(eq(mediaBuyers.userId, userId));
    return next;
  });
  return { success: true, status };
}

export type SetPausedError = "not_found" | "invalid_state";
export type SetPausedResult = { success: true; status: MediaBuyerStatus } | { success: false; error: SetPausedError };

/**
 * The buyer pauses (approved -> paused) or resumes (paused -> approved) their
 * own profile. Only a pause the buyer made can be resumed: an admin pause and
 * anything not yet approved are `invalid_state`.
 */
export async function setOwnMediaBuyerPaused(userId: string, paused: boolean): Promise<SetPausedResult> {
  if (!UUID_RE.test(userId)) return { success: false, error: "not_found" };
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${`media-buyers:${userId}`}, 0))`);
    const [row] = await tx
      .select({ status: mediaBuyers.status, pausedBy: mediaBuyers.pausedBy })
      .from(mediaBuyers)
      .where(eq(mediaBuyers.userId, userId))
      .for("update");
    if (!row) return { success: false, error: "not_found" } as const;
    if (paused) {
      if (row.status === "paused") return { success: true, status: "paused" } as const;
      if (row.status !== "approved") return { success: false, error: "invalid_state" } as const;
      await tx
        .update(mediaBuyers)
        .set({ status: "paused", pausedBy: "buyer", updatedAt: new Date().toISOString() })
        .where(eq(mediaBuyers.userId, userId));
      return { success: true, status: "paused" } as const;
    }
    if (row.status === "approved") return { success: true, status: "approved" } as const;
    if (row.status !== "paused" || row.pausedBy !== "buyer") return { success: false, error: "invalid_state" } as const;
    await tx
      .update(mediaBuyers)
      .set({ status: "approved", pausedBy: null, updatedAt: new Date().toISOString() })
      .where(eq(mediaBuyers.userId, userId));
    return { success: true, status: "approved" } as const;
  });
}

/** Deletes the caller's profile (and its photo, best effort). Reports about it go with it. */
export async function deleteOwnMediaBuyerProfile(userId: string): Promise<{ deleted: boolean }> {
  if (!UUID_RE.test(userId)) return { deleted: false };
  const rows = await db
    .delete(mediaBuyers)
    .where(eq(mediaBuyers.userId, userId))
    .returning({ photoPath: mediaBuyers.photoPath });
  const photo = rows[0]?.photoPath;
  if (photo && isOwnMediaBuyerPhotoPath(userId, photo)) {
    try {
      await getServiceClient().storage.from(MEDIA_BUYER_BUCKET).remove([photo]);
    } catch (error) {
      console.error("[media-buyers] photo cleanup failed", error instanceof Error ? error.message : error);
    }
  }
  return { deleted: rows.length > 0 };
}

export type PhotoUploadUrlResult =
  | { success: true; path: string; token: string }
  | { success: false; error: "invalid_type" | "generic" };

/** Signs one upload into `<userId>/<uuid>.<ext>` of the public `media-buyers` bucket (never an overwrite). */
export async function createMediaBuyerPhotoUploadUrl(userId: string, contentType: string): Promise<PhotoUploadUrlResult> {
  if (mediaBuyerPhotoProblem({ type: contentType, size: 1 }) === "type") return { success: false, error: "invalid_type" };
  const path = buildMediaBuyerPhotoPath(userId, randomUUID(), contentType);
  if (!path) return { success: false, error: "invalid_type" };
  const { data, error } = await getServiceClient().storage.from(MEDIA_BUYER_BUCKET).createSignedUploadUrl(path);
  if (error || !data) {
    console.error("[media-buyers] sign failed", error?.message);
    return { success: false, error: "generic" };
  }
  return { success: true, path, token: data.token };
}

/**
 * Approved profiles only (never pending, paused, rejected or deleted), newest
 * approval first, 24 a page. This is the only read that returns contact details.
 */
export async function listApprovedMediaBuyers(filters: MediaBuyerFilters): Promise<{ cards: MediaBuyerCard[]; hasMore: boolean }> {
  const page = Math.max(1, Math.floor(filters.page || 1));
  const conditions = [eq(mediaBuyers.status, "approved")];
  if (filters.chargeModel) {
    // "both" buyers fit a fixed or a percent search too.
    conditions.push(
      filters.chargeModel === "both"
        ? eq(mediaBuyers.chargeModel, "both")
        : sql`${mediaBuyers.chargeModel} IN (${filters.chargeModel}, 'both')`,
    );
  }
  if (filters.minYears) conditions.push(gte(mediaBuyers.yearsExperience, filters.minYears));
  if (filters.platform) conditions.push(sql`${filters.platform} = ANY(${mediaBuyers.platforms})`);

  const rows = await db
    .select()
    .from(mediaBuyers)
    .where(and(...conditions))
    .orderBy(desc(mediaBuyers.approvedAt), desc(mediaBuyers.userId))
    .limit(MEDIA_BUYERS_PAGE_SIZE + 1)
    .offset((page - 1) * MEDIA_BUYERS_PAGE_SIZE);

  const hasMore = rows.length > MEDIA_BUYERS_PAGE_SIZE;
  const cards = rows.slice(0, MEDIA_BUYERS_PAGE_SIZE).map((row): MediaBuyerCard => {
    const links = (row.links ?? {}) as MediaBuyerLinks;
    return {
      userId: row.userId,
      displayName: row.displayName,
      photoUrl: photoUrl(row.photoPath),
      yearsExperience: row.yearsExperience,
      about: row.about,
      chargeModel: row.chargeModel as MediaBuyerChargeModel,
      platforms: row.platforms as MediaBuyerPlatform[],
      email: row.email,
      phone: row.phone,
      links,
      whatsappUrl: whatsappUrl(links.whatsapp ?? null, row.phone),
    };
  });
  return { cards, hasMore };
}

export type ReportMediaBuyerError = "invalid_input" | "not_found";
export type ReportMediaBuyerResult =
  | { success: true; created: boolean }
  | { success: false; error: ReportMediaBuyerError };

/**
 * A seller reports an approved buyer. One open report per seller x buyer: a
 * repeat is a no-op (`created: false`). The 0215 trigger rings the admin bell.
 */
export async function reportMediaBuyer(sellerId: string, buyerUserId: string, reason: string): Promise<ReportMediaBuyerResult> {
  if (!UUID_RE.test(sellerId) || !UUID_RE.test(buyerUserId)) return { success: false, error: "invalid_input" };
  const parsed = mediaBuyerReportReasonSchema.safeParse(reason);
  if (!parsed.success) return { success: false, error: "invalid_input" };

  const [buyer] = await db
    .select({ userId: mediaBuyers.userId })
    .from(mediaBuyers)
    .where(and(eq(mediaBuyers.userId, buyerUserId), eq(mediaBuyers.status, "approved")))
    .limit(1);
  if (!buyer) return { success: false, error: "not_found" };

  const inserted = await db
    .insert(mediaBuyerReports)
    .values({ sellerId, buyerUserId, reason: parsed.data })
    .onConflictDoNothing()
    .returning({ id: mediaBuyerReports.id });
  return { success: true, created: inserted.length > 0 };
}
