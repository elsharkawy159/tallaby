import { describe, expect, it } from "vitest";
import { teamInviteSchema, TEAM_INVITE_STATES } from "@workspace/lib/sales/invites";
import { CONTACT_KINDS, LEAD_FORM_FIELDS, LEAD_STATUSES, type LeadErrorCode } from "@workspace/lib/sales/leads";
import type { LeadError } from "@/actions/leads";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";
import { changeSummary, contactInput, contactLinks, dueOf, inviteFromLead, leadInvite, nameList, STATUS_TONES } from "./leads.lib";

const today = "2027-01-10";

describe("opening an app", () => {
  it.each([
    ["201012345678", "https://wa.me/201012345678", "tel:+201012345678"],
    ["966512345678", "https://wa.me/966512345678", "tel:+966512345678"],
    ["20227654321", "https://wa.me/20227654321", "tel:+20227654321"],
  ])("the saved key %s with its country", (phoneKey, whatsapp, call) => {
    expect(contactLinks({ phoneKey, email: null })).toEqual({ whatsapp, call, email: null });
  });

  it("only what the lead has, and an address can add nothing to the email", () => {
    expect(contactLinks({ phoneKey: null, email: "a?bcc=b@example.test" })).toEqual({ whatsapp: null, call: null, email: "mailto:a%3Fbcc%3Db@example.test" });
  });
});

it("says what became of many leads: how many were so already, and the rest by reason, five names at most", () => {
  const names = new Map("abcdefghi".split("").map((id) => [id, id.toUpperCase()]));
  const refused = [{ leadId: "a", code: "system_status" as const }, ..."bcdefg".split("").map((leadId) => ({ leadId, code: "not_found" as const }))];
  expect(changeSummary([..."abcdefghi"], { changed: 1, refused }, names)).toEqual({
    same: 1,
    groups: [{ code: "system_status", count: 1, names: ["A"], others: false }, { code: "not_found", count: 6, names: ["B", "C", "D", "E", "F"], others: true }],
  });
  expect(changeSummary(["a"], { changed: 1, refused: [] }, names)).toEqual({ same: 0, groups: [] });
});

it("names in one line keep their order, whatever they are written in", () => {
  expect(nameList(["متجر", "Glow Shop"], "ar")).toBe("\u2068متجر\u2069، \u2068Glow Shop\u2069");
  expect(nameList(["متجر", "Glow Shop"], "en")).toBe("\u2068متجر\u2069, \u2068Glow Shop\u2069");
});

it("says when a follow-up is late, and only for an open lead", () => {
  const due = (nextFollowUp: string | null, status: "new" | "paid" | "not_interested" = "new") => dueOf({ nextFollowUp, status }, today);
  expect([due("2027-01-09"), due(today), due("2027-01-11"), due(null), due("2027-01-09", "paid"), due("2027-01-09", "not_interested")]).toEqual(["overdue", "today", "later", null, "later", "later"]);
});

describe("recording a contact", () => {
  const typed = { kind: "call", status: "", text: "", nextFollowUp: null } as const;
  const send = (values: object, nextFollowUp: string | null = null) => contactInput({ ...typed, ...values }, { id: "1", nextFollowUp }, today, "key");

  it("sends only what was chosen", () => {
    expect(send({})).toEqual({ leadId: "1", kind: "call", entryKey: "key" });
    expect(send({ kind: "whatsapp", status: "interested", text: "Call later", nextFollowUp: "2027-01-12" })).toEqual({ leadId: "1", kind: "whatsapp", status: "interested", text: "Call later", nextFollowUp: "2027-01-12", entryKey: "key" });
  });

  it("sends a day only when the person changed it: whether one was due is the server's to see", () => {
    for (const day of ["2027-01-09", today, "2027-01-15", null]) for (const kind of ["call", "note"]) expect(send({ kind, text: "x" }, day), `${kind} ${day}`).not.toHaveProperty("nextFollowUp");
    for (const [nextFollowUp, had] of [["2027-01-15", "2027-01-15"], ["", today], ["", null]] as const) expect(send({ nextFollowUp }, had), "put back as it was shown").not.toHaveProperty("nextFollowUp");
    expect(send({ nextFollowUp: "" }, "2027-01-15"), "emptied by hand").toMatchObject({ nextFollowUp: null });
    expect(send({ nextFollowUp: today }, today), "due today, and chosen again").toMatchObject({ nextFollowUp: today });
  });
});

describe("an invite from a lead", () => {
  const lead = { id: "6f1c1c9e-8a53-4b7e-9d0e-2f3b1a4c5d6e", businessName: "Hoda Shop", contactName: "Hoda", email: "Hoda@example.test", phone: "01012345678", industry: "fashion" as const, website: null, socialLinks: [], note: "Likes calls" };
  /** As the window sends it, once a name is there. */
  const passes = ({ channel: _channel, ...values }: ReturnType<typeof inviteFromLead>) => teamInviteSchema.safeParse({ ...values, merchantName: values.merchantName || "Hoda", businessName: values.businessName ?? "", phone: values.phone ?? "", note: values.note ?? "", industry: values.industry ?? "", website: values.website ?? "" }).success;

  it("is filled in with the lead", () => {
    expect(inviteFromLead(lead, "ar")).toEqual({ channel: "email", leadId: lead.id, merchantName: "Hoda", email: lead.email, locale: "ar", businessName: "Hoda Shop", phone: lead.phone, industry: "fashion", website: null, socialLinks: [], note: "Likes calls" });
  });

  it("never starts with something an invite refuses: leads may hold more", () => {
    const values = inviteFromLead({ ...lead, contactName: "x".repeat(90), note: "y".repeat(1500) }, "en");
    expect(values).toMatchObject({ merchantName: "", note: null, businessName: "Hoda Shop" });
    expect([passes(values), passes(inviteFromLead(lead, "ar"))]).toEqual([true, true]);
    expect(inviteFromLead({ ...lead, contactName: "see shop.com" }, "en").merchantName).toBe("");
  });

  it("is offered as the lead and its last invite allow", () => {
    const open = { mine: true, forgotten: false, merchant: null, status: "new", email: "a@example.test", inviteState: null } as const;
    expect(leadInvite(open)).toBe("invite");
    expect(leadInvite({ ...open, email: null })).toBe("needs_email");
    expect(leadInvite({ ...open, status: "invited", inviteState: "sent" })).toBe("waiting");
    for (const inviteState of ["expired", "cancelled", "not_delivered"] as const) expect(leadInvite({ ...open, inviteState })).toBe("again");
    for (const no of [{ mine: false }, { forgotten: true }, { merchant: "another" as const }, { status: "registered" as const }, { status: "paid" as const }, { inviteState: "registered" as const }]) expect(leadInvite({ ...open, ...no })).toBeNull();
    for (const inviteState of TEAM_INVITE_STATES) expect(leadInvite({ ...open, inviteState }), inviteState).not.toBe("invite");
  });
});

describe("the words", () => {
  const CODES: Record<LeadError, true> = {
    assignee_invalid: true, own_account: true, too_many: true,
    not_allowed: true, not_found: true, invalid: true, is_lead: true, is_merchant: true, changed: true, busy: true, system_status: true, daily_limit: true,
    signed_out: true, unavailable: true, rate_limited: true, team_closed: true, team_paused: true, generic: true,
  };
  it("every answer, status, contact and field has its own in both languages", () => {
    for (const { team, errors } of [ar, en]) {
      const { leads } = team;
      for (const code of Object.keys(CODES)) expect({ ...errors, ...team.invites.errors, ...leads.errors }, code).toHaveProperty(code);
      // These say something else, or nothing, outside the leads.
      for (const code of ["not_found", "is_lead", "is_merchant", "changed", "busy", "system_status", "daily_limit", "not_allowed", "invalid", "tries_limit"]) expect(leads.errors).toHaveProperty(code);
      expect(Object.keys(leads.statuses).sort()).toEqual([...LEAD_STATUSES].sort());
      expect(Object.keys(leads.kinds).sort()).toEqual([...CONTACT_KINDS].sort());
      expect(Object.keys(leads.fields).sort()).toEqual([...LEAD_FORM_FIELDS].sort());
      expect(Object.keys(leads.wrong).sort()).toEqual([...LEAD_FORM_FIELDS].sort());
      for (const words of [leads.statuses, leads.kinds, leads.fields]) expect(new Set(Object.values(words)).size).toBe(Object.keys(words).length);
    }
    expect(Object.keys(STATUS_TONES).sort()).toEqual([...LEAD_STATUSES].sort());
  });

  it("somebody else's lead is never said to be somebody's, and an email with a store only that", () => {
    expect("is_lead" satisfies LeadErrorCode).toBe("is_lead");
    expect(en.team.leads.errors.is_lead).not.toMatch(/colleague|someone|assigned|owner/i);
    expect(ar.team.leads.errors.is_lead).not.toMatch(/زميل|موظف|مسند/);
  });
});
