import { and, db, desc, eq, freelancerRatings, freelancers, inArray, or, sql, talentClients, talentConversations, talentJobs, talentProjectEvents, talentProjects } from "@workspace/db";
import { ringTalentBell } from "./bell.server";
import { isSuspended, lockTalentUser, recordBlocked } from "./blocked.server";
import type { TalentBell, TalentFile } from "./chat.lib";
import { personOf, type ChatPerson, type ChatSide } from "./chat.server";
import { projectMoves, projectMoveSchema, type ProjectEventKind, type ProjectStatus } from "./deals.lib";
import { canUseFiles, filesIn, putFiles } from "./files.server";
import { isUuid, type FreelancerCurrency } from "./freelancers.lib";
import { addDays, talentToday } from "./jobs.lib";
import type { Tx } from "./lock.server";
import { fail, type OwnResult } from "./own.server";
import { talentSettings } from "./settings.server";
import { checkTalentText } from "./text-check.lib";

/**
 * Projects on talent.tallaby.com (ROADMAP.md F-189f, 0231). Server-only.
 * `userId` always comes from the SESSION, and only the two people of a project
 * see or move it. Tallaby takes no payment and never says one was made.
 */

const now = () => new Date().toISOString();
const isTheirs = (userId: string) => or(eq(talentProjects.clientId, userId), eq(talentProjects.freelancerId, userId));

/** The work starts from an accepted proposal or quote, in the same transaction. The database allows one for each. */
export async function createProject(tx: Tx, input: Omit<typeof talentProjects.$inferInsert, "id" | "dueOn" | "status"> & { deliveryDays: number }): Promise<string> {
  const { deliveryDays, ...project } = input;
  const [made] = await tx
    .insert(talentProjects)
    .values({ ...project, dueOn: addDays(talentToday(), deliveryDays) })
    .returning({ id: talentProjects.id });
  await tx.insert(talentProjectEvents).values({ projectId: made!.id, side: "hire", kind: "created" });
  return made!.id;
}

const BELLS: Partial<Record<ProjectStatus, TalentBell>> = {
  in_progress: "project_started",
  delivered: "project_delivered",
  revision_requested: "project_revision",
  completed: "project_completed",
  cancelled: "project_cancelled",
};
const eventOf = (to: ProjectStatus) => (to === "in_progress" ? "started" : to) as ProjectEventKind;

/** The name one side shows the other. */
async function nameOf(tx: Tx, userId: string, side: ChatSide): Promise<string | undefined> {
  const [row] =
    side === "hire"
      ? await tx.select({ name: talentClients.displayName }).from(talentClients).where(eq(talentClients.userId, userId))
      : await tx.select({ name: freelancers.displayName }).from(freelancers).where(eq(freelancers.userId, userId));
  return row?.name || undefined;
}

type ProjectRow = typeof talentProjects.$inferSelect;

/** Writes one step: the project, its history, its job and the other person's bell. The row is held. */
async function step(tx: Tx, project: ProjectRow, side: ChatSide, to: ProjectStatus, note: string): Promise<{ eventId: string; otherId: string }> {
  await tx
    .update(talentProjects)
    .set({ status: to, completedAt: to === "completed" ? now() : null, updatedAt: now() })
    .where(eq(talentProjects.id, project.id));
  const [event] = await tx.insert(talentProjectEvents).values({ projectId: project.id, side, kind: eventOf(to), note }).returning({ id: talentProjectEvents.id });
  // A job in progress ends with its project.
  if (project.jobId && (to === "completed" || to === "cancelled")) {
    await tx
      .update(talentJobs)
      .set({ status: to, updatedAt: now() })
      .where(and(eq(talentJobs.id, project.jobId), eq(talentJobs.status, "in_progress")));
  }
  const [me, otherId] = side === "hire" ? [project.clientId, project.freelancerId] : [project.freelancerId, project.clientId];
  await ringTalentBell(tx, otherId, BELLS[to]!, event!.id, { title: project.title, name: await nameOf(tx, me, side), ref: project.id });
  return { eventId: event!.id, otherId };
}

/** Start, deliver, ask for changes, complete or cancel. The two may share contact details by now, so only bad words are refused. */
export async function moveTalentProject(userId: string, id: string, input: unknown): Promise<OwnResult<{ eventId: string; otherId: string }>> {
  const parsed = projectMoveSchema.safeParse(input);
  if (!isUuid(id) || !parsed.success) return fail("invalid_input");
  const { to, note, fileIds } = parsed.data;
  return db.transaction(async (tx): Promise<OwnResult<{ eventId: string; otherId: string }>> => {
    await lockTalentUser(tx, userId);
    if (await isSuspended(tx, userId)) return fail("not_found");
    const [project] = await tx
      .select()
      .from(talentProjects)
      .where(and(eq(talentProjects.id, id), isTheirs(userId)))
      .for("update");
    if (!project) return fail("not_found");
    const side: ChatSide = project.clientId === userId ? "hire" : "work";
    if (!projectMoves(side, project.status as ProjectStatus).includes(to)) return fail("project_changed");
    const settings = await talentSettings(tx);
    const problem = checkTalentText(note, settings.blockedWords, "words");
    if (problem) {
      const field = { field: "note", ...problem };
      await recordBlocked(tx, userId, field, null, settings);
      return { success: false, error: "text_blocked", problem: field };
    }
    if (!(await canUseFiles(tx, userId, fileIds, null))) return fail("file_missing");
    const done = await step(tx, project, side, to, note);
    await putFiles(tx, userId, fileIds, { projectEventId: done.eventId });
    return { success: true, ...done };
  });
}

/** Someone leaves their side: unfinished work ends. Delivered work stays, so the client can still confirm and review it. */
export async function cancelOpenProjects(tx: Tx, userId: string, side: ChatSide): Promise<void> {
  const rows = await tx
    .select()
    .from(talentProjects)
    .where(and(eq(side === "hire" ? talentProjects.clientId : talentProjects.freelancerId, userId), inArray(talentProjects.status, ["pending", "in_progress", "revision_requested"])))
    .orderBy(talentProjects.id)
    .for("update");
  for (const project of rows) await step(tx, project, side, "cancelled", "");
}

/* ── Reading ───────────────────────────────────────────────────────────── */

export type ProjectCard = {
  id: string;
  title: string;
  /** What the reader is in it. */
  side: ChatSide;
  /** The other person's name, or null for someone who left. */
  person: string | null;
  price: string;
  currency: FreelancerCurrency;
  dueOn: string;
  status: ProjectStatus;
  /** Completed, and the client hasn't reviewed it. */
  toReview: boolean;
};

/** Both sides of one person, open ones first, then the last changed. */
export async function listTalentProjects(userId: string): Promise<ProjectCard[]> {
  const rows = await db
    .select({ project: talentProjects, client: talentClients.displayName, freelancer: freelancers.displayName, ratingId: freelancerRatings.id })
    .from(talentProjects)
    .innerJoin(freelancers, eq(freelancers.userId, talentProjects.freelancerId))
    .leftJoin(talentClients, eq(talentClients.userId, talentProjects.clientId))
    .leftJoin(freelancerRatings, eq(freelancerRatings.projectId, talentProjects.id))
    .where(isTheirs(userId))
    .orderBy(sql`${talentProjects.status} IN ('completed', 'cancelled')`, desc(talentProjects.updatedAt), talentProjects.id)
    .limit(200);
  return rows.map(({ project, client, freelancer, ratingId }) => {
    const side: ChatSide = project.clientId === userId ? "hire" : "work";
    return {
      id: project.id,
      title: project.title,
      side,
      person: (side === "hire" ? freelancer : client) || null,
      price: project.price,
      currency: project.currency as FreelancerCurrency,
      dueOn: project.dueOn,
      status: project.status as ProjectStatus,
      toReview: side === "hire" && project.status === "completed" && ratingId === null,
    };
  });
}

export type ProjectReview = { id: string; stars: number; comment: string | null; reply: string | null; hidden: boolean; reported: boolean; createdAt: string };
export type ProjectDetail = Omit<ProjectCard, "person" | "toReview"> & {
  person: ChatPerson;
  description: string;
  createdAt: string;
  conversationId: string | null;
  proposalId: string | null;
  events: { id: string; mine: boolean; kind: ProjectEventKind; note: string; at: string; files: TalentFile[] }[];
  review: ProjectReview | null;
};

export async function getTalentProject(userId: string, id: string): Promise<ProjectDetail | null> {
  if (!isUuid(id)) return null;
  const [project] = await db.select().from(talentProjects).where(and(eq(talentProjects.id, id), isTheirs(userId)));
  if (!project) return null;
  const side: ChatSide = project.clientId === userId ? "hire" : "work";
  const otherId = side === "hire" ? project.freelancerId : project.clientId;
  const [userLow, userHigh] = userId < otherId ? [userId, otherId] : [otherId, userId];
  const [person, events, [chat], [review]] = await Promise.all([
    personOf(otherId, side === "hire" ? "work" : "hire"),
    db.select().from(talentProjectEvents).where(eq(talentProjectEvents.projectId, id)).orderBy(desc(talentProjectEvents.createdAt), talentProjectEvents.id).limit(200),
    db.select({ id: talentConversations.id }).from(talentConversations).where(and(eq(talentConversations.userLow, userLow), eq(talentConversations.userHigh, userHigh))),
    db.select().from(freelancerRatings).where(eq(freelancerRatings.projectId, id)),
  ]);
  const files = await filesIn("projectEvent", events.map((event) => event.id));
  return {
    id,
    side,
    person,
    title: project.title,
    description: project.description,
    price: project.price,
    currency: project.currency as FreelancerCurrency,
    dueOn: project.dueOn,
    status: project.status as ProjectStatus,
    createdAt: project.createdAt,
    conversationId: chat?.id ?? null,
    proposalId: project.proposalId,
    events: events.map((event) => ({ id: event.id, mine: event.side === side, kind: event.kind as ProjectEventKind, note: event.note, at: event.createdAt, files: files.get(event.id) ?? [] })),
    review: review
      ? { id: review.id, stars: review.stars, comment: review.comment, reply: review.reply, hidden: review.hiddenAt !== null, reported: review.reportedAt !== null, createdAt: review.createdAt }
      : null,
  };
}
