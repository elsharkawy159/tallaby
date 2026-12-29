import type { SQL } from "drizzle-orm";
import {
  adminAuditLog,
  and,
  asc,
  db,
  desc,
  eq,
  freelancerPortfolioItems,
  freelancerRatings,
  freelancerReports,
  freelancers,
  freelancerServices,
  inArray,
  isNull,
  or,
  sellers,
  sql,
  stores,
  talentClients,
  talentProjects,
  users,
} from "@workspace/db";
import {
  freelancerReasonSchema,
  isUuid,
  serviceContentOf,
  serviceState,
  type FreelancerCurrency,
  type ServiceContent,
  type ServiceState,
} from "../freelancers/freelancers.lib";
import { locked, serviceImages, waitingContent, type ServiceRow, type Tx } from "../freelancers/lock.server";
import { holdRated, recountRatings } from "../freelancers/reviews.server";
import { escapeLikePattern, normalizeArabicSearch } from "../souq/souq-search.lib";
import { souqNormalizedSql } from "../souq/souq-sql.server";
import { reasonOrDefault, type AdminAuditAction } from "./admin.lib";
import { COUNTED_ORDER } from "./counted-order.server";
import { AdminActorError, assertAdminActor, writeAdminAudit } from "./guard.server";
import { ADMIN_LIST_PAGE_SIZE } from "./saas.lib";

/**
 * Admin › Freelancers (ROADMAP.md F-182, 0223): reviews services and their
 * edits, takes live ones down, pauses freelancers, hides works and ratings,
 * and closes reports. Every write checks the admin again inside its
 * transaction and adds one audit row there.
 */

export type FreelancerAdminError = "not_admin" | "not_found" | "changed" | "reason_required";
type Refused = { success: false; error: FreelancerAdminError };
export type FreelancerDecision = { success: true } | Refused;
/** `changed` is false when it already was that way: nothing was written. `stillPaused`: Admin's pause ended, the freelancer's own is back. */
export type FreelancerSwitch = { success: true; changed: boolean; stillPaused?: true } | Refused;

const fail = (error: FreelancerAdminError): Refused => ({ success: false, error });
const now = () => new Date().toISOString();
const readReason = (reason: unknown): string | null => freelancerReasonSchema.safeParse(reason).data ?? null;

async function asAdmin<T>(work: () => Promise<T>): Promise<T | Refused> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof AdminActorError) return fail("not_admin");
    throw error;
  }
}

type Audit = { action: AdminAuditAction; target: "service" | "work" | "rating" | "report" | null; id: string; before: Record<string, unknown>; after: Record<string, unknown>; reason?: string | null };

const record = (tx: Tx, actorId: string, { action, target, id, before, after, reason }: Audit) =>
  writeAdminAudit(tx, {
    actorId,
    sellerId: null,
    targetType: target ? `freelancer_${target}` : "freelancer",
    targetId: id,
    action,
    before,
    after,
    reason: reasonOrDefault(reason),
  });

/* ── Deciding about a service ──────────────────────────────────────────── */

/** New, sent again, or an edit of a live one. The to-do count and the review list both use it. */
export const FREELANCER_SERVICE_WAITING = sql`(${freelancerServices.deletedAt} IS NULL AND (${freelancerServices.status} = 'pending'
  OR (${freelancerServices.status} = 'approved' AND ${freelancerServices.pendingChanges} IS NOT NULL AND ${freelancerServices.changesRejectReason} IS NULL)))`;
export const FREELANCER_SERVICE_SINCE = sql`(CASE WHEN ${freelancerServices.status} = 'pending' THEN ${freelancerServices.submittedAt} ELSE ${freelancerServices.changesSubmittedAt} END)`;

const auditText = ({ title, category, description }: ServiceContent) => ({ title, category, description });

/** Runs `change` on a service that isn't deleted, alone for its freelancer and as a checked admin. */
async function changeService(
  adminId: string,
  serviceId: string,
  change: (row: ServiceRow) => FreelancerAdminError | { set: Partial<typeof freelancerServices.$inferInsert>; audit: Omit<Audit, "target" | "id"> },
): Promise<FreelancerDecision> {
  if (!isUuid(serviceId)) return fail("not_found");
  const [owner] = await db.select({ id: freelancerServices.freelancerId }).from(freelancerServices).where(eq(freelancerServices.id, serviceId));
  if (!owner) return fail("not_found");
  return asAdmin(() =>
    locked(owner.id, async (tx, dropped): Promise<FreelancerDecision> => {
      await assertAdminActor(tx, adminId);
      const [row] = await tx
        .select()
        .from(freelancerServices)
        .where(and(eq(freelancerServices.id, serviceId), isNull(freelancerServices.deletedAt)))
        .for("update");
      if (!row) return fail("not_found");
      const next = change(row);
      if (typeof next === "string") return fail(next);
      const at = now();
      await tx
        .update(freelancerServices)
        .set({ ...next.set, reviewedBy: adminId, lastDecisionAt: at, updatedAt: at })
        .where(eq(freelancerServices.id, serviceId));
      await record(tx, adminId, { ...next.audit, target: "service", id: serviceId });
      dropped(serviceImages(row));
      return { success: true };
    }),
  );
}

/**
 * Approves or rejects what waits: a new service, or an edit of a live one.
 * `version` is the one on Admin's screen; if the freelancer changed it since,
 * or someone else decided, nothing happens and the answer is `changed`.
 */
export async function decideFreelancerService(
  adminId: string,
  input: { serviceId: string; version: number; approve: boolean; reason?: string | null },
): Promise<FreelancerDecision> {
  const approve = input.approve === true;
  const reason = approve ? null : readReason(input.reason);
  if (!approve && !reason) return fail("reason_required");
  return changeService(adminId, input.serviceId, (row) => {
    const state = serviceState(row);
    if (row.version !== input.version || (state !== "in_review" && state !== "edit_in_review")) return "changed";
    const live = serviceContentOf(row as ServiceContent);
    const edit = state === "edit_in_review" ? waitingContent(row) : null;
    const audit = {
      action: approve ? ("approve_freelancer_service" as const) : ("reject_freelancer_service" as const),
      before: { status: row.status, ...(edit ? auditText(live) : {}) },
      after: { status: edit || approve ? "approved" : "rejected", ...auditText(edit ?? live), ...(edit ? { edit: approve ? "approved" : "rejected" } : {}) },
      reason,
    };
    if (!approve) {
      return { audit, set: edit ? { changesRejectReason: reason, lastDecision: "changes_rejected" } : { status: "rejected", rejectReason: reason, lastDecision: "rejected" } };
    }
    return {
      audit,
      set: {
        ...(edit ? serviceContentOf(edit) : {}),
        status: "approved",
        rejectReason: null,
        // The first approval: an edit must not put an old service on top of "newest".
        approvedAt: row.approvedAt ?? now(),
        pendingChanges: null,
        changesSubmittedAt: null,
        changesRejectReason: null,
        lastDecision: edit ? "changes_approved" : "approved",
      },
    };
  });
}

/**
 * Takes a live service off the seller pages at once. The freelancer can fix it
 * and send it again, from their newest text: an edit that was waiting becomes the text.
 */
export async function takeDownFreelancerService(adminId: string, serviceId: string, reason: string | null | undefined): Promise<FreelancerDecision> {
  const why = readReason(reason);
  if (!why) return fail("reason_required");
  return changeService(adminId, serviceId, (row) => {
    if (row.status !== "approved") return "changed";
    const edit = waitingContent(row);
    return {
      audit: { action: "take_down_freelancer_service", before: { status: row.status, ...auditText(row as ServiceContent) }, after: { status: "rejected" }, reason: why },
      set: {
        ...(edit ? serviceContentOf(edit) : {}),
        status: "rejected",
        rejectReason: why,
        pendingChanges: null,
        changesSubmittedAt: null,
        changesRejectReason: null,
        version: row.version + 1,
        lastDecision: "taken_down",
      },
    };
  });
}

/* ── Pausing a freelancer, hiding a work ───────────────────────────────── */

/**
 * Hides everything a freelancer has until Admin ends it. It also works on a
 * deleted profile, so deleting it is no way out. Ending it leaves a pause the
 * freelancer set themself alone, also one from before Admin's.
 */
export async function setFreelancerPaused(adminId: string, userId: string, paused: boolean, reason?: string | null): Promise<FreelancerSwitch> {
  const why = paused ? readReason(reason) : null;
  if (paused && !why) return fail("reason_required");
  if (!isUuid(userId)) return fail("not_found");
  return asAdmin(() =>
    locked(userId, async (tx): Promise<FreelancerSwitch> => {
      await assertAdminActor(tx, adminId);
      const [row] = await tx
        .select({ name: freelancers.displayName, status: freelancers.status, pausedBy: freelancers.pausedBy, pauseReason: freelancers.pauseReason })
        .from(freelancers)
        .where(eq(freelancers.userId, userId));
      if (!row) return fail("not_found");
      if (!paused && row.pausedBy !== "admin") return { success: true, changed: false };
      const theirs = !paused && (await pausedThemself(tx, userId));
      const next = { status: paused || theirs ? "paused" : "active", pausedBy: paused ? "admin" : theirs ? "freelancer" : null, pauseReason: why };
      await tx.update(freelancers).set({ ...next, updatedAt: now() }).where(eq(freelancers.userId, userId));
      await record(tx, adminId, { action: paused ? "pause_freelancer" : "unpause_freelancer", target: null, id: userId, before: row, after: { name: row.name, ...next }, reason: why });
      return { success: true, changed: true, ...(theirs ? { stillPaused: true as const } : {}) };
    }),
  );
}

/** Whether the freelancer was hidden by their own choice when Admin's current pause began. Only its audit row knows. */
async function pausedThemself(tx: Tx, userId: string): Promise<boolean> {
  const before = sql<string | null>`${adminAuditLog.before}->>'pausedBy'`;
  const [start] = await tx
    .select({ pausedBy: before })
    .from(adminAuditLog)
    .where(
      and(
        eq(adminAuditLog.targetType, "freelancer"),
        eq(adminAuditLog.targetId, userId),
        eq(adminAuditLog.action, "pause_freelancer"),
        // A second reason on top of Admin's own pause isn't its beginning.
        sql`${before} IS DISTINCT FROM 'admin'`,
      ),
    )
    .orderBy(desc(adminAuditLog.createdAt))
    .limit(1);
  return start?.pausedBy === "freelancer";
}

/** Takes one work off the freelancer's profile, or puts it back. */
export async function setFreelancerWorkHidden(adminId: string, workId: string, hidden: boolean): Promise<FreelancerSwitch> {
  if (!isUuid(workId)) return fail("not_found");
  return asAdmin(() =>
    db.transaction(async (tx): Promise<FreelancerSwitch> => {
      await assertAdminActor(tx, adminId);
      const [row] = await tx
        .select({ title: freelancerPortfolioItems.title, hiddenAt: freelancerPortfolioItems.hiddenAt })
        .from(freelancerPortfolioItems)
        .where(eq(freelancerPortfolioItems.id, workId))
        .for("update");
      if (!row) return fail("not_found");
      if ((row.hiddenAt !== null) === hidden) return { success: true, changed: false };
      await tx
        .update(freelancerPortfolioItems)
        .set({ hiddenAt: hidden ? now() : null, hiddenBy: hidden ? adminId : null })
        .where(eq(freelancerPortfolioItems.id, workId));
      await record(tx, adminId, {
        action: hidden ? "hide_freelancer_work" : "unhide_freelancer_work",
        target: "work",
        id: workId,
        before: { title: row.title, hidden: !hidden },
        after: { title: row.title, hidden },
      });
      return { success: true, changed: true };
    }),
  );
}

/** A freelancer's report of a rating that nobody answered. */
export const RATING_REPORT_WAITING = sql`reported_at IS NOT NULL AND report_resolved_at IS NULL`;

/* ── Ratings ───────────────────────────────────────────────────────────── */

/** Hides a rating (with a reason) or shows it again. The scores follow in the same transaction, and a waiting report of it is answered. */
export async function setFreelancerRatingHidden(adminId: string, ratingId: string, hidden: boolean, reason?: string | null): Promise<FreelancerSwitch> {
  const why = hidden ? readReason(reason) : null;
  if (hidden && !why) return fail("reason_required");
  if (!isUuid(ratingId)) return fail("not_found");
  return asAdmin(() =>
    db.transaction(async (tx): Promise<FreelancerSwitch> => {
      await assertAdminActor(tx, adminId);
      const mine = eq(freelancerRatings.id, ratingId);
      // What it counts in first, as the client's own review does: no two of them count at the same time.
      const [rated] = await tx.select({ freelancerId: freelancerRatings.freelancerId, serviceId: freelancerRatings.serviceId }).from(freelancerRatings).where(mine);
      if (!rated) return fail("not_found");
      await holdRated(tx, rated);
      const [row] = await tx.select({ stars: freelancerRatings.stars, comment: freelancerRatings.comment, hiddenAt: freelancerRatings.hiddenAt }).from(freelancerRatings).where(mine);
      if (!row) return fail("not_found");
      if ((row.hiddenAt !== null) === hidden) return { success: true, changed: false };
      await tx
        .update(freelancerRatings)
        .set({ hiddenAt: hidden ? now() : null, hiddenBy: hidden ? adminId : null, hiddenReason: why, ...(hidden && { reportResolvedAt: sql`CASE WHEN ${freelancerRatings.reportedAt} IS NOT NULL THEN coalesce(${freelancerRatings.reportResolvedAt}, now()) END` }) })
        .where(mine);
      await recountRatings(tx, rated);
      const { stars, comment } = row;
      await record(tx, adminId, {
        action: hidden ? "hide_freelancer_rating" : "unhide_freelancer_rating",
        target: "rating",
        id: ratingId,
        before: { ...rated, stars, comment, hidden: !hidden },
        after: { ...rated, stars, comment, hidden },
        reason: why,
      });
      return { success: true, changed: true };
    }),
  );
}

/** The freelancer reported a rating, and it stays. */
export async function keepFreelancerRating(adminId: string, ratingId: string): Promise<FreelancerDecision> {
  if (!isUuid(ratingId)) return fail("not_found");
  return asAdmin(() =>
    db.transaction(async (tx): Promise<FreelancerDecision> => {
      await assertAdminActor(tx, adminId);
      const [row] = await tx
        .update(freelancerRatings)
        .set({ reportResolvedAt: now() })
        .where(and(eq(freelancerRatings.id, ratingId), RATING_REPORT_WAITING))
        .returning({ stars: freelancerRatings.stars, comment: freelancerRatings.comment, reason: freelancerRatings.reportReason });
      if (!row) return fail("changed");
      await record(tx, adminId, { action: "keep_freelancer_rating", target: "rating", id: ratingId, before: { reported: true, reason: row.reason }, after: { stars: row.stars, comment: row.comment, kept: true } });
      return { success: true };
    }),
  );
}

const offsetOf = (page: number) => (Math.max(Math.trunc(page) || 1, 1) - 1) * ADMIN_LIST_PAGE_SIZE;

const ratingWaits = sql`(${freelancerRatings.reportedAt} IS NOT NULL AND ${freelancerRatings.reportResolvedAt} IS NULL)`;

const sellerName = sql<string>`coalesce(nullif(${sellers.displayName}, ''), ${sellers.businessName}, '')`;

export type AdminFreelancerRating = {
  id: string;
  stars: number;
  comment: string | null;
  createdAt: string;
  hiddenAt: string | null;
  hiddenReason: string | null;
  /** The client's name on Talent, or the store that rated. */
  from: string | null;
  reply: string | null;
  /** Why the freelancer reported it, while it waits for us. */
  report: string | null;
  /** Null for a client who isn't a seller, and once the account is gone. A new account without orders is worth a look. */
  seller: { id: string; name: string; since: string; orders: number } | null;
  /** The project or the service. */
  about: string | null;
  freelancer: { id: string; name: string };
};

/** Reported ones first, then the newest; `stars` keeps only the ratings with that many. */
export async function listFreelancerRatingsAdmin(filters: { stars: number | null; page: number }): Promise<{ rows: AdminFreelancerRating[]; total: number }> {
  const where = filters.stars ? eq(freelancerRatings.stars, filters.stars) : undefined;
  const [rows, total] = await Promise.all([
    db
      .select({
        id: freelancerRatings.id,
        stars: freelancerRatings.stars,
        comment: freelancerRatings.comment,
        createdAt: freelancerRatings.createdAt,
        hiddenAt: freelancerRatings.hiddenAt,
        hiddenReason: freelancerRatings.hiddenReason,
        from: sql<string | null>`coalesce(${talentClients.displayName}, ${stores.name})`,
        reply: freelancerRatings.reply,
        report: sql<string | null>`CASE WHEN ${ratingWaits} THEN ${freelancerRatings.reportReason} END`,
        sellerId: sellers.id,
        sellerName,
        sellerSince: sellers.createdAt,
        orders: sql<number>`(SELECT count(*)::int FROM orders o JOIN stores os ON os.id = o.store_id WHERE os.seller_id = ${sellers.id} AND ${COUNTED_ORDER})`,
        about: sql<string | null>`coalesce(${talentProjects.title}, ${freelancerServices.title})`,
        freelancer: { id: freelancers.userId, name: freelancers.displayName },
      })
      .from(freelancerRatings)
      .innerJoin(freelancers, eq(freelancers.userId, freelancerRatings.freelancerId))
      .leftJoin(freelancerServices, eq(freelancerServices.id, freelancerRatings.serviceId))
      .leftJoin(talentProjects, eq(talentProjects.id, freelancerRatings.projectId))
      .leftJoin(talentClients, eq(talentClients.userId, freelancerRatings.clientId))
      .leftJoin(sellers, sql`${sellers.id} = coalesce(${freelancerRatings.sellerId}, ${freelancerRatings.clientId})`)
      .leftJoin(stores, eq(stores.id, freelancerRatings.storeId))
      .where(where)
      .orderBy(desc(ratingWaits), desc(freelancerRatings.createdAt), freelancerRatings.id)
      .limit(ADMIN_LIST_PAGE_SIZE)
      .offset(offsetOf(filters.page)),
    db.$count(freelancerRatings, where),
  ]);
  return {
    total,
    rows: rows.map(({ sellerId, sellerName: name, sellerSince, orders, ...row }) => ({
      ...row,
      seller: sellerId && sellerSince ? { id: sellerId, name, since: sellerSince, orders } : null,
    })),
  };
}

/* ── The review list ───────────────────────────────────────────────────── */

/** Why sellers may not see a freelancer, and whether the same person sells on Tallaby. */
type AccountFacts = {
  /** The login email, where our emails go. */
  email: string | null;
  suspended: boolean;
  /** They asked to delete the account. */
  closing: boolean;
  seller: { id: string; name: string; status: string } | null;
};

const accountColumns = {
  email: sql<string | null>`(SELECT au.email FROM auth.users au WHERE au.id = ${freelancers.userId})`,
  suspended: sql<boolean>`coalesce(${users.isSuspended}, false)`,
  closing: sql<boolean>`EXISTS (SELECT 1 FROM seller_account_deletions d WHERE d.seller_id = ${freelancers.userId} AND d.status = 'pending')`,
  sellerId: sellers.id,
  sellerName,
  sellerStatus: sellers.status,
};
type AccountRow = { email: string | null; suspended: boolean; closing: boolean; sellerId: string | null; sellerName: string; sellerStatus: string | null };
const accountFacts = ({ email, suspended, closing, sellerId, sellerName: name, sellerStatus }: AccountRow): AccountFacts => ({
  email,
  suspended,
  closing,
  seller: sellerId ? { id: sellerId, name, status: sellerStatus ?? "" } : null,
});

export type AdminFreelancerReview = {
  id: string;
  /** Send it back with the decision. */
  version: number;
  since: string;
  /** What sellers see now; null for a new service. */
  live: ServiceContent | null;
  /** What waits for the decision. */
  next: ServiceContent;
  priceFrom: string | null;
  currency: FreelancerCurrency;
  isVisible: boolean;
  freelancer: AccountFacts & {
    id: string;
    name: string;
    jobTitle: string;
    country: string | null;
    photoPath: string | null;
    whatsapp: string | null;
    paused: boolean;
    /** Services they deleted that sellers had rated: a new one doesn't clean the record. */
    deletedRatings: { title: string; count: number; sum: number }[];
  };
};

/** Everything that waits for a decision, the longest wait first. */
export async function listFreelancerReviews(): Promise<AdminFreelancerReview[]> {
  const rows = await db
    .select({
      service: freelancerServices,
      since: sql<string>`${FREELANCER_SERVICE_SINCE}`,
      name: freelancers.displayName,
      jobTitle: freelancers.jobTitle,
      country: freelancers.country,
      photoPath: freelancers.photoPath,
      whatsapp: freelancers.whatsapp,
      status: freelancers.status,
      deletedRatings: sql<{ title: string; count: number; sum: number }[]>`(
        SELECT coalesce(jsonb_agg(jsonb_build_object('title', d.title, 'count', d.rating_count, 'sum', d.rating_sum) ORDER BY d.deleted_at DESC), '[]'::jsonb)
        FROM freelancer_services d WHERE d.freelancer_id = ${freelancers.userId} AND d.deleted_at IS NOT NULL AND d.rating_count > 0)`,
      ...accountColumns,
    })
    .from(freelancerServices)
    .innerJoin(freelancers, eq(freelancers.userId, freelancerServices.freelancerId))
    .leftJoin(users, eq(users.id, freelancers.userId))
    .leftJoin(sellers, eq(sellers.id, freelancers.userId))
    .where(FREELANCER_SERVICE_WAITING)
    .orderBy(asc(FREELANCER_SERVICE_SINCE), freelancerServices.id)
    .limit(200);
  return rows.map(({ service, since, name, jobTitle, country, photoPath, whatsapp, status, deletedRatings, ...account }) => {
    const content = serviceContentOf(service as ServiceContent);
    const edit = service.status === "approved" ? waitingContent(service) : null;
    return {
      id: service.id,
      version: service.version,
      since,
      live: edit ? content : null,
      next: edit ?? content,
      priceFrom: service.priceFrom,
      currency: service.currency as FreelancerCurrency,
      isVisible: service.isVisible,
      freelancer: { id: service.freelancerId, name, jobTitle, country, photoPath, whatsapp, paused: status === "paused", deletedRatings, ...accountFacts(account) },
    };
  });
}

/* ── The freelancers list ──────────────────────────────────────────────── */

export type AdminFreelancerRow = AccountFacts & {
  id: string;
  name: string;
  jobTitle: string;
  country: string | null;
  photoPath: string | null;
  bio: string;
  skills: string[];
  whatsapp: string | null;
  phone: string | null;
  telegram: string | null;
  contactEmail: string | null;
  status: "active" | "paused";
  pausedBy: "freelancer" | "admin" | null;
  pauseReason: string | null;
  createdAt: string;
  openReports: number;
  services: { id: string; title: string; state: ServiceState; ratingCount: number; ratingSum: number }[];
  works: { id: string; title: string; link: string | null; coverPath: string; hidden: boolean }[];
};

/** Every word in the name, job title or an email, or the digits of the WhatsApp or phone number. */
function matching(q: string): SQL | undefined {
  const words = normalizeArabicSearch(q).split(" ").filter(Boolean).slice(0, 6);
  if (words.length === 0) return undefined;
  const text = souqNormalizedSql(sql`(${freelancers.displayName} || ' ' || ${freelancers.jobTitle} || ' ' || coalesce(${freelancers.contactEmail}, '') || ' ' || coalesce(${accountColumns.email}, ''))`);
  // "0101…" and "+20101…" are the same number.
  const digits = words.join("").replace(/[\s+\-()]/g, "").replace(/^0+/, "");
  const number = `%${digits}%`;
  return or(
    and(...words.map((word) => sql`${text} LIKE ${`%${escapeLikePattern(word)}%`}`)),
    /^\d{4,}$/.test(digits) ? sql`(${freelancers.whatsapp} LIKE ${number} OR ${freelancers.phone} LIKE ${number})` : undefined,
  );
}

/** Newest first, without deleted profiles. */
export async function listFreelancersAdmin(filters: {
  q: string;
  status: "all" | "active" | "paused";
  page: number;
}): Promise<{ rows: AdminFreelancerRow[]; total: number }> {
  const where = and(isNull(freelancers.deletedAt), filters.status === "all" ? undefined : eq(freelancers.status, filters.status), matching(filters.q));
  const [people, total] = await Promise.all([
    db
      .select({
        id: freelancers.userId,
        name: freelancers.displayName,
        jobTitle: freelancers.jobTitle,
        country: freelancers.country,
        photoPath: freelancers.photoPath,
        bio: freelancers.bio,
        skills: freelancers.skills,
        whatsapp: freelancers.whatsapp,
        phone: freelancers.phone,
        telegram: freelancers.telegram,
        contactEmail: freelancers.contactEmail,
        status: freelancers.status,
        pausedBy: freelancers.pausedBy,
        pauseReason: freelancers.pauseReason,
        createdAt: freelancers.createdAt,
        openReports: sql<number>`(SELECT count(*)::int FROM freelancer_reports r WHERE r.freelancer_id = ${freelancers.userId} AND r.status = 'open')`,
        ...accountColumns,
      })
      .from(freelancers)
      .leftJoin(users, eq(users.id, freelancers.userId))
      .leftJoin(sellers, eq(sellers.id, freelancers.userId))
      .where(where)
      .orderBy(desc(freelancers.createdAt), freelancers.userId)
      .limit(ADMIN_LIST_PAGE_SIZE)
      .offset(offsetOf(filters.page)),
    db.$count(freelancers, where),
  ]);
  if (people.length === 0) return { rows: [], total };
  const ids = people.map((person) => person.id);
  const [services, works] = await Promise.all([
    db
      .select()
      .from(freelancerServices)
      .where(and(inArray(freelancerServices.freelancerId, ids), isNull(freelancerServices.deletedAt)))
      .orderBy(asc(freelancerServices.createdAt), freelancerServices.id),
    db
      .select()
      .from(freelancerPortfolioItems)
      .where(inArray(freelancerPortfolioItems.freelancerId, ids))
      .orderBy(asc(freelancerPortfolioItems.position), asc(freelancerPortfolioItems.createdAt)),
  ]);
  return {
    total,
    rows: people.map(({ email, suspended, closing, sellerId, sellerName: name, sellerStatus, ...person }) => ({
      ...person,
      status: person.status as AdminFreelancerRow["status"],
      pausedBy: person.pausedBy as AdminFreelancerRow["pausedBy"],
      ...accountFacts({ email, suspended, closing, sellerId, sellerName: name, sellerStatus }),
      services: services
        .filter((service) => service.freelancerId === person.id)
        .map((service) => ({ id: service.id, title: service.title, state: serviceState(service), ratingCount: service.ratingCount, ratingSum: service.ratingSum })),
      works: works
        .filter((work) => work.freelancerId === person.id)
        .map((work) => ({ id: work.id, title: work.title, link: work.link, coverPath: work.coverPath, hidden: work.hiddenAt !== null })),
    })),
  };
}

/* ── Reports ───────────────────────────────────────────────────────────── */

export type AdminFreelancerReport = {
  id: string;
  reason: string;
  createdAt: string;
  resolvedAt: string | null;
  seller: { id: string; name: string };
  freelancer: { id: string; name: string; status: "active" | "paused"; pausedBy: "freelancer" | "admin" | null; deleted: boolean };
  service: { id: string; title: string } | null;
};

/** Open reports oldest first, resolved ones newest first. */
export async function listFreelancerReports(status: "open" | "resolved" = "open"): Promise<AdminFreelancerReport[]> {
  const rows = await db
    .select({
      id: freelancerReports.id,
      reason: freelancerReports.reason,
      createdAt: freelancerReports.createdAt,
      resolvedAt: freelancerReports.resolvedAt,
      seller: { id: sellers.id, name: sellerName },
      freelancerId: freelancers.userId,
      freelancerName: freelancers.displayName,
      freelancerStatus: freelancers.status,
      pausedBy: freelancers.pausedBy,
      deletedAt: freelancers.deletedAt,
      serviceId: freelancerServices.id,
      serviceTitle: freelancerServices.title,
    })
    .from(freelancerReports)
    .innerJoin(sellers, eq(sellers.id, freelancerReports.sellerId))
    .innerJoin(freelancers, eq(freelancers.userId, freelancerReports.freelancerId))
    .leftJoin(freelancerServices, eq(freelancerServices.id, freelancerReports.serviceId))
    .where(eq(freelancerReports.status, status))
    .orderBy(status === "open" ? asc(freelancerReports.createdAt) : desc(freelancerReports.resolvedAt), freelancerReports.id)
    .limit(200);
  return rows.map(({ freelancerId, freelancerName, freelancerStatus, pausedBy, deletedAt, serviceId, serviceTitle, ...row }) => ({
    ...row,
    freelancer: {
      id: freelancerId,
      name: freelancerName,
      status: freelancerStatus as "active" | "paused",
      pausedBy: pausedBy as "freelancer" | "admin" | null,
      deleted: deletedAt !== null,
    },
    service: serviceId && serviceTitle ? { id: serviceId, title: serviceTitle } : null,
  }));
}

export async function resolveFreelancerReport(adminId: string, reportId: string): Promise<FreelancerSwitch> {
  if (!isUuid(reportId)) return fail("not_found");
  return asAdmin(() =>
    db.transaction(async (tx): Promise<FreelancerSwitch> => {
      await assertAdminActor(tx, adminId);
      const [row] = await tx.select().from(freelancerReports).where(eq(freelancerReports.id, reportId)).for("update");
      if (!row) return fail("not_found");
      if (row.status === "resolved") return { success: true, changed: false };
      await tx.update(freelancerReports).set({ status: "resolved", resolvedBy: adminId, resolvedAt: now() }).where(eq(freelancerReports.id, reportId));
      await record(tx, adminId, {
        action: "resolve_freelancer_report",
        target: "report",
        id: reportId,
        before: { status: "open", freelancerId: row.freelancerId, reason: row.reason },
        after: { status: "resolved" },
      });
      return { success: true, changed: true };
    }),
  );
}
