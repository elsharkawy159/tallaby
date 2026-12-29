import { and, db, desc, eq, freelancers, inArray, or, sql, talentClients, talentJobs, talentProjects, talentProposals } from "@workspace/db";
import { dropBlocked, freelancerProblem, lockTalentUser, recordBlocked, talentActionProblem } from "./blocked.server";
import { ringTalentBell } from "./bell.server";
import type { TalentFile } from "./chat.lib";
import { isBlockedPair } from "./chat.server";
import { canUseFiles, filesIn, putFiles } from "./files.server";
import { CONTACT_MESSAGE_MAX, contactUrl, isUuid, ratingAverage, type FreelancerCurrency } from "./freelancers.lib";
import { ACTIVE_PROPOSAL, talentProposalSchema, talentToday, WAITING_PROPOSAL, type JobStatus, type Milestone, type ProposalStatus } from "./jobs.lib";
import { endWaitingProposals, visibleJob } from "./jobs.server";
import { createProject } from "./projects.server";
import type { Tx } from "./lock.server";
import { fail, type OwnResult } from "./own.server";
import { visibleFreelancer } from "./seller.server";
import { talentSettings } from "./settings.server";
import { checkTalentFields } from "./text-check.lib";

/**
 * Proposals on talent.tallaby.com (ROADMAP.md F-189d, 0229). Server-only. The
 * person acting always comes from the SESSION. A proposal that passes the
 * automatic check reaches the client in the same transaction, with no Admin
 * step; a refused one is kept and only its author sees it. Accepting records an
 * agreement: Tallaby doesn't collect or guarantee the payment.
 *
 * Locks are taken in one order: the person, the job, the proposal.
 */

type ProposalRow = typeof talentProposals.$inferSelect;
const now = () => new Date().toISOString();
const isLate = ({ validUntil }: Pick<ProposalRow, "validUntil">) => validUntil !== null && validUntil < talentToday();

/* ── The freelancer ────────────────────────────────────────────────────── */

export async function sendTalentProposal(freelancerId: string, jobId: string, input: unknown): Promise<OwnResult<{ proposalId: string }>> {
  const parsed = talentProposalSchema.safeParse(input);
  if (!isUuid(jobId) || !parsed.success) return fail("invalid_input");
  const { fileIds, ...offer } = parsed.data;
  if (offer.validUntil && offer.validUntil < talentToday()) return fail("invalid_input");
  return db.transaction(async (tx): Promise<OwnResult<{ proposalId: string }>> => {
    await lockTalentUser(tx, freelancerId);
    const unready = await freelancerProblem(tx, freelancerId);
    if (unready) return fail(unready);
    const [job] = await tx
      .select({ clientId: talentJobs.clientId })
      .from(talentJobs)
      .innerJoin(talentClients, eq(talentClients.userId, talentJobs.clientId))
      .where(and(eq(talentJobs.id, jobId), visibleJob))
      .for("update", { of: talentJobs });
    if (!job) return fail("not_found");
    if (job.clientId === freelancerId) return fail("own_job");
    if (await isBlockedPair(tx, freelancerId, job.clientId)) return fail("chat_blocked");
    const mine = await tx.select().from(talentProposals).where(and(eq(talentProposals.jobId, jobId), eq(talentProposals.freelancerId, freelancerId)));
    // A refused offer is an answer. Someone who withdrew can offer again.
    if (mine.some(({ status }) => ["submitted", "shortlisted", "accepted", "rejected"].includes(status))) return fail("already_sent");
    const kept = mine.find(({ status }) => status === "needs_changes" || status === "in_review");
    const settings = await talentSettings(tx);
    const refused = await talentActionProblem(tx, freelancerId, "send_proposal", settings);
    if (refused) return fail(refused);
    if (!(await canUseFiles(tx, freelancerId, fileIds, kept ? { proposalId: kept.id } : null))) return fail("file_missing");

    const problem = checkTalentFields({ letter: offer.letter, milestones: offer.milestones.map(({ title }) => title) }, settings.blockedWords);
    const set = { ...offer, status: problem ? "needs_changes" : "submitted", adminReason: null, submittedAt: problem ? null : now(), updatedAt: now() };
    const [saved] = kept
      ? await tx.update(talentProposals).set(set).where(eq(talentProposals.id, kept.id)).returning({ id: talentProposals.id })
      : await tx.insert(talentProposals).values({ jobId, clientId: job.clientId, freelancerId, ...set }).returning({ id: talentProposals.id });
    const proposalId = saved!.id;
    await putFiles(tx, freelancerId, fileIds, { proposalId });
    if (problem) {
      await recordBlocked(tx, freelancerId, problem, { proposalId }, settings);
      return { success: false, error: "text_blocked", problem };
    }
    if (kept) await dropBlocked(tx, { proposalId });
    await ringProposalReceived(tx, proposalId);
    return { success: true, proposalId };
  });
}

/** The client's bell. Admin rings it too, for a proposal it let through. */
export async function ringProposalReceived(tx: Tx, proposalId: string): Promise<void> {
  const [row] = await tx
    .select({ clientId: talentProposals.clientId, jobId: talentJobs.id, title: talentJobs.title, name: freelancers.displayName })
    .from(talentProposals)
    .innerJoin(talentJobs, eq(talentJobs.id, talentProposals.jobId))
    .innerJoin(freelancers, eq(freelancers.userId, talentProposals.freelancerId))
    .where(eq(talentProposals.id, proposalId));
  if (row) await ringTalentBell(tx, row.clientId, "proposal_received", proposalId, { title: row.title, name: row.name, ref: row.jobId });
}

export async function withdrawTalentProposal(freelancerId: string, id: string): Promise<OwnResult> {
  if (!isUuid(id)) return fail("not_found");
  return db.transaction(async (tx): Promise<OwnResult> => {
    const held = await holdProposal(tx, id, eq(talentProposals.freelancerId, freelancerId));
    if (!held || held.proposal.status === "accepted" || !ACTIVE_PROPOSAL.includes(held.proposal.status as ProposalStatus)) return fail("not_found");
    await tx.update(talentProposals).set({ status: "withdrawn", decidedAt: now(), updatedAt: now() }).where(eq(talentProposals.id, id));
    await dropBlocked(tx, { proposalId: id });
    return { success: true };
  });
}

/** A proposal and its job, both held until the end of the transaction. `mine` is the check that it belongs to the person. */
async function holdProposal(tx: Tx, id: string, mine: ReturnType<typeof eq>): Promise<{ proposal: ProposalRow; job: typeof talentJobs.$inferSelect } | null> {
  const [found] = await tx.select({ jobId: talentProposals.jobId }).from(talentProposals).where(and(eq(talentProposals.id, id), mine));
  if (!found) return null;
  const [job] = await tx.select().from(talentJobs).where(eq(talentJobs.id, found.jobId)).for("update");
  const [proposal] = await tx.select().from(talentProposals).where(eq(talentProposals.id, id)).for("update");
  return job && proposal ? { job, proposal } : null;
}

type Offer = { id: string; letter: string; price: string; currency: FreelancerCurrency; deliveryDays: number; milestones: Milestone[]; validUntil: string | null; status: ProposalStatus; /** The client can no longer accept it. */ late: boolean; submittedAt: string | null; files: TalentFile[]; /** What an accepted one became. */ projectId: string | null };
const offerOf = (row: ProposalRow, files: Map<string, TalentFile[]>, projectId: string | null): Offer => ({
  projectId,
  id: row.id,
  files: files.get(row.id) ?? [],
  letter: row.letter,
  price: row.price,
  currency: row.currency as FreelancerCurrency,
  deliveryDays: row.deliveryDays,
  milestones: row.milestones as Milestone[],
  validUntil: row.validUntil,
  status: row.status as ProposalStatus,
  late: isLate(row),
  submittedAt: row.submittedAt,
});

export type OwnProposal = Offer & { adminReason: string | null; createdAt: string; job: { id: string; title: string; shortId: string; status: JobStatus; /** Its page opens. */ open: boolean; client: string | null; /** The agreed client can be reached on WhatsApp. */ whatsapp: boolean } };

const ownColumns = { row: talentProposals, projectId: talentProjects.id, title: talentJobs.title, shortId: talentJobs.shortId, jobStatus: talentJobs.status, open: sql<boolean>`${talentClients.userId} IS NOT NULL AND ${visibleJob}`, whatsapp: sql<boolean>`${talentJobs.whatsapp} IS NOT NULL`, client: talentClients.displayName };
const ownProposals = (where: ReturnType<typeof and>) =>
  db.select(ownColumns).from(talentProposals).innerJoin(talentJobs, eq(talentJobs.id, talentProposals.jobId)).leftJoin(talentClients, eq(talentClients.userId, talentProposals.clientId)).leftJoin(talentProjects, eq(talentProjects.proposalId, talentProposals.id)).where(where).orderBy(desc(talentProposals.createdAt)).limit(200);
const ownOf = ({ row, projectId, title, shortId, jobStatus, open, whatsapp, client }: Awaited<ReturnType<typeof ownProposals>>[number], files: Map<string, TalentFile[]>): OwnProposal => ({
  ...offerOf(row, files, projectId),
  adminReason: row.adminReason,
  createdAt: row.createdAt,
  job: { id: row.jobId, title, shortId, status: jobStatus as JobStatus, open, client, whatsapp: row.status === "accepted" && whatsapp },
});

export async function listOwnProposals(freelancerId: string): Promise<OwnProposal[]> {
  const rows = await ownProposals(eq(talentProposals.freelancerId, freelancerId));
  const files = await filesIn("proposal", rows.map(({ row }) => row.id));
  return rows.map((row) => ownOf(row, files));
}

/** The person's last proposal for a job, for its page. */
export async function getOwnProposal(freelancerId: string, jobId: string): Promise<OwnProposal | null> {
  const [row] = await ownProposals(and(eq(talentProposals.freelancerId, freelancerId), eq(talentProposals.jobId, jobId)));
  return row ? ownOf(row, await filesIn("proposal", [row.row.id])) : null;
}

/* ── The client ────────────────────────────────────────────────────────── */

export type JobProposal = Offer & {
  freelancer: { id: string; username: string; name: string; photoPath: string | null; jobTitle: string; country: string | null; city: string; ratingCount: number; ratingAverage: number | null; /** The profile page opens. */ open: boolean };
};

/** What reached the client, the shortlisted first. Refused texts and people who are paused or suspended are not in it. */
export async function listJobProposals(clientId: string, jobId: string): Promise<JobProposal[]> {
  if (!isUuid(jobId)) return [];
  const rows = await db
    .select({
      row: talentProposals,
      projectId: talentProjects.id,
      username: freelancers.username,
      name: freelancers.displayName,
      photoPath: freelancers.photoPath,
      jobTitle: freelancers.jobTitle,
      country: freelancers.country,
      city: freelancers.city,
      ratingCount: freelancers.ratingCount,
      ratingSum: freelancers.ratingSum,
      open: sql<boolean>`${visibleFreelancer}`,
    })
    .from(talentProposals)
    .innerJoin(freelancers, eq(freelancers.userId, talentProposals.freelancerId))
    .leftJoin(talentProjects, eq(talentProjects.proposalId, talentProposals.id))
    .where(
      and(
        eq(talentProposals.clientId, clientId),
        eq(talentProposals.jobId, jobId),
        or(eq(talentProposals.status, "accepted"), and(inArray(talentProposals.status, ["submitted", "shortlisted", "rejected"]), visibleFreelancer)),
      ),
    )
    .orderBy(sql`array_position(ARRAY['accepted', 'shortlisted', 'submitted', 'rejected'], ${talentProposals.status})`, desc(talentProposals.submittedAt), talentProposals.id)
    .limit(500);
  const files = await filesIn("proposal", rows.map(({ row }) => row.id));
  return rows.map(({ row, projectId, ratingSum, ...person }) => ({ ...offerOf(row, files, projectId), freelancer: { id: row.freelancerId, ...person, ratingAverage: ratingAverage(person.ratingCount, ratingSum) } }));
}

const stillThere = async (tx: Tx, freelancerId: string) => (await tx.select({ id: freelancers.userId }).from(freelancers).where(and(eq(freelancers.userId, freelancerId), visibleFreelancer))).length > 0;

export async function shortlistTalentProposal(clientId: string, id: string, shortlisted: boolean): Promise<OwnResult> {
  if (!isUuid(id)) return fail("not_found");
  const [from, to] = shortlisted ? ["submitted", "shortlisted"] : ["shortlisted", "submitted"];
  const moved = await db
    .update(talentProposals)
    .set({ status: to, updatedAt: now() })
    .where(and(eq(talentProposals.id, id), eq(talentProposals.clientId, clientId), inArray(talentProposals.status, [from!, to!])))
    .returning({ id: talentProposals.id });
  return moved.length > 0 ? { success: true } : fail("not_found");
}

/** Accepting makes the project and ends the other offers. Two at once accept one: the job's row is held. */
export async function decideTalentProposal(clientId: string, id: string, accept: boolean): Promise<OwnResult<{ projectId: string | null }>> {
  if (!isUuid(id)) return fail("not_found");
  return db.transaction(async (tx): Promise<OwnResult<{ projectId: string | null }>> => {
    const held = await holdProposal(tx, id, eq(talentProposals.clientId, clientId));
    if (!held || !WAITING_PROPOSAL.includes(held.proposal.status as ProposalStatus)) return fail("not_found");
    const { proposal, job } = held;
    if (accept) {
      if (job.status !== "open" && job.status !== "paused") return fail("not_found");
      if (!(await stillThere(tx, proposal.freelancerId))) return fail("not_found");
      if (isLate(proposal)) return fail("offer_ended");
    }
    await tx.update(talentProposals).set({ status: accept ? "accepted" : "rejected", decidedAt: now(), updatedAt: now() }).where(eq(talentProposals.id, id));
    let projectId: string | null = null;
    if (accept) {
      const { freelancerId, price, currency, deliveryDays } = proposal;
      projectId = await createProject(tx, { clientId, freelancerId, proposalId: id, jobId: job.id, title: job.title, description: job.description, price, currency, deliveryDays });
      await tx.update(talentJobs).set({ status: "in_progress", updatedAt: now() }).where(eq(talentJobs.id, job.id));
      await endWaitingProposals(tx, job.id);
    }
    const [client] = await tx.select({ name: talentClients.displayName }).from(talentClients).where(eq(talentClients.userId, clientId));
    await ringTalentBell(tx, proposal.freelancerId, accept ? "proposal_accepted" : "proposal_rejected", id, { title: job.title, name: client?.name, ref: projectId ?? undefined });
    return { success: true, projectId };
  });
}

/**
 * After an offer is accepted the two sides may reach each other: the client the
 * freelancer, and the freelancer the client when the client gave a number.
 */
export async function openDealWhatsapp(userId: string, proposalId: string, message: string): Promise<OwnResult<{ url: string }>> {
  if (!isUuid(proposalId)) return fail("not_found");
  const [deal] = await db
    .select({ clientId: talentProposals.clientId, client: talentJobs.whatsapp, freelancer: freelancers.whatsapp })
    .from(talentProposals)
    .innerJoin(talentJobs, eq(talentJobs.id, talentProposals.jobId))
    .innerJoin(freelancers, eq(freelancers.userId, talentProposals.freelancerId))
    .where(and(eq(talentProposals.id, proposalId), eq(talentProposals.status, "accepted"), or(eq(talentProposals.clientId, userId), eq(talentProposals.freelancerId, userId))));
  const number = deal && (deal.clientId === userId ? deal.freelancer : deal.client);
  return number ? { success: true, url: contactUrl("whatsapp", number, message.trim().slice(0, CONTACT_MESSAGE_MAX)) } : fail("not_found");
}
