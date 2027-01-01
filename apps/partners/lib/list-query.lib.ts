import { z } from "zod";
import { PEOPLE_SORTS } from "@/components/performance/people.lib";
import type { MerchantStage } from "@workspace/lib/partners";
import { SALES_MERCHANT_STAGES } from "@workspace/lib/sales";
import { INVITE_INDUSTRIES } from "@workspace/lib/sales/invites";
import { LEAD_SORTS, LEAD_STATUSES } from "@workspace/lib/sales/leads";

/** What a page gets from its address. Everything in it is typed by whoever opened it. */
export type AddressParams = Record<string, string | string[] | undefined>;

export const STAGES = ["on_trial", "active", "quiet", "trial_ended"] as const satisfies readonly MerchantStage[];
export const COMMISSION_STATES = ["earned", "reversed"] as const;

/** The first of a repeated one; anything that doesn't fit reads as not set. */
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (Array.isArray(value) ? value[0] : value) || undefined, schema.optional()).catch(undefined as never);

const page = optional(z.string().regex(/^[1-9]\d{0,4}$/).transform(Number)).transform((value) => value ?? 1);
export const pageNumber = (value: AddressParams[string]): number => page.parse(value);

const merchantsSchema = z.object({
  /** `invited` isn't a stage: those are invites, and nobody signed up from them yet. */
  stage: optional(z.enum([...STAGES, "invited"])),
  search: optional(z.string().transform((text) => text.trim().slice(0, 100) || undefined)),
  page,
});

const month = optional(z.string().regex(/^20\d{2}-(0[1-9]|1[0-2])$/));

const commissionsSchema = z.object({
  month,
  /** A broken id stays a filter that finds nothing: dropping it would show every merchant's commissions as this one's. */
  merchantId: optional(z.string().transform((id) => (z.uuid().safeParse(id).success ? id : "unknown"))),
  status: optional(z.enum(COMMISSION_STATES)),
  page,
});

/** For a manager: everybody's of the team, or one person's by the id of their record. The server decides if they reach them. */
const whose = optional(z.union([z.literal("team"), z.uuid()]));

/** Without the search: what somebody looks for is a person's name, phone or email, and an address is kept in logs and histories. */
const leadsSchema = z.object({
  /** It opens on what is due. */
  view: optional(z.literal("all")).transform((view) => view ?? ("due" as const)),
  /** The list unless it says so. */
  layout: optional(z.literal("board")),
  status: optional(z.enum(LEAD_STATUSES)),
  industry: optional(z.enum(INVITE_INDUSTRIES)),
  sort: optional(z.enum(LEAD_SORTS)),
  whose,
  page,
});

/** An employee's merchants. Without the search, for the same reason as the leads'. */
const teamMerchantsSchema = z.object({ stage: optional(z.enum(SALES_MERCHANT_STAGES)), whose, page });

/** A manager's people in one month. */
const peopleSchema = z.object({ month, sort: optional(z.enum(PEOPLE_SORTS)).transform((sort) => sort ?? ("name_up" as const)) });

export const merchantsQuery = (params: AddressParams) => merchantsSchema.parse(params);
export const commissionsQuery = (params: AddressParams) => commissionsSchema.parse(params);
export const leadsQuery = (params: AddressParams) => leadsSchema.parse(params);
export const teamMerchantsQuery = (params: AddressParams) => teamMerchantsSchema.parse(params);
export const peopleQuery = (params: AddressParams) => peopleSchema.parse(params);

/** The year of an employee's months. */
const year = optional(z.string().regex(/^20\d{2}$/).transform(Number));
export const performanceYear = (params: AddressParams): number | undefined => year.parse(params.year);

export const overviewDays = ({ days }: AddressParams): 7 | 30 => (days === "7" ? 7 : 30);

/** Why the merchants list shows nobody. `found` is what the search matches in every stage. */
export const emptyMerchants = ({ stage, search, found }: { stage?: MerchantStage; search?: string; found: number }): "noMatch" | "notInStage" | "noneInStage" =>
  !search ? "noneInStage" : stage && found ? "notInStage" : "noMatch";

/** A list's address with only the filters that are set; the first page has no number. */
export function listHref(path: string, filters: Record<string, string | number | undefined>): string {
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(filters)) {
    if (value && !(name === "page" && value === 1)) query.set(name, String(value));
  }
  return query.size ? `${path}?${query}` : path;
}

/** Where the reader is: a page past the end is the last one, as the lists read it. */
export function pageOf(asked: number, total: number, size: number): { page: number; pages: number } {
  const pages = Math.max(1, Math.ceil(total / size));
  return { page: Math.min(asked, pages), pages };
}
