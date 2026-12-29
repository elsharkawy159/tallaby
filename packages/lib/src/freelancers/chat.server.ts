import { and, asc, count, db, desc, eq, freelancers, freelancerServices, gt, inArray, isNull, lt, ne, or, sql, talentChatReports, talentClients, talentConversationMembers as members, talentConversations as conversations, talentMessages as messages, talentProposals, users } from "@workspace/db";
import { alias } from "drizzle-orm/pg-core";
import type { z } from "zod";
import { escapeLikePattern } from "../souq/souq-search.lib";
import { freelancerProblem, lockTalentUser, recordBlocked, talentPausedUntil } from "./blocked.server";
import { CHAT_MAX_NEW_PER_DAY, CHAT_PAGE_SIZE, CHAT_SPLIT_MINUTES, chatReportSchema, talentMessageSchema, type ChatAbout, type TalentFile } from "./chat.lib";
import { cardsIn, type ChatCard } from "./deals.server";
import { canUseFiles, filesIn, putFiles } from "./files.server";
import { isUuid, serviceSlug } from "./freelancers.lib";
import { jobSlug } from "./jobs.lib";
import { getJobViewer, visibleJob } from "./jobs.server";
import type { Tx } from "./lock.server";
import { fail, type OwnResult } from "./own.server";
import { visibleFreelancer, visibleService } from "./seller.server";
import { talentSettings } from "./settings.server";
import { checkTalentText, type TalentTextProblem } from "./text-check.lib";

/**
 * Live chat on talent.tallaby.com (ROADMAP.md F-189e, 0230). Server-only. The
 * person always comes from the SESSION and every query goes through their own
 * row in `talent_conversation_members`: someone else's conversation and one that
 * doesn't exist give the same answer.
 *
 * A pair has one conversation, whatever started it. Contact details are refused
 * until a proposal or a quote between the two is accepted; bad words always are. A refused
 * message isn't kept: it stays in the sender's box.
 *
 * Locks are taken in one order: the person, then the conversation.
 */

type Q = Tx | typeof db;
export type ChatSide = "work" | "hire";
const other = alias(members, "other");
const pairOf = (a: string, b: string) => (a < b ? { userLow: a, userHigh: b } : { userLow: b, userHigh: a });
const pairIs = (a: string, b: string) => {
  const { userLow, userHigh } = pairOf(a, b);
  return and(eq(conversations.userLow, userLow), eq(conversations.userHigh, userHigh));
};

/* ── Who may start one ─────────────────────────────────────────────────── */

type Start = { otherId: string; /** The side of the person who starts it. */ side: ChatSide; about: { jobId?: string; serviceId?: string; proposalId?: string }; title: string | null };

/**
 * A client may write to any freelancer whose page is open, and to anyone who
 * sent them a proposal. A freelancer may write first only to a client who
 * invited, shortlisted or accepted them, so nobody mails every open job.
 */
async function startOf(q: Q, userId: string, { kind, id }: ChatAbout): Promise<Start | null> {
  if (!isUuid(id)) return null;
  if (kind === "freelancer") {
    if (id === userId) return null;
    const [row] = await q.select({ id: freelancers.userId }).from(freelancers).where(and(eq(freelancers.userId, id), visibleFreelancer));
    return row ? { otherId: row.id, side: "hire", about: {}, title: null } : null;
  }
  if (kind === "service") {
    const [row] = await q
      .select({ ownerId: freelancers.userId, title: freelancerServices.title })
      .from(freelancerServices)
      .innerJoin(freelancers, eq(freelancers.userId, freelancerServices.freelancerId))
      .where(and(eq(freelancerServices.id, id), visibleService, ne(freelancers.userId, userId)));
    return row ? { otherId: row.ownerId, side: "hire", about: { serviceId: id }, title: row.title } : null;
  }
  if (kind === "proposal") {
    const proposal = await q.query.talentProposals.findFirst({ where: eq(talentProposals.id, id), with: { job: { columns: { title: true } } } });
    if (!proposal) return null;
    const { clientId, freelancerId, status, job } = proposal;
    if (clientId === userId && ["submitted", "shortlisted", "accepted"].includes(status)) return { otherId: freelancerId, side: "hire", about: { proposalId: id }, title: job.title };
    if (freelancerId === userId && ["shortlisted", "accepted"].includes(status)) return { otherId: clientId, side: "work", about: { proposalId: id }, title: job.title };
    return null;
  }
  const job = await q.query.talentJobs.findFirst({ where: (row) => eq(row.id, id), columns: { clientId: true, title: true, shortId: true } });
  if (!job || job.clientId === userId || !(await getJobViewer(userId, id)).invited || !(await isOpenJob(q, id))) return null;
  return { otherId: job.clientId, side: "work", about: { jobId: id }, title: job.title };
}

async function isOpenJob(q: Q, id: string): Promise<boolean> {
  const rows = [...((await q.execute(sql`SELECT 1 FROM talent_jobs WHERE talent_jobs.id = ${id} AND ${visibleJob}`)) as Iterable<unknown>)];
  return rows.length > 0;
}

/** Why this person can't write as this side, or null. A freelancer who paused the profile may still answer. */
export async function senderProblem(q: Q, userId: string, side: ChatSide): Promise<Parameters<typeof fail>[0] | null> {
  const [account] = await q.select({ suspended: users.isSuspended }).from(users).where(eq(users.id, userId));
  if (!account || account.suspended) return "not_found";
  if (side === "hire") {
    const [client] = await q.select({ id: talentClients.userId }).from(talentClients).where(eq(talentClients.userId, userId));
    return client ? null : "client_needed";
  }
  const problem = await freelancerProblem(q, userId);
  return problem === "not_found" || problem === "paused_by_admin" ? problem : null;
}

/** Work was agreed between the two, so they may share a number, a link or an InstaPay name. */
async function hasDeal(q: Q, a: string, b: string): Promise<boolean> {
  const rows = [
    ...((await q.execute(sql`
      SELECT 1 FROM talent_projects p
       WHERE p.status <> 'cancelled'
         AND ((p.client_id = ${a} AND p.freelancer_id = ${b}) OR (p.client_id = ${b} AND p.freelancer_id = ${a}))
       LIMIT 1`)) as Iterable<unknown>),
  ];
  return rows.length > 0;
}

/** One of the two blocked the other. Proposals and invitations ask too. */
export async function isBlockedPair(q: Q, a: string, b: string): Promise<boolean> {
  const [row] = await q
    .select({ id: conversations.id })
    .from(conversations)
    .innerJoin(members, eq(members.conversationId, conversations.id))
    .where(and(pairIs(a, b), sql`${members.blockedAt} IS NOT NULL`))
    .limit(1);
  return row !== undefined;
}

/** One blocked the other, or Admin stopped their conversation. */
export async function isStoppedPair(q: Q, a: string, b: string): Promise<boolean> {
  const [closed] = await q.select({ id: conversations.id }).from(conversations).where(and(pairIs(a, b), sql`${conversations.closedAt} IS NOT NULL`));
  return closed !== undefined || isBlockedPair(q, a, b);
}

/** What the page to write a first message shows, or the conversation the two already have. */
export type NewChat = { conversationId: string | null; needsClient: boolean; person: ChatPerson; title: string | null };

export async function getNewChat(userId: string, about: ChatAbout): Promise<NewChat | null> {
  const start = await startOf(db, userId, about);
  if (!start) return null;
  const [[existing], needs, person] = await Promise.all([
    db.select({ id: conversations.id }).from(conversations).where(pairIs(userId, start.otherId)),
    senderProblem(db, userId, start.side),
    personOf(start.otherId, start.side === "hire" ? "work" : "hire"),
  ]);
  if (needs && needs !== "client_needed") return null;
  return { conversationId: existing?.id ?? null, needsClient: needs === "client_needed", person, title: start.title };
}

/* ── Sending ───────────────────────────────────────────────────────────── */

/** The message alone, then with the sender's last ones: "0101", "2345678" is one number. */
function messageProblem(body: string, recent: string[], deal: boolean, blockedWords: string[]): TalentTextProblem | null {
  if (!body) return null;
  if (deal) return checkTalentText(body, blockedWords, "words");
  return checkTalentText(body, blockedWords) ?? (recent.length > 0 ? checkTalentText([...recent, body].join("\n"), [], "contact") : null);
}

/** A request or a quote that travels with a message. */
type Card = {
  /** What the sender has to be: a request comes from a client, a quote from a freelancer. */
  side: ChatSide;
  /** Its own short text, checked like the message. */
  title?: string;
  /** Says why it can't be sent, or answers with what to write once the message is saved. `side` is the sender's in the conversation. */
  prepare: (tx: Tx, chat: { otherId: string; side: ChatSide }) => Promise<Parameters<typeof fail>[0] | (() => Promise<void>)>;
};

export async function sendTalentMessage(userId: string, input: unknown): Promise<OwnResult<{ conversationId: string; otherId: string }>> {
  const parsed = talentMessageSchema.safeParse(input);
  return parsed.success ? deliverMessage(userId, parsed.data) : fail("invalid_input");
}

/** Checks a message and delivers it in the same transaction. Sending the same `id` again delivers it once. */
export async function deliverMessage(userId: string, message: z.output<typeof talentMessageSchema>, card?: Card): Promise<OwnResult<{ conversationId: string; otherId: string }>> {
  const { id, conversationId, about, body, fileIds } = message;
  return db.transaction(async (tx): Promise<OwnResult<{ conversationId: string; otherId: string }>> => {
    await lockTalentUser(tx, userId);
    const [again] = await tx
      .select({ senderId: messages.senderId, conversationId: messages.conversationId, low: conversations.userLow, high: conversations.userHigh })
      .from(messages)
      .innerJoin(conversations, eq(conversations.id, messages.conversationId))
      .where(eq(messages.id, id));
    if (again) return again.senderId === userId ? { success: true, conversationId: again.conversationId, otherId: again.low === userId ? again.high : again.low } : fail("invalid_input");

    const start = about ? await startOf(tx, userId, about) : null;
    if (!conversationId && !start) return fail("not_found");
    const [chat] = await tx
      .select()
      .from(conversations)
      .where(conversationId ? and(eq(conversations.id, conversationId), or(eq(conversations.userLow, userId), eq(conversations.userHigh, userId))) : pairIs(userId, start!.otherId))
      .for("update");
    if (conversationId && !chat) return fail("not_found");
    const otherId = chat ? (chat.userLow === userId ? chat.userHigh : chat.userLow) : start!.otherId;
    // What the page says it is about counts only when it is about this person.
    const context = start?.otherId === otherId ? start.about : {};

    let side: ChatSide = start?.side ?? "hire";
    let recent: string[] = [];
    if (chat) {
      if (chat.closedAt) return fail("chat_closed");
      const people = await tx.select().from(members).where(eq(members.conversationId, chat.id));
      const me = people.find((one) => one.userId === userId);
      if (!me) return fail("not_found");
      if (me.blockedAt) return fail("person_blocked");
      if (people.some((one) => one.blockedAt)) return fail("chat_blocked");
      side = me.side as ChatSide;
      recent = (
        await tx
          .select({ body: messages.body })
          .from(messages)
          .where(and(eq(messages.conversationId, chat.id), eq(messages.senderId, userId), gt(messages.createdAt, sql`now() - make_interval(mins => ${CHAT_SPLIT_MINUTES}::int)`), ne(messages.body, "")))
          .orderBy(desc(messages.seq))
          .limit(10)
      )
        .map((row) => row.body)
        .reverse();
    } else {
      const [started] = await tx.select({ count: count() }).from(messages).where(and(eq(messages.senderId, userId), eq(messages.seq, 1), gt(messages.createdAt, sql`now() - interval '24 hours'`)));
      if ((started?.count ?? 0) >= CHAT_MAX_NEW_PER_DAY) return fail("chat_limit");
    }
    const refused = (await senderProblem(tx, userId, side)) ?? (card && card.side !== side ? await senderProblem(tx, userId, card.side) : null);
    if (refused) return fail(refused);
    if (await talentPausedUntil(userId, tx)) return fail("sending_paused");

    const settings = await talentSettings(tx);
    const deal = await hasDeal(tx, userId, otherId);
    const inTitle = card?.title ? messageProblem(card.title, [], deal, settings.blockedWords) : null;
    const problem = inTitle ?? messageProblem(body, recent, deal, settings.blockedWords);
    if (problem) {
      const field = { field: inTitle ? "title" : "message", ...problem };
      await recordBlocked(tx, userId, field, null, settings);
      return { success: false, error: "text_blocked", problem: field };
    }
    if (!(await canUseFiles(tx, userId, fileIds, null))) return fail("file_missing");

    const attach = await card?.prepare(tx, { otherId, side });
    if (typeof attach === "string") return fail(attach);

    const target = chat ?? (await openPair(tx, userId, otherId, side));
    if (!target) return fail("chat_blocked");
    const seq = target.lastSeq + 1;
    await tx.insert(messages).values({ id, conversationId: target.id, senderId: userId, seq, body, ...context });
    await putFiles(tx, userId, fileIds, { messageId: id });
    await attach?.();
    await tx.update(conversations).set({ lastSeq: seq, lastMessageAt: sql`now()` }).where(eq(conversations.id, target.id));
    // Someone who answers has read what came before.
    await tx.update(members).set({ readSeq: seq }).where(and(eq(members.conversationId, target.id), eq(members.userId, userId)));
    return { success: true, conversationId: target.id, otherId };
  });
}

/** The pair's conversation, held. Both may write their first message at once: one row is made and both use it. */
async function openPair(tx: Tx, userId: string, otherId: string, side: ChatSide): Promise<{ id: string; lastSeq: number } | null> {
  await tx.insert(conversations).values(pairOf(userId, otherId)).onConflictDoNothing();
  const [chat] = await tx.select().from(conversations).where(pairIs(userId, otherId)).for("update");
  await tx
    .insert(members)
    .values([
      { conversationId: chat!.id, userId, side },
      { conversationId: chat!.id, userId: otherId, side: side === "hire" ? "work" : "hire" },
    ])
    .onConflictDoNothing();
  const [stopped] = await tx.select({ id: members.userId }).from(members).where(and(eq(members.conversationId, chat!.id), sql`${members.blockedAt} IS NOT NULL`));
  return stopped || chat!.closedAt ? null : chat!;
}

/* ── Reading ───────────────────────────────────────────────────────────── */

export type ChatPerson = { id: string; /** Null for someone who left. */ name: string | null; photoPath: string | null; /** Their public page, when it opens. */ username: string | null };

const personColumns = {
  freelancer: freelancers.displayName,
  photoPath: freelancers.photoPath,
  username: freelancers.username,
  open: sql<boolean>`coalesce(${visibleFreelancer}, false)`,
  gone: sql<boolean>`${freelancers.deletedAt} IS NOT NULL`,
  client: talentClients.displayName,
};
type PersonRow = { freelancer: string | null; photoPath: string | null; username: string | null; open: boolean; gone: boolean; client: string | null };
const personFrom = (id: string, side: ChatSide, row: PersonRow): ChatPerson => {
  const freelancer = row.gone ? null : row.freelancer;
  return side === "work" ? { id, name: freelancer, photoPath: row.gone ? null : row.photoPath, username: row.open ? row.username : null } : { id, name: row.client, photoPath: null, username: null };
};

export async function personOf(id: string, side: ChatSide): Promise<ChatPerson> {
  const [row] = await db.select(personColumns).from(users).leftJoin(freelancers, eq(freelancers.userId, users.id)).leftJoin(talentClients, eq(talentClients.userId, users.id)).where(eq(users.id, id));
  return row ? personFrom(id, side, row) : { id, name: null, photoPath: null, username: null };
}

export type ChatRow = { id: string; person: ChatPerson; last: { body: string; mine: boolean; files: number }; at: string; unread: number };

/** Their conversations, the newest first. `q` looks in names and messages. */
export async function listTalentChats(userId: string, q = ""): Promise<ChatRow[]> {
  const like = `%${escapeLikePattern(q.trim().slice(0, 60))}%`;
  const last = alias(messages, "last_message");
  const rows = await db
    .select({
      id: conversations.id,
      at: conversations.lastMessageAt,
      otherId: other.userId,
      side: other.side,
      body: last.body,
      senderId: last.senderId,
      files: sql<number>`(SELECT count(*)::int FROM talent_files tf WHERE tf.message_id = ${last.id})`,
      unread: sql<number>`(SELECT count(*)::int FROM talent_messages um WHERE um.conversation_id = ${conversations.id} AND um.seq > ${members.readSeq} AND um.sender_id <> ${userId})`,
      ...personColumns,
    })
    .from(members)
    .innerJoin(conversations, eq(conversations.id, members.conversationId))
    .innerJoin(other, and(eq(other.conversationId, conversations.id), ne(other.userId, userId)))
    .innerJoin(last, and(eq(last.conversationId, conversations.id), eq(last.seq, conversations.lastSeq)))
    .leftJoin(freelancers, eq(freelancers.userId, other.userId))
    .leftJoin(talentClients, eq(talentClients.userId, other.userId))
    .where(
      and(
        eq(members.userId, userId),
        q.trim()
          ? sql`(CASE ${other.side} WHEN 'work' THEN ${freelancers.displayName} ELSE ${talentClients.displayName} END ILIKE ${like}
              OR EXISTS (SELECT 1 FROM talent_messages sm WHERE sm.conversation_id = ${conversations.id} AND sm.body ILIKE ${like}))`
          : undefined,
      ),
    )
    .orderBy(desc(conversations.lastMessageAt), conversations.id)
    .limit(100);
  return rows.map(({ id, at, otherId, side, body, senderId, files, unread, ...person }) => ({
    id,
    at,
    person: personFrom(otherId, side as ChatSide, person),
    last: { body: body.slice(0, 160), mine: senderId === userId, files },
    unread,
  }));
}

/** Conversations with something new, for the menu. One they blocked doesn't count. */
export async function countUnreadChats(userId: string): Promise<number> {
  const [row] = await db
    .select({ count: count() })
    .from(members)
    .innerJoin(conversations, eq(conversations.id, members.conversationId))
    .where(and(eq(members.userId, userId), gt(conversations.lastSeq, members.readSeq), isNull(members.blockedAt)));
  return row?.count ?? 0;
}

export type ChatMessage = {
  id: string;
  seq: number;
  mine: boolean;
  body: string;
  at: string;
  files: TalentFile[];
  about: { kind: "job" | "service" | "proposal"; title: string; /** Its page, for this person. Null when it no longer opens. */ href: string | null } | null;
};
export type ChatState = {
  id: string;
  person: ChatPerson;
  /** Why nobody can write, or null. */
  stopped: "closed" | "blocked_by_me" | "blocked" | null;
  /** Contact details may be sent. */
  deal: boolean;
  /** The other person has read up to this message. */
  otherRead: number;
  messages: ChatMessage[];
  /** Requests and quotes, by the message that carries them. Read whole each time: an answer changes an old one. */
  cards: ChatCard[];
  /** The reader is its freelancer and may send a quote. */
  canQuote: boolean;
  /** Older messages exist before the first one here. */
  more: boolean;
};

/**
 * One conversation: its last messages, those `before` a number, or those `after`
 * one (up to a page; ask again from the last). Null when it isn't theirs.
 */
export async function getTalentChat(userId: string, conversationId: string, range: { before?: number; after?: number } = {}): Promise<ChatState | null> {
  if (!isUuid(conversationId)) return null;
  const [chat] = await db
    .select({ closedAt: conversations.closedAt, myBlock: members.blockedAt, otherId: other.userId, side: other.side, otherBlock: other.blockedAt, otherRead: other.readSeq, ...personColumns })
    .from(members)
    .innerJoin(conversations, eq(conversations.id, members.conversationId))
    .innerJoin(other, and(eq(other.conversationId, conversations.id), ne(other.userId, userId)))
    .leftJoin(freelancers, eq(freelancers.userId, other.userId))
    .leftJoin(talentClients, eq(talentClients.userId, other.userId))
    .where(and(eq(members.conversationId, conversationId), eq(members.userId, userId)));
  if (!chat) return null;
  const { closedAt, myBlock, otherId, side, otherBlock, otherRead, ...person } = chat;
  const forward = range.after !== undefined;
  const [rows, deal, cards] = await Promise.all([
    db.query.talentMessages.findMany({
      where: and(eq(messages.conversationId, conversationId), forward ? gt(messages.seq, range.after!) : range.before !== undefined ? lt(messages.seq, range.before) : undefined),
      orderBy: forward ? asc(messages.seq) : desc(messages.seq),
      limit: CHAT_PAGE_SIZE + 1,
    }),
    hasDeal(db, userId, otherId),
    cardsIn(userId, conversationId),
  ]);
  const page = rows.slice(0, CHAT_PAGE_SIZE);
  if (!forward) page.reverse();
  return {
    id: conversationId,
    person: personFrom(otherId, side as ChatSide, person),
    stopped: closedAt ? "closed" : myBlock ? "blocked_by_me" : otherBlock ? "blocked" : null,
    deal,
    otherRead,
    messages: await withDetails(userId, page),
    cards,
    canQuote: side === "hire",
    more: !forward && rows.length > CHAT_PAGE_SIZE,
  };
}

/** Files and what each message is about, in one query each. */
async function withDetails(userId: string, rows: (typeof messages.$inferSelect)[]): Promise<ChatMessage[]> {
  const ids = (key: "jobId" | "serviceId" | "proposalId") => [...new Set(rows.flatMap((row) => row[key] ?? []))];
  const [jobIds, serviceIds, proposalIds] = [ids("jobId"), ids("serviceId"), ids("proposalId")];
  const [files, jobs, services, proposals] = await Promise.all([
    filesIn("message", rows.map((row) => row.id)),
    jobIds.length > 0 ? db.query.talentJobs.findMany({ where: (job) => inArray(job.id, jobIds), columns: { id: true, title: true, shortId: true, clientId: true, status: true } }) : [],
    serviceIds.length > 0 ? db.select({ id: freelancerServices.id, title: freelancerServices.title, shortId: freelancerServices.shortId, open: sql<boolean>`${visibleService}` }).from(freelancerServices).innerJoin(freelancers, eq(freelancers.userId, freelancerServices.freelancerId)).where(inArray(freelancerServices.id, serviceIds)) : [],
    proposalIds.length > 0 ? db.query.talentProposals.findMany({ where: inArray(talentProposals.id, proposalIds), columns: { id: true, jobId: true, clientId: true }, with: { job: { columns: { title: true } } } }) : [],
  ]);
  const aboutOf = ({ jobId, serviceId, proposalId }: (typeof rows)[number]): ChatMessage["about"] => {
    const job = jobs.find((one) => one.id === jobId);
    if (job) return { kind: "job", title: job.title, href: job.clientId === userId ? `/dashboard/jobs/${job.id}` : job.status === "open" ? `/jobs/${jobSlug(job.title, job.shortId)}` : null };
    const service = services.find((one) => one.id === serviceId);
    if (service) return { kind: "service", title: service.title, href: service.open ? `/services/${serviceSlug(service.title, service.shortId)}` : null };
    const proposal = proposals.find((one) => one.id === proposalId);
    if (proposal) return { kind: "proposal", title: proposal.job.title, href: proposal.clientId === userId ? `/dashboard/jobs/${proposal.jobId}` : "/dashboard/proposals" };
    return null;
  };
  return rows.map((row) => ({ id: row.id, seq: row.seq, mine: row.senderId === userId, body: row.body, at: row.createdAt, files: files.get(row.id) ?? [], about: aboutOf(row) }));
}

/** They have seen everything up to `seq`. Answers with the other person when that is new, so their page can say so. */
export async function readTalentChat(userId: string, conversationId: string, seq: number): Promise<string | null> {
  if (!isUuid(conversationId) || !Number.isInteger(seq) || seq < 1) return null;
  const [moved] = await db
    .update(members)
    .set({ readSeq: sql`least(${seq}::int, (SELECT c.last_seq FROM talent_conversations c WHERE c.id = ${conversationId}))` })
    .where(and(eq(members.conversationId, conversationId), eq(members.userId, userId), lt(members.readSeq, seq)))
    .returning({ readSeq: members.readSeq });
  return moved ? otherIn(userId, conversationId) : null;
}

async function otherIn(userId: string, conversationId: string): Promise<string | null> {
  const [row] = await db.select({ id: members.userId }).from(members).where(and(eq(members.conversationId, conversationId), ne(members.userId, userId)));
  return row?.id ?? null;
}

/* ── Blocking and reporting ────────────────────────────────────────────── */

/** Nobody can write until the same person unblocks. */
export async function setChatBlocked(userId: string, conversationId: string, blocked: boolean): Promise<OwnResult<{ otherId: string | null }>> {
  if (!isUuid(conversationId)) return fail("not_found");
  const rows = await db
    .update(members)
    .set({ blockedAt: blocked ? new Date().toISOString() : null })
    .where(and(eq(members.conversationId, conversationId), eq(members.userId, userId)))
    .returning({ id: members.userId });
  return rows.length > 0 ? { success: true, otherId: await otherIn(userId, conversationId) } : fail("not_found");
}

/** Lets our team read this conversation. Reporting twice is one report while the first waits. */
export async function reportTalentChat(userId: string, conversationId: string, reason: unknown): Promise<OwnResult> {
  const parsed = chatReportSchema.safeParse(reason);
  if (!parsed.success) return fail("invalid_input");
  if (!isUuid(conversationId) || !(await isMine(userId, conversationId))) return fail("not_found");
  await db.insert(talentChatReports).values({ conversationId, reporterId: userId, reason: parsed.data }).onConflictDoNothing();
  return { success: true };
}

async function isMine(userId: string, conversationId: string): Promise<boolean> {
  const rows = await db.select({ id: members.userId }).from(members).where(and(eq(members.conversationId, conversationId), eq(members.userId, userId)));
  return rows.length > 0;
}

/* ── Unread messages by email ──────────────────────────────────────────── */

const UNREAD_AFTER_MINUTES = 10;
const MAIL_BATCH = 50;

export type UnreadChatMail = { conversationId: string; userId: string; seq: number };

/**
 * Takes the people to mail about a message they haven't read for 10 minutes: at
 * most once an hour for each conversation, and once for each message. Taking
 * marks them, so two servers never mail the same one.
 */
export async function takeUnreadChatMail(): Promise<UnreadChatMail[]> {
  const rows = await db.execute(sql`
    WITH due AS (
      SELECT m.conversation_id, m.user_id, c.last_seq
        FROM talent_conversation_members m
        JOIN talent_conversations c ON c.id = m.conversation_id
        JOIN users u ON u.id = m.user_id AND NOT coalesce(u.is_suspended, false)
        LEFT JOIN talent_preferences p ON p.user_id = m.user_id
       WHERE c.last_seq > greatest(m.read_seq, m.emailed_seq)
         AND c.last_message_at > now() - interval '3 days'
         AND m.blocked_at IS NULL
         AND coalesce(p.message_emails, true)
         AND (m.emailed_at IS NULL OR m.emailed_at < now() - interval '1 hour')
         AND EXISTS (SELECT 1 FROM talent_messages x WHERE x.conversation_id = m.conversation_id AND x.seq > greatest(m.read_seq, m.emailed_seq)
                       AND x.sender_id <> m.user_id AND x.created_at < now() - make_interval(mins => ${UNREAD_AFTER_MINUTES}::int))
       ORDER BY c.last_message_at
       LIMIT ${MAIL_BATCH}
         FOR UPDATE OF m SKIP LOCKED
    )
    UPDATE talent_conversation_members m SET emailed_at = now(), emailed_seq = due.last_seq
      FROM due WHERE m.conversation_id = due.conversation_id AND m.user_id = due.user_id
    RETURNING m.conversation_id AS "conversationId", m.user_id AS "userId", m.emailed_seq AS seq`);
  return [...(rows as Iterable<UnreadChatMail>)];
}

/** An email that could not be sent is due again an hour later, unless a newer one took its place. */
export async function returnUnreadChatMail({ conversationId, userId, seq }: UnreadChatMail): Promise<void> {
  await db.update(members).set({ emailedSeq: 0 }).where(and(eq(members.conversationId, conversationId), eq(members.userId, userId), eq(members.emailedSeq, seq)));
}
