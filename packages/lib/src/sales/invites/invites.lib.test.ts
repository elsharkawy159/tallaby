import { describe, expect, it } from "vitest";
import { NICHE_INDUSTRY_NAMES } from "@workspace/store-sections/niches";
import { INVITE_INDUSTRIES, inviteLastDay, partnerInviteSchema, teamInviteSchema } from "./invites.lib";

const partner = (values: object) => partnerInviteSchema.safeParse({ channel: "email", email: "hoda@example.test", locale: "ar", ...values });
const note = { channel: "whatsapp", locale: "en", noteKey: "6f1c1c9e-8a53-4b7e-9d0e-2f3b1a4c5d6e" } as const;
const nameOf = (merchantName: string) => partner({ merchantName }).data?.merchantName;

describe("until when a link works, as the email and the list say it", () => {
  const now = new Date("2026-12-31T10:00:00Z");

  it("is the last whole day, not the day it stops during", () => expect(inviteLastDay("2027-01-14T10:00:00Z", now)).toEqual(new Date("2027-01-13T10:00:00Z")));
  it("is today once less than a day is left", () => expect(inviteLastDay("2027-01-01T09:00:00Z", now)).toEqual(now));
});

describe("the merchant's name in an invite", () => {
  it.each([
    ["  Hoda   Ali \n", "Hoda Ali"],
    ["هدى علي", "هدى علي"],
    ["Dr. Hoda", "Dr. Hoda"],
    ["د.هدى علي", "د. هدى علي"],
    ["Hoda A. Ali", "Hoda A. Ali"],
    ["Ho\u202Eda\u0000", "Hoda"],
    ["x".repeat(60), "x".repeat(60)],
  ])("keeps %j", (typed, kept) => expect(nameOf(typed)).toBe(kept));

  it.each(["https://evil.test", "Go to evil.com now", "evil。com", "ｅｖｉｌ．ｃｏｍ", "www.evil", "me@evil.test", "<b>Hoda</b>", "evil/win", "شراء.موقع", "x".repeat(61)])("refuses %j", (typed) =>
    expect(partner({ merchantName: typed }).success).toBe(false));

  it("may be left out", () => {
    expect(partner({}).data?.merchantName).toBeNull();
    expect(partner({ merchantName: "  " }).data?.merchantName).toBeNull();
    expect(partnerInviteSchema.safeParse({ ...note, merchantName: "Hoda" }).success).toBe(true);
    expect(partnerInviteSchema.parse(note)).toMatchObject({ merchantName: null });
  });

  it("of a WhatsApp note holds no phone number, in any digits", () => {
    const fine = (merchantName: string) => partnerInviteSchema.safeParse({ ...note, merchantName }).success;
    expect(["Hoda 2026", "Shop 123456", "هدى ٢٠٢٦"].map(fine)).toEqual([true, true, true]);
    expect(["01012345678", "Hoda 0101 234 5678", "+20-10-1234", "هدى ٠١٠١٢٣٤٥٦٧٨", "۰۱۰۱۲۳۴۵۶۷۸", "٠١٠1234"].map(fine)).toEqual(Array(6).fill(false));
    expect(partner({ merchantName: "Shop 1234567" }).success, "an email needs no such rule").toBe(true);
  });
});

describe("what a sender may send", () => {
  it("refuses a WhatsApp number, a sender and team fields from a partner", () => {
    expect(partnerInviteSchema.safeParse({ ...note, phone: "01012345678" }).success).toBe(false);
    for (const extra of [{ note: "x" }, { senderId: "x" }, { businessName: "Shop" }, { industry: "fashion" }, { website: "https://shop.test" }, { socialLinks: [] }]) expect(partner(extra).success).toBe(false);
  });

  it("takes an employee's fields, by email only", () => {
    const input = { email: " Hoda@Example.test ", locale: "ar", businessName: "Hoda Shop", merchantName: "Hoda", phone: "010 1234 5678", note: "Call\nback", industry: "fashion" as const, website: "https://shop.test/", socialLinks: ["https://instagram.com/hoda"] };
    expect(teamInviteSchema.parse(input)).toEqual({ ...input, email: "Hoda@Example.test" });
    expect(teamInviteSchema.safeParse({ ...input, channel: "whatsapp" }).success).toBe(false);
    expect(teamInviteSchema.safeParse({ ...input, email: "nobody" }).success).toBe(false);
    expect(teamInviteSchema.safeParse({ ...input, senderId: "x" }).success).toBe(false);
    expect(teamInviteSchema.safeParse({ ...input, industry: "weapons" }).success).toBe(false);
    expect(teamInviteSchema.parse({ email: "a@b.test", locale: "ar", industry: "", website: " ", socialLinks: ["", " "] })).toMatchObject({ industry: null, website: null, socialLinks: [] });
  });

  it("the industries are the ones a store picks from", () => {
    expect(INVITE_INDUSTRIES).toEqual(Object.keys(NICHE_INDUSTRY_NAMES));
  });

  const site = (website: string) => teamInviteSchema.safeParse({ email: "a@b.test", locale: "ar", website });
  it.each([
    ["shop.test", "https://shop.test/"],
    [" http://shop.test/a?b=1 ", "http://shop.test/a?b=1"],
    ["shop.test:8080/x", "https://shop.test:8080/x"],
    ["https://متجر.test/", "https://xn--ggbw2gc.test/"],
  ])("reads the web address %j", (typed, kept) => {
    const read = site(typed).data?.website;
    if (typed.includes("متجر")) expect(read).toMatch(/^https:\/\/xn--[a-z0-9]+\.test\/$/);
    else expect(read).toBe(kept);
  });
  it.each(["javascript:alert(1)", "javascript://shop.test/%0Aalert(1)", "data:text/html,x", "ftp://shop.test", "mailto:a@b.test", "https://user:pass@shop.test", "shop", "two words.test", `https://shop.test/${"x".repeat(300)}`])("refuses %j as a web address", (typed) =>
    expect(site(typed).success).toBe(false));

  it("takes five social links at most, each of them checked", () => {
    const links = (socialLinks: string[]) => teamInviteSchema.safeParse({ email: "a@b.test", locale: "ar", socialLinks });
    expect(links(Array(5).fill("instagram.com/hoda")).data?.socialLinks).toEqual(Array(5).fill("https://instagram.com/hoda"));
    expect(links(Array(6).fill("instagram.com/hoda")).success).toBe(false);
    expect(links(["instagram.com/hoda", "javascript:alert(1)"]).success).toBe(false);
  });

  it("cleans a source name", () => {
    const saved = (source: string) => partnerInviteSchema.parse({ channel: "email", email: "a@b.test", locale: "ar", source }).source;
    expect([" Facebook Group #2 ", "مُعلّم", "--", "x".repeat(40)].map(saved)).toEqual(["facebook-group-2", "مُعلّم", null, "x".repeat(30)]);
  });
});
