import { and, count, db, desc, eq, freelancers, freelancerServices, sql, talentClients, talentJobs, talentProjects, talentProposals, talentSaved } from "@workspace/db";
import { isUuid, TALENT_SAVED_KINDS, TALENT_SAVED_MAX, talentClientSchema, type TalentSavedKind } from "./freelancers.lib";
import { lockTalentUser } from "./blocked.server";
import { countUnreadChats } from "./chat.server";
import { endWaitingDeals } from "./deals.server";
import { closeClientJobs } from "./jobs.server";
import { blockedText, fail, type OwnResult } from "./own.server";
import { cancelOpenProjects } from "./projects.server";
import { freelancerCards, type PublicFreelancerCard } from "./public.server";
import { serviceCards, visibleFreelancer, visibleService, type FreelancerServiceCard } from "./seller.server";

/**
 * The hiring side of talent.tallaby.com (ROADMAP.md F-189c, 0228). Server-only.
 * `userId` always comes from the SESSION, and every query filters by it. A
 * client is a name beside a plain account: nothing here creates a seller or a
 * store or touches the freelancer profile of the same person.
 */

/* ── The client ────────────────────────────────────────────────────────── */

export type TalentClient = { displayName: string };

export async function getTalentClient(userId: string): Promise<TalentClient | null> {
  if (!isUuid(userId)) return null;
  const [row] = await db.select({ displayName: talentClients.displayName }).from(talentClients).where(eq(talentClients.userId, userId));
  return row ?? null;
}

/** The first step, and a new name later. Sending it twice is safe. */
export async function saveTalentClient(userId: string, input: unknown): Promise<OwnResult> {
  const parsed = talentClientSchema.safeParse(input);
  if (!isUuid(userId) || !parsed.success) return fail("invalid_input");
  const { displayName } = parsed.data;
  const blocked = await blockedText({ displayName });
  if (blocked) return blocked;
  await db
    .insert(talentClients)
    .values({ userId, displayName })
    .onConflictDoUpdate({ target: talentClients.userId, set: { displayName, updatedAt: new Date().toISOString() } });
  return { success: true };
}

/** The name and everything saved, and it closes the open jobs and unfinished projects. The account, a freelancer profile and a store stay. */
export async function deleteTalentClient(userId: string): Promise<OwnResult> {
  await db.transaction(async (tx) => {
    await lockTalentUser(tx, userId);
    await closeClientJobs(tx, userId);
    await endWaitingDeals(tx, userId, "hire");
    await cancelOpenProjects(tx, userId, "hire");
    await tx.delete(talentSaved).where(eq(talentSaved.userId, userId));
    await tx.delete(talentClients).where(eq(talentClients.userId, userId));
  });
  return { success: true };
}

export type HiringSummary = {
  /** They hired before, or gave their name to. Without it their pages there ask for it first. */
  started: boolean;
  /** Their jobs people can apply to, or paused by them. */
  jobs: number;
  /** Offers on those that nobody answered. */
  offers: number;
  /** Work that isn't finished or cancelled. */
  projects: number;
  /** Delivered, so they have to confirm it. */
  delivered: number;
  /** Conversations with something new. */
  unread: number;
};

/** What a seller has going on at talent.tallaby.com, for the seller dashboard. */
export async function getHiringSummary(userId: string): Promise<HiringSummary> {
  const [client, [jobs], [offers], [projects], unread] = await Promise.all([
    getTalentClient(userId),
    db.select({ count: count() }).from(talentJobs).where(and(eq(talentJobs.clientId, userId), sql`${talentJobs.status} IN ('open', 'paused')`)),
    db
      .select({ count: count() })
      .from(talentProposals)
      .innerJoin(talentJobs, eq(talentJobs.id, talentProposals.jobId))
      .where(and(eq(talentJobs.clientId, userId), sql`${talentJobs.status} IN ('open', 'paused')`, eq(talentProposals.status, "submitted"))),
    db
      .select({ open: sql<number>`(count(*) FILTER (WHERE ${talentProjects.status} NOT IN ('completed', 'cancelled')))::int`, delivered: sql<number>`(count(*) FILTER (WHERE ${talentProjects.status} = 'delivered'))::int` })
      .from(talentProjects)
      .where(eq(talentProjects.clientId, userId)),
    countUnreadChats(userId),
  ]);
  return { started: client !== null, jobs: jobs!.count, offers: offers!.count, projects: projects!.open, delivered: projects!.delivered, unread };
}

/* ── Saved ─────────────────────────────────────────────────────────────── */

const columnOf = (kind: TalentSavedKind) => (kind === "freelancer" ? talentSaved.freelancerId : talentSaved.serviceId);

/** Only what the public pages show can be saved, so an answer never says that a hidden one exists. */
async function isPublic(kind: TalentSavedKind, id: string): Promise<boolean> {
  const rows =
    kind === "freelancer"
      ? await db.select({ id: freelancers.userId }).from(freelancers).where(and(eq(freelancers.userId, id), visibleFreelancer))
      : await db.select({ id: freelancerServices.id }).from(freelancerServices).innerJoin(freelancers, eq(freelancers.userId, freelancerServices.freelancerId)).where(and(eq(freelancerServices.id, id), visibleService));
  return rows.length > 0;
}

export async function setTalentSaved(userId: string, input: { kind: TalentSavedKind; id: string; saved: boolean }): Promise<OwnResult> {
  const { kind, id, saved } = input;
  if (!TALENT_SAVED_KINDS.includes(kind) || !isUuid(id) || typeof saved !== "boolean") return fail("invalid_input");
  const mine = and(eq(talentSaved.userId, userId), eq(columnOf(kind), id));
  if (!saved) {
    await db.delete(talentSaved).where(mine);
    return { success: true };
  }
  if (!(await isPublic(kind, id))) return fail("not_found");
  const [total] = await db.select({ count: count() }).from(talentSaved).where(eq(talentSaved.userId, userId));
  if ((total?.count ?? 0) >= TALENT_SAVED_MAX) return fail("limit_reached");
  await db
    .insert(talentSaved)
    .values({ userId, ...(kind === "freelancer" ? { freelancerId: id } : { serviceId: id }) })
    .onConflictDoNothing();
  return { success: true };
}

/** The ids a person saved, for the hearts on a list. */
export async function listTalentSavedIds(userId: string): Promise<string[]> {
  const rows = await db.select({ freelancerId: talentSaved.freelancerId, serviceId: talentSaved.serviceId }).from(talentSaved).where(eq(talentSaved.userId, userId));
  return rows.flatMap((row) => row.freelancerId ?? row.serviceId ?? []);
}

/** What a person saved and everyone can still see, the last saved first. A paused one comes back when it is shown again. */
export async function listTalentSaved(userId: string): Promise<{ services: FreelancerServiceCard[]; freelancers: PublicFreelancerCard[] }> {
  const savedAt = (kind: TalentSavedKind) =>
    kind === "freelancer"
      ? sql`(SELECT s.created_at FROM talent_saved s WHERE s.user_id = ${userId} AND s.freelancer_id = ${freelancers.userId})`
      : sql`(SELECT s.created_at FROM talent_saved s WHERE s.user_id = ${userId} AND s.service_id = ${freelancerServices.id})`;
  const [services, people] = await Promise.all([
    serviceCards(sql`${savedAt("service")} IS NOT NULL`, [desc(savedAt("service")), freelancerServices.id], TALENT_SAVED_MAX),
    freelancerCards({ where: sql`${savedAt("freelancer")} IS NOT NULL`, sort: desc(savedAt("freelancer")), limit: TALENT_SAVED_MAX }),
  ]);
  return { services, freelancers: people };
}
