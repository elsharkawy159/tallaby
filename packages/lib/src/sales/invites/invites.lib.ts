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

/** Why nothing was done. The pages have their own words for each. */
export type InviteErrorCode =
  /** The switch of partners or of the sales team is off. */
  | "not_open"
  /** This sender can't invite now: suspended, closed, paused, or not working here today. */
  | "not_allowed"
  | "invalid"
  | "own_address"
  /** The same partner invited this address less than 30 days ago, and the email went out or still may. */
  | "invited_recently"
  | "daily_limit"
  /** All partners together reached the day's limit. */
  | "busy_today"
  /** Others were inviting at the same moment: nothing was saved, and the same may work now. */
  | "try_again"
  /** To cancel: not this sender's, or not open any more. */
  | "not_open_invite"
  /** These four are for employees only: a partner's invite is saved as not delivered instead. */
  | "already_on_tallaby"
  | "team_invited"
  | "opted_out"
  | "bounced";
export type InviteResult<T = object> = ({ ok: true } & T) | { ok: false; error: InviteErrorCode; fields?: string[] };

/**
 * What a list shows. `opened` only to employees; `not_delivered` is one word for every reason.
 * `unconfirmed`: the last try got no answer. It isn't sent again, and its link works if it arrived.
 */
export const INVITE_STATES = ["queued", "unconfirmed", "sent", "opened", "registered", "expired", "not_delivered", "cancelled"] as const;
export type InviteState = (typeof INVITE_STATES)[number];

export type InviteRow = {
  id: string;
  channel: "email" | "whatsapp";
  merchantName: string | null;
  email: string | null;
  locale: InviteLocale;
  source: string | null;
  state: InviteState;
  createdAt: string;
  sentAt: string | null;
  remindedAt: string | null;
  registeredAt: string | null;
  expiresAt: string | null;
  /** Only for an employee. */
  team?: { businessName: string | null; phone: string | null; note: string | null };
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

/** A partner's name for where they shared something, as it can stand in a link. Null: nothing is left of it. */
export function sourceName(typed: string): string | null {
  const words = typed.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}\p{M}]+/gu, "-").replace(/^-+/, "");
  return Array.from(words).slice(0, 30).join("").replace(/-+$/, "") || null;
}
const source = z.string().max(200).optional().transform((typed) => (typed ? sourceName(typed) : null));

/** A WhatsApp invite is only a note in the partner's list, so it takes no number. */
export const partnerInviteSchema = z.discriminatedUnion("channel", [
  z.strictObject({ channel: z.literal("email"), email, merchantName: name.optional().transform(orNull), locale, source }),
  z.strictObject({ channel: z.literal("whatsapp"), merchantName: name.refine((text) => text !== ""), locale, source }),
]);
export const teamInviteSchema = z.strictObject({ email, merchantName: name.optional().transform(orNull), locale, businessName: line(100), phone: line(32), note });

export type PartnerInviteInput = z.input<typeof partnerInviteSchema>;
export type TeamInviteInput = z.input<typeof teamInviteSchema>;
