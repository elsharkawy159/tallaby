import {
  DAYS_BETWEEN_PARTNER_INVITES, INVITE_DETAILS_DAYS, WAITING_STATES,
  type InviteErrorCode, type InviteGroup, type InviteIndustry, type InviteLocale, type InviteRow, type InviteState, type PartnerInviteInput,
} from "@workspace/lib/sales/invites";
import type { BadgeTone } from "@/components/ui";
import { pageNumber, type AddressParams } from "@/lib/list-query.lib";

/** Answers a partner never gets. Their words are among the team's, so a partner's page doesn't even carry them. */
export const TEAM_ONLY_ERRORS = ["already_on_tallaby", "team_invited", "opted_out", "bounced"] as const satisfies readonly InviteErrorCode[];
/** What is about the address, so said at its field. */
export const FIELD_ERRORS: readonly string[] = ["own_address", "invited_recently", ...TEAM_ONLY_ERRORS];

/** What can't be mended in an open window. It says so, and the page is asked for again when it closes. */
export const STALE_ERRORS: readonly string[] = ["not_open", "not_allowed", "works_here", "team_closed", "not_open_invite"];

/** The text says it, the colour only helps. */
export const STATE_TONES: Record<InviteState, BadgeTone> = {
  queued: "info", unconfirmed: "warning", sent: "info", opened: "info", registered: "success", expired: "muted", not_delivered: "danger", cancelled: "muted",
  invited: "info", noted: "muted", old_note: "muted",
};

/** The word of a state. Nobody knows what became of a WhatsApp message, so its note is only a note, also when it is old, and is removed instead of cancelled. */
export const stateWord = ({ channel, state }: Pick<InviteRow, "channel" | "state">) => (state === "old_note" ? "noted" : channel === "whatsapp" && state === "cancelled" ? "removed" : state);

const isWaiting = (state: InviteState) => (WAITING_STATES as readonly InviteState[]).includes(state);
export const canCancel = ({ state }: Pick<InviteRow, "state">) => isWaiting(state);
/** A partner's email invite holds its address for 30 days, also when it was cancelled: offered sooner, it would only be refused. */
export function canInviteAgain({ state, channel, createdAt, team }: Pick<InviteRow, "state" | "channel" | "createdAt" | "team">, now = Date.now()): boolean {
  if (isWaiting(state) || state === "registered") return false;
  return team !== undefined || channel === "whatsapp" || now - new Date(createdAt).getTime() > DAYS_BETWEEN_PARTNER_INVITES * 86_400_000;
}

/** An old invite, or one of a merchant who deleted their account, says nothing of the person any more. A note may never have had a name. */
export function detailsRemoved({ channel, email, merchantName, createdAt }: InviteRow, now = Date.now()): boolean {
  if (channel === "email") return email === null;
  return merchantName === null && now - new Date(createdAt).getTime() > INVITE_DETAILS_DAYS * 86_400_000;
}

/** What a form opens with. */
export type InviteValues = {
  channel: InviteRow["channel"];
  merchantName: string;
  email: string;
  locale: InviteLocale;
  businessName?: string | null;
  phone?: string | null;
  note?: string | null;
  industry?: InviteIndustry | null;
  website?: string | null;
  socialLinks?: string[];
  /** From a lead: its email is the one that is invited. */
  leadId?: string;
};

export const againValues = ({ channel, merchantName, email, locale, team }: InviteRow): InviteValues => ({ channel, merchantName: merchantName ?? "", email: email ?? "", locale, ...team });

/**
 * A message the partner sends themselves: the address that opens WhatsApp with it, and what our server is told.
 * `noteKey` is new for each message, so telling our server twice saves one note. The number is only ever in the first. `number` is as `PhoneField` gives it: Egypt's without its code.
 */
export function whatsappInvite({ number, name, locale, text, noteKey }: { number: string; name: string; locale: InviteLocale; text: string; noteKey: string }): { href: string; note: PartnerInviteInput } {
  const digits = number.startsWith("+") ? number.slice(1) : `20${number.replace(/^0/, "")}`;
  return { href: `https://wa.me/${digits}?text=${encodeURIComponent(text)}`, note: { channel: "whatsapp", merchantName: name, locale, noteKey } };
}

/** Which half of the invites a page shows. */
export function showQuery({ show, page }: AddressParams): { show: InviteGroup; page: number } {
  return { show: (Array.isArray(show) ? show[0] : show) === "ended" ? "ended" : "waiting", page: pageNumber(page) };
}
