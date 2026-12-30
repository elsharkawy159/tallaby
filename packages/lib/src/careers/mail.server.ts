import { db, eq, hrEmails, sql } from "@workspace/db";
import type { CareersLocale, Words } from "./careers.lib";

/** Emails waiting to go to applicants (0244), sent by the backend. */

const ATTEMPTS = 3;
const CLAIM_MINUTES = 15;

export type CareersMail = { id: string; kind: "application_received"; applicationId: string; email: string; locale: CareersLocale; job: Words };

/**
 * Takes what is due. A row is held for 15 minutes when it is taken, so two
 * backends never send the same one, and one that failed is taken again: three
 * tries, in its first day. Someone who was erased has no address.
 */
export async function takeCareersMail(limit = 20): Promise<CareersMail[]> {
  const rows = await db.execute<Omit<CareersMail, "job"> & { ar: string; en: string }>(sql`
    WITH due AS (
      SELECT m.id, c.email, a.locale, j.title_ar, j.title_en
        FROM hr_emails m
        JOIN hr_applications a ON a.id = m.application_id
        JOIN hr_candidates c ON c.id = a.candidate_id
        JOIN hr_jobs j ON j.id = a.job_id
       WHERE m.sent_at IS NULL AND m.next_attempt_at <= now() AND m.attempts < ${ATTEMPTS} AND m.created_at > now() - interval '1 day' AND c.email IS NOT NULL
       ORDER BY m.next_attempt_at
       LIMIT ${limit}
       FOR UPDATE OF m SKIP LOCKED
    )
    UPDATE hr_emails m SET attempts = m.attempts + 1, next_attempt_at = now() + make_interval(mins => ${CLAIM_MINUTES}::int)
      FROM due WHERE m.id = due.id
    RETURNING m.id, m.kind, m.application_id AS "applicationId", due.email, due.locale, due.title_ar AS ar, due.title_en AS en`);
  return [...rows].map(({ ar, en, ...mail }) => ({ ...mail, job: { ar, en } }));
}

export async function finishCareersMail(id: string): Promise<void> {
  await db.update(hrEmails).set({ sentAt: sql`now()` as unknown as string }).where(eq(hrEmails.id, id));
}
