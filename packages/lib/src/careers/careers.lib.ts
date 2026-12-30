/** What jobs, stages and people are called on careers.tallaby.com (0244). Pure. */
import { z } from "zod";

export const EMPLOYMENT_TYPES = ["full_time", "part_time", "contract", "freelance", "hourly", "internship"] as const;
export const WORKPLACE_TYPES = ["remote", "hybrid", "on_site"] as const;
export const JOB_STATUSES = ["draft", "pending_approval", "published", "paused", "closed", "archived"] as const;
export const SALARY_PERIODS = ["hour", "day", "month", "year", "project"] as const;
export const STAGE_KINDS = ["applied", "review", "shortlisted", "interview", "assessment", "offer", "hired", "rejected", "withdrawn"] as const;
export const JOB_COUNTRIES = ["EG", "SA", "AE", "KW", "QA", "BH", "OM", "JO", "MA", "TN"] as const;
export const JOB_CURRENCIES = ["EGP", "USD", "SAR", "AED"] as const;

export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];
export type WorkplaceType = (typeof WORKPLACE_TYPES)[number];
export type JobStatus = (typeof JOB_STATUSES)[number];
export type SalaryPeriod = (typeof SALARY_PERIODS)[number];
export type StageKind = (typeof STAGE_KINDS)[number];
export type CareersLocale = "ar" | "en";

/** The privacy text an applicant agreed to. Change it whenever /privacy changes. */
export const PRIVACY_VERSION = "2026-12-30";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (value: unknown): value is string => typeof value === "string" && UUID_RE.test(value);

/** Text in one or both languages. */
export type Words = { ar: string; en: string };
export const wordsSchema = (max: number) => z.object({ ar: z.string().trim().max(max).default(""), en: z.string().trim().max(max).default("") });
/** The reader's language, or the other one when it is empty. */
export const say = (words: Words, locale: string): string => (locale === "en" ? words.en || words.ar : words.ar || words.en);

export const latinDigits = (text: string) => text.replace(/[٠-٩۰-۹]/g, (digit) => String(digit.charCodeAt(0) & 0xf));

/** "Senior Backend Engineer" → `senior-backend-engineer`. Arabic alone gives nothing. */
export const slugFrom = (title: string): string =>
  title.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 70).replace(/-+$/, "");

/* ── Stages ────────────────────────────────────────────────────────────── */

/** In every pipeline, exactly once. */
export const FIXED_STAGES: readonly StageKind[] = ["applied", "hired", "rejected", "withdrawn"];
/** Where an application ends. */
export const END_STAGES: readonly StageKind[] = ["hired", "rejected", "withdrawn"];
export const MAX_STAGES = 20;

export type Stage = { id: string; kind: StageKind; name: Words };

export const DEFAULT_STAGES: readonly Omit<Stage, "id">[] = [
  { kind: "applied", name: { ar: "تقديم جديد", en: "Applied" } },
  { kind: "review", name: { ar: "قيد المراجعة", en: "Under review" } },
  { kind: "shortlisted", name: { ar: "القائمة المختصرة", en: "Shortlisted" } },
  { kind: "interview", name: { ar: "مقابلة الموارد البشرية", en: "HR interview" } },
  { kind: "assessment", name: { ar: "اختبار", en: "Assessment" } },
  { kind: "interview", name: { ar: "مقابلة المدير", en: "Hiring manager interview" } },
  { kind: "interview", name: { ar: "المقابلة الأخيرة", en: "Final interview" } },
  { kind: "offer", name: { ar: "عرض عمل", en: "Offer" } },
  { kind: "hired", name: { ar: "تم التعيين", en: "Hired" } },
  { kind: "rejected", name: { ar: "مرفوض", en: "Rejected" } },
  { kind: "withdrawn", name: { ar: "انسحب", en: "Withdrawn" } },
];

export const stagesSchema = z
  .array(z.object({ id: z.uuid(), kind: z.enum(STAGE_KINDS), name: wordsSchema(60).refine((name) => name.ar !== "" || name.en !== "") }))
  .max(MAX_STAGES)
  .refine((stages) => new Set(stages.map(({ id }) => id)).size === stages.length)
  .refine((stages) => FIXED_STAGES.every((kind) => stages.filter((stage) => stage.kind === kind).length === 1))
  .refine((stages) => stages[0]?.kind === "applied");

/* ── A job's life ──────────────────────────────────────────────────────── */

/** What each status can become. Only an HR manager reaches the ones after approval. */
export const JOB_MOVES: Readonly<Record<JobStatus, readonly JobStatus[]>> = {
  draft: ["pending_approval", "published", "archived"],
  pending_approval: ["draft", "published", "archived"],
  published: ["paused", "closed"],
  paused: ["published", "closed"],
  closed: ["published", "archived"],
  archived: ["draft"],
};

/** The moves of a recruiter: ask for approval, or take the request back. */
export const RECRUITER_MOVES: Readonly<Partial<Record<JobStatus, readonly JobStatus[]>>> = { draft: ["pending_approval"], pending_approval: ["draft"] };

export type JobTiming = { status: JobStatus; publishAt: string | null; deadline: string | null };
/** `scheduled`: published, but its time hasn't come. `expired`: its deadline has passed. */
export type JobState = JobStatus | "scheduled" | "expired";

export function jobState({ status, publishAt, deadline }: JobTiming, now: number): JobState {
  if (status !== "published") return status;
  if (deadline && Date.parse(deadline) <= now) return "expired";
  if (!publishAt || Date.parse(publishAt) > now) return "scheduled";
  return "published";
}
