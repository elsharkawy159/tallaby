import { describe, expect, it } from "vitest";
import { INVITE_STATES, partnerInviteSchema, type InviteErrorCode, type InviteRow } from "@workspace/lib/sales/invites";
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
    const { href, note } = whatsappInvite({ number, name: "Hoda", locale: "ar", text: "Hello https://tallaby.com/?ref=ABC" });
    expect(href).toBe(`https://wa.me/${digits}?text=${encodeURIComponent("Hello https://tallaby.com/?ref=ABC")}`);
    expect(note).toEqual({ channel: "whatsapp", merchantName: "Hoda", locale: "ar" });
    expect(JSON.stringify(note)).not.toMatch(/\d{4}/);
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
  it("every state has one word, and only the team knows of an opened one", () => {
    for (const words of [ar, en]) {
      const partner = INVITE_STATES.filter((state) => state !== "opened").map((state) => words.invite.states[state as keyof typeof words.invite.states]);
      expect(new Set(partner).size).toBe(INVITE_STATES.length - 1);
      expect(partner.every(Boolean)).toBe(true);
      expect(words.invite.states).not.toHaveProperty("opened");
      expect(words.team.invites.opened).toBeTruthy();
    }
    expect(Object.keys(STATE_TONES).sort()).toEqual([...INVITE_STATES].sort());
  });

  it("a WhatsApp note is never called sent", () => {
    expect(stateWord(row({ channel: "whatsapp", state: "sent" }))).toBe("noted");
    expect(stateWord(row({ channel: "whatsapp", state: "cancelled" }))).toBe("cancelled");
    expect(stateWord(row())).toBe("sent");
  });

  it("offers one thing to do, by the state alone", () => {
    expect(INVITE_STATES.filter((state) => canCancel(row({ state })))).toEqual(["queued", "unconfirmed", "sent", "opened"]);
    expect(INVITE_STATES.filter((state) => canInviteAgain(row({ state })))).toEqual(["expired", "not_delivered", "cancelled"]);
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
    expect(againValues(row({ state: "not_delivered" }))).toEqual({ channel: "email", merchantName: "Hoda", email: "hoda@example.test", locale: "ar" });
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
  const forBoth: InviteErrorCode[] = ["not_open", "not_allowed", "invalid", "own_address", "invited_recently", "daily_limit", "busy_today", "try_again", "not_open_invite"];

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
    expect(said).not.toMatch(/already (on|has)|another partner|bounce|opted|لديه حساب|شريك آخر|مسجل بالفعل/i);
  });

  it("what is about the address is said at the address", () => {
    expect([...FIELD_ERRORS].sort()).toEqual(["already_on_tallaby", "bounced", "invited_recently", "opted_out", "own_address", "team_invited"]);
  });
});
