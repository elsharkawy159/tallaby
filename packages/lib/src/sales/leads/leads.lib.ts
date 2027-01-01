/**
 * Leads of Tallaby's sales team (ROADMAP.md F-202d, 0258): the rules without the database.
 * Pure, safe on the client. Business contacts are personal data: an error names the field,
 * never what was typed.
 */
import { z } from "zod";
import { normalizeArabicSearch } from "../../souq/souq-search.lib";
import { toWhatsAppPhone } from "../../whatsapp/phone.lib";
import { line, longText, plain, web } from "../input.lib";
import { INVITE_INDUSTRIES, INVITE_LINKS_MAX, type InviteIndustry, type InviteState } from "../invites/invites.lib";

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
/** Whether a follow-up's day has come. A contact ends such a one, a note doesn't (ruling L-25). `today`: the Cairo day. */
export const isDue = (nextFollowUp: string | null, today: string): nextFollowUp is string => nextFollowUp !== null && nextFollowUp <= today;
/** A merchant counts for who had their lead when that person contacted them at most this long before the sign-up. */
export const CONTACT_DAYS = 60;

/** What an employee adds by hand in a Cairo day. */
export const LEADS_A_DAY = 50;
export const LEADS_PAGE_SIZE = 25;
/** The longest page somebody may ask for. */
export const LEADS_PAGE_MAX = 100;
/** Cards of one status that a board shows at a time. */
export const BOARD_PAGE_SIZE = 50;
/** The most cards of one status a board asks about in one go. */
export const BOARD_COLUMN_MAX = 2000;
/** Leads changed in one go by `changeLeads`. */
export const CHANGE_MAX = 100;
export const ASSIGN_MAX = 500;
/** People who share leads evenly. */
export const SHARE_MAX = 50;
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
  /** Who gets the leads must be active (they may start later), and be in the manager's own team. */
  | "assignee_invalid"
  /** An admin gives no leads to themself, nor to a team they manage (ruling L-22). */
  | "own_account"
  /** More leads than one export holds (EXPORT_MAX), or than are changed in one go (CHANGE_MAX). */
  | "too_many";
export type LeadRefusal = {
  ok: false;
  error: LeadErrorCode;
  /** For `invalid`: where the mistakes are. */
  fields?: string[];
  /** For `is_lead`: `yours` is within the viewer's reach, with its id; `another` says no more. */
  whose?: "yours" | "another";
  leadId?: string;
  /** For `assignee_invalid` of leads shared evenly: which of the chosen people. */
  assigneeIds?: string[];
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
  /** `edit`: a person changed `fields`. */
  kind: ContactKind | "status" | "assignment" | "system" | "edit";
  text: string | null;
  /** Null: the system. An employee isn't told which admin. */
  by: { kind: "member" | "admin"; id: string | null; name: string | null } | null;
  /** Of a status or an assignment; null: nobody had it, or has it. */
  from: LeadStatus | LeadHolder | null;
  to: LeadStatus | LeadHolder | null;
  /** What an `edit` changed, without the values; else null. */
  fields: (keyof LeadFields)[] | null;
  createdAt: string;
};
export type LeadDetail = LeadRow & {
  website: string | null;
  socialLinks: string[];
  source: string | null;
  note: string | null;
  /** Null also for an invite that isn't the viewer's or their team's. An admin sees every one. */
  inviteId: string | null;
  /** What became of that invite, as its sender's list says it. Null also when it went to an address the lead doesn't have any more. */
  inviteState: InviteState | null;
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
  /** Open leads whose follow-up is today, was before, or both (`now`). */
  due?: "today" | "overdue" | "now" | null;
  /** Only what can still be given to somebody. */
  waiting?: boolean;
  sort?: LeadSort | null;
  page: number;
  /** Up to LEADS_PAGE_MAX; else LEADS_PAGE_SIZE. */
  size?: number;
};
/** The leads of one status on a board: the first ones, and how many there are. */
export type LeadColumn = { rows: LeadRow[]; total: number };
export type LeadColumnsFilter = Omit<LeadFilter, "search" | "page" | "size"> & {
  /** With `status`, the ids the board has already: it gets the next ones. */
  seen?: string[];
  /** How many cards of a status to read where it isn't BOARD_PAGE_SIZE. */
  sizes?: Partial<Record<LeadStatus, number>>;
};
/** Somebody a manager can give leads to, and the open leads they have now; `overdue` of them should have been followed up before today. */
/** `startsOn`: the day they start, when that is still to come; they see no lead before it. */
export type LeadReceiverRow = LeadPerson & { open: number; overdue: number; startsOn: string | null };
/** What became of many leads at once. One that was as asked already is in neither. */
export type LeadsChanged = { changed: number; refused: { leadId: string; code: LeadErrorCode }[] };

/**
 * Who of `memberIds` gets each lead, so that nobody has more than one above another. `owners`:
 * who has each now; a chosen person keeps theirs up to their share. Who gets the one more when
 * it doesn't divide is fixed: by id, going on after `before` leads already shared.
 */
export function shareEvenly(owners: (string | null)[], memberIds: string[], before = 0): string[] {
  const sorted = [...new Set(memberIds)].sort();
  const people = sorted.map((_, at) => sorted[(at + before) % sorted.length]!);
  const room = new Map(people.map((id, at) => [id, Math.floor(owners.length / people.length) + (at < owners.length % people.length ? 1 : 0)]));
  const take = (id: string) => room.set(id, room.get(id)! - 1);
  const kept = owners.map((owner) => (owner && (room.get(owner) ?? 0) > 0 ? (take(owner), owner) : null));
  return kept.map((owner) => {
    if (owner) return owner;
    const next = people.find((id) => room.get(id)! > 0)!;
    take(next);
    return next;
  });
}

/* ------------------------------------------------------ phones and emails */

/** Egypt's area codes. Without 015: ten digits that start so may be a mobile that lost one. */
const EGYPT_LANDLINE = /^0(?:2\d{8}|3\d{7}|(?:13|4[05-8]|5[057]|6[24-689]|8[2468]|9[235-7])\d{7})$/;

/**
 * The mobiles and landlines of the countries of address/phone.lib, without the country's code
 * and its zero. Source: the metadata of libphonenumber-js 1.13 (ITU's numbering plans).
 */
const NATIONAL: Readonly<Record<string, RegExp>> = {
  966: /^[1-9]\d{8}$/,
  971: /^(?:5\d{8}|[2-4679][2-8]\d{6})$/,
  /** Business lines have seven digits. */
  965: /^(?:18\d{5}|[1-9]\d{7})$/,
  974: /^[1-9]\d{7}$/,
  973: /^[1-9]\d{7}$/,
  968: /^[1-9]\d{7}$/,
  962: /^(?:7\d{8}|[2356]\d{7})$/,
  964: /^(?:7\d{9}|1\d{7}|[2-6]\d{7,8})$/,
  961: /^(?:(?:7[01689]|81|2\d)\d{6}|(?:3\d|[14-69]\d|7[2-57]|8[02-9])\d{5})$/,
  970: /^(?:5\d{8}|[2489]\d{7})$/,
  963: /^(?:(?:9\d|50|1[1478]|21|3[13])\d{7}|(?:1[2356]|2[1-5]|34|4[134]|5[1-3])\d{6})$/,
  967: /^(?:7[0-378]\d{7}|17\d{6}|(?:1[2-68]|[2-6]\d|7[4-6])\d{5})$/,
  218: /^[1-9]\d{8}$/,
  249: /^[1-9]\d{8}$/,
  216: /^[1-9]\d{7}$/,
  213: /^(?:[5-7]\d{8}|[1-4]\d{7})$/,
  212: /^[1-9]\d{8}$/,
  90: /^[1-9]\d{9}$/,
  44: /^[1-9]\d{9}$/,
  33: /^[1-9]\d{8}$/,
  34: /^[1-9]\d{8}$/,
  31: /^[1-9]\d{8}$/,
  61: /^[1-9]\d{8}$/,
  1: /^[2-9]\d{9}$/,
  49: /^(?:1[5-7]\d{8,9}|[2-9]\d{5,10})$/,
  39: /^(?:3\d{8,9}|0\d{5,10})$/,
};
/** Where phones without a country's code can be from, as the calling code: a file says it once (ruling L-12). Egypt first, as the default. */
export const PHONE_COUNTRIES = ["20", "966", "971", "965", "974", "973", "968", "962", "964", "961", "970", "963", "967", "218", "249", "216", "213", "212", "90", "44", "49", "33", "39", "34", "31", "1", "61"] as const;
export type PhoneCountry = (typeof PHONE_COUNTRIES)[number];
/** Their numbers differ in length, so a length doesn't show where one ends. */
const ANY_LENGTH = ["49", "39"];
const countryOf = (digits: string) => Object.keys(NATIONAL).find((code) => digits.startsWith(code));

/** After these codes a zero is dialled inside the country only, or no number starts with one. Italy's zeros belong to the number. */
const TRUNK_ZERO = new RegExp(`^(20|${Object.keys(NATIONAL).filter((code) => code !== "39" && code !== "1").join("|")})0`);

type Typed = { text: string; digits: string; /** With the country's code, after + or 00, which aren't in `digits`. */ plus: boolean; /** The + was after the code or the number, as right-to-left text leaves it. */ moved: boolean };

/** One line of digits as they were typed; null when anything else is in it. */
function digitsOf(raw: unknown): Typed | null {
  if (typeof raw === "number" ? !Number.isSafeInteger(raw) || raw <= 0 : typeof raw !== "string") return null;
  const typed = String(raw)
    .replace(/\p{Cf}/gu, "")
    .replace(/\p{Pd}/gu, "-")
    .replace(/[٠-٩۰-۹]/g, (digit) => String(digit.charCodeAt(0) & 0xf))
    .trim()
    // Excel keeps a number as text with an apostrophe before it. A list leaves a comma after it.
    .replace(/^'/, "")
    .replace(/\s*[,،]$/, "")
    // "02/27654321": an area code and its number. A slash anywhere else is between two numbers.
    .replace(/^(0\d{1,2})\s*\/\s*(?=[1-9])/, "$1 ");
  // `+20-1012345678` typed in Excel is a sum: -1012345658 has the digits of somebody else's phone.
  if (typed.length > 40 || /^[^\d-]*-/.test(typed)) return null;
  const text = typed.replace(/^([()\d\s.-]+)\+$/, "+$1").replace(/^(\(?)(\d{1,3})\+/, (all, open, code) => (code === "20" || code in NATIONAL ? `+${open}${code}` : all));
  // Any other + is between a number and the next one: "01012345678+2".
  if (!/^\(?\+?[()\d\s.-]+$/.test(text)) return null;
  const all = text.replace(/\D/g, "");
  const plus = /^\(?\+/.test(text) || all.startsWith("00");
  const digits = plus ? all.replace(/^00/, "") : all;
  // "+20 (0)10…", "+966 05…".
  return { text, plus, moved: text !== typed, digits: plus ? digits.replace(TRUNK_ZERO, "$1") : digits.replace(/^200(?=\d{8})/, "20") };
}

/**
 * Digits without a + in a file of a country that isn't Egypt: that country's own number, with
 * or without its zero (Excel drops it), or with its code. Two ways to read them are none.
 */
function localKey(digits: string, country: PhoneCountry): string | null {
  const isNational = (number: string) => NATIONAL[country]!.test(number);
  const hasZero = TRUNK_ZERO.test(`${country}0`) && digits.startsWith("0");
  const number = hasZero ? digits.slice(1) : digits;
  const withCode = digits.startsWith(country) && isNational(digits.slice(country.length));
  // Of Germany only a mobile is known without its zero. Saudi, Turkish and British numbers never start so: it is an Egyptian one.
  const isOther = (country === "49" && !hasZero && !number.startsWith("1")) || /^(?:966[2-467]|901|4410)/.test(country + number);
  if (isNational(number) && !isOther) return withCode ? null : country + number;
  return withCode && country !== "49" ? digits : null;
}

/** The key of some digits by their length alone, however they were grouped. */
function keyOf({ text, digits, plus, moved }: Typed, from: PhoneCountry): string | null {
  const country = plus ? countryOf(digits) : undefined;
  if (country) return NATIONAL[country]!.test(digits.slice(country.length)) ? digits : null;
  if (from !== "20") {
    if (!plus) return localKey(digits, from);
    // "00512345678" in a file of Saudi Arabia: one zero too many, or a number of Peru.
    if (text.replace(/\D/g, "").startsWith("00") && !digits.startsWith("20") && localKey(`0${digits}`, from)) return null;
  }
  // "00227654321": a landline of Cairo with one zero too many, or a number of Niger.
  if (text.replace(/\D/g, "").startsWith("00") && EGYPT_LANDLINE.test(`0${digits}`)) return null;
  const known = toWhatsAppPhone(`${plus ? "+" : ""}${digits}`);
  if (known) return moved && !known.startsWith("20") ? null : known;
  const inEgypt = digits.replace(/^20(?=\d{8,9}$)/, "0");
  return EGYPT_LANDLINE.test(inEgypt) ? `20${inEgypt.slice(1)}` : null;
}

/** Whether digits may be in it that aren't of the phone, where the length can't tell: a decimal's, an extension's, or the end of a second number. */
function isDoubtful(text: string, key: string, from: PhoneCountry): boolean {
  // "101234567.0", "1.012.345.678"
  if (/^(?:0|[1-9]\d*)\.\d+$/.test(text) || /^[1-9]\d{0,2}(?:\.\d{3}){2,}$/.test(text)) return true;
  const groups = [...text.matchAll(/\d+/g)];
  const [before = "", last = ""] = groups.slice(-2).map(([digits]) => digits);
  // "20345678 02", "1234567 - 040": a number inside a city, and its area code. In "100 1234 056" it is the end of a mobile;
  // in "2034 5678 02" the 20 can be the start of the city number, so that one is refused.
  if (/^\(?[1-9]/.test(text) && /^0\d{1,2}$/.test(last)) {
    const start = text.slice(0, groups.at(-1)!.index);
    const size = start.replace(/\D/g, "").length;
    const isMobile = /^201[0125]\d{8}$/.test(key);
    if (size >= 6 && (groups.length === 2 || (key.startsWith("20") && !isMobile) || (size <= 8 && /(?:\s-|-\s|\()\s*$/.test(start)))) return true;
  }
  const country = countryOf(key);
  const hasLength = key.startsWith("20") || (country !== undefined && !ANY_LENGTH.includes(country));
  // "0101234567 8", "0101234567-8": one digit after a number that lost one. Where lengths differ, up to three.
  const few = groups.length > 1 && last.length <= (hasLength ? 1 : 3);
  if (few && (before.length >= 7 || (text.match(/[.-]/g)?.length === 1 && /[.-]\s*\d+$/.test(text)))) return true;
  // "0101234567 (8)"
  if (groups.length > 1 && /\(\d{1,3}\)$/.test(text)) return true;
  if (!hasLength) return groups.slice(0, -1).some(([digits]) => digits.length >= 10);
  // "+964 24 123456 7": a whole number already, before its last digits.
  return groups.slice(0, -1).some((group) => {
    const start = digitsOf(text.slice(0, group.index + group[0].length));
    return start !== null && keyOf(start, from) !== null;
  });
}

/**
 * One form for every way to write a number: digits with the country's code, `201012345678`.
 * Egyptian mobiles and landlines in any writing, also a mobile that lost its zero in Excel;
 * other countries only with their code after + or 00. `from`: the country of numbers without a
 * code, for a file of another one. What can't be read for certain is null, never guessed.
 */
export function phoneKey(raw: unknown, from: PhoneCountry = "20"): string | null {
  const typed = digitsOf(raw);
  const key = typed && keyOf(typed, from);
  return key && !isDoubtful(typed.text, key, from) ? key : null;
}

/** A key as people write the number: `01012345678`, `0227654321`, `+966512345678`. */
export const phoneText = (key: string) => (key.startsWith("20") ? `0${key.slice(2)}` : `+${key}`);
/** Every form a store may keep this phone in (ruling L-3). `phoneKeySql` (../cases.server) reads the same ones back. */
export const storePhoneForms = (key: string) => [...new Set([phoneText(key), `+${key}`, key])];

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
  due: choice(z.enum(["today", "overdue", "now"])),
  /** Only what can still be given to somebody: not closed, and not forgotten. */
  waiting: z.boolean().optional(),
  sort: z.enum(LEAD_SORTS).catch("newest"),
  /** Text in an address. */
  page: z.coerce.number().catch(1),
  size: z.number().int().min(1).max(LEADS_PAGE_MAX).catch(LEADS_PAGE_SIZE),
});
/** The same for a board. A search isn't in it: its answer is a list. */
export const leadColumnsFilter = leadFilter.omit({ search: true, page: true, size: true }).extend({ seen: z.array(z.uuid()).max(BOARD_COLUMN_MAX).optional(), sizes: z.partialRecord(z.enum(LEAD_STATUSES), z.number().int().min(1).max(BOARD_COLUMN_MAX)).optional() });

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
  website: z.string().max(500).nullish().transform((text, context): string | null => web(1)([text ?? ""], context)[0] ?? null),
  socialLinks: z.array(z.string().max(500)).max(50).default([]).transform(web(INVITE_LINKS_MAX)),
  /** Where the lead was found. */
  source: nullable(line(100)),
  score: z.number().int().min(0).max(100).nullish().transform((score) => score ?? null),
  note: nullable(longText(2000)),
  nextFollowUp: z.iso.date().nullish().transform((day) => day ?? null),
});
export type LeadInput = z.input<typeof leadFields>;
export type LeadFields = z.output<typeof leadFields>;
