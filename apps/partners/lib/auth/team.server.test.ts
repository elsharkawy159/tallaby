import { beforeEach, describe, expect, it, vi } from "vitest";

// The session, the two records and the redirects are made up; what each page does with them is real.
const world = vi.hoisted(() => ({
  userId: "a" as string | null,
  partner: null as unknown,
  member: null as unknown,
  linked: 0,
  askedUser: 0,
  /** The session was ended elsewhere; its token still says who it was. */
  ended: false,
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
vi.mock("@workspace/lib/partners/server", () => ({ getPartner: async () => world.partner }));
vi.mock("@workspace/lib/sales/server", () => ({
  getTeamMember: async () => world.member,
  linkAtSignIn: async () => void world.linked++,
}));
vi.mock("@/supabase/server", () => ({
  createClient: async () => ({
    auth: {
      getClaims: async () => ({ data: { claims: world.userId ? { sub: world.userId } : undefined }, error: null }),
      getUser: async () => {
        world.askedUser++;
        return world.userId && !world.ended ? { data: { user: { id: world.userId } }, error: null } : { data: { user: null }, error: { status: 403, code: "session_not_found" } };
      },
    },
  }),
}));

import { requireJoining, requireMember, requirePartner, requireTeamHome, requireTeamReader } from "./session.server";

const member = { id: "m", name: "Mona", role: "specialist", status: "active", code: "X", managerId: null, joinedOn: "2026-01-01", endedOn: null, employed: true };
const partner = { id: "a", status: "active", termsAccepted: true };
const outcome = (visit: () => Promise<unknown>) => visit().then(() => "shown", (error: Error) => error.message);

describe("the pages of an employee", () => {
  beforeEach(() => void Object.assign(world, { userId: "a", partner: null, member: null, linked: 0, askedUser: 0, ended: false }));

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

  it("a session that was ended elsewhere stops at once", async () => {
    Object.assign(world, { member, ended: true });
    for (const page of [requireMember, requireTeamHome]) expect(await outcome(page)).toBe("/login?notice=ended");
  });

  it("ask for a capability, never for a role", async () => {
    world.member = member;
    expect(await outcome(() => requireMember("leads.own"))).toBe("shown");
    expect(await outcome(() => requireMember("leads.team"))).toBe("/team");
  });

  it("a manager's pages are an unknown address for a specialist, and for everybody outside", async () => {
    const visit = () => outcome(() => requireTeamReader("team.performance"));
    world.member = member;
    expect(await visit()).toBe("not found");
    world.member = null;
    expect(await visit()).toBe("not found");
    world.member = { ...member, role: "manager", status: "paused" };
    expect(await visit()).toBe("/team");
    world.member = { ...member, role: "manager" };
    expect(await requireTeamReader("team.performance")).toEqual({ member: world.member, userId: "a" });
    Object.assign(world, { ended: true });
    expect(await visit()).toBe("/login?notice=ended");
  });

  it("paused or ended: only the page that says so", async () => {
    for (const status of ["paused", "ended"]) {
      world.member = { ...member, status };
      expect(await outcome(requireTeamHome)).toBe("shown");
      expect(await outcome(requireMember)).toBe("/team");
    }
  });

  // Somebody may have signed up with an invited email: no page may hand over the record, or say that it waits.
  it("a page never links a record: a session alone doesn't show whose it is", async () => {
    expect(await outcome(requirePartner)).toBe("/join");
    expect(await outcome(requireJoining)).toBe("shown");
    expect(await outcome(requireMember)).toBe("not found");
    expect(await outcome(requireTeamHome)).toBe("not found");
    expect(world.linked).toBe(0);
  });

  it("an employee's partner account that isn't finished: /join opens, and the team leads there", async () => {
    Object.assign(world, { member, partner: { ...partner, termsAccepted: false } });
    expect(await outcome(requireJoining)).toBe("shown");
    expect(await outcome(requirePartner)).toBe("/team");
    expect((await requireTeamHome()).partner).toMatchObject({ href: "/join" });
    world.partner = partner;
    expect(await outcome(requirePartner)).toBe("shown");
    expect((await requireTeamHome()).partner).toMatchObject({ href: "/overview" });
    world.partner = null;
    expect(await outcome(requireJoining)).toBe("/team");
    expect((await requireTeamHome()).partner).toBeNull();
  });

  it("a partner's own pages ask nothing about the team", async () => {
    world.partner = partner;
    expect(await requirePartner()).toEqual(partner);
    expect(world.askedUser).toBe(0);
  });
});
