import { randomBytes } from "node:crypto";
import { and, asc, db, eq, freelancerPortfolioItems, freelancers, freelancerServices, inArray, isNull, sql, talentProposals } from "@workspace/db";
import { PHONE_COUNTRIES } from "../sellers/seller-phone.lib";
import {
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
  usernameFrom,
  type FreelancerCurrency,
  type ServiceContent,
  type ServiceState,
} from "./freelancers.lib";
import { endWaitingDeals } from "./deals.server";
import { removeFreelancerFolder } from "./images.server";
import { cancelOpenProjects } from "./projects.server";
import { isUsableCategory, talentSettings } from "./settings.server";
import { checkTalentFields, type TalentFieldProblem } from "./text-check.lib";
import { locked, ownServices, serviceImages, waitingContent, workImages, type ServiceRow, type Tx, type WorkRow } from "./lock.server";

/**
 * What a freelancer reads and changes about themself (ROADMAP.md F-182, 0223).
 * Server-only. `userId` always comes from the SESSION, and every query filters
 * by it. Saves of one freelancer run one after another (an advisory lock), so
 * the limits hold under a double tap.
 */

type FreelancerRow = typeof freelancers.$inferSelect;

export type OwnError = "invalid_input" | "invalid_image" | "not_found" | "limit_reached" | "profile_incomplete" | "paused_by_admin" | "username_taken" | "text_blocked" | "sending_paused" | "daily_limit" | "own_job" | "already_sent" | "offer_ended" | "job_date_passed" | "profile_paused" | "file_missing" | "client_needed" | "person_blocked" | "chat_blocked" | "chat_closed" | "chat_limit" | "already_requested" | "deal_changed" | "project_changed" | "rating_hidden" | "review_answered";
/** `problem` says which text the automatic check refused, with `text_blocked`. */
export type OwnResult<T = unknown> = ({ success: true } & T) | { success: false; error: OwnError; problem?: TalentFieldProblem };

export const fail = (error: OwnError) => ({ success: false, error }) as const;
const now = () => new Date().toISOString();
const knownCountry = (country: string) => (PHONE_COUNTRIES as readonly string[]).includes(country);

/** The automatic check (design §6). It runs before anything is saved. */
export async function blockedText(fields: Parameters<typeof checkTalentFields>[0]) {
  const { blockedWords } = await talentSettings();
  const problem = checkTalentFields(fields, blockedWords);
  return problem && ({ success: false, error: "text_blocked", problem } as const);
}

/** A unique index refused the write. Drizzle wraps the driver's error. */
const isDuplicate = (error: unknown): boolean => error instanceof Error && ((error as { code?: string }).code === "23505" || isDuplicate(error.cause));

/** The table's own default: a name nobody picked. */
const randomUsername = sql<string>`'user-' || substr(md5(gen_random_uuid()::text), 1, 10)`;

async function activeRow(q: Tx | typeof db, userId: string): Promise<FreelancerRow | null> {
  const [row] = await q.select().from(freelancers).where(and(eq(freelancers.userId, userId), isNull(freelancers.deletedAt)));
  return row ?? null;
}

/* ── Profile ───────────────────────────────────────────────────────────── */

export type OwnFreelancer = Pick<
  FreelancerRow,
  "userId" | "username" | "displayName" | "photoPath" | "coverPath" | "city" | "languages" | "isAvailable" | "jobTitle" | "country" | "bio" | "skills" | "whatsapp" | "phone" | "telegram" | "contactEmail" | "pauseReason" | "createdAt"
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
  const { displayName, jobTitle } = parsed.data;
  const blocked = await blockedText({ displayName, jobTitle });
  if (blocked) return blocked;
  const username = usernameFrom(displayName, randomBytes(3).toString("hex")) ?? randomUsername;
  await db
    .insert(freelancers)
    .values({ userId, username, ...parsed.data })
    .onConflictDoUpdate({
      target: freelancers.userId,
      set: { ...parsed.data, username, deletedAt: null, updatedAt: now() },
      setWhere: sql`${freelancers.deletedAt} IS NOT NULL`,
    });
  return { success: true };
}

export async function saveFreelancerProfile(userId: string, input: unknown): Promise<OwnResult> {
  const parsed = freelancerProfileSchema.safeParse(input);
  if (!parsed.success || !knownCountry(parsed.data.country)) return fail("invalid_input");
  const profile = parsed.data;
  if (![profile.photoPath, profile.coverPath].every((path) => path === null || isOwnFreelancerImagePath(userId, path))) return fail("invalid_image");
  const { displayName, jobTitle, city, bio, skills } = profile;
  const blocked = await blockedText({ displayName, jobTitle, city, bio, skills });
  if (blocked) return blocked;
  try {
    return await locked(userId, async (tx, dropped): Promise<OwnResult> => {
      const before = await activeRow(tx, userId);
      if (!before) return fail("not_found");
      if (profile.username !== before.username) {
        const refused = await blockedText({ username: profile.username });
        if (refused) return refused;
      }
      await tx.update(freelancers).set({ ...profile, updatedAt: now() }).where(eq(freelancers.userId, userId));
      dropped([before.photoPath, before.coverPath]);
      return { success: true };
    });
  } catch (error) {
    // The user name is the only thing in this row two people can both want.
    if (isDuplicate(error)) return fail("username_taken");
    throw error;
  }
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
    await endWaitingDeals(tx, userId, "work");
    await cancelOpenProjects(tx, userId, "work");
    // Offers nobody accepted go too. An accepted one is the client's record as well.
    await tx
      .update(talentProposals)
      .set({ status: "withdrawn", decidedAt: now(), updatedAt: now() })
      .where(and(eq(talentProposals.freelancerId, userId), inArray(talentProposals.status, ["needs_changes", "in_review", "submitted", "shortlisted"])));
    await tx
      .update(freelancers)
      .set({
        displayName: "",
        username: randomUsername,
        photoPath: null,
        coverPath: null,
        city: "",
        languages: [],
        isAvailable: true,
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
  /** Ends its public address. */
  shortId: string;
  state: ServiceState;
  /** What sellers see now, or would see once approved. */
  content: ServiceContent;
  /** An edit that waits for Admin or was rejected: the form continues from it. */
  edit: ServiceContent | null;
  /** Why Admin rejected the service or the edit. */
  reason: string | null;
  priceFrom: string | null;
  currency: FreelancerCurrency;
  deliveryDays: number | null;
  revisions: number | null;
  isVisible: boolean;
  ratingCount: number;
  ratingSum: number;
  createdAt: string;
};

const toOwnService = (row: ServiceRow): OwnService => ({
  id: row.id,
  shortId: row.shortId,
  state: serviceState(row),
  content: serviceContentOf(row as ServiceContent),
  edit: waitingContent(row),
  reason: row.status === "approved" ? row.changesRejectReason : row.rejectReason,
  priceFrom: row.priceFrom,
  currency: row.currency as FreelancerCurrency,
  deliveryDays: row.deliveryDays,
  revisions: row.revisions,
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
  const { priceFrom, currency, deliveryDays, revisions, isVisible } = parsed.data;
  const content = serviceContentOf(parsed.data);
  if (![content.coverPath, ...content.galleryPaths].every((path) => isOwnFreelancerImagePath(userId, path))) return fail("invalid_image");
  const blocked = await blockedText({ title: content.title, description: content.description, faqs: content.faqs.flatMap(({ q, a }) => [q, a]) });
  if (blocked) return blocked;
  const { maxServices } = await talentSettings();

  return locked(userId, async (tx, dropped): Promise<SaveServiceResult> => {
    const me = await activeRow(tx, userId);
    if (!me) return fail("not_found");
    const [row] = await tx.select().from(freelancerServices).where(eq(freelancerServices.id, id)).for("update");
    if (row && (row.freelancerId !== userId || row.deletedAt)) return fail("not_found");
    if (me.pausedBy === "admin") return fail("paused_by_admin");

    // A category Admin switched off stays on the services that have it.
    const kept = row && [row.category, waitingContent(row)?.category].includes(content.category);
    if (!kept && !(await isUsableCategory(tx, content.category))) return fail("invalid_input");

    const instant = { priceFrom, currency, deliveryDays, revisions, isVisible, updatedAt: now() };
    if (!row) {
      if (!me.photoPath || !me.whatsapp) return fail("profile_incomplete");
      if ((await tx.$count(freelancerServices, ownServices(userId))) >= maxServices) return fail("limit_reached");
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
  const blocked = await blockedText({ title: work.title, description: work.description });
  if (blocked) return blocked;
  return locked(userId, async (tx, dropped): Promise<OwnResult> => {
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
