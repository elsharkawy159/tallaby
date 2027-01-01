/**
 * Leads of Tallaby's sales team (ROADMAP.md F-202d, 0258): the rules without the database.
 * Pure, safe on the client. Business contacts are personal data: an error names the field,
 * never what was typed.
 */
import { z } from "zod";
import { normalizeArabicSearch } from "../../souq/souq-search.lib";
import { toWhatsAppPhone } from "../../whatsapp/phone.lib";
import { line, longText, plain, web } from "../input.lib";
import { INVITE_INDUSTRIES, INVITE_LINKS_MAX, type InviteIndustry } from "../invites/invites.lib";

/** Who asks. It comes from the session, never from the browser; what they reach is worked out by the server. */
export type LeadViewer = { kind: "member"; userId: string } | { kind: "admin"; userId: string };

export const LEAD_STATUSES = ["new", "contacted", "no_response", "interested", "follow_up", "not_interested", "invited", "registered", "paid"] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];
/** The ones a person chooses. The rest are set by the system alone, and nobody takes a lead out of them. */
export const HAND_STATUSES: readonly LeadStatus[] = ["new", "contacted", "no_response", "interested", "follow_up", "not_interested"];
/** Not open any more: another lead may have the same phone or email. The unique indexes of 0258 say the same. */
export const CLOSED_STATUSES: readonly LeadStatus[] = ["not_interested", "paid"];

/** What a person can record. All but the note mean that they contacted the business. */
export const CONTACT_KINDS = ["call", "whatsapp", "email", "meeting", "note"] as const;
export type ContactKind = (typeof CONTACT_KINDS)[number];

/** What an employee adds by hand in a Cairo day. */
export const LEADS_A_DAY = 50;
export const LEADS_PAGE_SIZE = 25;
export const ASSIGN_MAX = 500;
/** The newest ones a lead's page shows. */
export const LEAD_HISTORY_MAX = 200;

/** Why nothing was done. The pages have their own words for each. */
export type LeadErrorCode =
  /** This person can't add or give leads now. */
  | "not_allowed"
  /** No such lead, or not one they reach: never told apart (ruling L-4). */
  | "not_found"
  | "invalid"
  /** An open lead has this phone or email already: `whose`. */
  | "is_lead"
  /** The email has a store on Tallaby. */
  | "is_merchant"
  /** Somebody saved the lead after it was opened. */
  | "changed"
  /** Somebody else was saving the same leads for too long: nothing was saved, try again. */
  | "busy"
  /** Invited, registered and paid: only the system sets them, and nobody undoes them. */
  | "system_status"
  | "daily_limit"
  /** Who gets the leads must work now, and be in the manager's own team. */
  | "assignee_invalid";
export type LeadRefusal = {
  ok: false;
  error: LeadErrorCode;
  /** For `invalid`: where the mistakes are. */
  fields?: string[];
  /** For `is_lead`: `yours` is within the viewer's reach, with its id; `another` says no more. */
  whose?: "yours" | "another";
  leadId?: string;
};
export type LeadResult<T = object> = ({ ok: true } & T) | LeadRefusal;

/** Somebody who has the lead: a person, or the team of this manager. */
export type LeadPerson = { id: string; name: string };
export type LeadHolder = LeadPerson & { team: boolean };

export type LeadRow = {
  id: string;
  businessName: string | null;
  contactName: string | null;
  email: string | null;
  phone: string | null;
  /** Digits with the country's code, for wa.me and tel:+. */
  phoneKey: string | null;
  industry: InviteIndustry | null;
  city: string | null;
  score: number | null;
  status: LeadStatus;
  statusAt: string;
  owner: LeadPerson | null;
  /** The manager whose team has it, while nobody owns it. */
  team: LeadPerson | null;
  /** A Cairo day. */
  nextFollowUp: string | null;
  lastContactedAt: string | null;
  createdAt: string;
  /** For the next `updateLead`, exactly as it is. */
  updatedAt: string;
  /** The store they opened (`id` is the merchant's account). `another`: they signed up another way, and nothing more may be said. Null: no store yet. */
  merchant: { id: string; name: string | null } | "another" | null;
  /** The merchant deleted their account: only dates and statuses are left, and nothing can be changed. */
  forgotten: boolean;
};
export type LeadActivity = {
  id: number;
  kind: ContactKind | "status" | "assignment" | "system";
  text: string | null;
  /** Null: the system. An employee isn't told which admin. */
  by: { kind: "member" | "admin"; id: string | null; name: string | null } | null;
  /** Of a status or an assignment; null: nobody had it, or has it. */
  from: LeadStatus | LeadHolder | null;
  to: LeadStatus | LeadHolder | null;
  createdAt: string;
};
export type LeadDetail = LeadRow & {
  website: string | null;
  socialLinks: string[];
  source: string | null;
  note: string | null;
  inviteId: string | null;
  /** The phone is also a merchant's (ruling L-3): perhaps they are on Tallaby already. */
  phoneOfMerchant: boolean;
  /** The newest first. */
  history: LeadActivity[];
};

export const LEAD_SORTS = ["newest", "follow_up", "score", "last_contacted"] as const;
export type LeadSort = (typeof LEAD_SORTS)[number];
export type LeadFilter = {
  /** The start of words of a name, of a phone or of an email. */
  search?: string | null;
  status?: LeadStatus | null;
  /** An employee's id, or "none" for leads nobody owns. */
  ownerId?: string | null;
  industry?: string | null;
  city?: string | null;
  /** Open leads whose follow-up is today, or was before. */
  due?: "today" | "overdue" | null;
  sort?: LeadSort | null;
  page: number;
};

/* ------------------------------------------------------ phones and emails */

/** Egypt's area codes. Without 015: ten digits that start so may be a mobile that lost one. */
const EGYPT_LANDLINE = /^0(?:2\d{8}|3\d{7}|(?:13|4[05-8]|5[057]|6[24-689]|8[2468]|9[235-7])\d{7})$/;

/**
 * Countries where a zero is dialled inside the country only, or no number starts with one: the
 * list of address/phone.lib without Italy, whose zeros belong to the number. Elsewhere the zero stays.
 */
const TRUNK_ZERO = /^(966|971|965|974|973|968|962|964|961|970|963|967|218|249|216|213|212|90|44|49|33|34|31|61|20)0/;

/** One line of digits as they were typed; `plus`: with the country's code, after + or 00, which aren't in `digits`. Null when anything else is in it. */
function digitsOf(raw: unknown): { text: string; plus: boolean; digits: string } | null {
  if (typeof raw === "number" ? !Number.isSafeInteger(raw) || raw <= 0 : typeof raw !== "string") return null;
  const text = String(raw)
    .replace(/\p{Cf}/gu, "")
    .replace(/\p{Pd}/gu, "-")
    .replace(/[٠-٩۰-۹]/g, (digit) => String(digit.charCodeAt(0) & 0xf))
    .trim()
    // Excel keeps a number as text with an apostrophe before it.
    .replace(/^'/, "");
  // A + only at the start: "01012345678+2" is a number and the end of another.
  if (text.length > 40 || !/^\(?\+?[()\d\s.-]+$/.test(text)) return null;
  const all = text.replace(/\D/g, "");
  const plus = /^\(?\+/.test(text) || all.startsWith("00");
  const digits = plus ? all.replace(/^00/, "") : all;
  // "+20 (0)10…", "+966 05…": the zero is for calls inside the country.
  return { text, plus, digits: plus ? digits.replace(TRUNK_ZERO, "$1") : digits.replace(/^200(?=\d{8})/, "20") };
}

/** Whether digits may be in it that aren't of the phone: a decimal's, an extension's, or the end of a second number. */
function isDoubtful(text: string): boolean {
  // "101234567.0"
  if (/^(?:0|[1-9]\d*)\.\d+$/.test(text)) return true;
  const groups = text.match(/\d+/g) ?? [];
  const [before = "", last = ""] = groups.slice(-2);
  const few = groups.length > 1 && last.length <= 3;
  return (
    // "0101234567 8", "0101234567 (8)", "+966 51 234 5678-2": a few digits after a whole number, or set apart from the rest.
    (few && (before.length >= 7 || /\(\d+\)$/.test(text) || (text.match(/[.-]/g)?.length === 1 && /[.-]\d+$/.test(text)))) ||
    // "+96522345678 1234"
    groups.slice(0, -1).some((group) => group.length >= 10)
  );
}

/**
 * One form for every way to write a number: digits with the country's code, `201012345678`.
 * Egyptian mobiles and landlines in any writing, also a mobile that lost its zero in Excel;
 * other countries only with + or 00. What can't be read for certain is null, never guessed.
 */
export function phoneKey(raw: unknown): string | null {
  const typed = digitsOf(raw);
  if (!typed || isDoubtful(typed.text)) return null;
  const { plus, digits } = typed;
  // "+1012345678", "001012345678": neither America's nor Egypt's.
  if (plus && /^1(?![2-9]\d{9}$)/.test(digits)) return null;
  const known = toWhatsAppPhone(`${plus ? "+" : ""}${digits}`);
  if (known) return known;
  const inEgypt = digits.replace(/^20(?=\d{8,9}$)/, "0");
  return EGYPT_LANDLINE.test(inEgypt) ? `20${inEgypt.slice(1)}` : null;
}

/** A key as people write the number: `01012345678`, `0227654321`, `+966512345678`. */
export const phoneText = (key: string) => (key.startsWith("20") ? `0${key.slice(2)}` : `+${key}`);

const anEmail = z.email().max(254);
const visible = (raw: string) => raw.replace(/\p{Cf}/gu, "").trim().replace(/^mailto:/i, "");

/** The address in lower case, or null when it isn't one. */
export function emailKey(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const address = visible(raw);
  return anEmail.safeParse(address).success ? address.toLowerCase() : null;
}

/* ----------------------------------------------------------------- search */

/** The words of some names, folded: lower case, without marks, «أ» as «ا» and «ة» as «ه». Saved with the lead, and made of what is searched. */
export function searchWords(...names: (string | null | undefined)[]): string {
  const text = names.filter(Boolean).join(" ").normalize("NFKD").replace(/\p{M}/gu, "");
  return (normalizeArabicSearch(text).match(/[\p{L}\p{N}]+/gu) ?? []).join(" ");
}

/** What a search looks for: a tsquery of the start of each word, and the start of a phone's and of an email's key. Null when nothing can be searched. */
export function leadSearch(typed: string | null | undefined): { words: string | null; phone: string | null; email: string | null } | null {
  const text = visible((typed ?? "").slice(0, 100));
  const words = searchWords(text).split(" ").filter(Boolean).slice(0, 6);
  const email = /^[\w.+-]+(?:@[\w.-]*)?$/.test(text) ? text.toLowerCase() : null;
  const search = { words: words.length ? words.map((word) => `'${word}':*`).join(" & ") : null, phone: phoneStart(text), email };
  return search.words || search.phone || search.email ? search : null;
}

/** The start of a phone's key, from three digits on. */
function phoneStart(text: string): string | null {
  const typed = digitsOf(text);
  if (!typed || typed.digits.length < 3) return null;
  const { plus, digits } = typed;
  const whole = phoneKey(text);
  if (whole) return whole;
  if (plus) return digits || null;
  if (digits.startsWith("0")) return `20${digits.slice(1)}`;
  return /^1[0125]/.test(digits) ? `20${digits}` : digits;
}

/* ------------------------------------------------------------------ input */

const nullable = <T extends z.ZodType>(field: T) => z.union([field, z.null()]);
const isEmpty = (raw: unknown) => raw === undefined || raw === null || raw === "";

const choice = <T extends z.ZodType>(field: T) => z.union([z.literal("").transform(() => null), z.null(), field]).optional();
/** The filter of a list as it came from a page's address. A wrong order or page is left out; anything else wrong in it finds nothing. */
export const leadFilter = z.object({
  search: z.string().nullish(),
  status: choice(z.enum(LEAD_STATUSES)),
  ownerId: choice(z.union([z.literal("none"), z.uuid()])),
  industry: choice(z.enum(INVITE_INDUSTRIES)),
  city: z.string().max(500).transform(plain).nullish(),
  due: choice(z.enum(["today", "overdue"])),
  sort: z.enum(LEAD_SORTS).catch("newest"),
  page: z.number().catch(1),
});

const phoneField = z.union([z.string().max(100), z.number(), z.null()]).optional().transform((raw, context) => {
  if (isEmpty(raw)) return null;
  const key = phoneKey(raw);
  if (!key) context.addIssue({ code: "custom" });
  return key ? { text: phoneText(key), key } : null;
});
const emailField = z.union([z.string().max(500), z.null()]).optional().transform((raw, context) => {
  if (isEmpty(raw)) return null;
  const key = emailKey(raw);
  if (!key) context.addIssue({ code: "custom" });
  return key ? { text: visible(raw!), key } : null;
});

/** What a person types of a lead. An empty text empties the field. */
export const leadFields = z.strictObject({
  businessName: nullable(line(100)),
  contactName: nullable(line(100)),
  /** A cell of Excel is a number too. */
  phone: phoneField,
  email: emailField,
  industry: z.enum([...INVITE_INDUSTRIES, ""]).nullish().transform((id) => id || null),
  city: nullable(line(60)),
  website: z.string().max(500).nullish().transform((text, context) => web(1)([text ?? ""], context)[0] ?? null),
  socialLinks: z.array(z.string().max(500)).max(50).default([]).transform(web(INVITE_LINKS_MAX)),
  /** Where the lead was found. */
  source: nullable(line(100)),
  score: z.number().int().min(0).max(100).nullish().transform((score) => score ?? null),
  note: nullable(longText(2000)),
  nextFollowUp: z.iso.date().nullish().transform((day) => day ?? null),
});
export type LeadInput = z.input<typeof leadFields>;
export type LeadFields = z.output<typeof leadFields>;
