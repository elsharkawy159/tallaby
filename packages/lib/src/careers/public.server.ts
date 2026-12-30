import { and, db, desc, eq, hrDepartments, hrFormVersions, hrJobs, ne, sql } from "@workspace/db";
import type { SQL } from "drizzle-orm";
import type { EmploymentType, SalaryPeriod, WorkplaceType, Words } from "./careers.lib";
import { questionsOf, type FormDefinition } from "./form.lib";

/**
 * Jobs as anyone sees them. Only what the site shows leaves this file: no private
 * pay range, no team names, no preferred answers. Read fresh each time, so a job
 * that was closed is closed at once.
 */

export type PublicJob = {
  id: string;
  slug: string;
  title: Words;
  department: { id: string; name: Words } | null;
  employmentType: EmploymentType;
  workplaceType: WorkplaceType;
  location: string;
  country: string;
  publishedAt: string;
  deadline: string | null;
};
export type PublicJobPage = PublicJob & {
  description: Words;
  vacancies: number;
  workingHours: string;
  startsOn: string | null;
  /** Only when the job shows it. */
  pay: { min: number | null; max: number | null; currency: string; period: SalaryPeriod } | null;
  unlisted: boolean;
  /** False: it was open once. The page stays, without a way to apply. */
  open: boolean;
};

const started = sql`${hrJobs.publishAt} <= now()`;
/** Open to applications now. */
export const openJob: SQL = sql`(${hrJobs.status} = 'published' AND ${started} AND (${hrJobs.deadline} IS NULL OR ${hrJobs.deadline} > now()))`;

const columns = {
  id: hrJobs.id, slug: hrJobs.slug, titleAr: hrJobs.titleAr, titleEn: hrJobs.titleEn, departmentId: hrDepartments.id, departmentAr: hrDepartments.nameAr, departmentEn: hrDepartments.nameEn,
  employmentType: hrJobs.employmentType, workplaceType: hrJobs.workplaceType, location: hrJobs.location, country: hrJobs.country, publishAt: hrJobs.publishAt, deadline: hrJobs.deadline,
};
type Row = { [K in keyof typeof columns]: (typeof columns)[K]["_"]["data"] | null };

const toPublic = (row: Row): PublicJob => ({
  id: row.id!, slug: row.slug!, title: { ar: row.titleAr!, en: row.titleEn! },
  department: row.departmentId ? { id: row.departmentId, name: { ar: row.departmentAr!, en: row.departmentEn! } } : null,
  employmentType: row.employmentType as EmploymentType, workplaceType: row.workplaceType as WorkplaceType, location: row.location!, country: row.country!,
  publishedAt: new Date(row.publishAt!).toISOString(), deadline: row.deadline ? new Date(row.deadline).toISOString() : null,
});

/** Every open, listed job, newest first. */
export async function listOpenJobs(): Promise<PublicJob[]> {
  const rows = await db.select(columns).from(hrJobs).leftJoin(hrDepartments, eq(hrDepartments.id, hrJobs.departmentId)).where(and(openJob, eq(hrJobs.unlisted, false))).orderBy(desc(hrJobs.publishAt)).limit(500);
  return rows.map(toPublic);
}

/** Null for a draft, a job whose time hasn't come and one that was archived. */
export async function getPublicJob(slug: string): Promise<PublicJobPage | null> {
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) return null;
  const [row] = await db
    .select({
      ...columns, descriptionAr: hrJobs.descriptionAr, descriptionEn: hrJobs.descriptionEn, vacancies: hrJobs.vacancies, workingHours: hrJobs.workingHours, startsOn: hrJobs.startsOn,
      salaryMin: hrJobs.salaryMin, salaryMax: hrJobs.salaryMax, currency: hrJobs.currency, salaryPeriod: hrJobs.salaryPeriod, salaryPublic: hrJobs.salaryPublic, unlisted: hrJobs.unlisted, open: sql<boolean>`${openJob}`,
    })
    .from(hrJobs)
    .leftJoin(hrDepartments, eq(hrDepartments.id, hrJobs.departmentId))
    .where(and(eq(hrJobs.slug, slug), sql`${hrJobs.status} IN ('published', 'paused', 'closed')`, started));
  if (!row) return null;
  return {
    ...toPublic(row), description: { ar: row.descriptionAr, en: row.descriptionEn }, vacancies: row.vacancies, workingHours: row.workingHours, startsOn: row.startsOn, unlisted: row.unlisted, open: row.open,
    pay: row.salaryPublic ? { min: row.salaryMin === null ? null : Number(row.salaryMin), max: row.salaryMax === null ? null : Number(row.salaryMax), currency: row.currency, period: row.salaryPeriod as SalaryPeriod } : null,
  };
}

/** Other open jobs, the same department first. */
export async function relatedJobs(job: Pick<PublicJob, "id" | "department">, limit = 3): Promise<PublicJob[]> {
  const same = job.department ? sql`(${hrJobs.departmentId} = ${job.department.id}) DESC NULLS LAST` : sql`true`;
  const rows = await db.select(columns).from(hrJobs).leftJoin(hrDepartments, eq(hrDepartments.id, hrJobs.departmentId)).where(and(openJob, eq(hrJobs.unlisted, false), ne(hrJobs.id, job.id))).orderBy(same, desc(hrJobs.publishAt)).limit(limit);
  return rows.map(toPublic);
}

/** What the team would like to hear stays with the team. */
export const withoutPreferred = (form: FormDefinition): FormDefinition => ({ ...form, sections: form.sections.map((section) => ({ ...section, questions: section.questions.map((question) => ({ ...question, preferred: null })) })) });

/** The form of an open job, as applicants get it. */
export async function getPublicForm(jobId: string): Promise<{ versionId: string; form: FormDefinition } | null> {
  const [row] = await db.select({ id: hrFormVersions.id, definition: hrFormVersions.definition }).from(hrFormVersions).where(eq(hrFormVersions.jobId, jobId)).orderBy(desc(hrFormVersions.version)).limit(1);
  return row ? { versionId: row.id, form: withoutPreferred(row.definition as FormDefinition) } : null;
}

/** The file question of an open job with this id, whichever version it is in; for the upload address. */
export async function openFileQuestion(slug: string, questionId: string) {
  const rows = await db
    .select({ jobId: hrJobs.id, definition: hrFormVersions.definition })
    .from(hrJobs)
    .innerJoin(hrFormVersions, eq(hrFormVersions.jobId, hrJobs.id))
    .where(and(eq(hrJobs.slug, slug), openJob))
    .orderBy(desc(hrFormVersions.version))
    .limit(3);
  for (const { jobId, definition } of rows) {
    const question = questionsOf(definition as FormDefinition).find(({ id, type }) => id === questionId && type === "file");
    if (question) return { jobId, question };
  }
  return null;
}
