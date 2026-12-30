import { and, asc, db, desc, eq, hrAnswers, hrApplications, hrCandidates, hrEvaluations, hrEvents, hrFiles, hrFormVersions, hrJobs, hrJobStages, hrMembers, hrNotes, hrReviewers, inArray, sql } from "@workspace/db";
import type { SQL } from "drizzle-orm";
import { applicationRights, isHr, jobRights, mayExport, mayHire, mayReadScores, type Access, type ApplicationRights } from "./access.lib";
import { inIds, isMember, logEvent, refuse, type Result, type Tx } from "./access.server";
import { END_STAGES, isUuid, type StageKind, type Words } from "./careers.lib";
import { isStandardField, readTag, type ApplicationsQuery, type Filter } from "./filters.lib";
import {
  comparisonFits, isChoice, isContactQuestion, isNumeric, isSalaryQuestion, preferredMatches, questionsOf, standardType,
  type Answer, type FormDefinition, type Matches, type Question, type StandardField,
} from "./form.lib";
import { hasUpcoming } from "./interviews.server";
import { jobQuestions, listStages } from "./jobs.server";

/**
 * Applications, as the team sees them (0244). What a person may see is part of
 * the SQL, never a filter afterwards, and every row drops the fields they may not
 * read before it leaves this file.
 */

const MAX_BULK = 200;
const EXPORT_MAX = 5000;

/* ── What a person sees ────────────────────────────────────────────────── */

const askedToReview = (access: Access) => sql`EXISTS (SELECT 1 FROM hr_reviewers r WHERE r.application_id = ${hrApplications.id} AND r.user_id = ${access.userId})`;
const jobsWhere = (access: Access, may: (rights: ReturnType<typeof applicationRights>) => boolean) => [...new Set([...access.recruits, ...access.manages])].filter((id) => may(applicationRights(access, id, false)));
/** Applications in jobs where they hold this right. */
const inJobsWith = (access: Access, may: (rights: ApplicationRights) => boolean): SQL => (isHr(access) ? sql`true` : inIds(hrApplications.jobId, jobsWhere(access, may)));
export const seesApplication = (access: Access): SQL => (mayHire(access) ? sql`(${inJobsWith(access, ({ see }) => see)} OR ${askedToReview(access)})` : sql`false`);

/** Someone erased leaves a nameless row, so a job's totals stay true. Nobody has work to do on it. */
const notErased = sql`NOT EXISTS (SELECT 1 FROM hr_candidates gone WHERE gone.id = ${hrApplications.candidateId} AND gone.erased_at IS NOT NULL)`;

/** The average of submitted reviews, or NULL when this person must write theirs first. */
const visibleScore = (access: Access): SQL<number | null> => {
  const average = sql`(SELECT round(avg(e.score), 2)::float8 FROM hr_evaluations e WHERE e.application_id = ${hrApplications.id} AND e.submitted_at IS NOT NULL)`;
  if (isHr(access)) return average as SQL<number | null>;
  return sql`CASE WHEN ${inJobsWith(access, ({ scores }) => scores)} AND (
      EXISTS (SELECT 1 FROM hr_evaluations e WHERE e.application_id = ${hrApplications.id} AND e.reviewer_id = ${access.userId} AND e.submitted_at IS NOT NULL)
      OR NOT (${askedToReview(access)} OR EXISTS (SELECT 1 FROM hr_evaluations e WHERE e.application_id = ${hrApplications.id} AND e.reviewer_id = ${access.userId}))
    ) THEN ${average} END`;
};

/* ── Filters ───────────────────────────────────────────────────────────── */

type Askable = Pick<Question, "type" | "options" | "allowOther"> & { match: SQL };

/** The question behind a filter, or null when there is none or its answers aren't theirs to read. */
function askable(access: Access, field: string, questions: ReadonlyMap<string, Question>): (Askable & { allowed: SQL }) | null {
  const question = questions.get(field);
  const type = question?.type ?? (isStandardField(field) ? standardType(field) : null);
  if (!type) return null;
  const allowed = isContactQuestion({ type }) ? inJobsWith(access, ({ contact }) => contact) : isSalaryQuestion({ type }) ? inJobsWith(access, ({ salary }) => salary) : sql`true`;
  return { type, options: question?.options ?? [], allowOther: question?.allowOther ?? false, match: question ? sql`x.question_id = ${field}` : sql`x.standard = ${field}`, allowed };
}

const escapeLike = (text: string) => text.replace(/[\\%_]/g, "\\$&");
const uuidArray = (ids: readonly unknown[]) => sql`${sql.param(`{${ids.filter(isUuid).join(",")}}`)}::uuid[]`;

/** The comparison in SQL, over the answer row `x`. Says the same as `compareAnswer`; a test holds them together. */
function compareInSql({ type }: Pick<Question, "type">, { op, value }: Filter): SQL {
  if (isChoice(type)) {
    const ids = uuidArray(value as string[]);
    if (op === "all") return sql`x.option_ids @> ${ids}`;
    return op === "any" ? sql`x.option_ids && ${ids}` : sql`NOT (x.option_ids && ${ids})`;
  }
  if (type === "yes_no" || type === "checkbox") return sql`x.bool_value = ${value}`;
  if (isNumeric(type) || type === "date") {
    const column = type === "date" ? sql`x.date_value` : sql`x.number_value`;
    const as = (one: unknown) => (type === "date" ? sql`${String(one)}::date` : sql`${String(one)}::numeric`);
    if (op === "between") {
      const [from, to] = value as [unknown, unknown];
      return sql`${column} BETWEEN ${as(from)} AND ${as(to)}`;
    }
    const sign = { equals: sql`=`, not_equals: sql`<>`, gt: sql`>`, gte: sql`>=`, lt: sql`<`, lte: sql`<=` }[op as "equals"];
    return sql`${column} ${sign} ${as(value)}`;
  }
  const text = String(value).trim();
  if (op === "equals") return sql`lower(x.text_value) = lower(${text})`;
  if (op === "not_equals") return sql`lower(x.text_value) <> lower(${text})`;
  const like = sql`x.text_value ILIKE ${`%${escapeLike(text)}%`}`;
  return op === "contains" ? like : sql`NOT (${like})`;
}

function filterSql(access: Access, filter: Filter, questions: ReadonlyMap<string, Question>): SQL | null {
  const asked = askable(access, filter.field, questions);
  if (!asked || !comparisonFits(asked, filter)) return null;
  const answered = (more?: SQL) => sql`EXISTS (SELECT 1 FROM hr_answers x WHERE x.application_id = ${hrApplications.id} AND ${asked.match}${more ? sql` AND ${more}` : sql``})`;
  const test = filter.op === "answered" ? answered() : filter.op === "unanswered" ? sql`NOT ${answered()}` : answered(compareInSql(asked, filter));
  return sql`(${asked.allowed} AND ${test})`;
}

function whereOf(access: Access, query: ApplicationsQuery, questions: ReadonlyMap<string, Question>): SQL {
  const like = `%${escapeLike(query.search)}%`;
  const digits = query.search.replace(/\D/g, "").replace(/^0+/, "");
  const contact = sql`(${hrCandidates.email} ILIKE ${like}${digits.length >= 4 ? sql` OR regexp_replace(${hrApplications.phone}, '\\D', '', 'g') LIKE ${`%${digits}%`}` : sql``})`;
  const filters = query.filters.map((filter) => filterSql(access, filter, questions)).filter((part) => part !== null);
  return and(
    seesApplication(access),
    notErased,
    query.jobId ? eq(hrApplications.jobId, query.jobId) : undefined,
    query.search ? sql`(${hrApplications.fullName} ILIKE ${like} OR (${inJobsWith(access, (rights) => rights.contact)} AND ${contact}))` : undefined,
    query.stages.length > 0 ? inIds(hrApplications.stageId, query.stages) : undefined,
    query.recruiterId === "none" ? sql`${hrApplications.recruiterId} IS NULL` : query.recruiterId ? eq(hrApplications.recruiterId, query.recruiterId) : undefined,
    query.tag ? sql`${inJobsWith(access, ({ notes }) => notes)} AND ${hrApplications.tags} @> ARRAY[${query.tag}]::text[]` : undefined,
    query.source ? eq(hrApplications.source, query.source) : undefined,
    filters.length > 0 ? sql`(${sql.join(filters, query.match === "any" ? sql` OR ` : sql` AND `)})` : undefined,
  )!;
}

function orderOf(access: Access, query: ApplicationsQuery, questions: ReadonlyMap<string, Question>): SQL[] {
  const parts = query.sorts.flatMap(({ by, down }) => {
    const plain = { applied: sql`${hrApplications.createdAt}`, name: sql`lower(${hrApplications.fullName})`, stage_time: sql`${hrApplications.stageEnteredAt}`, score: visibleScore(access) }[by];
    const asked = plain ? null : askable(access, by, questions);
    if (!plain && (!asked || asked.type === "file")) return [];
    const column = asked && (isNumeric(asked.type) ? sql`x.number_value` : asked.type === "date" ? sql`x.date_value` : asked.type === "yes_no" || asked.type === "checkbox" ? sql`x.bool_value` : isChoice(asked.type) ? sql`x.option_ids[1]` : sql`lower(x.text_value)`);
    const value = plain ?? sql`(SELECT ${column!} FROM hr_answers x WHERE x.application_id = ${hrApplications.id} AND ${asked!.match} AND ${asked!.allowed} LIMIT 1)`;
    return [sql`${value} ${down ? sql`DESC` : sql`ASC`} NULLS LAST`];
  });
  return [...(parts.length > 0 ? parts : [sql`${hrApplications.createdAt} DESC`]), sql`${hrApplications.id}`];
}

/* ── The list ──────────────────────────────────────────────────────────── */

export type StageInfo = { id: string; kind: StageKind; name: Words };
export type ApplicationRow = {
  id: string;
  jobId: string;
  job: Words;
  name: string;
  stage: StageInfo;
  stageEnteredAt: string;
  createdAt: string;
  source: string;
  recruiter: string | null;
  tags: string[];
  /** Missing when this person may not see them. */
  email?: string;
  phone?: string;
  score: number | null;
  matches: Matches;
  /** By question id. */
  answers: Record<string, Answer>;
  /** Standard fields, the same on every job. */
  standard: Partial<Record<StandardField, { answer: Answer; question: Question | null }>>;
  manage: boolean;
};

/** Questions of a job whose answers this person may read. */
const readable = (questions: readonly Question[], rights: Pick<ApplicationRights, "contact" | "salary">) => questions.filter((question) => (rights.contact || !isContactQuestion(question)) && (rights.salary || !isSalaryQuestion(question)));

type AnswerRow = typeof hrAnswers.$inferSelect;
const answerOf = (row: AnswerRow): Answer => ({
  ...(row.textValue !== null ? { text: row.textValue } : {}), ...(row.numberValue !== null ? { number: Number(row.numberValue) } : {}), ...(row.dateValue !== null ? { date: row.dateValue } : {}),
  ...(row.boolValue !== null ? { yes: row.boolValue } : {}), ...(row.optionIds !== null ? { options: row.optionIds } : {}), ...(row.fileId !== null ? { fileId: row.fileId } : {}),
});

/** The job's questions now, with today's preferred answers, then the ones only older versions had. */
async function questionsFor(jobIds: readonly string[]): Promise<Map<string, Question[]>> {
  if (jobIds.length === 0) return new Map();
  const lists = await Promise.all(jobIds.map((id) => jobQuestions(id)));
  return new Map(jobIds.map((id, index) => [id, lists[index]!]));
}

async function rowsOf(access: Access, query: ApplicationsQuery, asked: ReadonlyMap<string, Question>, limit: number, offset: number, only?: readonly string[]): Promise<ApplicationRow[]> {
  const rows = await db
    .select({
      id: hrApplications.id, jobId: hrApplications.jobId, jobAr: hrJobs.titleAr, jobEn: hrJobs.titleEn, name: hrApplications.fullName, stageId: hrJobStages.id, kind: hrJobStages.kind, stageAr: hrJobStages.nameAr, stageEn: hrJobStages.nameEn,
      stageEnteredAt: hrApplications.stageEnteredAt, createdAt: hrApplications.createdAt, source: hrApplications.source, recruiter: hrMembers.name, tags: hrApplications.tags, email: hrCandidates.email, phone: hrApplications.phone,
      score: visibleScore(access), asked: sql<boolean>`${askedToReview(access)}`,
    })
    .from(hrApplications)
    .innerJoin(hrJobs, eq(hrJobs.id, hrApplications.jobId))
    .innerJoin(hrJobStages, eq(hrJobStages.id, hrApplications.stageId))
    .innerJoin(hrCandidates, eq(hrCandidates.id, hrApplications.candidateId))
    .leftJoin(hrMembers, eq(hrMembers.userId, hrApplications.recruiterId))
    .where(and(whereOf(access, query, asked), only && inIds(hrApplications.id, only)))
    .orderBy(...orderOf(access, query, asked))
    .limit(limit)
    .offset(offset);
  const jobIds = [...new Set(rows.map(({ jobId }) => jobId))];
  const [answers, questions] = await Promise.all([
    rows.length > 0 ? db.select().from(hrAnswers).where(inIds(hrAnswers.applicationId, rows.map(({ id }) => id))) : [],
    questionsFor(jobIds),
  ]);
  const byApplication = new Map<string, AnswerRow[]>();
  for (const answer of answers) byApplication.set(answer.applicationId, [...(byApplication.get(answer.applicationId) ?? []), answer]);
  return rows.map((row) => {
    const rights = applicationRights(access, row.jobId, row.asked);
    const mine = readable(questions.get(row.jobId) ?? [], rights);
    const known = new Map(mine.map((question) => [question.id, question]));
    const given = new Map((byApplication.get(row.id) ?? []).filter(({ questionId }) => known.has(questionId)).map((answer) => [answer.questionId, answerOf(answer)]));
    const standard: ApplicationRow["standard"] = {};
    for (const [questionId, answer] of given) {
      const question = known.get(questionId)!;
      if (question.standard) standard[question.standard] = { answer, question };
    }
    return {
      id: row.id, jobId: row.jobId, job: { ar: row.jobAr, en: row.jobEn }, name: row.name, stage: { id: row.stageId, kind: row.kind as StageKind, name: { ar: row.stageAr, en: row.stageEn } },
      stageEnteredAt: new Date(row.stageEnteredAt).toISOString(), createdAt: new Date(row.createdAt).toISOString(), source: row.source, recruiter: row.recruiter, tags: rights.notes ? row.tags : [],
      ...(rights.contact ? { email: row.email ?? "", phone: row.phone } : {}),
      score: row.score, matches: preferredMatches(mine, given), answers: Object.fromEntries(given), standard, manage: rights.manage,
    };
  });
}

/** Questions of the chosen job that can be filtered, sorted and shown as columns. */
export async function filterableQuestions(access: Access, jobId: string | null): Promise<Question[]> {
  if (!jobId || !mayHire(access)) return [];
  const rights = applicationRights(access, jobId, false);
  if (!rights.see) {
    const [asked] = await db.select({ id: hrReviewers.userId }).from(hrReviewers).innerJoin(hrApplications, eq(hrApplications.id, hrReviewers.applicationId)).where(and(eq(hrReviewers.userId, access.userId), eq(hrApplications.jobId, jobId))).limit(1);
    if (!asked) return [];
  }
  return readable(await jobQuestions(jobId), rights);
}

export async function listApplications(access: Access, query: ApplicationsQuery): Promise<{ rows: ApplicationRow[]; total: number }> {
  const asked = new Map((await filterableQuestions(access, query.jobId)).map((question) => [question.id, question]));
  const [rows, [count]] = await Promise.all([
    rowsOf(access, query, asked, query.size, (query.page - 1) * query.size),
    db.select({ total: sql<number>`count(*)::int` }).from(hrApplications).innerJoin(hrCandidates, eq(hrCandidates.id, hrApplications.candidateId)).where(whereOf(access, query, asked)),
  ]);
  return { rows, total: count!.total };
}

/** Every application of a job by stage, the longest waiting first. */
export async function getBoard(access: Access, query: ApplicationsQuery & { jobId: string }, perStage = 50): Promise<{ stage: StageInfo; total: number; rows: ApplicationRow[] }[] | null> {
  if (!applicationRights(access, query.jobId, false).see) return null;
  const asked = new Map((await filterableQuestions(access, query.jobId)).map((question) => [question.id, question]));
  const [stages, counts] = await Promise.all([
    listStages(query.jobId),
    db.select({ stageId: hrApplications.stageId, total: sql<number>`count(*)::int` }).from(hrApplications).innerJoin(hrCandidates, eq(hrCandidates.id, hrApplications.candidateId)).where(whereOf(access, { ...query, stages: [] }, asked)).groupBy(hrApplications.stageId),
  ]);
  return Promise.all(
    stages.map(async (stage) => {
      const total = counts.find(({ stageId }) => stageId === stage.id)?.total ?? 0;
      return { stage, total, rows: total > 0 ? await rowsOf(access, { ...query, stages: [stage.id], sorts: [{ by: "stage_time", down: false }] }, asked, perStage, 0) : [] };
    }),
  );
}

/** Tags already in use, for the filter and the tag box. */
export async function listTags(access: Access): Promise<string[]> {
  const rows = await db.execute<{ tag: string }>(sql`SELECT DISTINCT t.tag FROM hr_applications, unnest(tags) AS t(tag) WHERE ${mayHire(access) ? inJobsWith(access, ({ notes }) => notes) : sql`false`} ORDER BY 1 LIMIT 200`);
  return [...rows].map(({ tag }) => tag);
}

/* ── One application ───────────────────────────────────────────────────── */

export type ReviewView = { id: string; reviewer: string; mine: boolean; score: number; ratings: Record<string, { rating: number | null; note: string }>; notes: string; submittedAt: string; criteria: { id: string; name: string; weight: number }[] };
export type ApplicationDetail = Omit<ApplicationRow, "answers" | "standard" | "manage"> & {
  candidateId: string;
  rights: ApplicationRights;
  recruiterId: string | null;
  /** The form as they saw it, without questions this person may not read. */
  form: FormDefinition;
  answers: Record<string, Answer>;
  files: Record<string, { name: string; size: number }>;
  stages: StageInfo[];
  reviewers: { userId: string; name: string; sent: boolean }[];
  reviews: ReviewView[];
  /** Reviews are there, but theirs must come first. */
  reviewsHidden: number;
  notes: { id: string; author: string; body: string; createdAt: string }[];
  events: { id: string; type: string; actor: string | null; data: Record<string, unknown>; createdAt: string }[];
  /** Other applications of the same person that this one may see. */
  others: { id: string; job: Words; stage: Words; createdAt: string }[];
};

/** Rights on one application, or null when it isn't theirs to see. */
export async function rightsOn(access: Access, id: string): Promise<{ jobId: string; rights: ApplicationRights } | null> {
  if (!isUuid(id)) return null;
  const [row] = await db.select({ jobId: hrApplications.jobId, asked: sql<boolean>`${askedToReview(access)}` }).from(hrApplications).where(eq(hrApplications.id, id));
  if (!row) return null;
  const rights = applicationRights(access, row.jobId, row.asked);
  return rights.see ? { jobId: row.jobId, rights } : null;
}

export async function getApplication(access: Access, id: string): Promise<ApplicationDetail | null> {
  const found = await rightsOn(access, id);
  if (!found) return null;
  const { jobId, rights } = found;
  const [[row], answers, files, stages, reviewers, evaluations, notes, events] = await Promise.all([
    db
      .select({
        candidateId: hrApplications.candidateId, jobAr: hrJobs.titleAr, jobEn: hrJobs.titleEn, name: hrApplications.fullName, stageId: hrApplications.stageId, stageEnteredAt: hrApplications.stageEnteredAt, createdAt: hrApplications.createdAt,
        source: hrApplications.source, recruiterId: hrApplications.recruiterId, recruiter: hrMembers.name, tags: hrApplications.tags, email: hrCandidates.email, phone: hrApplications.phone, form: hrFormVersions.definition, score: visibleScore(access),
      })
      .from(hrApplications)
      .innerJoin(hrJobs, eq(hrJobs.id, hrApplications.jobId))
      .innerJoin(hrCandidates, eq(hrCandidates.id, hrApplications.candidateId))
      .innerJoin(hrFormVersions, eq(hrFormVersions.id, hrApplications.formVersionId))
      .leftJoin(hrMembers, eq(hrMembers.userId, hrApplications.recruiterId))
      .where(eq(hrApplications.id, id)),
    db.select().from(hrAnswers).where(eq(hrAnswers.applicationId, id)),
    db.select({ id: hrFiles.id, name: hrFiles.name, size: hrFiles.size, questionId: hrFiles.questionId }).from(hrFiles).where(eq(hrFiles.applicationId, id)),
    listStages(jobId),
    db.select({ userId: hrReviewers.userId, name: hrMembers.name }).from(hrReviewers).innerJoin(hrMembers, eq(hrMembers.userId, hrReviewers.userId)).where(eq(hrReviewers.applicationId, id)).orderBy(asc(hrMembers.name)),
    db.query.hrEvaluations.findMany({ where: eq(hrEvaluations.applicationId, id), with: { scorecardVersion: true }, orderBy: asc(hrEvaluations.submittedAt) }),
    rights.notes ? db.select().from(hrNotes).where(eq(hrNotes.applicationId, id)).orderBy(desc(hrNotes.createdAt)).limit(200) : [],
    rights.notes ? db.select().from(hrEvents).where(eq(hrEvents.applicationId, id)).orderBy(desc(hrEvents.createdAt)).limit(200) : [],
  ]);
  if (!row) return null;
  const [others, current] = await Promise.all([
    db
      .select({ id: hrApplications.id, jobAr: hrJobs.titleAr, jobEn: hrJobs.titleEn, stageAr: hrJobStages.nameAr, stageEn: hrJobStages.nameEn, createdAt: hrApplications.createdAt })
      .from(hrApplications)
      .innerJoin(hrJobs, eq(hrJobs.id, hrApplications.jobId))
      .innerJoin(hrJobStages, eq(hrJobStages.id, hrApplications.stageId))
      .where(and(eq(hrApplications.candidateId, row.candidateId), sql`${hrApplications.id} <> ${id}`, seesApplication(access)))
      .orderBy(desc(hrApplications.createdAt))
      .limit(20),
    jobQuestions(jobId),
  ]);
  const form = row.form as FormDefinition;
  const visible = new Set(readable(questionsOf(form), rights).map((question) => question.id));
  const given = new Map(answers.filter(({ questionId }) => visible.has(questionId)).map((answer) => [answer.questionId, answerOf(answer)]));
  const own = evaluations.find(({ reviewerId }) => reviewerId === access.userId);
  const sent = evaluations.filter(({ submittedAt }) => submittedAt !== null);
  const readsAll = mayReadScores(access, rights, { asked: reviewers.some(({ userId }) => userId === access.userId), begun: !!own, sent: !!own?.submittedAt });
  const shown = sent.filter(({ reviewerId }) => readsAll || reviewerId === access.userId);
  const stage = stages.find((option) => option.id === row.stageId)!;
  return {
    id, jobId, candidateId: row.candidateId, job: { ar: row.jobAr, en: row.jobEn }, name: row.name, stage, stages, rights,
    stageEnteredAt: new Date(row.stageEnteredAt).toISOString(), createdAt: new Date(row.createdAt).toISOString(), source: row.source, recruiter: row.recruiter, recruiterId: row.recruiterId, tags: rights.notes ? row.tags : [],
    ...(rights.contact ? { email: row.email ?? "", phone: row.phone } : {}),
    score: row.score,
    matches: preferredMatches(current.filter((question) => visible.has(question.id)), given),
    form: { ...form, sections: form.sections.map((section) => ({ ...section, questions: section.questions.filter((question) => visible.has(question.id) || (question.type === "info")) })) },
    answers: Object.fromEntries(given),
    files: Object.fromEntries(files.filter(({ questionId }) => visible.has(questionId)).map((file) => [file.id, { name: file.name, size: file.size }])),
    reviewers: rights.notes || rights.manage ? reviewers.map((reviewer) => ({ ...reviewer, sent: sent.some(({ reviewerId }) => reviewerId === reviewer.userId) })) : [],
    reviews: shown.map((review) => ({
      id: review.id, reviewer: review.reviewerName, mine: review.reviewerId === access.userId, score: Number(review.score), ratings: review.ratings, notes: review.notes, submittedAt: new Date(review.submittedAt!).toISOString(),
      criteria: (review.scorecardVersion.criteria as { id: string; name: string; weight: number }[]).map(({ id: criterion, name, weight }) => ({ id: criterion, name, weight })),
    })),
    // How many there are is news too, for someone who may read them later.
    reviewsHidden: rights.scores ? sent.length - shown.length : 0,
    notes: notes.map((note) => ({ id: note.id, author: note.authorName, body: note.body, createdAt: new Date(note.createdAt).toISOString() })),
    events: events.map((event) => ({ id: event.id, type: event.type, actor: event.actorName, data: event.data, createdAt: new Date(event.createdAt).toISOString() })),
    others: others.map((other) => ({ id: other.id, job: { ar: other.jobAr, en: other.jobEn }, stage: { ar: other.stageAr, en: other.stageEn }, createdAt: new Date(other.createdAt).toISOString() })),
  };
}

/** The ones before and after it in the same list. */
export async function neighbours(access: Access, query: ApplicationsQuery, id: string): Promise<{ previous: string | null; next: string | null }> {
  if (!isUuid(id)) return { previous: null, next: null };
  const asked = new Map((await filterableQuestions(access, query.jobId)).map((question) => [question.id, question]));
  const order = sql.join(orderOf(access, query, asked), sql`, `);
  const [row] = [
    ...(await db.execute<{ previous: string | null; next: string | null }>(sql`
      SELECT previous, next FROM (
        SELECT ${hrApplications.id} AS id, lag(${hrApplications.id}) OVER (ORDER BY ${order}) AS previous, lead(${hrApplications.id}) OVER (ORDER BY ${order}) AS next
          FROM ${hrApplications} JOIN ${hrCandidates} ON ${hrCandidates.id} = ${hrApplications.candidateId}
         WHERE ${whereOf(access, query, asked)}
      ) list WHERE id = ${id}`)),
  ];
  return row ?? { previous: null, next: null };
}

/** Up to four applications of one job, side by side. */
export async function compareApplications(access: Access, ids: readonly string[]): Promise<{ questions: Question[]; rows: ApplicationRow[] } | null> {
  const wanted = [...new Set(ids.filter(isUuid))].slice(0, 4);
  if (wanted.length < 2) return null;
  const found = await db.select({ id: hrApplications.id, jobId: hrApplications.jobId }).from(hrApplications).where(and(inArray(hrApplications.id, wanted), seesApplication(access), notErased));
  const jobId = found[0]?.jobId;
  if (!jobId || found.length !== wanted.length || found.some((row) => row.jobId !== jobId)) return null;
  const questions = await filterableQuestions(access, jobId);
  const query: ApplicationsQuery = { jobId, search: "", stages: [], recruiterId: null, tag: "", source: "", match: "all", filters: [], sorts: [], page: 1, size: 25 };
  const rows = await rowsOf(access, query, new Map(), wanted.length, 0, wanted);
  return { questions, rows: wanted.map((id) => rows.find((row) => row.id === id)!) };
}

/* ── Changing ──────────────────────────────────────────────────────────── */

const bulkIds = (ids: unknown): string[] | null => {
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > MAX_BULK || !ids.every(isUuid)) return null;
  return [...new Set(ids as string[])];
};

/** Holds the rows, if this person manages every one of them. All or nothing. */
async function holdManaged(tx: Tx, access: Access, ids: string[]) {
  const rows = await tx
    .select({ id: hrApplications.id, jobId: hrApplications.jobId, stageId: hrApplications.stageId, recruiterId: hrApplications.recruiterId, tags: hrApplications.tags })
    .from(hrApplications)
    .where(inIds(hrApplications.id, ids))
    .orderBy(hrApplications.id)
    .for("update");
  return rows.length === ids.length && rows.every(({ jobId }) => jobRights(access, jobId).edit) ? rows : null;
}

/** A person moves people; nothing else in the app does. */
export async function moveApplications(access: Access, input: unknown, stageId: unknown): Promise<Result<{ moved: number }>> {
  const ids = bulkIds(input);
  if (!ids || !isUuid(stageId)) return refuse("invalid");
  return db.transaction(async (tx) => {
    const rows = await holdManaged(tx, access, ids);
    if (!rows) return refuse("not_found");
    const stages = new Map((await tx.select().from(hrJobStages).where(inIds(hrJobStages.jobId, [...new Set(rows.map(({ jobId }) => jobId))]))).map((stage) => [stage.id, stage]));
    const to = stages.get(stageId);
    if (!to || rows.some(({ jobId }) => jobId !== to.jobId)) return refuse("invalid");
    const moving = rows.filter((row) => row.stageId !== stageId);
    if (moving.length === 0) return { ok: true, moved: 0 };
    // They would get no word of it here, and the interviewers would wait: it is called off first, by a person.
    if (END_STAGES.includes(to.kind as StageKind) && (await hasUpcoming(tx, moving.map(({ id }) => id)))) return refuse("interview_open");
    await tx.update(hrApplications).set({ stageId, stageEnteredAt: sql`now()` as unknown as string }).where(inIds(hrApplications.id, moving.map(({ id }) => id)));
    const name = (stage: typeof to | undefined) => stage && { ar: stage.nameAr, en: stage.nameEn, kind: stage.kind };
    await tx.insert(hrEvents).values(moving.map((row) => ({ type: "stage", actorId: access.userId, actorName: access.name, jobId: row.jobId, applicationId: row.id, data: { from: name(stages.get(row.stageId)), to: name(to) } })));
    return { ok: true, moved: moving.length };
  });
}

export async function assignRecruiter(access: Access, input: unknown, recruiterId: unknown): Promise<Result> {
  const ids = bulkIds(input);
  if (!ids || (recruiterId !== null && !isUuid(recruiterId))) return refuse("invalid");
  return db.transaction(async (tx) => {
    const rows = await holdManaged(tx, access, ids);
    if (!rows) return refuse("not_found");
    if (recruiterId) {
      // Someone who can't open it can't be responsible for it.
      if (!(await isMember(tx, recruiterId, "hr_manager"))) {
        if (!(await isMember(tx, recruiterId, "recruiter"))) return refuse("invalid");
        const jobIds = [...new Set(rows.map(({ jobId }) => jobId))];
        const [on] = [...(await tx.execute<{ n: number }>(sql`SELECT count(*)::int AS n FROM hr_job_members WHERE user_id = ${recruiterId} AND role = 'recruiter' AND ${inIds(sql`job_id`, jobIds)}`))];
        if (on!.n !== jobIds.length) return refuse("invalid");
      }
    }
    await tx.update(hrApplications).set({ recruiterId }).where(inIds(hrApplications.id, ids));
    await tx.insert(hrEvents).values(rows.map((row) => ({ type: "recruiter", actorId: access.userId, actorName: access.name, jobId: row.jobId, applicationId: row.id, data: { from: row.recruiterId, to: recruiterId } })));
    return { ok: true };
  });
}

export async function tagApplications(access: Access, input: unknown, tag: unknown, add: boolean): Promise<Result> {
  const ids = bulkIds(input);
  const text = readTag(tag);
  if (!ids || !text) return refuse("invalid");
  return db.transaction(async (tx) => {
    const rows = await holdManaged(tx, access, ids);
    if (!rows) return refuse("not_found");
    const changing = rows.filter(({ tags }) => tags.includes(text) !== add);
    if (changing.some(({ tags }) => add && tags.length >= 20)) return refuse("too_many");
    if (changing.length > 0) {
      await tx.update(hrApplications).set({ tags: add ? sql`array_append(${hrApplications.tags}, ${text})` : sql`array_remove(${hrApplications.tags}, ${text})` }).where(inIds(hrApplications.id, changing.map(({ id }) => id)));
      await tx.insert(hrEvents).values(changing.map((row) => ({ type: "tags", actorId: access.userId, actorName: access.name, jobId: row.jobId, applicationId: row.id, data: { [add ? "added" : "removed"]: text } })));
    }
    return { ok: true };
  });
}

export async function addNote(access: Access, id: string, body: unknown): Promise<Result> {
  const found = await rightsOn(access, id);
  if (!found?.rights.notes) return refuse("not_found");
  const text = typeof body === "string" ? body.trim() : "";
  if (!text || text.length > 4000) return refuse("invalid");
  await db.insert(hrNotes).values({ applicationId: id, authorId: access.userId, authorName: access.name, body: text });
  return { ok: true };
}

/* ── Export ────────────────────────────────────────────────────────────── */

/** One job's list as it is filtered, for a spreadsheet. HR managers only, and it is written down. */
export async function exportApplications(access: Access, query: ApplicationsQuery): Promise<{ questions: Question[]; rows: ApplicationRow[] } | null> {
  if (!mayExport(access) || !query.jobId) return null;
  const questions = await filterableQuestions(access, query.jobId);
  const rows = await rowsOf(access, query, new Map(questions.map((question) => [question.id, question])), EXPORT_MAX, 0);
  await logEvent(db, "exported", access, { jobId: query.jobId }, { rows: rows.length });
  return { questions, rows };
}

/* ── Home ──────────────────────────────────────────────────────────────── */

export type Overview = { openJobs: number; week: number; waiting: number; toReview: number; toApprove: number; interviews: number };
export async function getOverview(access: Access): Promise<Overview> {
  const sees = seesApplication(access);
  const ids = [...access.recruits, ...access.manages].filter((id) => jobRights(access, id).see);
  const jobs = isHr(access) ? sql`true` : inIds(sql`j.id`, ids);
  const [row] = [
    ...(await db.execute<Overview>(sql`
      SELECT (SELECT count(*)::int FROM hr_jobs j WHERE ${jobs} AND j.status = 'published' AND j.publish_at <= now() AND (j.deadline IS NULL OR j.deadline > now())) AS "openJobs",
             (SELECT count(*)::int FROM ${hrApplications} WHERE ${sees} AND ${hrApplications.createdAt} > now() - interval '7 days') AS week,
             (SELECT count(*)::int FROM ${hrApplications} JOIN ${hrJobStages} ON ${hrJobStages.id} = ${hrApplications.stageId} WHERE ${sees} AND ${notErased} AND ${hrJobStages.kind} = 'applied') AS waiting,
             (SELECT count(*)::int FROM hr_reviewers r WHERE r.user_id = ${access.userId} AND ${mayHire(access) ? sql`true` : sql`false`}
                AND NOT EXISTS (SELECT 1 FROM hr_evaluations e WHERE e.application_id = r.application_id AND e.reviewer_id = r.user_id AND e.submitted_at IS NOT NULL)) AS "toReview",
             (SELECT count(*)::int FROM hr_jobs j WHERE ${isHr(access) ? sql`true` : sql`false`} AND j.status = 'pending_approval') AS "toApprove",
             (SELECT count(*)::int FROM hr_interviews i JOIN ${hrApplications} ON ${hrApplications.id} = i.application_id WHERE ${sees} AND i.status = 'scheduled' AND i.starts_at > now() AND i.starts_at < now() + interval '7 days') AS interviews`)),
  ];
  return row!;
}
