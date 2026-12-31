import { describe, expect, it } from "vitest";
import { PARTNER_INVITE_STATES, partnerInviteSchema, TEAM_INVITE_STATES, type InviteErrorCode, type InviteRow, type InviteState } from "@workspace/lib/sales/invites";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";
import { againValues, canCancel, canInviteAgain, detailsRemoved, FIELD_ERRORS, showQuery, STATE_TONES, stateWord, TEAM_ONLY_ERRORS, whatsappInvite } from "./invite.lib";

const row = (values: Partial<InviteRow> = {}): InviteRow => ({
  id: "1", channel: "email", merchantName: "Hoda", email: "hoda@example.test", locale: "ar", source: null, state: "sent",
  createdAt: "2026-12-30 10:00:00+00", sentAt: null, remindedAt: null, registeredAt: null, expiresAt: "2027-02-01 10:00:00+00", ...values,
});

describe("a WhatsApp invite", () => {
  it.each([
    ["01012345678", "201012345678"],
    ["+966501234567", "966501234567"],
  ])("the number %s isn't in the request, only in the address of WhatsApp", (number, digits) => {
    const noteKey = "6f1c1c9e-8a53-4b7e-9d0e-2f3b1a4c5d6e";
    const { href, note } = whatsappInvite({ number, name: "Hoda", locale: "ar", text: "Hello https://tallaby.com/?ref=ABC", noteKey });
    expect(href).toBe(`https://wa.me/${digits}?text=${encodeURIComponent("Hello https://tallaby.com/?ref=ABC")}`);
    expect(note).toEqual({ channel: "whatsapp", merchantName: "Hoda", locale: "ar", noteKey });
    expect(JSON.stringify({ ...note, noteKey: "" })).not.toMatch(/\d{4}/);
    expect(partnerInviteSchema.safeParse(note).success).toBe(true);
    expect(partnerInviteSchema.safeParse({ ...note, number }).success, "and the server refuses it").toBe(false);
  });

  it("says a partner wrote it, in both languages, with nothing but their link", () => {
    expect(ar.invite.whatsapp.message).toContain("شركاء طلبي");
    expect(en.invite.whatsapp.message).toContain("Tallaby partner");
    for (const { message } of [ar.invite.whatsapp, en.invite.whatsapp]) expect(message.match(/\{\w+\}/g)).toEqual(["{url}"]);
  });
});

describe("the list", () => {
  it("a partner has words of their own, and none of them tells what became of an email", () => {
    for (const words of [ar, en]) {
      expect(Object.keys(words.invite.states).sort()).toEqual(["cancelled", "expired", "invited", "noted", "registered", "removed"]);
      expect(Object.keys(words.team.invites.states).sort()).toEqual([...TEAM_INVITE_STATES].sort());
      for (const own of [words.invite.states, words.team.invites.states]) expect(new Set(Object.values(own)).size).toBe(Object.keys(own).length);
    }
    expect(Object.keys(STATE_TONES).sort()).toEqual([...new Set([...TEAM_INVITE_STATES, ...PARTNER_INVITE_STATES])].sort());
  });

  it("a WhatsApp note stays one when it is old, and is removed, not cancelled", () => {
    const word = (values: Partial<InviteRow>) => stateWord(row(values));
    expect([word({ channel: "whatsapp", state: "noted" }), word({ channel: "whatsapp", state: "old_note" }), word({ channel: "whatsapp", state: "cancelled" })]).toEqual(["noted", "noted", "removed"]);
    expect([word({ state: "invited" }), word({ state: "cancelled" })]).toEqual(["invited", "cancelled"]);
  });

  it("who works here is promised nothing: a paused one can't invite from the team's page", () => {
    for (const { invite } of [ar, en]) for (const words of [invite.off.employee, invite.off.works_here, invite.errors.works_here]) expect(words).not.toMatch(/invite merchants from|ادعُ التجار/i);
    for (const { invite, team } of [ar, en]) for (const words of [invite.off.works_here, team.partnerLinkPaused]) expect(words, "no way to a page they may not have").not.toMatch(/<link>|page|صفحة/);
    expect(en.invite.list.empty.waiting.body).toContain("signs up from it");
  });

  const team: InviteRow["team"] = { businessName: null, phone: null, note: null, industry: null, website: null, socialLinks: [] };
  it("an employee cancels what waits, and invites again at once", () => {
    const which = (can: (row: InviteRow) => boolean) => TEAM_INVITE_STATES.filter((state) => can(row({ state, team })));
    expect(which(canCancel)).toEqual(["queued", "unconfirmed", "sent", "opened"]);
    expect(which((one) => canInviteAgain(one, Date.parse(one.createdAt)))).toEqual(["expired", "not_delivered", "cancelled"]);
  });

  it("a partner invites an address again only after its 30 days, and a note's merchant at once", () => {
    const now = Date.parse("2026-12-31T10:00:00Z");
    const which = (values: Partial<InviteRow>): InviteState[] => PARTNER_INVITE_STATES.filter((state) => canInviteAgain(row({ state, ...values }), now));
    expect(which({ createdAt: "2026-12-01 10:00:01+00" })).toEqual([]);
    expect(which({ createdAt: "2026-12-01 09:59:59+00" })).toEqual(["old_note", "expired", "cancelled"]);
    expect(which({ channel: "whatsapp", createdAt: "2026-12-31 09:00:00+00" })).toEqual(["old_note", "expired", "cancelled"]);
    expect(PARTNER_INVITE_STATES.filter((state) => canCancel(row({ state })))).toEqual(["invited", "noted"]);
  });

  it("a row whose details were emptied says so; a note without a name only has none", () => {
    const now = Date.parse("2026-12-31T00:00:00Z");
    expect(detailsRemoved(row({ email: null, merchantName: null }), now)).toBe(true);
    expect(detailsRemoved(row({ merchantName: null }), now)).toBe(false);
    const note = { channel: "whatsapp", email: null, merchantName: null } as const;
    expect(detailsRemoved(row(note), now)).toBe(false);
    expect(detailsRemoved(row({ ...note, createdAt: "2026-09-01 10:00:00+00" }), now)).toBe(true);
  });

  it("invites again with what is known, never with why it failed", () => {
    expect(againValues(row({ state: "cancelled" }))).toEqual({ channel: "email", merchantName: "Hoda", email: "hoda@example.test", locale: "ar" });
    const team = { businessName: "Shop", phone: "010", note: "Later", industry: "fashion", website: "https://shop.test/", socialLinks: ["https://a.test/", "https://b.test/"] } as const;
    expect(againValues(row({ state: "expired", team: { ...team, socialLinks: [...team.socialLinks] } }))).toEqual({
      channel: "email", merchantName: "Hoda", email: "hoda@example.test", locale: "ar", ...team,
    });
  });

  it("reads which half is asked for", () => {
    expect([showQuery({}), showQuery({ show: "ended" }), showQuery({ show: ["ended", "x"], page: "3" }), showQuery({ show: "x", page: "-1" })]).toEqual([
      { show: "waiting", page: 1 }, { show: "ended", page: 1 }, { show: "ended", page: 3 }, { show: "waiting", page: 1 },
    ]);
  });
});

describe("refusals", () => {
  const forBoth: InviteErrorCode[] = ["not_open", "not_allowed", "works_here", "invalid", "own_address", "invited_recently", "daily_limit", "busy_today", "try_again", "not_open_invite"];

  it("each has its own words, and a partner's page doesn't even hold those of the team", () => {
    for (const words of [ar, en]) {
      const all = [...forBoth.map((code) => words.invite.errors[code as keyof typeof words.invite.errors]), ...TEAM_ONLY_ERRORS.map((code) => words.team.invites.errors[code])];
      expect(all.every(Boolean)).toBe(true);
      expect(new Set(all).size).toBe(all.length);
      for (const code of TEAM_ONLY_ERRORS) expect(words.invite.errors).not.toHaveProperty(code);
    }
  });

  it("a partner hears nothing of accounts, other partners or bounces", () => {
    const said = JSON.stringify([ar.invite, en.invite]);
    expect(said).not.toMatch(/already (on|has)|another partner|bounce|opted|deliver|arrive|being sent|goes out|لديه حساب|شريك آخر|مسجل بالفعل|لم تصل|وصولها|أُرسلت|إرسالها|دقائق/i);
  });

  it("what is about the address is said at the address", () => {
    expect([...FIELD_ERRORS].sort()).toEqual(["already_on_tallaby", "bounced", "invited_recently", "opted_out", "own_address", "team_invited"]);
  });
});
