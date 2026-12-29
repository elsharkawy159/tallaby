import type { SQL } from "drizzle-orm";
import { and, asc, count, db, desc, eq, freelancers, inArray, sql, stores, talentCategories, talentClients, talentInvitations, talentJobs, talentProposals } from "@workspace/db";
import { escapeLikePattern, normalizeArabicSearch } from "../souq/souq-search.lib";
import { souqNormalizedSql } from "../souq/souq-sql.server";
import { dropBlocked, freelancerProblem, lockTalentUser, recordBlocked, talentActionProblem } from "./blocked.server";
import { ringTalentBell } from "./bell.server";
import { isBlockedPair } from "./chat.server";
import type { TalentFile } from "./chat.lib";
import { canUseFiles, filesIn, putFiles } from "./files.server";
import { CONTACT_MESSAGE_MAX, contactUrl, isUuid, serviceShortId, type FreelancerCategory, type FreelancerCurrency } from "./freelancers.lib";
import { addDays, EDITABLE_JOB, JOB_MAX_INVITATIONS, JOB_OPEN_DAYS_MAX, jobMoves, talentJobSchema, talentToday, type JobBudget, type JobLevel, type JobPlace, type JobStatus } from "./jobs.lib";
import type { Tx } from "./lock.server";
import { fail, type OwnResult } from "./own.server";
import { isUsableCategory, talentSettings } from "./settings.server";
import { visibleFreelancer } from "./seller.server";
import { checkTalentFields } from "./text-check.lib";

/**
 * Jobs on talent.tallaby.com (ROADMAP.md F-189d, 0229). Server-only. `userId`,
 * `clientId` and `freelancerId` of the person acting always come from the
 * SESSION, and every query filters by them: someone else's job and one that
 * doesn't exist give the same answer. A client's WhatsApp number leaves this
 * module only in the client's own job and inside the address `openJobWhatsapp`
 * returns.
 */

type JobRow = typeof talentJobs.$inferSelect;
const now = () => new Date().toISOString();
/** Today in Cairo, by the database's clock. */
const TODAY = sql`(now() AT TIME ZONE 'Africa/Cairo')::date`;

/** Open, in time, and its client is still here. Needs `talent_clients` joined. Read live. */
export const visibleJob = sql`(${talentJobs.status} = 'open' AND ${talentJobs.applyUntil} >= ${TODAY}
  AND NOT EXISTS (SELECT 1 FROM users tj_u WHERE tj_u.id = ${talentJobs.clientId} AND tj_u.is_suspended)
  AND NOT EXISTS (SELECT 1 FROM seller_account_deletions tj_d WHERE tj_d.seller_id = ${talentJobs.clientId} AND tj_d.status = 'pending'))`;

/** By its table name: Drizzle drops it from a column in a one-table select, and a bare "id" is then the inner row's. */
const JOB_ID = sql.raw("talent_jobs.id");
/** Proposals the client has in front of them. */
const waiting = sql<number>`(SELECT count(*)::int FROM talent_proposals tp WHERE tp.job_id = ${JOB_ID} AND tp.status IN ('submitted', 'shortlisted'))`;

/* ── The client's own jobs ─────────────────────────────────────────────── */

export type OwnJob = Omit<JobRow, "status" | "budgetType" | "currency" | "experience" | "workPlace" | "clientId"> & {
  status: JobStatus;
  budgetType: JobBudget;
  currency: FreelancerCurrency;
  experience: JobLevel;
  workPlace: JobPlace;
  /** Its last day passed, so nobody sees it. */
  ended: boolean;
  proposals: number;
};

const ownJob = ({ row, proposals }: { row: JobRow; proposals: number }): OwnJob => {
  const { clientId: _clientId, ...job } = row;
  return { ...job, status: row.status as JobStatus, budgetType: row.budgetType as JobBudget, currency: row.currency as FreelancerCurrency, experience: row.experience as JobLevel, workPlace: row.workPlace as JobPlace, ended: row.applyUntil < talentToday(), proposals };
};

export async function listOwnJobs(clientId: string): Promise<OwnJob[]> {
  const rows = await db.select({ row: talentJobs, proposals: waiting }).from(talentJobs).where(eq(talentJobs.clientId, clientId)).orderBy(desc(talentJobs.createdAt)).limit(200);
  return rows.map(ownJob);
}

export async function getOwnJob(clientId: string, id: string): Promise<(OwnJob & { files: TalentFile[] }) | null> {
  if (!isUuid(id)) return null;
  const [row] = await db.select({ row: talentJobs, proposals: waiting }).from(talentJobs).where(and(eq(talentJobs.id, id), eq(talentJobs.clientId, clientId)));
  return row ? { ...ownJob(row), files: (await filesIn("job", [id])).get(id) ?? [] } : null;
}

/** The stores a seller can note on a job. Empty for everyone else. */
export async function listJobStores(clientId: string): Promise<{ id: string; name: string }[]> {
  return db.select({ id: stores.id, name: stores.name }).from(stores).where(eq(stores.sellerId, clientId)).orderBy(asc(stores.createdAt));
}

/**
 * Saves a job and, with `publish`, checks its text and puts it live at once.
 * A refused text is kept as `needs_changes`. An edit of a live job is checked
 * before it replaces anything. `id` comes from the page, so a retry of a new
 * job saves the same one.
 */
export async function saveTalentJob(clientId: string, id: string, input: unknown, publish: boolean): Promise<OwnResult<{ status: JobStatus; shortId: string }>> {
  const parsed = talentJobSchema.safeParse(input);
  if (!isUuid(id) || !parsed.success) return fail("invalid_input");
  const { fileIds, ...job } = parsed.data;
  const today = talentToday();
  if (job.applyUntil < today || job.applyUntil > addDays(today, JOB_OPEN_DAYS_MAX)) return fail("invalid_input");
  return db.transaction(async (tx): Promise<OwnResult<{ status: JobStatus; shortId: string }>> => {
    await lockTalentUser(tx, clientId);
    const [client] = await tx.select({ id: talentClients.userId }).from(talentClients).where(eq(talentClients.userId, clientId));
    if (!client) return fail("not_found");
    const [before] = await tx.select().from(talentJobs).where(eq(talentJobs.id, id)).for("update");
    if (before && (before.clientId !== clientId || !EDITABLE_JOB.includes(before.status as JobStatus))) return fail("not_found");
    if (job.category !== before?.category && !(await isUsableCategory(tx, job.category))) return fail("invalid_input");
    if (job.storeId && job.storeId !== before?.storeId) {
      const [store] = await tx.select({ id: stores.id }).from(stores).where(and(eq(stores.id, job.storeId), eq(stores.sellerId, clientId)));
      if (!store) return fail("invalid_input");
    }
    if (!(await canUseFiles(tx, clientId, fileIds, { jobId: id }))) return fail("file_missing");
    const live = before?.status === "open" || before?.status === "paused";
    const settings = await talentSettings(tx);
    if (publish || live) {
      // An open job already has its place; an edit only needs the person to be able to send.
      const refused = await talentActionProblem(tx, clientId, "publish_job", before && (live || before.status === "in_review") ? { ...settings, maxOpenJobs: Infinity } : settings);
      if (refused) return fail(refused);
    }
    const { title, description, skills, city } = job;
    const problem = publish || live ? checkTalentFields({ title, description, skills, city }, settings.blockedWords) : null;
    if (problem && live) {
      await recordBlocked(tx, clientId, problem, null, settings);
      return { success: false, error: "text_blocked", problem };
    }
    const status: JobStatus = problem ? "needs_changes" : live ? (before.status as JobStatus) : publish ? "open" : "draft";
    const set = { ...job, status, adminReason: null, updatedAt: now(), ...(status === "open" && !live ? { openedAt: now() } : {}) };
    const [saved] = before
      ? await tx.update(talentJobs).set(set).where(eq(talentJobs.id, id)).returning({ shortId: talentJobs.shortId })
      : await tx.insert(talentJobs).values({ id, clientId, ...set }).returning({ shortId: talentJobs.shortId });
    await putFiles(tx, clientId, fileIds, { jobId: id });
    if (problem) {
      await recordBlocked(tx, clientId, problem, { jobId: id }, settings);
      return { success: false, error: "text_blocked", problem };
    }
    if (before) await dropBlocked(tx, { jobId: id });
    return { success: true, status, shortId: saved!.shortId };
  });
}

/** The job ended: every offer nobody accepted ends with it. Hold the job's row. */
export async function endWaitingProposals(tx: Tx, jobId: string): Promise<void> {
  const ended = await tx
    .update(talentProposals)
    .set({ status: "expired", decidedAt: now(), updatedAt: now() })
    .where(and(eq(talentProposals.jobId, jobId), inArray(talentProposals.status, ["needs_changes", "in_review", "submitted", "shortlisted"])))
    .returning({ id: talentProposals.id });
  for (const { id } of ended) await dropBlocked(tx, { proposalId: id });
}

/** Pause, open again or close. Accepting a proposal starts the work, and the project completes or cancels the job. */
export async function setTalentJobStatus(clientId: string, id: string, to: JobStatus): Promise<OwnResult> {
  if (!isUuid(id)) return fail("not_found");
  return db.transaction(async (tx): Promise<OwnResult> => {
    await lockTalentUser(tx, clientId);
    const [job] = await tx.select().from(talentJobs).where(and(eq(talentJobs.id, id), eq(talentJobs.clientId, clientId))).for("update");
    if (!job) return fail("not_found");
    if (job.status === to) return { success: true };
    if (!jobMoves(job.status as JobStatus).includes(to)) return fail("not_found");
    if (to === "open" && job.applyUntil < talentToday()) return fail("job_date_passed");
    await tx.update(talentJobs).set({ status: to, updatedAt: now() }).where(eq(talentJobs.id, id));
    if (to === "closed") {
      await endWaitingProposals(tx, id);
      await dropBlocked(tx, { jobId: id });
    }
    return { success: true };
  });
}

/** Leaving the hiring side: every job that waits for proposals closes, and no number stays. Work in progress keeps its record. */
export async function closeClientJobs(tx: Tx, clientId: string): Promise<void> {
  const rows = await tx.select({ id: talentJobs.id }).from(talentJobs).where(and(eq(talentJobs.clientId, clientId), inArray(talentJobs.status, [...EDITABLE_JOB]))).for("update");
  for (const { id } of rows) {
    await tx.update(talentJobs).set({ status: "closed", updatedAt: now() }).where(eq(talentJobs.id, id));
    await endWaitingProposals(tx, id);
    await dropBlocked(tx, { jobId: id });
  }
  await tx.update(talentJobs).set({ whatsapp: null }).where(eq(talentJobs.clientId, clientId));
}

/* ── What everyone sees ────────────────────────────────────────────────── */

export type PublicJobCard = {
  id: string;
  shortId: string;
  title: string;
  description: string;
  category: FreelancerCategory;
  skills: string[];
  budgetType: JobBudget;
  budgetMin: string | null;
  budgetMax: string | null;
  currency: FreelancerCurrency;
  durationDays: number | null;
  experience: JobLevel;
  workPlace: JobPlace;
  city: string;
  applyUntil: string;
  openedAt: string;
  client: string;
  proposals: number;
};

const cardColumns = {
  id: talentJobs.id,
  shortId: talentJobs.shortId,
  title: talentJobs.title,
  description: talentJobs.description,
  category: talentJobs.category,
  skills: talentJobs.skills,
  budgetType: talentJobs.budgetType,
  budgetMin: talentJobs.budgetMin,
  budgetMax: talentJobs.budgetMax,
  currency: talentJobs.currency,
  durationDays: talentJobs.durationDays,
  experience: talentJobs.experience,
  workPlace: talentJobs.workPlace,
  city: talentJobs.city,
  applyUntil: talentJobs.applyUntil,
  openedAt: talentJobs.openedAt,
  client: talentClients.displayName,
  proposals: waiting,
};

async function jobCards(where: SQL | undefined, order: SQL[], limit: number): Promise<PublicJobCard[]> {
  const rows = await db
    .select(cardColumns)
    .from(talentJobs)
    .innerJoin(talentClients, eq(talentClients.userId, talentJobs.clientId))
    .where(and(visibleJob, where))
    .orderBy(...order, talentJobs.id)
    .limit(limit);
  return rows as PublicJobCard[];
}

export const TALENT_JOBS_PAGE_SIZE = 20;
const MAX_PAGE = 20;

/** Open jobs. Pages 1 to `page` together, so "load more" is one plain link. */
export async function listOpenJobs(filters: { q: string; category: FreelancerCategory | null; sort: "new" | "ending"; page: number; place?: JobPlace | null; level?: JobLevel | null }): Promise<{ jobs: PublicJobCard[]; hasMore: boolean }> {
  const page = Math.min(Math.max(Math.trunc(filters.page) || 1, 1), MAX_PAGE);
  const size = page * TALENT_JOBS_PAGE_SIZE;
  const words = normalizeArabicSearch(filters.q).split(" ").filter(Boolean).slice(0, 6);
  const text = souqNormalizedSql(sql`(${talentJobs.title} || ' ' || ${talentJobs.description} || ' ' || ${talentJobs.city} || ' ' || array_to_string(${talentJobs.skills}, ' '))`);
  const jobs = await jobCards(
    and(
      ...words.map((word) => sql`${text} LIKE ${`%${escapeLikePattern(word)}%`}`),
      // A main category includes its own subcategories.
      filters.category ? sql`(${talentJobs.category} = ${filters.category} OR ${talentJobs.category} IN (SELECT c.key FROM ${talentCategories} c WHERE c.parent_key = ${filters.category}))` : undefined,
      filters.place ? eq(talentJobs.workPlace, filters.place) : undefined,
      // "Any level" fits everyone.
      filters.level && filters.level !== "any" ? inArray(talentJobs.experience, ["any", filters.level]) : undefined,
    ),
    filters.sort === "ending" ? [asc(talentJobs.applyUntil), desc(talentJobs.openedAt)] : [desc(talentJobs.openedAt)],
    size + 1,
  );
  return { jobs: jobs.slice(0, size), hasMore: jobs.length > size && page < MAX_PAGE };
}

/** `slug` is the whole last part of the address; only the short id at its end counts. */
export async function getPublicJob(slug: string): Promise<PublicJobCard | null> {
  const shortId = serviceShortId(slug);
  return shortId ? ((await jobCards(eq(talentJobs.shortId, shortId), [], 1))[0] ?? null) : null;
}

/** For the sitemap: a closed, removed or ended job is not in it. */
export async function listPublicJobPages(): Promise<{ title: string; shortId: string; updatedAt: string }[]> {
  return db
    .select({ title: talentJobs.title, shortId: talentJobs.shortId, updatedAt: talentJobs.updatedAt })
    .from(talentJobs)
    .innerJoin(talentClients, eq(talentClients.userId, talentJobs.clientId))
    .where(visibleJob)
    .orderBy(desc(talentJobs.openedAt))
    .limit(10_000);
}

/* ── Contact and invitations ───────────────────────────────────────────── */

/** What a signed-in person may know about an open job beyond its page. */
export async function getJobViewer(userId: string, jobId: string): Promise<{ owner: boolean; whatsapp: boolean; invited: boolean }> {
  const [row] = await db
    .select({ clientId: talentJobs.clientId, whatsapp: sql<boolean>`${talentJobs.whatsapp} IS NOT NULL`, invited: sql<boolean>`EXISTS (SELECT 1 FROM talent_invitations ti WHERE ti.job_id = ${JOB_ID} AND ti.freelancer_id = ${userId})` })
    .from(talentJobs)
    .where(eq(talentJobs.id, jobId));
  if (!row) return { owner: false, whatsapp: false, invited: false };
  return { owner: row.clientId === userId, whatsapp: row.whatsapp && (await freelancerProblem(db, userId)) === null, invited: row.invited };
}

/** The address that opens the client's WhatsApp, for an active freelancer, while the job is open and the client keeps it on. */
export async function openJobWhatsapp(freelancerId: string, jobId: string, message: string): Promise<OwnResult<{ url: string }>> {
  if (!isUuid(jobId)) return fail("not_found");
  const refused = await freelancerProblem(db, freelancerId);
  if (refused) return fail(refused);
  const [job] = await db
    .select({ clientId: talentJobs.clientId, whatsapp: talentJobs.whatsapp })
    .from(talentJobs)
    .innerJoin(talentClients, eq(talentClients.userId, talentJobs.clientId))
    .where(and(eq(talentJobs.id, jobId), visibleJob));
  if (!job?.whatsapp || job.clientId === freelancerId) return fail("not_found");
  await db.update(talentJobs).set({ whatsappOpens: sql`${talentJobs.whatsappOpens} + 1` }).where(eq(talentJobs.id, jobId));
  return { success: true, url: contactUrl("whatsapp", job.whatsapp, message.trim().slice(0, CONTACT_MESSAGE_MAX)) };
}

/** Asks a freelancer to look at an open job. Asking twice is one invitation; `invitationId` is null then, so one email goes out. */
export async function inviteFreelancer(clientId: string, jobId: string, freelancerId: string): Promise<OwnResult<{ invitationId: string | null }>> {
  if (!isUuid(jobId) || !isUuid(freelancerId)) return fail("not_found");
  if (clientId === freelancerId) return fail("own_job");
  return db.transaction(async (tx): Promise<OwnResult<{ invitationId: string | null }>> => {
    await lockTalentUser(tx, clientId);
    const [job] = await tx
      .select({ title: talentJobs.title, shortId: talentJobs.shortId, client: talentClients.displayName })
      .from(talentJobs)
      .innerJoin(talentClients, eq(talentClients.userId, talentJobs.clientId))
      .where(and(eq(talentJobs.id, jobId), eq(talentJobs.clientId, clientId), visibleJob));
    const [person] = await tx.select({ id: freelancers.userId }).from(freelancers).where(and(eq(freelancers.userId, freelancerId), visibleFreelancer));
    if (!job || !person) return fail("not_found");
    if (await isBlockedPair(tx, clientId, freelancerId)) return fail("chat_blocked");
    const [sent] = await tx.select({ count: count() }).from(talentInvitations).where(eq(talentInvitations.jobId, jobId));
    if ((sent?.count ?? 0) >= JOB_MAX_INVITATIONS) return fail("limit_reached");
    const [made] = await tx.insert(talentInvitations).values({ jobId, clientId, freelancerId }).onConflictDoNothing().returning({ id: talentInvitations.id });
    if (made) await ringTalentBell(tx, freelancerId, "job_invitation", made.id, { title: job.title, name: job.client, ref: job.shortId });
    return { success: true, invitationId: made?.id ?? null };
  });
}

/** The client's open jobs, and whether this freelancer was already asked. For the "Invite" button. */
export async function listJobsToInvite(clientId: string, freelancerId: string): Promise<{ id: string; title: string; invited: boolean }[]> {
  if (!isUuid(freelancerId) || clientId === freelancerId) return [];
  return db
    .select({ id: talentJobs.id, title: talentJobs.title, invited: sql<boolean>`EXISTS (SELECT 1 FROM talent_invitations ti WHERE ti.job_id = ${JOB_ID} AND ti.freelancer_id = ${freelancerId})` })
    .from(talentJobs)
    .innerJoin(talentClients, eq(talentClients.userId, talentJobs.clientId))
    .where(and(eq(talentJobs.clientId, clientId), visibleJob))
    .orderBy(desc(talentJobs.openedAt));
}

/** Open jobs a freelancer was asked to look at and hasn't answered. */
export async function listInvitedJobs(freelancerId: string): Promise<PublicJobCard[]> {
  return jobCards(
    sql`EXISTS (SELECT 1 FROM talent_invitations ti WHERE ti.job_id = ${JOB_ID} AND ti.freelancer_id = ${freelancerId})
      AND NOT EXISTS (SELECT 1 FROM talent_proposals tp WHERE tp.job_id = ${JOB_ID} AND tp.freelancer_id = ${freelancerId})`,
    [desc(talentJobs.openedAt)],
    50,
  );
}
