import { and, asc, db, desc, eq, gt, hrApplications, hrCandidates, hrDepartments, hrEmails, hrInterviews, hrJobs, hrMembers, hrMessages, hrMessageTemplates, hrMessageTemplateVersions, isNull, or, sql, users } from "@workspace/db";
import { careersOrigin } from "../storefront/platform-hosts.lib";
import { isHr, jobRights, mayChangeTemplate, mayWriteTemplates, type Access } from "./access.lib";
import { inIds, logEvent, refuse, type Result } from "./access.server";
import { rightsOn } from "./applications.server";
import { isUuid, say, type CareersLocale, type Words } from "./careers.lib";
import { interviewTime, TEAM_ZONE, zoneCity } from "./interviews.lib";
import { COMPANY, messageSchema, messageStatus, templateSchema, type MessageCategory, type MessageChannel, type MessageScope, type MessageStatus, type MessageValues } from "./messages.lib";

/**
 * Message templates, and what the team writes to applicants (0246). Emails go
 * out through hr_emails, sent by the backend. A WhatsApp message is sent by hand
 * from the person's own phone: only that the chat was opened is kept.
 */

const now = sql`now()` as unknown as string;
/** For one person in 24 hours: far more than anyone writes by hand. */
const EMAILS_A_DAY = 200;
/** As in mail.server.ts. */
const ATTEMPTS = 3;

/* ── Templates ─────────────────────────────────────────────────────────── */

export type MessageTemplate = MessageScope & { id: string; version: number; channel: MessageChannel; category: MessageCategory; name: string; subject: Words; body: Words };
export type TemplateListItem = MessageTemplate & { department: Words | null; job: Words | null; updatedAt: string; mayChange: boolean };

const live = isNull(hrMessageTemplates.archivedAt);
const templateColumns = {
  id: hrMessageTemplates.id, version: hrMessageTemplates.version, channel: hrMessageTemplates.channel, category: hrMessageTemplates.category, name: hrMessageTemplates.name,
  departmentId: hrMessageTemplates.departmentId, jobId: hrMessageTemplates.jobId, updatedAt: hrMessageTemplates.updatedAt,
  subjectAr: hrMessageTemplateVersions.subjectAr, subjectEn: hrMessageTemplateVersions.subjectEn, bodyAr: hrMessageTemplateVersions.bodyAr, bodyEn: hrMessageTemplateVersions.bodyEn,
};
const inUse = and(eq(hrMessageTemplateVersions.templateId, hrMessageTemplates.id), eq(hrMessageTemplateVersions.version, hrMessageTemplates.version));
type TemplateRow = { id: string; version: number; channel: string; category: string; name: string; departmentId: string | null; jobId: string | null; subjectAr: string; subjectEn: string; bodyAr: string; bodyEn: string };
const toTemplate = ({ subjectAr, subjectEn, bodyAr, bodyEn, id, version, channel, category, name, departmentId, jobId }: TemplateRow): MessageTemplate => ({
  id, version, channel: channel as MessageChannel, category: category as MessageCategory, name, departmentId, jobId, subject: { ar: subjectAr, en: subjectEn }, body: { ar: bodyAr, en: bodyEn },
});

/** Those of every job and department, and of the jobs this person works on. */
export async function listTemplates(access: Access): Promise<TemplateListItem[]> {
  if (!mayWriteTemplates(access)) return [];
  const rows = await db
    .select({ ...templateColumns, departmentAr: hrDepartments.nameAr, departmentEn: hrDepartments.nameEn, jobAr: hrJobs.titleAr, jobEn: hrJobs.titleEn })
    .from(hrMessageTemplates)
    .innerJoin(hrMessageTemplateVersions, inUse)
    .leftJoin(hrDepartments, eq(hrDepartments.id, hrMessageTemplates.departmentId))
    .leftJoin(hrJobs, eq(hrJobs.id, hrMessageTemplates.jobId))
    .where(and(live, isHr(access) ? undefined : or(isNull(hrMessageTemplates.jobId), inIds(hrMessageTemplates.jobId, access.recruits))))
    .orderBy(asc(hrMessageTemplates.channel), asc(hrMessageTemplates.createdAt), asc(hrMessageTemplates.name));
  return rows.map((row) => ({
    ...toTemplate(row),
    department: row.departmentId ? { ar: row.departmentAr ?? "", en: row.departmentEn ?? "" } : null,
    job: row.jobId ? { ar: row.jobAr ?? "", en: row.jobEn ?? "" } : null,
    updatedAt: row.updatedAt,
    mayChange: mayChangeTemplate(access, row.jobId),
  }));
}

export type TemplateVersion = { version: number; subject: Words; body: Words; by: string | null; createdAt: string };
/** Newest first. */
export async function listTemplateVersions(access: Access, id: string): Promise<Result<{ versions: TemplateVersion[] }>> {
  if (!mayWriteTemplates(access) || !isUuid(id)) return refuse("not_found");
  const [template] = await db.select({ jobId: hrMessageTemplates.jobId }).from(hrMessageTemplates).where(and(eq(hrMessageTemplates.id, id), live));
  if (!template || (template.jobId && !jobRights(access, template.jobId).edit)) return refuse("not_found");
  const rows = await db.select().from(hrMessageTemplateVersions).where(eq(hrMessageTemplateVersions.templateId, id)).orderBy(desc(hrMessageTemplateVersions.version)).limit(50);
  return { ok: true, versions: rows.map((row) => ({ version: row.version, subject: { ar: row.subjectAr, en: row.subjectEn }, body: { ar: row.bodyAr, en: row.bodyEn }, by: row.createdByName, createdAt: row.createdAt })) };
}

/** Makes a template, or changes `current`. New text is a new version; the old one stays, for the messages written with it. */
export async function saveTemplate(access: Access, current: { id: string; version: number } | null, input: unknown): Promise<Result> {
  if (!mayWriteTemplates(access)) return refuse("not_allowed");
  const parsed = templateSchema.safeParse(input);
  if (!parsed.success || (current && !isUuid(current.id))) return refuse("invalid");
  const { subject, body, ...values } = parsed.data;
  if (!mayChangeTemplate(access, values.jobId)) return refuse("not_allowed");
  const text = { subjectAr: subject.ar, subjectEn: subject.en, bodyAr: body.ar, bodyEn: body.en };
  return db.transaction(async (tx) => {
    if (values.jobId && !(await tx.select({ id: hrJobs.id }).from(hrJobs).where(eq(hrJobs.id, values.jobId))).length) return refuse("invalid");
    const [found] = current ? await tx.select().from(hrMessageTemplates).where(and(eq(hrMessageTemplates.id, current.id), live)).for("update") : [];
    // One that is put away takes no new templates. Those it has can still be changed.
    if (values.departmentId && values.departmentId !== found?.departmentId && !(await tx.select({ id: hrDepartments.id }).from(hrDepartments).where(and(eq(hrDepartments.id, values.departmentId), isNull(hrDepartments.archivedAt)))).length) return refuse("invalid");
    if (!current) {
      const [made] = await tx.insert(hrMessageTemplates).values(values).returning({ id: hrMessageTemplates.id });
      await tx.insert(hrMessageTemplateVersions).values({ templateId: made!.id, version: 1, ...text, createdByName: access.name });
      return { ok: true };
    }
    if (!found) return refuse("not_found");
    if (!mayChangeTemplate(access, found.jobId)) return refuse("not_allowed");
    if (found.version !== current.version) return refuse("stale");
    const [before] = await tx.select().from(hrMessageTemplateVersions).where(and(eq(hrMessageTemplateVersions.templateId, found.id), eq(hrMessageTemplateVersions.version, found.version)));
    const same = before && (Object.keys(text) as (keyof typeof text)[]).every((key) => before[key] === text[key]);
    const version = same ? found.version : found.version + 1;
    if (!same) await tx.insert(hrMessageTemplateVersions).values({ templateId: found.id, version, ...text, createdByName: access.name });
    await tx.update(hrMessageTemplates).set({ ...values, version, updatedAt: now }).where(eq(hrMessageTemplates.id, found.id));
    return { ok: true };
  });
}

/** Takes it off the lists. Messages written with it stay as they are. */
export async function archiveTemplate(access: Access, id: string): Promise<Result> {
  if (!mayWriteTemplates(access)) return refuse("not_allowed");
  if (!isUuid(id)) return refuse("not_found");
  return db.transaction(async (tx) => {
    const [found] = await tx.select({ jobId: hrMessageTemplates.jobId }).from(hrMessageTemplates).where(and(eq(hrMessageTemplates.id, id), live)).for("update");
    if (!found) return refuse("not_found");
    if (!mayChangeTemplate(access, found.jobId)) return refuse("not_allowed");
    await tx.update(hrMessageTemplates).set({ archivedAt: now }).where(eq(hrMessageTemplates.id, id));
    return { ok: true };
  });
}

/* ── Writing to an applicant ───────────────────────────────────────────── */

/** Writing to someone takes their contact details and the application itself. */
async function mayWriteTo(access: Access, applicationId: string) {
  const found = await rightsOn(access, applicationId);
  return found?.rights.contact && found.rights.manage ? found : null;
}

export type Composer = { templates: MessageTemplate[]; values: Record<CareersLocale, MessageValues>; locale: CareersLocale; /** Where the answer to an email goes. */ replyTo: string | null };
/** What the page needs to write to this person: the templates that fit the job, nearest first, and what goes into them. */
export async function getComposer(access: Access, applicationId: string): Promise<Composer | null> {
  const found = await mayWriteTo(access, applicationId);
  if (!found) return null;
  const [[row], [interview], [me]] = await Promise.all([
    db
      .select({ name: hrApplications.fullName, locale: hrApplications.locale, ar: hrJobs.titleAr, en: hrJobs.titleEn, departmentId: hrJobs.departmentId, parentId: hrDepartments.parentId })
      .from(hrApplications)
      .innerJoin(hrJobs, eq(hrJobs.id, hrApplications.jobId))
      .leftJoin(hrDepartments, eq(hrDepartments.id, hrJobs.departmentId))
      .where(eq(hrApplications.id, applicationId)),
    db
      .select({ startsAt: hrInterviews.startsAt, timezone: hrInterviews.timezone, mode: hrInterviews.mode, place: hrInterviews.place })
      .from(hrInterviews)
      .where(and(eq(hrInterviews.applicationId, applicationId), eq(hrInterviews.status, "scheduled"), gt(hrInterviews.startsAt, now)))
      .orderBy(asc(hrInterviews.startsAt))
      .limit(1),
    db.select({ email: users.email }).from(users).innerJoin(hrMembers, eq(hrMembers.userId, users.id)).where(eq(users.id, access.userId)),
  ]);
  if (!row) return null;
  const departments = [row.departmentId, row.parentId].filter((id) => id !== null);
  const rows = await db
    .select(templateColumns)
    .from(hrMessageTemplates)
    .innerJoin(hrMessageTemplateVersions, inUse)
    .where(and(live, or(eq(hrMessageTemplates.jobId, found.jobId), inIds(hrMessageTemplates.departmentId, departments), and(isNull(hrMessageTemplates.jobId), isNull(hrMessageTemplates.departmentId)))))
    .orderBy(sql`${hrMessageTemplates.jobId} IS NULL`, sql`${hrMessageTemplates.departmentId} IS NULL`, asc(hrMessageTemplates.createdAt), asc(hrMessageTemplates.name));
  const valuesIn = (locale: CareersLocale): MessageValues => {
    const at = interview && interviewTime(interview.startsAt, interview.timezone, locale);
    return {
      first_name: row.name.trim().split(/\s+/)[0] || null,
      full_name: row.name.trim() || null,
      job: say({ ar: row.ar, en: row.en }, locale),
      company: COMPANY[locale],
      recruiter: access.name,
      interview_day: at?.day ?? null,
      interview_time: at ? (interview.timezone === TEAM_ZONE ? at.time : `${at.time} (${say(zoneCity(interview.timezone), locale)})`) : null,
      interview_link: interview?.mode === "online" ? interview.place : null,
      application_link: `${careersOrigin()}${locale === "en" ? "/en" : ""}/my-applications/${applicationId}`,
    };
  };
  return { templates: rows.map(toTemplate), values: { ar: valuesIn("ar"), en: valuesIn("en") }, locale: row.locale === "en" ? "en" : "ar", replyTo: me?.email ?? null };
}

/** Queues an email, or notes that a WhatsApp chat was opened. The same id twice is one message. */
export async function sendMessage(access: Access, applicationId: string, input: unknown): Promise<Result> {
  const found = await mayWriteTo(access, applicationId);
  if (!found) return refuse("not_found");
  const parsed = messageSchema.safeParse(input);
  if (!parsed.success) return refuse("invalid");
  const { template, ...message } = parsed.data;
  return db.transaction(async (tx) => {
    // Holds the application, as erasing it does: nothing is written about someone who is being erased.
    const [person] = await tx.select({ email: hrCandidates.email, erasedAt: hrCandidates.erasedAt }).from(hrApplications).innerJoin(hrCandidates, eq(hrCandidates.id, hrApplications.candidateId)).where(eq(hrApplications.id, applicationId)).for("update", { of: hrApplications });
    if (!person || person.erasedAt || (message.channel === "email" && !person.email)) return refuse("not_found");
    if (message.channel === "email") {
      const [{ count } = { count: 0 }] = await tx.select({ count: sql<number>`count(*)::int` }).from(hrMessages).where(and(eq(hrMessages.sentBy, access.userId), eq(hrMessages.channel, "email"), sql`${hrMessages.createdAt} > now() - interval '1 day'`));
      if (count >= EMAILS_A_DAY) return refuse("too_many");
    }
    const [known] = template ? await tx.select({ id: hrMessageTemplateVersions.templateId }).from(hrMessageTemplateVersions).where(and(eq(hrMessageTemplateVersions.templateId, template.id), eq(hrMessageTemplateVersions.version, template.version))) : [];
    const [made] = await tx
      .insert(hrMessages)
      .values({ ...message, applicationId, templateId: known ? template!.id : null, templateVersion: known ? template!.version : null, sentBy: access.userId, sentByName: access.name })
      .onConflictDoNothing({ target: hrMessages.id })
      .returning({ id: hrMessages.id });
    if (!made) {
      const [earlier] = await tx.select({ applicationId: hrMessages.applicationId, sentBy: hrMessages.sentBy }).from(hrMessages).where(eq(hrMessages.id, message.id));
      return earlier?.applicationId === applicationId && earlier.sentBy === access.userId ? { ok: true } : refuse("invalid");
    }
    if (message.channel === "email") await tx.insert(hrEmails).values({ kind: "message", applicationId, messageId: made.id });
    await logEvent(tx, message.channel === "email" ? "message_email" : "message_whatsapp", access, { jobId: found.jobId, applicationId });
    return { ok: true };
  });
}

export type MessageView = { id: string; channel: MessageChannel; locale: CareersLocale; subject: string; body: string; by: string; createdAt: string; status: MessageStatus };
/** What was written to this person, newest first, and what became of it. */
export async function messagesOf(access: Access, applicationId: string): Promise<MessageView[]> {
  if (!(await rightsOn(access, applicationId))?.rights.contact) return [];
  const rows = await db.execute<{ id: string; channel: MessageChannel; locale: CareersLocale; subject: string; body: string; by: string; createdAt: string; delivery: string | null; sent: boolean; gaveUp: boolean }>(sql`
    SELECT m.id, m.channel, m.locale, m.subject, m.body, m.sent_by_name AS by, m.created_at AS "createdAt", d.status AS delivery, e.sent_at IS NOT NULL AS sent,
           coalesce(e.sent_at IS NULL AND (e.due_at <= now() - interval '1 day' OR (e.attempts >= ${ATTEMPTS} AND e.next_attempt_at <= now())), false) AS "gaveUp"
      FROM hr_messages m
      LEFT JOIN hr_emails e ON e.message_id = m.id
      LEFT JOIN email_deliveries d ON d.email_type = 'careers_message' AND d.reference_id = e.id
     WHERE m.application_id = ${applicationId}
     ORDER BY m.created_at DESC
     LIMIT 200`);
  return [...rows].map(({ delivery, sent, gaveUp, createdAt, ...message }) => ({ ...message, createdAt: new Date(createdAt).toISOString(), status: messageStatus({ channel: message.channel, delivery, sent, gaveUp }) }));
}
