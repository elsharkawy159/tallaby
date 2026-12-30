import { createHash, createHmac, randomBytes, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import { and, db, desc, eq, gt, hrAnswers, hrApplications, hrCandidates, hrCandidateSessions, hrEvaluations, hrEvents, hrFiles, hrFormVersions, hrInterviews, hrMessages, hrJobs, hrJobStages, hrNotes, hrReviewers, hrSignInCodes, isNull, lt, sql } from "@workspace/db";
import { mayErase, type Access } from "./access.lib";
import { inIds, logEvent, refuse, type Result } from "./access.server";
import { isUuid, type Words } from "./careers.lib";
import { removeStored } from "./files.server";
import { cancelUpcoming } from "./interviews.server";
import type { Answer, FormDefinition } from "./form.lib";
import { withoutPreferred } from "./public.server";

/**
 * The candidate's own pages (0244). They have no Tallaby account: a code sent to
 * the email of an application lets them in, as on affiliate.tallaby.com. They
 * see what they sent and whether they withdrew it, never a stage, a note or a score.
 */

export const CAREERS_CODE_MINUTES = 15;
export const CAREERS_CODE_TRIES = 5;
export const CAREERS_CODES_PER_HOUR = 5;
export const CANDIDATE_SESSION_DAYS = 14;

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
const hashCode = (secret: string, id: string, code: string) => createHmac("sha256", secret).update(`careers-sign-in:${id}:${code}`).digest("hex");
const sameHash = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** A code to email, or null: nobody's email, or too many this hour. The page says the same either way. */
export async function createCandidateCode(email: string, secret: string): Promise<{ id: string; code: string } | null> {
  const [candidate] = await db.select({ id: hrCandidates.id }).from(hrCandidates).where(eq(hrCandidates.email, email));
  if (!candidate) return null;
  const id = randomUUID();
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const saved = await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${`careers-sign-in:${candidate.id}`}))`);
    const [recent] = await tx.select({ n: sql<number>`count(*)::int` }).from(hrSignInCodes).where(and(eq(hrSignInCodes.candidateId, candidate.id), sql`${hrSignInCodes.createdAt} > now() - interval '1 hour'`));
    if (recent!.n >= CAREERS_CODES_PER_HOUR) return false;
    await tx.insert(hrSignInCodes).values({ id, candidateId: candidate.id, codeHash: hashCode(secret, id, code), expiresAt: sql`now() + make_interval(mins => ${CAREERS_CODE_MINUTES})` as unknown as string });
    return true;
  });
  if (!saved) return null;
  await db.delete(hrSignInCodes).where(lt(hrSignInCodes.expiresAt, sql`now() - interval '1 day'`));
  await db.delete(hrCandidateSessions).where(lt(hrCandidateSessions.expiresAt, sql`now()`));
  return { id, code };
}

/** The cookie's token, once; only its hash is stored. Null for any code that doesn't open. */
export async function signInCandidate(email: string, code: string, secret: string): Promise<{ token: string } | null> {
  const [row] = await db
    .select({ id: hrSignInCodes.id, candidateId: hrSignInCodes.candidateId })
    .from(hrSignInCodes)
    .innerJoin(hrCandidates, eq(hrCandidates.id, hrSignInCodes.candidateId))
    .where(eq(hrCandidates.email, email))
    .orderBy(desc(hrSignInCodes.createdAt))
    .limit(1);
  if (!row) return null;
  // Counted before it is compared, so tries sent together can't pass the limit.
  const [tried] = await db
    .update(hrSignInCodes)
    .set({ tries: sql`${hrSignInCodes.tries} + 1` })
    .where(and(eq(hrSignInCodes.id, row.id), isNull(hrSignInCodes.usedAt), gt(hrSignInCodes.expiresAt, sql`now()`), lt(hrSignInCodes.tries, CAREERS_CODE_TRIES)))
    .returning({ codeHash: hrSignInCodes.codeHash });
  if (!tried || !sameHash(tried.codeHash, hashCode(secret, row.id, code))) return null;
  const token = randomBytes(32).toString("base64url");
  return db.transaction(async (tx) => {
    const claimed = await tx.update(hrSignInCodes).set({ usedAt: sql`now()` }).where(and(eq(hrSignInCodes.id, row.id), isNull(hrSignInCodes.usedAt))).returning({ id: hrSignInCodes.id });
    if (claimed.length === 0) return null;
    await tx.insert(hrCandidateSessions).values({ tokenHash: hashToken(token), candidateId: row.candidateId, expiresAt: sql`now() + make_interval(days => ${CANDIDATE_SESSION_DAYS})` as unknown as string });
    return { token };
  });
}

export type CandidateSession = { id: string; name: string; email: string };
export async function candidateFromSession(token: string | null | undefined): Promise<CandidateSession | null> {
  if (!token || token.length > 100) return null;
  const [row] = await db
    .select({ id: hrCandidates.id, name: hrCandidates.fullName, email: hrCandidates.email })
    .from(hrCandidateSessions)
    .innerJoin(hrCandidates, eq(hrCandidates.id, hrCandidateSessions.candidateId))
    .where(and(eq(hrCandidateSessions.tokenHash, hashToken(token)), gt(hrCandidateSessions.expiresAt, sql`now()`), isNull(hrCandidates.erasedAt)));
  return row?.email ? { id: row.id, name: row.name, email: row.email } : null;
}

export async function endCandidateSession(token: string): Promise<void> {
  await db.delete(hrCandidateSessions).where(eq(hrCandidateSessions.tokenHash, hashToken(token)));
}

/* ── Their applications ────────────────────────────────────────────────── */

export type OwnApplication = { id: string; job: Words; slug: string; createdAt: string; withdrawn: boolean };

const withdrawn = sql<boolean>`${hrJobStages.kind} = 'withdrawn'`;

export async function listOwnApplications(candidateId: string): Promise<OwnApplication[]> {
  const rows = await db
    .select({ id: hrApplications.id, ar: hrJobs.titleAr, en: hrJobs.titleEn, slug: hrJobs.slug, createdAt: hrApplications.createdAt, withdrawn })
    .from(hrApplications)
    .innerJoin(hrJobs, eq(hrJobs.id, hrApplications.jobId))
    .innerJoin(hrJobStages, eq(hrJobStages.id, hrApplications.stageId))
    .where(eq(hrApplications.candidateId, candidateId))
    .orderBy(desc(hrApplications.createdAt));
  return rows.map(({ ar, en, createdAt, ...row }) => ({ ...row, job: { ar, en }, createdAt: new Date(createdAt).toISOString() }));
}

export type OwnApplicationPage = OwnApplication & { name: string; phone: string; form: FormDefinition; answers: Record<string, Answer>; files: Record<string, { name: string; size: number }>; mayWithdraw: boolean };

export async function getOwnApplication(candidateId: string, id: string): Promise<OwnApplicationPage | null> {
  if (!isUuid(id)) return null;
  const [row] = await db
    .select({ id: hrApplications.id, ar: hrJobs.titleAr, en: hrJobs.titleEn, slug: hrJobs.slug, createdAt: hrApplications.createdAt, withdrawn, kind: hrJobStages.kind, name: hrApplications.fullName, phone: hrApplications.phone, form: hrFormVersions.definition })
    .from(hrApplications)
    .innerJoin(hrJobs, eq(hrJobs.id, hrApplications.jobId))
    .innerJoin(hrJobStages, eq(hrJobStages.id, hrApplications.stageId))
    .innerJoin(hrFormVersions, eq(hrFormVersions.id, hrApplications.formVersionId))
    .where(and(eq(hrApplications.id, id), eq(hrApplications.candidateId, candidateId)));
  if (!row) return null;
  const [answers, files] = await Promise.all([
    db.select().from(hrAnswers).where(eq(hrAnswers.applicationId, id)),
    db.select({ id: hrFiles.id, name: hrFiles.name, size: hrFiles.size }).from(hrFiles).where(eq(hrFiles.applicationId, id)),
  ]);
  return {
    id, job: { ar: row.ar, en: row.en }, slug: row.slug, createdAt: new Date(row.createdAt).toISOString(), withdrawn: row.withdrawn, name: row.name, phone: row.phone,
    form: withoutPreferred(row.form as FormDefinition),
    answers: Object.fromEntries(answers.map((answer) => [answer.questionId, {
      ...(answer.textValue !== null ? { text: answer.textValue } : {}), ...(answer.numberValue !== null ? { number: Number(answer.numberValue) } : {}), ...(answer.dateValue !== null ? { date: answer.dateValue } : {}),
      ...(answer.boolValue !== null ? { yes: answer.boolValue } : {}), ...(answer.optionIds !== null ? { options: answer.optionIds } : {}), ...(answer.fileId !== null ? { fileId: answer.fileId } : {}),
    }])),
    files: Object.fromEntries(files.map(({ id: fileId, ...file }) => [fileId, file])),
    mayWithdraw: !row.withdrawn && row.kind !== "hired",
  };
}

/** The candidate takes an application back. Someone who was hired talks to the team instead. */
export async function withdrawApplication(candidateId: string, id: string): Promise<Result> {
  if (!isUuid(id)) return refuse("not_found");
  return db.transaction(async (tx) => {
    const [row] = await tx.select({ jobId: hrApplications.jobId, stageId: hrApplications.stageId }).from(hrApplications).where(and(eq(hrApplications.id, id), eq(hrApplications.candidateId, candidateId))).for("update");
    if (!row) return refuse("not_found");
    const stages = await tx.select().from(hrJobStages).where(eq(hrJobStages.jobId, row.jobId));
    const [from, to] = [stages.find((stage) => stage.id === row.stageId)!, stages.find(({ kind }) => kind === "withdrawn")!];
    if (from.id === to.id) return { ok: true };
    if (from.kind === "hired") return refuse("hired");
    await cancelUpcoming(tx, [id], true);
    await tx.update(hrApplications).set({ stageId: to.id, stageEnteredAt: sql`now()` as unknown as string }).where(eq(hrApplications.id, id));
    await logEvent(tx, "withdrawn_by_candidate", null, { jobId: row.jobId, applicationId: id }, { from: { ar: from.nameAr, en: from.nameEn, kind: from.kind } });
    return { ok: true };
  });
}

/* ── Erasing ───────────────────────────────────────────────────────────── */

/**
 * Everything that says who a person is goes: files, answers, notes, reviews,
 * name, email and phone. The bare application stays, so the numbers of a job
 * stay true. It can't be undone. Someone who was hired isn't erased here.
 */
async function erase(candidateId: string, actor: Access | null): Promise<Result> {
  const result = await db.transaction(async (tx) => {
    const [candidate] = await tx.select({ erasedAt: hrCandidates.erasedAt }).from(hrCandidates).where(eq(hrCandidates.id, candidateId)).for("update");
    if (!candidate || candidate.erasedAt) return refuse("not_found");
    const applications = await tx.select({ id: hrApplications.id, jobId: hrApplications.jobId, kind: hrJobStages.kind }).from(hrApplications).innerJoin(hrJobStages, eq(hrJobStages.id, hrApplications.stageId)).where(eq(hrApplications.candidateId, candidateId)).for("update", { of: hrApplications });
    if (applications.some(({ kind }) => kind === "hired")) return refuse("hired");
    const ids = applications.map(({ id }) => id);
    await tx.delete(hrAnswers).where(inIds(hrAnswers.applicationId, ids));
    const files = await tx.delete(hrFiles).where(inIds(hrFiles.applicationId, ids)).returning({ path: hrFiles.path });
    await tx.delete(hrNotes).where(inIds(hrNotes.applicationId, ids));
    await tx.delete(hrEvaluations).where(inIds(hrEvaluations.applicationId, ids));
    await tx.delete(hrReviewers).where(inIds(hrReviewers.applicationId, ids));
    // Tags were free text about a person.
    await tx.update(hrEvents).set({ data: {} }).where(and(inIds(hrEvents.applicationId, ids), eq(hrEvents.type, "tags")));
    // The sending log keeps that an email went out, not to whom.
    await tx.execute(sql`UPDATE email_deliveries SET recipient = 'erased' WHERE email_type LIKE 'careers\\_%' AND lower(recipient) = (SELECT lower(email) FROM hr_candidates WHERE id = ${candidateId})`);
    // The interviewers still hear that it is off; that email then has no name to show.
    await cancelUpcoming(tx, ids, false);
    await tx.update(hrInterviews).set({ place: "", instructions: "", replyNote: "" }).where(inIds(hrInterviews.applicationId, ids));
    await tx.execute(sql`DELETE FROM hr_emails WHERE (member_id IS NULL OR kind <> 'interview_cancelled') AND ${inIds(sql`application_id`, ids)}`);
    await tx.delete(hrMessages).where(inIds(hrMessages.applicationId, ids));
    await tx.update(hrApplications).set({ fullName: "—", phone: "", tags: [] }).where(inIds(hrApplications.id, ids));
    await tx.delete(hrSignInCodes).where(eq(hrSignInCodes.candidateId, candidateId));
    await tx.delete(hrCandidateSessions).where(eq(hrCandidateSessions.candidateId, candidateId));
    await tx.update(hrCandidates).set({ email: null, fullName: "—", phone: null, erasedAt: sql`now()` as unknown as string }).where(eq(hrCandidates.id, candidateId));
    for (const { id, jobId } of applications) await logEvent(tx, "erased", actor, { jobId, applicationId: id }, { by: actor ? "team" : "candidate" });
    return { ok: true as const, paths: files.map(({ path }) => path) };
  });
  if (!result.ok) return result;
  // If this fails, the sweep finds the bytes without a row.
  await removeStored(result.paths);
  return { ok: true };
}

export const eraseOwnData = (candidateId: string): Promise<Result> => erase(candidateId, null);

export async function eraseCandidate(access: Access, candidateId: string): Promise<Result> {
  if (!mayErase(access)) return refuse("not_allowed");
  return isUuid(candidateId) ? erase(candidateId, access) : refuse("not_found");
}
