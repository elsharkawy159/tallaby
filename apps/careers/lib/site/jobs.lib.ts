import { EMPLOYMENT_TYPES, latinDigits, WORKPLACE_TYPES } from "@workspace/lib/careers";
import type { PublicJob } from "@workspace/lib/careers/server";

/** The job list's filters, kept in its address. */
export type JobFilters = { q: string; department: string; employment: string; workplace: string; location: string };
export type AddressParams = Record<string, string | string[] | undefined>;

export function readJobFilters(params: AddressParams): JobFilters {
  const read = (key: string) => {
    const value = params[key];
    return ((Array.isArray(value) ? value[0] : value) ?? "").trim().slice(0, 100);
  };
  const known = (list: readonly string[], value: string) => (list.includes(value) ? value : "");
  return { q: read("q"), department: read("department"), employment: known(EMPLOYMENT_TYPES, read("employment")), workplace: known(WORKPLACE_TYPES, read("workplace")), location: read("location") };
}
export const hasFilters = (filters: JobFilters) => Object.values(filters).some(Boolean);

/** Arabic is written several ways for the same word: أ إ آ ا, ة ه, ى ي, with or without marks. */
const plain = (text: string) => latinDigits(text).toLowerCase().normalize("NFKD").replace(/[\u064B-\u065F\u0670\u0640\u0300-\u036f]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي");

/** Every word that was typed is somewhere in the job. */
export function filterJobs<Job extends PublicJob>(jobs: Job[], { q, department, employment, workplace, location }: JobFilters): Job[] {
  const words = plain(q).split(/\s+/).filter(Boolean);
  return jobs.filter((job) => {
    const text = plain([job.title.ar, job.title.en, job.department?.name.ar, job.department?.name.en, job.location].join(" "));
    return (!department || job.department?.id === department) && (!employment || job.employmentType === employment) && (!workplace || job.workplaceType === workplace) && (!location || job.location === location) && words.every((word) => text.includes(word));
  });
}

/** Where someone came from, for the team's numbers: `?source=linkedin`. */
export const readSource = (value: string | string[] | undefined): string => (typeof value === "string" && /^[a-z0-9_-]{1,40}$/.test(value) ? value : "direct");
export const withSource = (path: string, source: string) => (source === "direct" ? path : `${path}?source=${source}`);
