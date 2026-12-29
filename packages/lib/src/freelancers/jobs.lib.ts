/**
 * Jobs and proposals on talent.tallaby.com (ROADMAP.md F-189d, 0229). Pure:
 * limits, input rules, statuses and labels' keys. Safe on the client.
 */
import { z } from "zod";
import { talentFileIds } from "./chat.lib";
import { FREELANCER_CITY_MAX, FREELANCER_CURRENCIES, freelancerPrice, isFreelancerCategory, isUuid, serviceSlug, talentFields, type FreelancerCurrency } from "./freelancers.lib";

export const JOB_BUDGETS = ["open", "fixed", "range"] as const;
export type JobBudget = (typeof JOB_BUDGETS)[number];
export const JOB_LEVELS = ["any", "beginner", "intermediate", "expert"] as const;
export type JobLevel = (typeof JOB_LEVELS)[number];
export const JOB_PLACES = ["remote", "on_site"] as const;
export type JobPlace = (typeof JOB_PLACES)[number];
export const JOB_STATUSES = ["draft", "needs_changes", "in_review", "open", "paused", "in_progress", "completed", "closed", "cancelled", "removed"] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];
export const PROPOSAL_STATUSES = ["needs_changes", "in_review", "submitted", "shortlisted", "accepted", "rejected", "withdrawn", "expired"] as const;
export type ProposalStatus = (typeof PROPOSAL_STATUSES)[number];

/** Same caps as the 0229 CHECK constraints. */
export const JOB_TITLE_MIN = 5;
export const JOB_TITLE_MAX = 100;
export const JOB_DESCRIPTION_MIN = 30;
export const JOB_DESCRIPTION_MAX = 5000;
export const JOB_MAX_SKILLS = 10;
export const JOB_DAYS_MAX = 365;
export const PROPOSAL_LETTER_MIN = 30;
export const PROPOSAL_LETTER_MAX = 3000;
export const PROPOSAL_MAX_MILESTONES = 5;
export const MILESTONE_TITLE_MAX = 100;
/** How far ahead "accept proposals until" can be, and what a new job starts with. */
export const JOB_OPEN_DAYS_MAX = 90;
export const JOB_OPEN_DAYS_DEFAULT = 30;
export const JOB_MAX_INVITATIONS = 20;

/** Until Admin changes them (`talent_settings`). */
export const TALENT_MAX_PROPOSALS_PER_DAY = 10;
export const TALENT_MAX_OPEN_JOBS = 5;
export const TALENT_MAX_BLOCKED_PER_DAY = 5;
export const TALENT_PAUSE_HOURS = 24;

/** The client can still change the text. */
export const EDITABLE_JOB: readonly JobStatus[] = ["draft", "needs_changes", "in_review", "open", "paused"];
/** The client can still answer it. */
export const WAITING_PROPOSAL: readonly ProposalStatus[] = ["submitted", "shortlisted"];
/** Not ended. The database allows one of these per freelancer and job. */
export const ACTIVE_PROPOSAL: readonly ProposalStatus[] = ["needs_changes", "in_review", "submitted", "shortlisted", "accepted"];

/** What a client can do with a job, by its status. Accepting a proposal starts the work, and its project ends it. */
const MOVES: Partial<Record<JobStatus, readonly JobStatus[]>> = {
  draft: ["closed"],
  needs_changes: ["closed"],
  in_review: ["closed"],
  open: ["paused", "closed"],
  paused: ["open", "closed"],
};
export const jobMoves = (status: JobStatus): readonly JobStatus[] => MOVES[status] ?? [];

/** Today as `YYYY-MM-DD` in Cairo: the day the dates of a job and a proposal are counted in. */
export const talentToday = (at = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit" }).format(at);
export const addDays = (day: string, days: number) => new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

/** `/jobs/<this>`. The short id at its end finds the job. */
export const jobSlug = serviceSlug;

type Budget = { budgetType: JobBudget; budgetMin: string | null; budgetMax: string | null; currency: FreelancerCurrency };
/** "1,500 جنيه", "1,000 - 2,000 EGP", or null when freelancers name the price. */
export function jobBudget({ budgetType, budgetMin, budgetMax, currency }: Budget, locale: string): string | null {
  if (budgetType === "open" || !budgetMin) return null;
  if (budgetType === "fixed" || !budgetMax) return freelancerPrice(budgetMin, currency, locale);
  return `${new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(Number(budgetMin))} - ${freelancerPrice(budgetMax, currency, locale)}`;
}

const { text, price, phone, skills } = talentFields;
const days = z.number().int().min(1).max(JOB_DAYS_MAX);
/** A real calendar day. `2026-02-31` is refused. */
export const calendarDay = z.string().refine((value) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && addDays(value, 0) === value);
const piastres = (amount: string) => Math.round(Number(amount) * 100);

export const talentJobSchema = z
  .object({
    title: text(JOB_TITLE_MIN, JOB_TITLE_MAX),
    category: z.string().refine(isFreelancerCategory),
    description: text(JOB_DESCRIPTION_MIN, JOB_DESCRIPTION_MAX),
    skills: skills(JOB_MAX_SKILLS),
    budgetType: z.enum(JOB_BUDGETS),
    budgetMin: price,
    budgetMax: price,
    currency: z.enum(FREELANCER_CURRENCIES),
    durationDays: days.nullable(),
    experience: z.enum(JOB_LEVELS),
    workPlace: z.enum(JOB_PLACES),
    city: text(0, FREELANCER_CITY_MAX),
    applyUntil: calendarDay,
    /** Null: off. */
    whatsapp: phone.nullable(),
    storeId: z.string().refine(isUuid).nullable(),
    fileIds: talentFileIds.default([]),
  })
  // Amounts typed before the client picked another kind of budget don't count.
  .transform((job) => ({ ...job, budgetMin: job.budgetType === "open" ? null : job.budgetMin, budgetMax: job.budgetType === "range" ? job.budgetMax : null, city: job.workPlace === "on_site" ? job.city : "" }))
  .superRefine((job, ctx) => {
    const wrong = (path: string) => ctx.addIssue({ code: "custom", message: "invalid", path: [path] });
    if (job.budgetType !== "open" && !job.budgetMin) wrong("budgetMin");
    if (job.budgetType === "range" && (!job.budgetMax || (job.budgetMin && piastres(job.budgetMax) <= piastres(job.budgetMin)))) wrong("budgetMax");
    if (job.workPlace === "on_site" && job.city.length < 2) wrong("city");
  });
export type TalentJobInput = z.input<typeof talentJobSchema>;

export type Milestone = { title: string; amount: string };
export const talentProposalSchema = z
  .object({
    letter: text(PROPOSAL_LETTER_MIN, PROPOSAL_LETTER_MAX),
    price: price.refine((value) => value !== null).transform((value) => value ?? ""),
    currency: z.enum(FREELANCER_CURRENCIES),
    deliveryDays: days,
    milestones: z.array(z.object({ title: text(2, MILESTONE_TITLE_MAX), amount: price.refine((value) => value !== null).transform((value) => value ?? "") })).max(PROPOSAL_MAX_MILESTONES),
    validUntil: z.union([z.literal("").transform(() => null), calendarDay]).nullable(),
    fileIds: talentFileIds.default([]),
  })
  // Steps that don't add up to the price would leave two prices to argue about.
  .refine(({ price, milestones }) => milestones.length === 0 || milestones.reduce((sum, { amount }) => sum + piastres(amount), 0) === piastres(price), { path: ["milestones"] });
export type TalentProposalInput = z.input<typeof talentProposalSchema>;
