import { randomUUID } from "node:crypto";
import { and, asc, db, desc, eq, hrApplications, hrDepartments, hrFormVersions, hrJobMembers, hrJobs, hrJobStages, hrMembers, hrScorecardVersions, isNull, ne, notInArray, sql } from "@workspace/db";
import { isRichTextEmpty, sanitizeRichTextHtml } from "@workspace/tiptap/sanitize";
import type { SQL } from "drizzle-orm";
import { z } from "zod";
import { isHr, isRecruiter, jobRights, mayCreateJobs, mayOpenJobs, mayPublish, type Access } from "./access.lib";
import { inIds, isMember, logEvent, refuse, type Result, type Tx } from "./access.server";
import {
  DEFAULT_STAGES, EMPLOYMENT_TYPES, isUuid, JOB_COUNTRIES, JOB_CURRENCIES, JOB_MOVES, JOB_STATUSES, RECRUITER_MOVES, SALARY_PERIODS, slugFrom, stagesSchema, WORKPLACE_TYPES, wordsSchema,
  type JobStatus, type Stage, type Words,
} from "./careers.lib";
import { cloneForm, defaultForm, formProblems, formSchema, mergeForms, type FormDefinition, type Question } from "./form.lib";
import { isWholeScorecard, scorecardSchema, type Criterion } from "./scores.lib";

/** Jobs, as the team sees and changes them (0244). Every function takes who is asking. */

const now = sql`now()` as unknown as string;
const DESCRIPTION_MAX = 60_000;

const time = z.iso.datetime({ offset: true }).nullable();
const money = z.number().min(0).max(99_999_999).nullable().transform((value) => (value === null ? null : Math.round(value * 100) / 100));

export const jobInputSchema = z.object({
  slug: z.string().trim().max(80).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  departmentId: z.uuid().nullable(),
  title: wordsSchema(120),
  description: z.object({ ar: z.string().max(DESCRIPTION_MAX), en: z.string().max(DESCRIPTION_MAX) }),
  employmentType: z.enum(EMPLOYMENT_TYPES),
  workplaceType: z.enum(WORKPLACE_TYPES),
  location: z.string().trim().max(120),
  country: z.enum(JOB_COUNTRIES),
  vacancies: z.number().int().min(1).max(999),
  workingHours: z.string().trim().max(120),
  /** Left out by someone who may not see it; then it stays as it is. */
  pay: z.object({ min: money, max: money, currency: z.enum(JOB_CURRENCIES), period: z.enum(SALARY_PERIODS), public: z.boolean() }).refine(({ min, max }) => min === null || max === null || max >= min).optional(),
  unlisted: z.boolean(),
  publishAt: time,
  deadline: time,
  startsOn: z.iso.date().nullable(),
  form: formSchema,
  scorecard: scorecardSchema,
  stages: stagesSchema,
  recruiters: z.array(z.uuid()).max(20),
  managers: z.array(z.uuid()).max(20),
});
export type JobInput = z.infer<typeof jobInputSchema>;
/** A job in the editor. `pay` is missing for someone who may not see it. */
export type JobDraft = JobInput & { id: string; status: JobStatus; revision: number; applications: number; formLive: boolean };

type JobRow = typeof hrJobs.$inferSelect;
const iso = (value: string | null) => (value ? new Date(value).toISOString() : null);

async function stagesOf(jobId: string): Promise<Stage[]> {
  const rows = await db.select().from(hrJobStages).where(eq(hrJobStages.jobId, jobId)).orderBy(asc(hrJobStages.position));
  return rows.map(({ id, kind, nameAr, nameEn }) => ({ id, kind: kind as Stage["kind"], name: { ar: nameAr, en: nameEn } }));
}

export async function getJob(access: Access, id: string): Promise<JobDraft | null> {
  if (!isUuid(id) || !jobRights(access, id).see) return null;
  const [[row], stages, people, [counts]] = await Promise.all([
    db.select().from(hrJobs).where(eq(hrJobs.id, id)),
    stagesOf(id),
    db.select({ userId: hrJobMembers.userId, role: hrJobMembers.role }).from(hrJobMembers).where(eq(hrJobMembers.jobId, id)),
    db.execute<{ applications: number; versions: number }>(sql`SELECT (SELECT count(*)::int FROM hr_applications WHERE job_id = ${id}) AS applications, (SELECT count(*)::int FROM hr_form_versions WHERE job_id = ${id}) AS versions`),
  ]);
  if (!row) return null;
  return {
    id,
    status: row.status as JobStatus,
    revision: row.revision,
    applications: counts!.applications,
    formLive: counts!.versions > 0,
    slug: row.slug,
    departmentId: row.departmentId,
    title: { ar: row.titleAr, en: row.titleEn },
    description: { ar: row.descriptionAr, en: row.descriptionEn },
    employmentType: row.employmentType as JobInput["employmentType"],
    workplaceType: row.workplaceType as JobInput["workplaceType"],
    location: row.location,
    country: row.country as JobInput["country"],
    vacancies: row.vacancies,
    workingHours: row.workingHours,
    ...(jobRights(access, id).payRange ? { pay: payOf(row) } : {}),
    unlisted: row.unlisted,
    publishAt: iso(row.publishAt),
    deadline: iso(row.deadline),
    startsOn: row.startsOn,
    form: row.form as FormDefinition,
    scorecard: row.scorecard as Criterion[],
    stages,
    recruiters: people.filter(({ role }) => role === "recruiter").map(({ userId }) => userId),
    managers: people.filter(({ role }) => role === "hiring_manager").map(({ userId }) => userId),
  };
}

const payOf = (row: JobRow): NonNullable<JobInput["pay"]> => ({
  min: row.salaryMin === null ? null : Number(row.salaryMin),
  max: row.salaryMax === null ? null : Number(row.salaryMax),
  currency: row.currency as NonNullable<JobInput["pay"]>["currency"],
  period: row.salaryPeriod as NonNullable<JobInput["pay"]>["period"],
  public: row.salaryPublic,
});

export type JobListItem = {
  id: string; slug: string; title: Words; department: Words | null; status: JobStatus; publishAt: string | null; deadline: string | null;
  unlisted: boolean; employmentType: JobInput["employmentType"]; workplaceType: JobInput["workplaceType"]; vacancies: number;
  applications: number; fresh: number; hired: number; updatedAt: string;
};

/** Which jobs this person sees, as SQL. */
export const seesJob = (access: Access): SQL => {
  if (isHr(access)) return sql`true`;
  const ids = [...access.recruits, ...access.manages].filter((id) => jobRights(access, id).see);
  return inIds(hrJobs.id, ids);
};

export async function listJobs(access: Access, { status, search = "" }: { status?: JobStatus | null; search?: string } = {}): Promise<JobListItem[]> {
  if (!mayOpenJobs(access)) return [];
  const like = `%${search.trim().slice(0, 100).replace(/[\\%_]/g, "\\$&")}%`;
  const count = (kind?: string) => sql<number>`(SELECT count(*)::int FROM hr_applications a ${kind ? sql`JOIN hr_job_stages s ON s.id = a.stage_id AND s.kind = ${kind}` : sql``} WHERE a.job_id = ${hrJobs.id})`;
  const rows = await db
    .select({
      id: hrJobs.id, slug: hrJobs.slug, titleAr: hrJobs.titleAr, titleEn: hrJobs.titleEn, departmentAr: hrDepartments.nameAr, departmentEn: hrDepartments.nameEn,
      status: hrJobs.status, publishAt: hrJobs.publishAt, deadline: hrJobs.deadline, unlisted: hrJobs.unlisted, employmentType: hrJobs.employmentType, workplaceType: hrJobs.workplaceType,
      vacancies: hrJobs.vacancies, updatedAt: hrJobs.updatedAt, applications: count(), fresh: count("applied"), hired: count("hired"),
    })
    .from(hrJobs)
    .leftJoin(hrDepartments, eq(hrDepartments.id, hrJobs.departmentId))
    .where(and(seesJob(access), status ? eq(hrJobs.status, status) : ne(hrJobs.status, "archived"), search.trim() ? sql`(${hrJobs.titleAr} ILIKE ${like} OR ${hrJobs.titleEn} ILIKE ${like})` : undefined))
    .orderBy(desc(hrJobs.updatedAt))
    .limit(300);
  return rows.map(({ titleAr, titleEn, departmentAr, departmentEn, ...row }) => ({
    ...row, title: { ar: titleAr, en: titleEn }, department: departmentAr === null ? null : { ar: departmentAr, en: departmentEn! },
  })) as JobListItem[];
}

/* ── Creating ──────────────────────────────────────────────────────────── */

async function freeSlug(tx: Tx, wanted: string): Promise<string> {
  const base = wanted || "job";
  const [taken] = await tx.select({ id: hrJobs.id }).from(hrJobs).where(eq(hrJobs.slug, base));
  return taken ? `${base.slice(0, 70)}-${randomUUID().slice(0, 6)}` : base;
}

async function insertJob(tx: Tx, access: Access, values: Omit<typeof hrJobs.$inferInsert, "createdBy">, stages: readonly Omit<Stage, "id">[]): Promise<string> {
  const [job] = await tx.insert(hrJobs).values({ ...values, createdBy: access.userId }).returning({ id: hrJobs.id });
  await tx.insert(hrJobStages).values(stages.map(({ kind, name }, position) => ({ jobId: job!.id, kind, nameAr: name.ar || name.en, nameEn: name.en || name.ar, position })));
  // A recruiter works on the jobs they open; nobody else would let them in.
  if (isRecruiter(access) && (await isMember(tx, access.userId, "recruiter"))) await tx.insert(hrJobMembers).values({ jobId: job!.id, userId: access.userId, role: "recruiter" });
  await logEvent(tx, "job_created", access, { jobId: job!.id });
  return job!.id;
}

const titleSchema = wordsSchema(120).refine(({ ar, en }) => ar !== "" || en !== "");

/** What a ready-made job starts with. Written by our own code, never sent by a page. */
export type JobStart = Pick<JobInput, "title" | "description" | "workplaceType" | "form" | "scorecard"> & { /** `hr_departments.key`. */ department: string; stages: readonly Omit<Stage, "id">[] };

/** A new draft, remote unless someone changes it. `start` fills in the rest. */
export async function createJob(access: Access, title: unknown, start?: JobStart): Promise<Result<{ id: string }>> {
  if (!mayCreateJobs(access)) return refuse("not_allowed");
  const parsed = titleSchema.safeParse(title);
  if (!parsed.success) return refuse("title_missing");
  const id = await db.transaction(async (tx) => {
    const base = { slug: await freeSlug(tx, slugFrom(parsed.data.en)), titleAr: parsed.data.ar, titleEn: parsed.data.en, workplaceType: "remote" };
    if (!start) return insertJob(tx, access, { ...base, form: defaultForm(randomUUID), scorecard: [] }, DEFAULT_STAGES);
    // A department that was archived is left empty, as if nobody had chosen one.
    const [department] = await tx.select({ id: hrDepartments.id }).from(hrDepartments).where(and(eq(hrDepartments.key, start.department), isNull(hrDepartments.archivedAt)));
    return insertJob(tx, access, {
      ...base, departmentId: department?.id ?? null, descriptionAr: start.description.ar, descriptionEn: start.description.en, workplaceType: start.workplaceType, form: start.form, scorecard: start.scorecard,
    }, start.stages);
  });
  return { ok: true, id };
}

/** A new draft with the same text, form, stages and scorecard, and no applicants. */
export async function duplicateJob(access: Access, id: string): Promise<Result<{ id: string }>> {
  if (!mayCreateJobs(access)) return refuse("not_allowed");
  if (!isUuid(id) || !jobRights(access, id).edit) return refuse("not_found");
  const [row] = await db.select().from(hrJobs).where(eq(hrJobs.id, id));
  if (!row) return refuse("not_found");
  const stages = await stagesOf(id);
  const seesPay = jobRights(access, id).payRange;
  const copy = await db.transaction(async (tx) =>
    insertJob(tx, access, {
      slug: await freeSlug(tx, row.slug), departmentId: row.departmentId, titleAr: row.titleAr, titleEn: row.titleEn, descriptionAr: row.descriptionAr, descriptionEn: row.descriptionEn,
      employmentType: row.employmentType, workplaceType: row.workplaceType, location: row.location, country: row.country, vacancies: row.vacancies, workingHours: row.workingHours, unlisted: row.unlisted,
      ...(seesPay ? { salaryMin: row.salaryMin, salaryMax: row.salaryMax, currency: row.currency, salaryPeriod: row.salaryPeriod, salaryPublic: row.salaryPublic } : {}),
      form: cloneForm(row.form as FormDefinition, randomUUID), scorecard: (row.scorecard as Criterion[]).map((criterion) => ({ ...criterion, id: randomUUID() })),
    }, stages));
  return { ok: true, id: copy };
}

/** Another job's form with new ids, to put in this one. */
export async function copyForm(access: Access, fromJobId: string): Promise<FormDefinition | null> {
  if (!isUuid(fromJobId) || !jobRights(access, fromJobId).see) return null;
  const [row] = await db.select({ form: hrJobs.form }).from(hrJobs).where(eq(hrJobs.id, fromJobId));
  return row ? cloneForm(row.form as FormDefinition, randomUUID) : null;
}

/* ── Saving ────────────────────────────────────────────────────────────── */

/** What applicants answered or could answer: every version of the job's form. */
export async function jobQuestions(jobId: string): Promise<Question[]> {
  const versions = await db.select({ definition: hrFormVersions.definition }).from(hrFormVersions).where(eq(hrFormVersions.jobId, jobId)).orderBy(desc(hrFormVersions.version));
  return mergeForms(versions.map(({ definition }) => definition as FormDefinition));
}

/** Why a job can't be shown to people yet, or null. */
function notReady(input: Pick<JobInput, "title" | "description" | "workplaceType" | "location" | "form" | "scorecard" | "deadline">, pay: { min: unknown; max: unknown; public: boolean }, before: readonly Question[]) {
  const hasText = (language: "ar" | "en") => input.title[language] !== "" && !isRichTextEmpty(input.description[language]);
  if (!input.title.ar && !input.title.en) return "title_missing" as const;
  if (!hasText("ar") && !hasText("en")) return "description_missing" as const;
  if (input.workplaceType !== "remote" && !input.location) return "location_missing" as const;
  if (pay.public && pay.min === null && pay.max === null) return "salary_missing" as const;
  if (formProblems(input.form, before).length > 0) return "form_incomplete" as const;
  if (input.scorecard.length > 0 && !isWholeScorecard(input.scorecard)) return "scorecard_incomplete" as const;
  if (input.deadline && Date.parse(input.deadline) <= Date.now()) return "deadline_past" as const;
  return null;
}

/** Applicants and reviewers get a new version only when something changed. */
async function keepVersions(tx: Tx, jobId: string, form: FormDefinition, scorecard: readonly Criterion[]): Promise<void> {
  const insert = async (table: "hr_form_versions" | "hr_scorecard_versions", column: "definition" | "criteria", value: unknown) =>
    tx.execute(sql`
      INSERT INTO ${sql.identifier(table)} (job_id, version, ${sql.identifier(column)})
      SELECT ${jobId}, coalesce(max(version), 0) + 1, ${JSON.stringify(value)}::jsonb FROM ${sql.identifier(table)} WHERE job_id = ${jobId}
      HAVING (array_agg(${sql.identifier(column)} ORDER BY version DESC))[1] IS DISTINCT FROM ${JSON.stringify(value)}::jsonb`);
  await insert("hr_form_versions", "definition", form);
  if (scorecard.length > 0) await insert("hr_scorecard_versions", "criteria", scorecard);
}

async function saveStages(tx: Tx, jobId: string, stages: readonly Stage[]): Promise<Result> {
  const ids = stages.map(({ id }) => id);
  const gone = await tx.select({ id: hrJobStages.id, kind: hrJobStages.kind }).from(hrJobStages).where(and(eq(hrJobStages.jobId, jobId), notInArray(hrJobStages.id, ids)));
  if (gone.length > 0) {
    const [used] = await tx.select({ id: hrApplications.id }).from(hrApplications).where(and(eq(hrApplications.jobId, jobId), inIds(hrApplications.stageId, gone.map(({ id }) => id)))).limit(1);
    if (used) return refuse("stage_in_use");
    await tx.delete(hrJobStages).where(and(eq(hrJobStages.jobId, jobId), notInArray(hrJobStages.id, ids)));
  }
  const kinds = new Map((await tx.select({ id: hrJobStages.id, kind: hrJobStages.kind }).from(hrJobStages).where(eq(hrJobStages.jobId, jobId))).map(({ id, kind }) => [id, kind]));
  for (const [position, { id, kind, name }] of stages.entries()) {
    const values = { nameAr: name.ar || name.en, nameEn: name.en || name.ar, position };
    if (!kinds.has(id)) await tx.insert(hrJobStages).values({ id, jobId, kind, ...values });
    // Applicants already there would change meaning with it.
    else if (kinds.get(id) !== kind) return refuse("invalid");
    else await tx.update(hrJobStages).set(values).where(and(eq(hrJobStages.jobId, jobId), eq(hrJobStages.id, id)));
  }
  return { ok: true };
}

async function savePeople(tx: Tx, access: Access, jobId: string, recruiters: readonly string[], managers: readonly string[]): Promise<Result> {
  const members = await tx.select({ userId: hrMembers.userId, roles: hrMembers.roles }).from(hrMembers);
  const holds = (userId: string, role: string) => members.some((member) => member.userId === userId && member.roles.includes(role));
  if (!recruiters.every((id) => holds(id, "recruiter")) || !managers.every((id) => holds(id, "hiring_manager"))) return refuse("invalid");
  const wanted = [...new Set(recruiters)].map((userId) => ({ jobId, userId, role: "recruiter" })).concat([...new Set(managers)].map((userId) => ({ jobId, userId, role: "hiring_manager" })));
  const before = await tx.select().from(hrJobMembers).where(eq(hrJobMembers.jobId, jobId));
  const key = ({ userId, role }: { userId: string; role: string }) => `${role}:${userId}`;
  if (before.map(key).sort().join() === wanted.map(key).sort().join()) return { ok: true };
  await tx.delete(hrJobMembers).where(eq(hrJobMembers.jobId, jobId));
  if (wanted.length > 0) await tx.insert(hrJobMembers).values(wanted);
  await logEvent(tx, "job_people", access, { jobId }, { before: before.map(key), after: wanted.map(key) });
  return { ok: true };
}

/** Undoes the transaction and answers with why. */
class Refused extends Error {
  constructor(readonly result: { ok: false; error: Parameters<typeof refuse>[0] }) {
    super(result.error);
  }
}
const must = (result: Result) => {
  if (!result.ok) throw new Refused(result);
};
async function changing<T extends Result<object>>(work: (tx: Tx) => Promise<T>): Promise<T | { ok: false; error: Parameters<typeof refuse>[0] }> {
  try {
    return await db.transaction(work);
  } catch (error) {
    if (error instanceof Refused) return error.result;
    const cause = (error as { cause?: { code?: string; constraint_name?: string } }).cause ?? (error as { code?: string; constraint_name?: string });
    if (cause.code === "23505" && cause.constraint_name === "hr_jobs_slug_key") return refuse("slug_taken");
    // An application reached the stage while it was being removed.
    if (cause.code === "23503" && cause.constraint_name === "hr_applications_stage_fkey") return refuse("stage_in_use");
    throw error;
  }
}

/**
 * Saves the whole job, if nobody saved it since `revision`. A draft may be
 * incomplete; one that people can see may not. A recruiter changes only drafts:
 * what is live was approved.
 */
export async function saveJob(access: Access, id: string, revision: number, input: unknown): Promise<Result<{ revision: number }>> {
  if (!isUuid(id) || !jobRights(access, id).edit) return refuse("not_found");
  const parsed = jobInputSchema.safeParse(input);
  if (!parsed.success) return refuse("invalid");
  const job = parsed.data;
  const rights = jobRights(access, id);
  const description = { ar: sanitizeRichTextHtml(job.description.ar, { tables: true }), en: sanitizeRichTextHtml(job.description.en, { tables: true }) };
  const before = await jobQuestions(id);
  return changing(async (tx) => {
    const [row] = await tx.select().from(hrJobs).where(eq(hrJobs.id, id)).for("update");
    if (!row) return refuse("not_found");
    if (row.revision !== revision) return refuse("stale");
    if (row.status === "archived" || (!rights.publish && row.status !== "draft")) return refuse("not_allowed");
    const pay = (rights.payRange && job.pay) || payOf(row);
    const live = row.status === "published" || row.status === "paused";
    if (live) {
      // A deadline that already passed may stay as it was.
      const sameDeadline = iso(row.deadline) === iso(job.deadline);
      const missing = notReady({ ...job, description, deadline: sameDeadline ? null : job.deadline }, pay, before);
      if (missing) return refuse(missing);
    }
    if (job.departmentId) {
      const [department] = await tx.select({ id: hrDepartments.id }).from(hrDepartments).where(and(eq(hrDepartments.id, job.departmentId), job.departmentId === row.departmentId ? undefined : isNull(hrDepartments.archivedAt)));
      if (!department) return refuse("invalid");
    }
    must(await saveStages(tx, id, job.stages));
    if (rights.publish) must(await savePeople(tx, access, id, job.recruiters, job.managers));
    await tx.update(hrJobs).set({
      slug: job.slug, departmentId: job.departmentId, titleAr: job.title.ar, titleEn: job.title.en, descriptionAr: description.ar, descriptionEn: description.en,
      employmentType: job.employmentType, workplaceType: job.workplaceType, location: job.location, country: job.country, vacancies: job.vacancies, workingHours: job.workingHours,
      salaryMin: pay.min === null ? null : String(pay.min), salaryMax: pay.max === null ? null : String(pay.max), currency: pay.currency, salaryPeriod: pay.period, salaryPublic: pay.public,
      unlisted: job.unlisted, publishAt: job.publishAt ?? (live ? row.publishAt : null), deadline: job.deadline, startsOn: job.startsOn, form: job.form, scorecard: job.scorecard,
      revision: revision + 1, updatedAt: now,
    }).where(eq(hrJobs.id, id));
    if (live) await keepVersions(tx, id, job.form, job.scorecard);
    return { ok: true, revision: revision + 1 };
  });
}

/** Publishes, pauses, closes, archives, or asks for approval. Publishing checks everything first. */
export async function moveJob(access: Access, id: string, revision: number, to: unknown): Promise<Result<{ revision: number }>> {
  const status = JOB_STATUSES.find((option) => option === to);
  if (!status) return refuse("invalid");
  if (!isUuid(id) || !jobRights(access, id).edit) return refuse("not_found");
  const before = await jobQuestions(id);
  return changing(async (tx) => {
    const [row] = await tx.select().from(hrJobs).where(eq(hrJobs.id, id)).for("update");
    if (!row) return refuse("not_found");
    if (row.revision !== revision) return refuse("stale");
    const from = row.status as JobStatus;
    if (!((mayPublish(access) ? JOB_MOVES : RECRUITER_MOVES)[from] ?? []).includes(status)) return refuse("not_allowed");
    const form = row.form as FormDefinition;
    const scorecard = row.scorecard as Criterion[];
    if (status === "published" || status === "pending_approval") {
      const missing = notReady({
        title: { ar: row.titleAr, en: row.titleEn }, description: { ar: row.descriptionAr, en: row.descriptionEn }, workplaceType: row.workplaceType as JobInput["workplaceType"],
        location: row.location, form, scorecard, deadline: iso(row.deadline),
      }, payOf(row), before);
      if (missing) return refuse(missing);
    }
    // A time already chosen, past or coming, stays; a job published again keeps its first date.
    await tx.update(hrJobs).set({ status, ...(status === "published" && !row.publishAt ? { publishAt: now } : {}), revision: revision + 1, updatedAt: now }).where(eq(hrJobs.id, id));
    if (status === "published") await keepVersions(tx, id, form, scorecard);
    await logEvent(tx, "job_status", access, { jobId: id }, { from, to: status });
    return { ok: true, revision: revision + 1 };
  });
}

/** The scorecard reviewers fill now, or null. */
export async function currentScorecard(jobId: string): Promise<{ id: string; criteria: Criterion[] } | null> {
  const [row] = await db.select({ id: hrScorecardVersions.id, criteria: hrScorecardVersions.criteria }).from(hrScorecardVersions).where(eq(hrScorecardVersions.jobId, jobId)).orderBy(desc(hrScorecardVersions.version)).limit(1);
  return row ? { id: row.id, criteria: row.criteria as Criterion[] } : null;
}

export { stagesOf as listStages };
