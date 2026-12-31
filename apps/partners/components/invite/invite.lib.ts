import {
  INVITE_DETAILS_DAYS, WAITING_STATES,
  type InviteErrorCode, type InviteGroup, type InviteIndustry, type InviteLocale, type InviteRow, type InviteState, type PartnerInviteInput,
} from "@workspace/lib/sales/invites";
import type { BadgeTone } from "@/components/ui";
import { pageNumber, type AddressParams } from "@/lib/list-query.lib";

/** Answers a partner never gets. Their words are among the team's, so a partner's page doesn't even carry them. */
export const TEAM_ONLY_ERRORS = ["already_on_tallaby", "team_invited", "opted_out", "bounced"] as const satisfies readonly InviteErrorCode[];
/** What is about the address, so said at its field. */
export const FIELD_ERRORS: readonly string[] = ["own_address", "invited_recently", ...TEAM_ONLY_ERRORS];

/** The text says it, the colour only helps. */
export const STATE_TONES: Record<InviteState, BadgeTone> = {
  queued: "info", unconfirmed: "warning", sent: "info", opened: "info", registered: "success", expired: "muted", not_delivered: "danger", cancelled: "muted",
};

/** Nobody knows whether a WhatsApp message was sent, so its note never says so. */
export const stateWord = ({ channel, state }: Pick<InviteRow, "channel" | "state">) => (channel === "whatsapp" && state === "sent" ? "noted" : state);

const isWaiting = (state: InviteState) => (WAITING_STATES as readonly InviteState[]).includes(state);
export const canCancel = ({ state }: Pick<InviteRow, "state">) => isWaiting(state);
export const canInviteAgain = ({ state }: Pick<InviteRow, "state">) => !isWaiting(state) && state !== "registered";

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
};

export const againValues = ({ channel, merchantName, email, locale, team }: InviteRow): InviteValues => ({ channel, merchantName: merchantName ?? "", email: email ?? "", locale, ...team });

/**
 * A message the partner sends themselves: the address that opens WhatsApp with it, and what our server is told.
 * The number is only ever in the first. `number` is as `PhoneField` gives it: Egypt's without its code.
 */
export function whatsappInvite({ number, name, locale, text }: { number: string; name: string; locale: InviteLocale; text: string }): { href: string; note: PartnerInviteInput } {
  const digits = number.startsWith("+") ? number.slice(1) : `20${number.replace(/^0/, "")}`;
  return { href: `https://wa.me/${digits}?text=${encodeURIComponent(text)}`, note: { channel: "whatsapp", merchantName: name, locale } };
}

/** Which half of the invites a page shows. */
export function showQuery({ show, page }: AddressParams): { show: InviteGroup; page: number } {
  return { show: (Array.isArray(show) ? show[0] : show) === "ended" ? "ended" : "waiting", page: pageNumber(page) };
}
