import { and, asc, db, eq, hrAnswers, hrApplications, hrCandidates, hrEmails, hrFiles, hrFormVersions, hrJobs, hrJobStages, isNull, sql } from "@workspace/db";
import { z } from "zod";
import { parseSellerPhone, toPhoneCountry } from "../sellers/seller-phone.lib";
import { logEvent, type Tx } from "./access.server";
import { PRIVACY_VERSION } from "./careers.lib";
import { hashSecret } from "./files.server";
import { checkAnswers, questionsOf, rawAnswerSchema, type Answer, type AnswerProblem, type FormDefinition, type Question, type RawAnswers } from "./form.lib";
import { openJob } from "./public.server";

/** Sending an application (0244). No account: the email is what the person typed, so nothing here says whether it is known. */

export const applicantSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  phone: z.string().trim().max(40),
  phoneCountry: z.string().max(2),
});
const applicationSchema = applicantSchema.extend({
  slug: z.string().max(80),
  versionId: z.uuid(),
  answers: z.record(z.uuid(), rawAnswerSchema),
  agreed: z.literal(true),
  source: z.string().regex(/^[a-z0-9_-]{1,40}$/).catch("direct"),
  locale: z.enum(["ar", "en"]).catch("ar"),
});

export type ApplicantField = "name" | "email" | "phone" | "agreed";
export type ApplyResult =
  | { ok: true }
  | { ok: false; error: "closed" | "form_changed" | "files_gone" | "invalid" }
  | { ok: false; error: "fields"; fields: ApplicantField[]; answers: Record<string, AnswerProblem> };

/** The answer in the column of its kind. */
export function answerRow(question: Pick<Question, "id" | "standard">, answer: Answer) {
  return {
    questionId: question.id,
    standard: question.standard,
    textValue: answer.text ?? null,
    numberValue: answer.number === undefined ? null : String(answer.number),
    dateValue: answer.date ?? null,
    boolValue: answer.yes ?? null,
    optionIds: answer.options ?? null,
    fileId: answer.fileId ?? null,
  };
}

export async function submitApplication(input: unknown): Promise<ApplyResult> {
  const parsed = applicationSchema.safeParse(input);
  if (!parsed.success) {
    const fields = (["name", "email", "phone", "agreed"] as const).filter((field) => parsed.error.issues.some(({ path }) => path[0] === field));
    return fields.length > 0 ? { ok: false, error: "fields", fields, answers: {} } : { ok: false, error: "invalid" };
  }
  const { slug, versionId, name, email, answers: raw, source, locale } = parsed.data;
  const phone = parseSellerPhone(parsed.data.phone, toPhoneCountry(parsed.data.phoneCountry))?.value;

  return db.transaction(async (tx): Promise<ApplyResult> => {
    // Closing the job waits for this, so none arrives after it.
    const [job] = await tx.select({ id: hrJobs.id }).from(hrJobs).where(and(eq(hrJobs.slug, slug), openJob)).for("share");
    if (!job) return { ok: false, error: "closed" };
    // The form they have open may have been replaced while they were writing: one day of grace.
    const [version] = await tx
      .select({ definition: hrFormVersions.definition })
      .from(hrFormVersions)
      .where(and(eq(hrFormVersions.id, versionId), eq(hrFormVersions.jobId, job.id), sql`NOT EXISTS (SELECT 1 FROM hr_form_versions newer WHERE newer.job_id = ${hrFormVersions.jobId} AND newer.version > ${hrFormVersions.version} AND newer.created_at < now() - interval '1 day')`));
    if (!version) return { ok: false, error: "form_changed" };
    const form = version.definition as FormDefinition;
    const { answers, problems } = checkAnswers(form, raw as RawAnswers);
    if (!phone || Object.keys(problems).length > 0) return { ok: false, error: "fields", fields: phone ? [] : ["phone"], answers: problems };

    const candidateId = await candidateFor(tx, { email, name, phone, locale });
    const [stage] = await tx.select({ id: hrJobStages.id }).from(hrJobStages).where(and(eq(hrJobStages.jobId, job.id), eq(hrJobStages.kind, "applied"))).orderBy(asc(hrJobStages.position)).limit(1);
    const [application] = await tx
      .insert(hrApplications)
      .values({ jobId: job.id, candidateId, formVersionId: versionId, stageId: stage!.id, fullName: name, phone, locale, source, privacyVersion: PRIVACY_VERSION })
      .onConflictDoNothing({ target: [hrApplications.jobId, hrApplications.candidateId] })
      .returning({ id: hrApplications.id });
    // The first one stays, and the page says the same: nobody can test who applied.
    if (!application) return { ok: true };

    const questions = new Map(questionsOf(form).map((question) => [question.id, question]));
    for (const [questionId, { fileId }] of answers) {
      if (!fileId) continue;
      const taken = await tx
        .update(hrFiles)
        .set({ applicationId: application.id })
        .where(and(eq(hrFiles.id, fileId), eq(hrFiles.jobId, job.id), eq(hrFiles.questionId, questionId), eq(hrFiles.secretHash, hashSecret(raw[questionId]?.file?.secret ?? "")), isNull(hrFiles.applicationId)))
        .returning({ id: hrFiles.id });
      if (taken.length === 0) throw new FilesGone();
    }
    const rows = [...answers].map(([questionId, answer]) => ({ applicationId: application.id, ...answerRow(questions.get(questionId)!, answer) }));
    if (rows.length > 0) await tx.insert(hrAnswers).values(rows);
    await logEvent(tx, "applied", null, { jobId: job.id, applicationId: application.id }, { source });
    await tx.insert(hrEmails).values({ kind: "application_received", applicationId: application.id });
    return { ok: true };
  }).catch((error: unknown): ApplyResult => {
    if (error instanceof FilesGone) return { ok: false, error: "files_gone" };
    throw error;
  });
}

/** Rolls the whole application back: a file it names was swept or isn't theirs. */
class FilesGone extends Error {}

/** One person per email. Someone else can type an email, so what is already saved never changes here. */
async function candidateFor(tx: Tx, { email, name, phone, locale }: { email: string; name: string; phone: string; locale: string }): Promise<string> {
  const [created] = await tx.insert(hrCandidates).values({ email, fullName: name, phone, locale }).onConflictDoNothing({ target: hrCandidates.email }).returning({ id: hrCandidates.id });
  if (created) return created.id;
  // Held, so erasing the person and this application can't cross.
  const [known] = await tx.select({ id: hrCandidates.id }).from(hrCandidates).where(eq(hrCandidates.email, email)).for("share");
  if (!known) throw new Error("candidate vanished");
  return known.id;
}
