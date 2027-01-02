import { db, eq, hrEmails, sql } from "@workspace/db";
import type { CareersLocale, Words } from "./careers.lib";
import type { InterviewKind, InterviewMode } from "./interviews.lib";

/** Emails of careers.tallaby.com that wait to go out (0244 to 0246), sent by the backend. */

const ATTEMPTS = 3;
const CLAIM_MINUTES = 15;

export const INTERVIEW_MAILS = ["interview_scheduled", "interview_changed", "interview_cancelled", "interview_reminder", "interview_change_asked"] as const;
export type InterviewMailKind = (typeof INTERVIEW_MAILS)[number];
export type MailInterview = { id: string; kind: InterviewKind; mode: InterviewMode; startsAt: string; minutes: number; timezone: string; place: string; instructions: string; sequence: number };

export type MailMessage = { subject: string; body: string; replyTo: string | null };

/** `locale` is the applicant's; someone of the team has the language of their account. */
export type CareersMail = { id: string; applicationId: string; email: string; job: Words } & (
  | { kind: "application_received"; locale: CareersLocale }
  /** Written by someone of the team. An answer goes to them. */
  | { kind: "message"; locale: CareersLocale; message: MailMessage }
  | { kind: InterviewMailKind; interview: MailInterview; toTeam: boolean; locale: string | null }
);

type Row = { id: string; kind: string; applicationId: string; email: string; locale: string | null; ar: string; en: string; toTeam: boolean; interview: MailInterview | null; message: MailMessage | null };

/**
 * Takes what is due. A row is held for 15 minutes when it is taken, so two
 * backends never send the same one, and one that failed is taken again: three
 * tries, in the first day after it was due. Someone who was erased has no
 * address, and nobody hears of an interview that has begun. A member who may no
 * longer interview hears nothing either.
 */
export async function takeCareersMail(limit = 20): Promise<CareersMail[]> {
  const rows = await db.execute<Row>(sql`
    WITH due AS (
      SELECT m.id, m.member_id IS NOT NULL AS to_team, CASE WHEN m.member_id IS NULL THEN c.email ELSE u.email END AS email,
             CASE WHEN w.id IS NOT NULL THEN w.locale WHEN m.member_id IS NULL THEN a.locale ELSE u.preferred_language END AS locale, j.title_ar, j.title_en,
             CASE WHEN i.id IS NOT NULL THEN json_build_object('id', i.id, 'kind', i.kind, 'mode', i.mode, 'startsAt', i.starts_at, 'minutes', i.minutes, 'timezone', i.timezone,
               'place', i.place, 'instructions', i.instructions, 'sequence', i.sequence) END AS interview,
             CASE WHEN w.id IS NOT NULL THEN json_build_object('subject', w.subject, 'body', w.body, 'replyTo', CASE WHEN author.is_suspended IS NOT TRUE THEN author.email END) END AS message
        FROM hr_emails m
        JOIN hr_applications a ON a.id = m.application_id
        JOIN hr_candidates c ON c.id = a.candidate_id
        JOIN hr_jobs j ON j.id = a.job_id
        LEFT JOIN hr_interviews i ON i.id = m.interview_id
        LEFT JOIN hr_messages w ON w.id = m.message_id
        LEFT JOIN hr_members wm ON wm.user_id = w.sent_by
        LEFT JOIN users author ON author.id = wm.user_id
        LEFT JOIN hr_members hm ON hm.user_id = m.member_id
        LEFT JOIN users u ON u.id = hm.user_id
       WHERE m.sent_at IS NULL AND m.next_attempt_at <= now() AND m.attempts < ${ATTEMPTS} AND m.due_at > now() - interval '1 day'
         AND (i.id IS NULL OR i.starts_at > now())
         AND CASE WHEN m.member_id IS NULL THEN c.email IS NOT NULL ELSE u.email IS NOT NULL AND u.is_suspended IS NOT TRUE
               AND (hm.roles && '{hr_manager,recruiter,hiring_manager,interviewer}' OR (u.role::text IN ('admin', 'super_admin') AND u.is_verified)) END
       ORDER BY m.next_attempt_at
       LIMIT ${limit}
       FOR UPDATE OF m SKIP LOCKED
    )
    UPDATE hr_emails m SET attempts = m.attempts + 1, next_attempt_at = now() + make_interval(mins => ${CLAIM_MINUTES}::int)
      FROM due WHERE m.id = due.id
    RETURNING m.id, m.kind, m.application_id AS "applicationId", due.email, due.locale, due.title_ar AS ar, due.title_en AS en, due.to_team AS "toTeam", due.interview, due.message`);
  return [...rows].map(({ id, applicationId, email, ar, en, kind, locale, toTeam, interview, message }) => {
    const mail = { id, applicationId, email, job: { ar, en } };
    if (message) return { ...mail, kind: "message", locale: locale as CareersLocale, message };
    return interview ? { ...mail, kind: kind as InterviewMailKind, locale, toTeam, interview } : { ...mail, kind: "application_received", locale: locale as CareersLocale };
  });
}

export async function finishCareersMail(id: string): Promise<void> {
  await db.update(hrEmails).set({ sentAt: sql`now()` as unknown as string }).where(eq(hrEmails.id, id));
}
