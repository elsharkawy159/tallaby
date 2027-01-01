/** What the pages of an employee's leads share (ROADMAP.md F-202d). Safe on the client. */
import { z } from "zod";
import { teamInviteSchema, WAITING_STATES, type InviteIndustry, type InviteLocale, type InviteState } from "@workspace/lib/sales/invites";
import { CLOSED_STATUSES, CONTACT_KINDS, isDue, type ContactKind, type LeadErrorCode, type LeadFormField, type LeadReceiverRow, type LeadsChanged, type LeadStatus } from "@workspace/lib/sales/leads";
import type { BadgeTone } from "@/components/ui";
import type { InviteValues } from "@/components/invite/invite.lib";
import { fieldErrors } from "@/lib/field-errors.lib";

/** A lead as the browser gets it. Nothing of a person but a name, and no id of a merchant: see lib/leads-view.server.ts. */
export type LeadItem = {
  id: string;
  businessName: string | null;
  contactName: string | null;
  email: string | null;
  phone: string | null;
  phoneKey: string | null;
  industry: InviteIndustry | null;
  city: string | null;
  status: LeadStatus;
  nextFollowUp: string | null;
  merchant: { name: string | null } | "another" | null;
  forgotten: boolean;
  /** Whose page this is has it. */
  mine: boolean;
  /** The colleague who has it, for a manager. Null: nobody yet, or `mine`. */
  owner: string | null;
};
export type HistoryHolder = { name: string; you: boolean; team: boolean };
export type HistoryItem = {
  id: number;
  kind: ContactKind | "status" | "assignment" | "system" | "edit";
  text: string | null;
  by: { who: "you" | "person" | "admin" | "system"; name: string | null };
  /** A status has words; an assignment has who. */
  statuses: { from: LeadStatus | null; to: LeadStatus | null } | null;
  holders: { from: HistoryHolder | null; to: HistoryHolder | null } | null;
  fields: LeadFormField[];
  createdAt: string;
};
export type LeadView = LeadItem & {
  score: number | null;
  website: string | null;
  socialLinks: string[];
  source: string | null;
  note: string | null;
  phoneOfMerchant: boolean;
  inviteState: InviteState | null;
  lastContactedAt: string | null;
  createdAt: string;
  /** For the next save, exactly as it is. */
  updatedAt: string;
  history: HistoryItem[];
};
/** What the forms of a lead's page get: its history is drawn on the server. */
export type LeadFacts = Omit<LeadView, "history">;

/** Somebody who can get leads from this manager, and what they have to do now. */
export type LeadReceiver = LeadReceiverRow & { you: boolean };

const NAMES_SHOWN = 5;
/** What became of many leads at once: how many were as asked already, and the refused by reason. `others`: more than are named. */
export function changeSummary(asked: string[], { changed, refused }: LeadsChanged, names: Map<string, string>) {
  const codes = [...new Set(refused.map(({ code }) => code))];
  const groups = codes.map((code: LeadErrorCode) => {
    const some = refused.filter((one) => one.code === code);
    return { code, count: some.length, names: some.slice(0, NAMES_SHOWN).map(({ leadId }) => names.get(leadId) ?? ""), others: some.length > NAMES_SHOWN };
  });
  return { same: asked.length - changed - refused.length, groups };
}

/** Names in one line of plain text. Each is isolated, so that Arabic and Latin ones don't change places. */
export const nameList = (names: string[], locale: string) => names.map((name) => `\u2068${name}\u2069`).join(locale === "ar" ? "، " : ", ");

/** The text says it, the colour only helps. */
export const STATUS_TONES: Record<LeadStatus, BadgeTone> = {
  new: "info", contacted: "info", no_response: "muted", interested: "success", follow_up: "warning", not_interested: "muted", invited: "info", registered: "success", paid: "success",
};

/** What opens each app. The number comes from the key the server read, never from what was typed. */
export const contactLinks = ({ phoneKey, email }: Pick<LeadItem, "phoneKey" | "email">) => ({
  whatsapp: phoneKey && `https://wa.me/${phoneKey}`,
  call: phoneKey && `tel:+${phoneKey}`,
  email: email && `mailto:${encodeURIComponent(email).replaceAll("%40", "@")}`,
});

/** `today` is the Cairo day of the server. A closed lead is never late. */
export function dueOf({ nextFollowUp, status }: Pick<LeadItem, "nextFollowUp" | "status">, today: string): "overdue" | "today" | "later" | null {
  if (!nextFollowUp) return null;
  if (nextFollowUp > today || CLOSED_STATUSES.includes(status)) return "later";
  return nextFollowUp === today ? "today" : "overdue";
}

/** The day the contact form shows: one that is due is what this contact was for. */
export const nextDay = (nextFollowUp: string | null, today: string) => (isDue(nextFollowUp, today) ? "" : (nextFollowUp ?? ""));

/** `nextFollowUp`: null while nobody touched it, and empty once somebody emptied it. */
export type ContactForm = { kind: ContactKind; status: LeadStatus | ""; text: string; nextFollowUp: string | null };
/** What is sent of a contact. A day only when the person changed it: this page may be old, and the server sees whether one is due. */
export function contactInput({ kind, status, text, nextFollowUp }: ContactForm, lead: Pick<LeadItem, "id" | "nextFollowUp">, today: string, entryKey: string) {
  return {
    leadId: lead.id,
    kind,
    ...(text.trim() && { text }),
    ...(status && { status }),
    ...(nextFollowUp !== null && nextFollowUp !== nextDay(lead.nextFollowUp, today) && { nextFollowUp: nextFollowUp || null }),
    entryKey,
  };
}

type Invitable = Pick<LeadView, "mine" | "forgotten" | "merchant" | "status" | "email" | "inviteState">;
/** Whether the lead can be invited now. Only who has it may, and a merchant isn't invited. */
export function leadInvite({ mine, forgotten, merchant, status, email, inviteState }: Invitable): "invite" | "again" | "waiting" | "needs_email" | null {
  if (!mine || forgotten || merchant || status === "registered" || status === "paid" || inviteState === "registered") return null;
  if (!email) return "needs_email";
  if (!inviteState) return "invite";
  return (WAITING_STATES as readonly InviteState[]).includes(inviteState) ? "waiting" : "again";
}

/** The invite window filled in with a lead. A lead may hold more than an invite takes: that field starts empty. */
export function inviteFromLead(lead: Pick<LeadView, "id" | "businessName" | "contactName" | "email" | "phone" | "industry" | "website" | "socialLinks" | "note">, locale: InviteLocale): InviteValues {
  const texts = { merchantName: lead.contactName ?? "", businessName: lead.businessName ?? "", phone: lead.phone ?? "", note: lead.note ?? "", website: lead.website ?? "", socialLinks: lead.socialLinks };
  const refused = fieldErrors(teamInviteSchema, { email: lead.email ?? "", locale, ...texts });
  const fits = <T>(field: keyof typeof texts, value: T): T | null => (refused.includes(field) ? null : value);
  return {
    channel: "email",
    leadId: lead.id,
    email: lead.email ?? "",
    locale,
    industry: lead.industry,
    merchantName: fits("merchantName", lead.contactName) ?? "",
    businessName: fits("businessName", lead.businessName),
    phone: fits("phone", lead.phone),
    website: fits("website", lead.website),
    socialLinks: fits("socialLinks", lead.socialLinks) ?? [],
    note: fits("note", lead.note),
  };
}

/** What can be seen to be wrong before asking the server, which decides. */
export const contactFormSchema = (today: string) =>
  z
    .object({ kind: z.enum(CONTACT_KINDS), status: z.string(), text: z.string().trim().max(2000), nextFollowUp: z.union([z.literal(""), z.iso.date().refine((day) => day >= today)]) })
    .refine(({ kind, text }) => kind !== "note" || text !== "", { path: ["text"] });
