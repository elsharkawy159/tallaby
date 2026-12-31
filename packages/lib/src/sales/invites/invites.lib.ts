/**
 * Rules of the invites of merchants (ROADMAP.md F-202d, 0251). Not the invitation of an
 * employee (../invitation.server). Pure, safe on the client.
 */
import { z } from "zod";

export type InviteSender = { kind: "partner" | "employee"; id: string };
export type InviteLocale = "ar" | "en";

/** How long a link works, and how many emails go out in a Cairo day. */
export const INVITE_DAYS = { partner: 60, employee: 14 } as const;
export const INVITES_A_DAY = { partner: 20, employee: 50 } as const;
/** A partner's notes of who they wrote to on WhatsApp, in a Cairo day. */
export const WHATSAPP_NOTES_A_DAY = 100;
export const ALL_PARTNERS_INVITES_A_DAY = 500;
/** One address gets one invite in this many days, from all partners together. */
export const DAYS_BETWEEN_PARTNER_INVITES = 30;
export const INVITES_PAGE_SIZE = 20;

/** The last day a link works from start to end; on the last day itself, today. */
export function inviteLastDay(expiresAt: string, now = new Date()): Date {
  const day = new Date(Date.parse(expiresAt) - 86_400_000);
  return day < now ? now : day;
}

/** What the backend emails in one run, about a minute. */
export const INVITE_EMAILS_A_RUN = 20;
/**
 * Then an invite that was refused each time ends as not delivered; one that may have arrived
 * stays open until its end date (`unconfirmed`). The waits between them (emails.server.ts) add up to
 * more than 4 days, so an outage of a weekend ends nothing.
 */
export const INVITE_EMAIL_TRIES = 10;
/** A partner's invite gets one reminder, this long after its email. */
export const REMINDER_AFTER_DAYS = 5;
/** Then nothing is known of the person any more, counted from the end of their invite. */
export const INVITE_DETAILS_DAYS = 90;

export const INVITE_NAME_MAX = 60;
export const INVITE_LINKS_MAX = 5;

/** What an employee can say a merchant sells: the ids of NICHE_INDUSTRY_NAMES (@workspace/store-sections/niches), which is too big for the browser. */
export const INVITE_INDUSTRIES = [
  "fashion", "shoes-bags", "electronics", "mobile-accessories", "beauty", "home", "kitchen", "food", "sweets",
  "kids", "sports", "jewelry", "books", "health", "pets", "auto", "handmade", "digital-products",
] as const;
export type InviteIndustry = (typeof INVITE_INDUSTRIES)[number];

/** Why nothing was done. The pages have their own words for each. */
export type InviteErrorCode =
  /** The switch of partners or of the sales team is off. */
  | "not_open"
  /** This sender can't invite now: suspended, closed, paused, or not working here today. */
  | "not_allowed"
  /** A partner who works at Tallaby: they invite as an employee, because their partner link brings nobody meanwhile. */
  | "works_here"
  | "invalid"
  | "own_address"
  /** The same partner invited this address less than 30 days ago, whatever became of it. */
  | "invited_recently"
  | "daily_limit"
  /** All partners together reached the day's limit. */
  | "busy_today"
  /** Others were inviting at the same moment: nothing was saved, and the same may work now. */
  | "try_again"
  /** To cancel: not this sender's, or not open any more. */
  | "not_open_invite"
  /** These four are for employees only: a partner's invite is saved as not delivered, and reads "invited" like any other. */
  | "already_on_tallaby"
  | "team_invited"
  | "opted_out"
  | "bounced";
export type InviteResult<T = object> = ({ ok: true } & T) | { ok: false; error: InviteErrorCode; fields?: string[] };

/**
 * What an employee's list shows; `not_delivered` is one word for every reason. `unconfirmed`:
 * the last try got no answer. It isn't sent again, and its link works if it arrived.
 */
export const TEAM_INVITE_STATES = ["queued", "unconfirmed", "sent", "opened", "registered", "expired", "not_delivered", "cancelled"] as const;
/**
 * What a partner's list shows. An email is `invited` whatever became of it, or they would learn
 * who has an account. A WhatsApp note is `noted`, and after INVITE_DAYS.partner an `old_note`.
 */
export const PARTNER_INVITE_STATES = ["invited", "noted", "old_note", "registered", "expired", "cancelled"] as const;
export type InviteState = (typeof TEAM_INVITE_STATES)[number] | (typeof PARTNER_INVITE_STATES)[number];
/** The two halves of a list: nobody signed up from it yet, or nothing more comes of it. */
export const WAITING_STATES = ["queued", "unconfirmed", "sent", "opened", "invited", "noted"] as const satisfies readonly InviteState[];
export type InviteGroup = "waiting" | "ended";

export type InviteRow = {
  id: string;
  channel: "email" | "whatsapp";
  merchantName: string | null;
  email: string | null;
  locale: InviteLocale;
  source: string | null;
  state: InviteState;
  createdAt: string;
  /** Of the email, so always null for a partner, as is `remindedAt`. */
  sentAt: string | null;
  remindedAt: string | null;
  registeredAt: string | null;
  expiresAt: string | null;
  /** Only for an employee. */
  team?: { businessName: string | null; phone: string | null; note: string | null; industry: InviteIndustry | null; website: string | null; socialLinks: string[] };
};

export type OpenInvite = {
  state: "open";
  inviteId: string;
  /** No name: what they typed isn't one to show (`inviterName`). The page then says "a Tallaby partner", or only "Tallaby". */
  from: { kind: InviteSender["kind"]; name: string | null };
  email: string;
  merchantName: string | null;
  businessName: string | null;
  locale: InviteLocale;
};

/* ------------------------------------------------------------------ input */

/** One line, without the characters nobody sees. */
const plain = (text: string) => text.normalize("NFKC").replace(/\s+/g, " ").replace(/[\p{Cc}\p{Cf}]/gu, "").trim();

/** An Arabic title often has no space after its dot: «د.هدى» is a name, not an address. */
const spaceTitle = (text: string) => text.replace(/(^|\s)(\p{Script=Arabic}\.)(?=\p{Script=Arabic})/gu, "$1$2 ");

/** What an email app could turn into a link, or HTML. */
const LINK_RE = /[@<>/\\]|[.。]\S|\bwww\b/iu;

const orNull = (value: string | undefined) => value || null;
const line = (max: number) => z.string().max(500).transform(plain).pipe(z.string().max(max)).optional().transform(orNull);
const name = z.string().max(500).transform((text) => spaceTitle(plain(text))).pipe(z.string().max(INVITE_NAME_MAX).refine((text) => !LINK_RE.test(text)));
const note = z
  .string()
  .transform((text) => text.replace(/\r\n?/g, "\n").replace(/[^\P{Cc}\n]/gu, "").trim())
  .pipe(z.string().max(1000))
  .optional()
  .transform(orNull);
const email = z.string().trim().max(254).pipe(z.email());
const locale = z.enum(["ar", "en"]);

/** A web address as a browser reads it, or null for anything else. `shop.com` means https. */
function webAddress(typed: string): string | null {
  const text = typed.trim();
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(text) ? text : `https://${text}`);
    const fine = /^https?:$/.test(url.protocol) && url.hostname.includes(".") && !url.username && !url.password;
    return fine && url.href.length <= 300 ? url.href : null;
  } catch {
    return null;
  }
}
/** The addresses among some typed lines, without the empty ones. */
const web = (max: number) => (lines: string[], context: z.RefinementCtx): string[] => {
  const typed = lines.filter((text) => text.trim() !== "");
  const addresses = typed.map(webAddress).filter((address) => address !== null);
  if (typed.length > max || addresses.length < typed.length) context.addIssue({ code: "custom" });
  return addresses;
};

/** A partner's name for where they shared something, as it can stand in a link. Null: nothing is left of it. */
export function sourceName(typed: string): string | null {
  const words = typed.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}\p{M}]+/gu, "-").replace(/^-+/, "");
  return Array.from(words).slice(0, 30).join("").replace(/-+$/, "") || null;
}
const source = z.string().max(200).optional().transform((typed) => (typed ? sourceName(typed) : null));

/** A phone number typed as a name. The partner is told that the number stays with them. */
const hasNumber = (text: string) => (text.match(/\p{Nd}/gu)?.length ?? 0) >= 7;

/** A WhatsApp invite is only a note in the partner's list, so it takes no number. `noteKey` is made by the page, once for each note: sent again, it saves nothing new. */
export const partnerInviteSchema = z.discriminatedUnion("channel", [
  z.strictObject({ channel: z.literal("email"), email, merchantName: name.optional().transform(orNull), locale, source }),
  z.strictObject({ channel: z.literal("whatsapp"), merchantName: name.refine((text) => !hasNumber(text)).optional().transform(orNull), locale, source, noteKey: z.uuid() }),
]);
export const teamInviteSchema = z.strictObject({
  email,
  merchantName: name.optional().transform(orNull),
  locale,
  businessName: line(100),
  phone: line(32),
  note,
  /** "" is a menu nobody picked from. */
  industry: z.enum([...INVITE_INDUSTRIES, ""]).optional().transform((id) => id || null),
  website: z.string().max(500).default("").transform((text, context) => web(1)([text], context)[0] ?? null),
  socialLinks: z.array(z.string().max(500)).max(50).default([]).transform(web(INVITE_LINKS_MAX)),
});

export type PartnerInviteInput = z.input<typeof partnerInviteSchema>;
export type TeamInviteInput = z.input<typeof teamInviteSchema>;
