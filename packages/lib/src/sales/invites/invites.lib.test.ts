import { describe, expect, it } from "vitest";
import { partnerInviteSchema, sourceName, teamInviteSchema } from "./invites.lib";

const partner = (values: object) => partnerInviteSchema.safeParse({ channel: "email", email: "hoda@example.test", locale: "ar", ...values });
const nameOf = (merchantName: string) => partner({ merchantName }).data?.merchantName;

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

  it("may be left out of an email, never of a WhatsApp note", () => {
    expect(partner({}).data?.merchantName).toBeNull();
    expect(partner({ merchantName: "  " }).data?.merchantName).toBeNull();
    expect(partnerInviteSchema.safeParse({ channel: "whatsapp", merchantName: "Hoda", locale: "en" }).success).toBe(true);
    expect(partnerInviteSchema.safeParse({ channel: "whatsapp", locale: "en" }).success).toBe(false);
  });
});

describe("what a sender may send", () => {
  it("refuses a WhatsApp number, a sender and team fields from a partner", () => {
    expect(partnerInviteSchema.safeParse({ channel: "whatsapp", merchantName: "Hoda", locale: "en", phone: "01012345678" }).success).toBe(false);
    for (const extra of [{ note: "x" }, { senderId: "x" }, { businessName: "Shop" }]) expect(partner(extra).success).toBe(false);
  });

  it("takes an employee's fields, by email only", () => {
    const input = { email: " Hoda@Example.test ", locale: "ar", businessName: "Hoda Shop", merchantName: "Hoda", phone: "010 1234 5678", note: "Call\nback" };
    expect(teamInviteSchema.parse(input)).toEqual({ ...input, email: "Hoda@Example.test" });
    expect(teamInviteSchema.safeParse({ ...input, channel: "whatsapp" }).success).toBe(false);
    expect(teamInviteSchema.safeParse({ ...input, email: "nobody" }).success).toBe(false);
  });

  it("cleans a source name", () => {
    expect([" Facebook Group #2 ", "انستجرام", "--", "x".repeat(40)].map(sourceName)).toEqual(["facebook-group-2", "انستجرام", null, "x".repeat(30)]);
  });
});
