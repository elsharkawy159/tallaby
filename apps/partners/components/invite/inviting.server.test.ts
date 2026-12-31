import { beforeEach, describe, expect, it, vi } from "vitest";

const now = vi.hoisted(() => ({ open: true, works: false, member: null as object | null }));
vi.mock("next-intl/server", () => ({ getTranslations: async ({ locale }: { locale: string }) => (key: string, { url }: { url: string }) => `${locale} ${key} ${url}` }));
vi.mock("@workspace/lib/stores/switches/server", () => ({ isSwitchOnForRender: async () => now.open }));
vi.mock("@/lib/auth/link-employee.server", () => ({ findEmployee: async () => now.member, worksHere: async () => now.works }));

import { invitingOff, inviteWays, mayCancelInvites } from "./inviting.server";

const partner = { id: "a", status: "active", code: "ABC2345" } as const;

describe("whether a partner is offered inviting", () => {
  beforeEach(() => Object.assign(now, { open: true, works: false, member: null }));

  it("has the link and a message in each language", async () => {
    expect(await invitingOff(partner)).toBeNull();
    expect(await inviteWays(partner)).toMatchObject({ code: "ABC2345", messages: { ar: expect.stringContaining("ABC2345"), en: expect.stringContaining("ABC2345") } });
  });

  it.each([
    ["suspended", { status: "suspended" as const }, {}],
    ["closed", {}, { open: false }],
    ["employee", {}, { works: true, member: {} }],
    ["employee", {}, { works: true, member: { status: "paused" }, open: false }],
    // The team isn't open yet, or their invitation isn't: they have no team page to go to.
    ["works_here", {}, { works: true }],
    ["works_here", {}, { works: true, open: false }],
  ])("no window: %s", async (why, values, state) => {
    Object.assign(now, state);
    expect(await invitingOff({ ...partner, ...values })).toBe(why);
    expect(await inviteWays({ ...partner, ...values })).toBeNull();
  });

  it("who works here keeps Cancel for what they sent before; suspended, or with inviting closed, nobody has it", async () => {
    now.works = true;
    expect(await mayCancelInvites(partner)).toBe(true);
    expect(await mayCancelInvites({ ...partner, status: "suspended" })).toBe(false);
    now.open = false;
    expect(await mayCancelInvites(partner)).toBe(false);
  });

  it("somebody who left, or hasn't started, is a partner like any other", async () => {
    now.member = { status: "ended" };
    expect(await invitingOff(partner)).toBeNull();
  });
});
