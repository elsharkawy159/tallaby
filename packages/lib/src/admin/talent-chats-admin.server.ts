import { alias, type AnyPgColumn } from "drizzle-orm/pg-core";
import { and, asc, db, desc, eq, freelancers, isNotNull, isNull, ne, sql, talentChatReports as reports, talentClients, talentConversationMembers as members, talentConversations, talentFiles, talentMessages } from "@workspace/db";
import { signedLink } from "../freelancers/files.server";
import { isUuid } from "../freelancers/freelancers.lib";
import type { Tx } from "../freelancers/lock.server";
import { AdminActorError, assertAdminActor, writeAdminAudit } from "./guard.server";
import type { AdminAuditAction } from "./admin.lib";

/**
 * Admin › Freelancers › Reported chats (ROADMAP.md F-189e, 0230). A private
 * conversation opens only from a report that is still open, and every opening is
 * an audit row. The list never holds what was written.
 */

export type TalentChatAdminError = "not_admin" | "not_found" | "changed";
type Refused = { success: false; error: TalentChatAdminError };
const fail = (error: TalentChatAdminError): Refused => ({ success: false, error });
const now = () => new Date().toISOString();
const LEFT = "Someone who left";

async function asAdmin<T>(adminId: string, work: (tx: Tx) => Promise<T | Refused>): Promise<T | Refused> {
  try {
    return await db.transaction(async (tx) => {
      await assertAdminActor(tx, adminId);
      return work(tx);
    });
  } catch (error) {
    if (error instanceof AdminActorError) return fail("not_admin");
    throw error;
  }
}

const audit = (tx: Tx, actorId: string, action: AdminAuditAction, conversationId: string, after: Record<string, unknown>) =>
  writeAdminAudit(tx, { actorId, sellerId: null, targetType: "talent_conversation", targetId: conversationId, action, before: {}, after, reason: "A person of this conversation reported it" });

export type AdminChatReport = { id: string; reason: string; createdAt: string; resolvedAt: string | null; reporter: string; about: string; /** When the reported person is a freelancer, to find them. */ freelancer: boolean; messages: number; stopped: boolean };

export async function listTalentChatReports(view: "open" | "resolved"): Promise<AdminChatReport[]> {
  const [reporter, person] = [alias(members, "reporter"), alias(members, "person")];
  const name = (side: AnyPgColumn, id: AnyPgColumn) => sql<string>`coalesce(CASE ${side} WHEN 'work' THEN (SELECT f.display_name FROM freelancers f WHERE f.user_id = ${id}) ELSE (SELECT c.display_name FROM talent_clients c WHERE c.user_id = ${id}) END, ${LEFT})`;
  const rows = await db
    .select({
      id: reports.id,
      reason: reports.reason,
      createdAt: reports.createdAt,
      resolvedAt: reports.resolvedAt,
      reporter: name(reporter.side, reporter.userId),
      about: name(person.side, person.userId),
      side: person.side,
      messages: talentConversations.lastSeq,
      stopped: sql<boolean>`${talentConversations.closedAt} IS NOT NULL`,
    })
    .from(reports)
    .innerJoin(talentConversations, eq(talentConversations.id, reports.conversationId))
    .innerJoin(reporter, and(eq(reporter.conversationId, reports.conversationId), eq(reporter.userId, reports.reporterId)))
    .innerJoin(person, and(eq(person.conversationId, reports.conversationId), ne(person.userId, reports.reporterId)))
    .where(view === "open" ? isNull(reports.resolvedAt) : isNotNull(reports.resolvedAt))
    .orderBy(view === "open" ? asc(reports.createdAt) : desc(reports.resolvedAt), reports.id)
    .limit(100);
  return rows.map(({ side, ...row }) => ({ ...row, freelancer: side === "work" }));
}

/** The report, held, while it is open. */
async function openReport(tx: Tx, id: string) {
  const [row] = await tx.select().from(reports).where(and(eq(reports.id, id), isNull(reports.resolvedAt))).for("update");
  return row ?? null;
}

export type AdminChatMessage = { id: string; from: string; reporter: boolean; body: string; at: string; files: { name: string; url: string | null }[] };
const READ_LIMIT = 200;

/** The last messages, with links to their files that work for 5 minutes. */
export async function readReportedChat(adminId: string, reportId: string): Promise<{ success: true; messages: AdminChatMessage[]; more: boolean } | Refused> {
  if (!isUuid(reportId)) return fail("not_found");
  const read = await asAdmin(adminId, async (tx) => {
    const report = await openReport(tx, reportId);
    if (!report) return fail("changed");
    const rows = await tx
      .select({ message: talentMessages, side: members.side, freelancer: freelancers.displayName, client: talentClients.displayName })
      .from(talentMessages)
      .leftJoin(members, and(eq(members.conversationId, talentMessages.conversationId), eq(members.userId, talentMessages.senderId)))
      .leftJoin(freelancers, eq(freelancers.userId, talentMessages.senderId))
      .leftJoin(talentClients, eq(talentClients.userId, talentMessages.senderId))
      .where(eq(talentMessages.conversationId, report.conversationId))
      .orderBy(desc(talentMessages.seq))
      .limit(READ_LIMIT + 1);
    const files = await tx
      .select({ messageId: talentFiles.messageId, name: talentFiles.name, path: talentFiles.path, type: talentFiles.type })
      .from(talentFiles)
      .innerJoin(talentMessages, eq(talentMessages.id, talentFiles.messageId))
      .where(eq(talentMessages.conversationId, report.conversationId));
    await audit(tx, adminId, "open_talent_chat", report.conversationId, { reportId, messages: Math.min(rows.length, READ_LIMIT) });
    return { success: true as const, reporterId: report.reporterId, rows, files };
  });
  if (!read.success) return read;
  const messages = await Promise.all(
    read.rows
      .slice(0, READ_LIMIT)
      .reverse()
      .map(async ({ message, side, freelancer, client }) => ({
        id: message.id,
        from: (side === "work" ? freelancer : client) || LEFT,
        reporter: message.senderId === read.reporterId,
        body: message.body,
        at: message.createdAt,
        files: await Promise.all(read.files.filter((file) => file.messageId === message.id).map(async (file) => ({ name: file.name, url: await signedLink(file) }))),
      })),
  );
  return { success: true, messages, more: read.rows.length > READ_LIMIT };
}

/** Closes a report. `stop` also ends the conversation: both can read it, nobody can write. */
export async function resolveTalentChatReport(adminId: string, reportId: string, stop: boolean): Promise<{ success: true } | Refused> {
  if (!isUuid(reportId)) return fail("not_found");
  return asAdmin(adminId, async (tx): Promise<{ success: true } | Refused> => {
    const report = await openReport(tx, reportId);
    if (!report) return fail("changed");
    await tx.update(reports).set({ resolvedAt: now(), resolvedBy: adminId }).where(eq(reports.id, reportId));
    if (stop) await tx.update(talentConversations).set({ closedAt: now() }).where(and(eq(talentConversations.id, report.conversationId), isNull(talentConversations.closedAt)));
    await audit(tx, adminId, stop ? "stop_talent_chat" : "resolve_talent_chat_report", report.conversationId, { reportId });
    return { success: true };
  });
}
