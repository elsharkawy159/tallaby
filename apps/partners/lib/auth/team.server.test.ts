import { beforeEach, describe, expect, it, vi } from "vitest";

// The session, the two records and the redirects are made up; what each page does with them is real.
const world = vi.hoisted(() => ({
  userId: "a" as string | null,
  confirmed: true,
  partner: null as unknown,
  member: null as unknown,
  waiting: null as unknown,
  open: true,
  fail: false,
  linked: [] as string[],
  askedUser: 0,
}));
class Left extends Error {}
vi.mock("react", async (original) => ({ ...(await original<object>()), cache: (run: unknown) => run }));
vi.mock("next/cache", () => ({ io: async () => undefined }));
vi.mock("next-intl/server", () => ({ getLocale: async () => "ar" }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Left("not found");
  },
}));
vi.mock("@/i18n/navigation", () => ({
  redirect: ({ href }: { href: string }) => {
    throw new Left(href);
  },
}));
vi.mock("@workspace/db/log", () => ({ logServerError: vi.fn() }));
vi.mock("@workspace/lib/stores/switches/server", () => ({ isSwitchOnForRender: async () => world.open }));
vi.mock("@workspace/lib/partners/server", () => ({ getPartner: async () => world.partner }));
vi.mock("@workspace/lib/sales/server", () => ({
  getTeamMember: async () => world.member,
  linkAtSignIn: async (_id: string, email: string) => {
    if (world.fail) throw new Error("database down");
    world.linked.push(email);
    return world.waiting;
  },
}));
vi.mock("@/supabase/server", () => ({
  createClient: async () => ({
    auth: {
      getClaims: async () => ({ data: { claims: world.userId ? { sub: world.userId } : undefined }, error: null }),
      getUser: async () => {
        world.askedUser++;
        return { data: { user: { id: "a", email: "mona@example.test", email_confirmed_at: world.confirmed ? "2026-01-01" : undefined } }, error: null };
      },
    },
  }),
}));

import { requireJoining, requireMember, requirePartner, requireTeamHome } from "./session.server";

const member = { id: "m", name: "Mona", role: "specialist", status: "active", code: "X", managerId: null, joinedOn: "2026-01-01", endedOn: null, employed: true };
const partner = { id: "a", status: "active", termsAccepted: true };
const outcome = (visit: () => Promise<unknown>) => visit().then(() => "shown", (error: Error) => error.message);

describe("the pages of an employee", () => {
  beforeEach(() => void Object.assign(world, { userId: "a", confirmed: true, partner: null, member: null, waiting: null, open: true, fail: false, linked: [], askedUser: 0 }));

  it("open for an employee, and for nobody else", async () => {
    world.member = member;
    expect(await requireMember()).toEqual(member);
    world.member = null;
    expect(await outcome(requireMember)).toBe("not found");
    world.partner = partner;
    expect(await outcome(requireTeamHome)).toBe("not found");
    world.userId = null;
    expect(await outcome(requireMember)).toBe("/login?notice=ended");
  });

  it("ask for a capability, never for a role", async () => {
    world.member = member;
    expect(await outcome(() => requireMember("leads.own"))).toBe("shown");
    expect(await outcome(() => requireMember("leads.team"))).toBe("/team");
  });

  it("paused or ended: only the page that says so", async () => {
    for (const status of ["paused", "ended"]) {
      world.member = { ...member, status };
      expect(await outcome(requireTeamHome)).toBe("shown");
      expect(await outcome(requireMember)).toBe("/team");
    }
  });

  it("somebody already signed in elsewhere is linked on the way, instead of being sent to /join", async () => {
    world.waiting = member;
    for (const visit of [requirePartner, requireJoining]) expect(await outcome(visit)).toBe("/team");
    expect(await outcome(requireMember)).toBe("shown");
    expect(world.linked).toEqual(["mona@example.test", "mona@example.test", "mona@example.test"]);
  });

  it("an email that isn't confirmed links nothing", async () => {
    Object.assign(world, { waiting: member, confirmed: false });
    expect(await outcome(requireMember)).toBe("not found");
    expect(world.linked).toEqual([]);
  });

  it("while the switch is off nobody is asked anything more, and /join is as before", async () => {
    Object.assign(world, { waiting: member, open: false });
    expect(await outcome(requirePartner)).toBe("/join");
    expect(await outcome(requireJoining)).toBe("shown");
    expect(await outcome(requireMember)).toBe("not found");
    expect(world.askedUser).toBe(0);
  });

  it("a failed link never stops somebody who is joining", async () => {
    world.fail = true;
    expect(await outcome(requireJoining)).toBe("shown");
  });

  it("a partner's own pages ask nothing about the team", async () => {
    world.partner = partner;
    expect(await requirePartner()).toEqual(partner);
    expect(world.askedUser).toBe(0);
  });
});
