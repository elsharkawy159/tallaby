import { and, asc, db, eq, freelancerPortfolioItems, freelancers, freelancerServices, isNull, sql } from "@workspace/db";
import { PHONE_COUNTRIES } from "../sellers/seller-phone.lib";
import {
  FREELANCER_MAX_SERVICES,
  FREELANCER_MAX_WORKS,
  freelancerProfileSchema,
  freelancerServiceSchema,
  freelancerWelcomeSchema,
  freelancerWorkSchema,
  isOwnFreelancerImagePath,
  isUuid,
  sameServiceContent,
  serviceContentOf,
  serviceState,
  type FreelancerCurrency,
  type ServiceContent,
  type ServiceState,
} from "./freelancers.lib";
import { removeFreelancerFolder, removeFreelancerImages } from "./images.server";

/**
 * What a freelancer reads and changes about themself (ROADMAP.md F-182, 0223).
 * Server-only. `userId` always comes from the SESSION, and every query filters
 * by it. Saves of one freelancer run one after another (an advisory lock), so
 * the limits hold under a double tap.
 */

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type FreelancerRow = typeof freelancers.$inferSelect;
type ServiceRow = typeof freelancerServices.$inferSelect;
type WorkRow = typeof freelancerPortfolioItems.$inferSelect;

export type OwnError = "invalid_input" | "invalid_image" | "not_found" | "limit_reached" | "profile_incomplete" | "paused_by_admin";
export type OwnResult<T = unknown> = ({ success: true } & T) | { success: false; error: OwnError };

const fail = (error: OwnError) => ({ success: false, error }) as const;
const now = () => new Date().toISOString();
const knownCountry = (country: string) => (PHONE_COUNTRIES as readonly string[]).includes(country);

/** Runs `work` alone for this freelancer, then deletes the files it left without a use. */
async function locked<T>(userId: string, work: (tx: Tx, dropped: (paths: (string | null)[]) => void) => Promise<T>): Promise<T> {
  const candidates = new Set<string>();
  const { result, unused } = await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${`freelancers:${userId}`}, 0))`);
    const result = await work(tx, (paths) => paths.forEach((path) => path && candidates.add(path)));
    if (candidates.size === 0) return { result, unused: [] };
    const used = await usedImages(tx, userId);
    return { result, unused: [...candidates].filter((path) => !used.has(path)) };
  });
  await removeFreelancerImages(unused);
  return result;
}

/** Every picture the freelancer's profile, services (live and waiting text) and works still show. */
async function usedImages(tx: Tx, userId: string): Promise<Set<string>> {
  const [me] = await tx.select({ photo: freelancers.photoPath }).from(freelancers).where(eq(freelancers.userId, userId));
  const services = await tx.select().from(freelancerServices).where(ownServices(userId));
  const works = await tx.select().from(freelancerPortfolioItems).where(eq(freelancerPortfolioItems.freelancerId, userId));
  return new Set([me?.photo, ...services.flatMap(serviceImages), ...works.flatMap(workImages)].filter((path): path is string => Boolean(path)));
}

const waitingContent = (row: ServiceRow) => row.pendingChanges as ServiceContent | null;
const serviceImages = (row: ServiceRow) => [row.coverPath, ...row.galleryPaths, waitingContent(row)?.coverPath ?? null, ...(waitingContent(row)?.galleryPaths ?? [])];
const workImages = (row: WorkRow) => [row.coverPath, ...row.imagePaths];
const ownServices = (userId: string) => and(eq(freelancerServices.freelancerId, userId), isNull(freelancerServices.deletedAt));

async function activeRow(q: Tx | typeof db, userId: string): Promise<FreelancerRow | null> {
  const [row] = await q.select().from(freelancers).where(and(eq(freelancers.userId, userId), isNull(freelancers.deletedAt)));
  return row ?? null;
}

/* ── Profile ───────────────────────────────────────────────────────────── */

export type OwnFreelancer = Pick<
  FreelancerRow,
  "userId" | "displayName" | "photoPath" | "jobTitle" | "country" | "bio" | "skills" | "whatsapp" | "phone" | "telegram" | "contactEmail" | "pauseReason" | "createdAt"
> & { status: "active" | "paused"; pausedBy: "freelancer" | "admin" | null };

/** The session user's profile, or null when they have none (or deleted it). */
export async function getOwnFreelancer(userId: string): Promise<OwnFreelancer | null> {
  const row = isUuid(userId) ? await activeRow(db, userId) : null;
  if (!row) return null;
  const { status, pausedBy, deletedAt: _deletedAt, updatedAt: _updatedAt, ...profile } = row;
  return { ...profile, status: status as OwnFreelancer["status"], pausedBy: pausedBy as OwnFreelancer["pausedBy"] };
}

/**
 * The first step after sign-up. A deleted profile comes back empty and keeps an
 * admin pause. An existing one is left as it is, so sending the form twice is safe.
 */
export async function createFreelancer(userId: string, input: unknown): Promise<OwnResult> {
  const parsed = freelancerWelcomeSchema.safeParse(input);
  if (!isUuid(userId) || !parsed.success || !knownCountry(parsed.data.country)) return fail("invalid_input");
  await db
    .insert(freelancers)
    .values({ userId, ...parsed.data })
    .onConflictDoUpdate({
      target: freelancers.userId,
      set: { ...parsed.data, deletedAt: null, updatedAt: now() },
      setWhere: sql`${freelancers.deletedAt} IS NOT NULL`,
    });
  return { success: true };
}

export async function saveFreelancerProfile(userId: string, input: unknown): Promise<OwnResult> {
  const parsed = freelancerProfileSchema.safeParse(input);
  if (!parsed.success || !knownCountry(parsed.data.country)) return fail("invalid_input");
  const profile = parsed.data;
  if (profile.photoPath && !isOwnFreelancerImagePath(userId, profile.photoPath)) return fail("invalid_image");
  return locked(userId, async (tx, dropped) => {
    const before = await activeRow(tx, userId);
    if (!before) return fail("not_found");
    await tx.update(freelancers).set({ ...profile, updatedAt: now() }).where(eq(freelancers.userId, userId));
    dropped([before.photoPath]);
    return { success: true };
  });
}

/** Hides or shows the whole profile. A pause Admin set can't be ended here. */
export async function setOwnFreelancerPaused(userId: string, paused: boolean): Promise<OwnResult> {
  return locked(userId, async (tx) => {
    const me = await activeRow(tx, userId);
    if (!me) return fail("not_found");
    if (me.pausedBy === "admin") return fail("paused_by_admin");
    await tx
      .update(freelancers)
      .set({ status: paused ? "paused" : "active", pausedBy: paused ? "freelancer" : null, updatedAt: now() })
      .where(eq(freelancers.userId, userId));
    return { success: true };
  });
}

/**
 * Removes the personal data, works and pictures, and takes the services away.
 * The row stays (0223): an admin pause must survive a new start, and sellers'
 * ratings keep their service. The account itself is never touched, it may own a store.
 */
export async function deleteOwnFreelancer(userId: string): Promise<OwnResult> {
  const result = await locked(userId, async (tx): Promise<OwnResult> => {
    const me = await activeRow(tx, userId);
    if (!me) return fail("not_found");
    await tx.delete(freelancerPortfolioItems).where(eq(freelancerPortfolioItems.freelancerId, userId));
    await tx.update(freelancerServices).set(removedService()).where(ownServices(userId));
    await tx
      .update(freelancers)
      .set({
        displayName: "",
        photoPath: null,
        jobTitle: "",
        country: null,
        bio: "",
        skills: [],
        whatsapp: null,
        phone: null,
        telegram: null,
        contactEmail: null,
        ...(me.pausedBy === "freelancer" ? { status: "active", pausedBy: null } : {}),
        deletedAt: now(),
        updatedAt: now(),
      })
      .where(eq(freelancers.userId, userId));
    return { success: true };
  });
  if (result.success) await removeFreelancerFolder(userId);
  return result;
}

/* ── Services ──────────────────────────────────────────────────────────── */

export type OwnService = {
  id: string;
  state: ServiceState;
  /** What sellers see now, or would see once approved. */
  content: ServiceContent;
  /** An edit that waits for Admin or was rejected: the form continues from it. */
  edit: ServiceContent | null;
  /** Why Admin rejected the service or the edit. */
  reason: string | null;
  priceFrom: string | null;
  currency: FreelancerCurrency;
  isVisible: boolean;
  ratingCount: number;
  ratingSum: number;
  createdAt: string;
};

const toOwnService = (row: ServiceRow): OwnService => ({
  id: row.id,
  state: serviceState(row),
  content: serviceContentOf(row as ServiceContent),
  edit: waitingContent(row),
  reason: row.status === "approved" ? row.changesRejectReason : row.rejectReason,
  priceFrom: row.priceFrom,
  currency: row.currency as FreelancerCurrency,
  isVisible: row.isVisible,
  ratingCount: row.ratingCount,
  ratingSum: row.ratingSum,
  createdAt: row.createdAt,
});

/** A deleted service keeps its text and ratings for Admin, not its pictures. */
const removedService = () => ({ deletedAt: now(), updatedAt: now(), coverPath: null, galleryPaths: [], pendingChanges: null, changesSubmittedAt: null, changesRejectReason: null });

export async function listOwnServices(userId: string): Promise<OwnService[]> {
  const rows = await db.select().from(freelancerServices).where(ownServices(userId)).orderBy(asc(freelancerServices.createdAt), asc(freelancerServices.id));
  return rows.map(toOwnService);
}

export async function getOwnService(userId: string, id: string): Promise<OwnService | null> {
  if (!isUuid(id)) return null;
  const [row] = await db.select().from(freelancerServices).where(and(eq(freelancerServices.id, id), ownServices(userId)));
  return row ? toOwnService(row) : null;
}

export type SaveServiceResult = OwnResult<{ state: ServiceState; /** Admin has something new to review. */ sent: boolean }>;

/**
 * Creates the service `id` or saves a change to it. New and rejected services
 * go to review. The reviewed part of a live one (title, category, text,
 * pictures) waits in `pending_changes` while sellers keep seeing the approved
 * version; price, currency and visibility change at once.
 */
export async function saveOwnService(userId: string, id: string, input: unknown): Promise<SaveServiceResult> {
  const parsed = freelancerServiceSchema.safeParse(input);
  if (!isUuid(id) || !parsed.success) return fail("invalid_input");
  const { priceFrom, currency, isVisible } = parsed.data;
  const content = serviceContentOf(parsed.data);
  if (![content.coverPath, ...content.galleryPaths].every((path) => isOwnFreelancerImagePath(userId, path))) return fail("invalid_image");

  return locked(userId, async (tx, dropped): Promise<SaveServiceResult> => {
    const me = await activeRow(tx, userId);
    if (!me) return fail("not_found");
    const [row] = await tx.select().from(freelancerServices).where(eq(freelancerServices.id, id)).for("update");
    if (row && (row.freelancerId !== userId || row.deletedAt)) return fail("not_found");
    if (me.pausedBy === "admin") return fail("paused_by_admin");

    const instant = { priceFrom, currency, isVisible, updatedAt: now() };
    if (!row) {
      if (!me.photoPath || !me.whatsapp) return fail("profile_incomplete");
      if ((await tx.$count(freelancerServices, ownServices(userId))) >= FREELANCER_MAX_SERVICES) return fail("limit_reached");
      await tx.insert(freelancerServices).values({ id, freelancerId: userId, ...content, ...instant });
      return { success: true, state: "in_review", sent: true };
    }

    const live = serviceContentOf(row as ServiceContent);
    let review: Partial<typeof freelancerServices.$inferInsert>;
    let sent: boolean;
    if (row.status !== "approved") {
      sent = row.status === "rejected";
      review = {
        ...content,
        ...(sent ? { status: "pending", rejectReason: null, submittedAt: now() } : {}),
        ...(sent || !sameServiceContent(content, live) ? { version: row.version + 1 } : {}),
      };
    } else if (sameServiceContent(content, live)) {
      sent = false;
      review = row.pendingChanges ? { pendingChanges: null, changesSubmittedAt: null, changesRejectReason: null, version: row.version + 1 } : {};
    } else {
      const waiting = waitingContent(row);
      const alreadyWaits = waiting !== null && row.changesRejectReason === null;
      sent = !alreadyWaits || !sameServiceContent(content, waiting);
      review = sent
        ? { pendingChanges: content, changesSubmittedAt: alreadyWaits ? row.changesSubmittedAt : now(), changesRejectReason: null, version: row.version + 1 }
        : {};
    }
    const [saved] = await tx.update(freelancerServices).set({ ...review, ...instant }).where(eq(freelancerServices.id, id)).returning();
    dropped(serviceImages(row));
    return { success: true, state: serviceState(saved!), sent };
  });
}

/** Shows or hides a service at once, without a review. */
export async function setOwnServiceVisible(userId: string, id: string, visible: boolean): Promise<OwnResult> {
  if (!isUuid(id)) return fail("not_found");
  const rows = await db
    .update(freelancerServices)
    .set({ isVisible: visible, updatedAt: now() })
    .where(and(eq(freelancerServices.id, id), ownServices(userId)))
    .returning({ id: freelancerServices.id });
  return rows.length > 0 ? { success: true } : fail("not_found");
}

export async function deleteOwnService(userId: string, id: string): Promise<OwnResult> {
  if (!isUuid(id)) return fail("not_found");
  return locked(userId, async (tx, dropped) => {
    const own = and(eq(freelancerServices.id, id), ownServices(userId));
    const [row] = await tx.select().from(freelancerServices).where(own).for("update");
    if (!row) return fail("not_found");
    await tx.update(freelancerServices).set(removedService()).where(own);
    dropped(serviceImages(row));
    return { success: true };
  });
}

/* ── Works ─────────────────────────────────────────────────────────────── */

export type OwnWork = Pick<WorkRow, "id" | "title" | "link" | "description" | "coverPath" | "imagePaths"> & { /** Admin took it off the profile. */ hidden: boolean };

const toOwnWork = ({ id, title, link, description, coverPath, imagePaths, hiddenAt }: WorkRow): OwnWork => ({
  id,
  title,
  link,
  description,
  coverPath,
  imagePaths,
  hidden: hiddenAt !== null,
});

const ownWork = (userId: string, id: string) => and(eq(freelancerPortfolioItems.id, id), eq(freelancerPortfolioItems.freelancerId, userId));

export async function listOwnWorks(userId: string): Promise<OwnWork[]> {
  const rows = await db
    .select()
    .from(freelancerPortfolioItems)
    .where(eq(freelancerPortfolioItems.freelancerId, userId))
    .orderBy(asc(freelancerPortfolioItems.position), asc(freelancerPortfolioItems.createdAt));
  return rows.map(toOwnWork);
}

export async function getOwnWork(userId: string, id: string): Promise<OwnWork | null> {
  if (!isUuid(id)) return null;
  const [row] = await db.select().from(freelancerPortfolioItems).where(ownWork(userId, id));
  return row ? toOwnWork(row) : null;
}

/** Creates the work `id` or saves a change to it. Sellers see it at once, unless Admin hid it. */
export async function saveOwnWork(userId: string, id: string, input: unknown): Promise<OwnResult> {
  const parsed = freelancerWorkSchema.safeParse(input);
  if (!isUuid(id) || !parsed.success) return fail("invalid_input");
  const work = parsed.data;
  if (![work.coverPath, ...work.imagePaths].every((path) => isOwnFreelancerImagePath(userId, path))) return fail("invalid_image");
  return locked(userId, async (tx, dropped) => {
    if (!(await activeRow(tx, userId))) return fail("not_found");
    const [row] = await tx.select().from(freelancerPortfolioItems).where(eq(freelancerPortfolioItems.id, id)).for("update");
    if (row && row.freelancerId !== userId) return fail("not_found");
    if (row) {
      await tx.update(freelancerPortfolioItems).set({ ...work, updatedAt: now() }).where(ownWork(userId, id));
      dropped(workImages(row));
      return { success: true };
    }
    const [mine] = await tx
      .select({ count: sql<number>`count(*)::int`, last: sql<number>`coalesce(max(${freelancerPortfolioItems.position}), 0)::int` })
      .from(freelancerPortfolioItems)
      .where(eq(freelancerPortfolioItems.freelancerId, userId));
    if (mine!.count >= FREELANCER_MAX_WORKS) return fail("limit_reached");
    await tx.insert(freelancerPortfolioItems).values({ id, freelancerId: userId, ...work, position: mine!.last + 1 });
    return { success: true };
  });
}

export async function deleteOwnWork(userId: string, id: string): Promise<OwnResult> {
  if (!isUuid(id)) return fail("not_found");
  return locked(userId, async (tx, dropped) => {
    const [row] = await tx.delete(freelancerPortfolioItems).where(ownWork(userId, id)).returning();
    if (!row) return fail("not_found");
    dropped(workImages(row));
    return { success: true };
  });
}
