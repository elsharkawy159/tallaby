/** Who may do what on careers.tallaby.com (design doc, "Who may do what"). Pure: the server loads an `Access` and every query uses it. */

export const CAREERS_ROLES = ["admin", "hr_manager", "recruiter", "hiring_manager", "interviewer"] as const;
export type CareersRole = (typeof CAREERS_ROLES)[number];
export const isCareersRole = (value: unknown): value is CareersRole => (CAREERS_ROLES as readonly unknown[]).includes(value);

/** A person of the team, as read from the database for this request. */
export type Access = {
  userId: string;
  name: string;
  roles: readonly CareersRole[];
  /** Jobs they were put on, by what they do there. */
  recruits: readonly string[];
  manages: readonly string[];
};

export const isHr = (access: Pick<Access, "roles">) => access.roles.includes("hr_manager");
export const isRecruiter = (access: Pick<Access, "roles">) => access.roles.includes("recruiter");

/** The team and the departments. */
export const mayManageTeam = (access: Pick<Access, "roles">) => access.roles.includes("admin");
export const mayManageDepartments = (access: Pick<Access, "roles">) => mayManageTeam(access) || isHr(access);
/** Anything but administration. */
export const mayHire = (access: Pick<Access, "roles">) => access.roles.some((role) => role !== "admin");
export const mayOpenJobs = (access: Pick<Access, "roles">) => mayHire(access) && access.roles.some((role) => role !== "admin" && role !== "interviewer");
export const mayCreateJobs = (access: Pick<Access, "roles">) => isHr(access) || isRecruiter(access);
export const mayPublish = isHr;
/** Message templates: HR managers all of them, a recruiter those of their own jobs. */
export const mayWriteTemplates = mayCreateJobs;
export const mayChangeTemplate = (access: Access, jobId: string | null) => isHr(access) || (jobId !== null && jobRights(access, jobId).edit);
export const mayExport = isHr;
export const mayErase = isHr;

export type JobRights = { see: boolean; edit: boolean; publish: boolean; payRange: boolean };
export function jobRights(access: Access, jobId: string): JobRights {
  const recruits = isRecruiter(access) && access.recruits.includes(jobId);
  const manages = access.roles.includes("hiring_manager") && access.manages.includes(jobId);
  return { see: isHr(access) || recruits || manages, edit: isHr(access) || recruits, publish: isHr(access), payRange: isHr(access) };
}

export type ApplicationRights = {
  see: boolean;
  /** Email, phone, and answers that are one. */
  contact: boolean;
  salary: boolean;
  /** Notes, tags and history. */
  notes: boolean;
  /** Stage, recruiter, tags, reviewers. */
  manage: boolean;
  /** Write a review of their own. */
  review: boolean;
  /** Other people's submitted reviews; see `mayReadScores` for when. */
  scores: boolean;
};
const NONE: ApplicationRights = { see: false, contact: false, salary: false, notes: false, manage: false, review: false, scores: false };

/** `reviews`: they were asked to review this application. */
export function applicationRights(access: Access, jobId: string, reviews: boolean): ApplicationRights {
  if (!mayHire(access)) return NONE;
  const job = jobRights(access, jobId);
  if (job.edit) return { see: true, contact: true, salary: true, notes: true, manage: true, review: true, scores: true };
  if (job.see) return { ...NONE, see: true, salary: true, notes: true, review: true, scores: true };
  return reviews ? { ...NONE, see: true, review: true } : NONE;
}

/**
 * Someone who was asked for a review, or began one, reads the others' only after
 * sending theirs, so each is written on its own. HR managers always do.
 */
export const mayReadScores = (access: Access, rights: ApplicationRights, own: { asked: boolean; begun: boolean; sent: boolean }): boolean =>
  rights.scores && (isHr(access) || own.sent || !(own.asked || own.begun));
