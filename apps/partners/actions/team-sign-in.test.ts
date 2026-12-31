import { beforeEach, describe, expect, it, vi } from "vitest";

// Supabase Auth and the employees' records are made up.
const world = vi.hoisted(() => ({
  verify: null as null | { status: number; code: string; message: string },
  save: null as null | { code: string; message: string },
  confirmed: true,
  linkFails: false,
  member: null as unknown,
  side: undefined as string | undefined,
  session: "a" as string | null,
  did: [] as string[],
}));
const user = () => ({ id: "a", email: "mona@example.test", email_confirmed_at: world.confirmed ? "2026-01-01" : undefined });
vi.mock("@/supabase/server", () => ({
  createClient: async () => ({
    auth: {
      signInWithPassword: async () => ({ data: { user: user() }, error: null }),
      exchangeCodeForSession: async () => ({ data: { user: user() }, error: null }),
      verifyOtp: async ({ token_hash, type }: { token_hash: string; type: string }) => {
        world.did.push(`verify ${type} ${token_hash}`);
        return { data: { user: world.verify ? null : user() }, error: world.verify };
      },
      getClaims: async () => ({ data: world.session && { claims: { sub: world.session } }, error: null }),
      getUser: async () => ({ data: { user: user() }, error: null }),
      updateUser: async ({ password }: { password: string }) => {
        world.did.push(password === "a new password" ? "save" : "lock");
        return { error: password === "a new password" ? world.save : null };
      },
      signOut: async ({ scope }: { scope: string }) => {
        world.did.push(`out ${scope}`);
        return { error: null };
      },
    },
  }),
}));
vi.mock("@workspace/lib/sales/server", () => ({
  getTeamMember: async () => world.member,
  linkAtSignIn: async (id: string, email: string) => {
    if (world.linkFails) throw new Error("database down");
    world.did.push(`link ${id} ${email}`);
    return world.member;
  },
}));
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => ({ get: () => world.side && { value: world.side } }) }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("next-intl/server", () => ({ getLocale: async () => "ar" }));
vi.mock("@/i18n/navigation", () => ({ redirect: ({ href }: { href: string }) => void world.did.push(`go ${href}`) }));
vi.mock("@workspace/db/log", () => ({ logServerError: vi.fn() }));

import { NextRequest } from "next/server";
import { GET } from "@/app/api/auth/callback/route";
import { GET as home } from "@/app/api/auth/home/route";
import { choosePassword, logIn } from "./auth";

const TOKEN = "a".repeat(56);
const LINK = "link a mona@example.test";

beforeEach(() => {
  vi.stubEnv("REDIS_CACHE_URL", "");
  Object.assign(world, { verify: null, save: null, confirmed: true, linkFails: false, member: { id: "m", status: "active" }, side: undefined, session: "a", did: [] });
});

describe("signing in links an employee's record", () => {
  const comeBack = async () => (await GET(new NextRequest("https://partners.test/api/auth/callback?code=x&next=/payouts"))).headers.get("location");

  it("with a password, and from Google or an email", async () => {
    await logIn({ email: "mona@example.test", password: "x" });
    expect(world.did).toEqual([LINK, "go /overview"]);
    world.did = [];
    expect(await comeBack()).toMatch(/\/payouts$/);
    expect(world.did).toEqual([LINK]);
  });

  it("only with a confirmed email, and a failure never stops the sign-in", async () => {
    world.confirmed = false;
    await logIn({ email: "mona@example.test", password: "x" });
    expect(world.did).toEqual(["go /overview"]);
    Object.assign(world, { confirmed: true, linkFails: true, did: [] });
    await logIn({ email: "mona@example.test", password: "x" });
    expect(await comeBack()).toMatch(/\/payouts$/);
    expect(world.did).toEqual(["go /overview"]);
  });
});

// A redirect made while the overview streams stays in the browser's memory of that page, and
// sent people back to the team when they chose their partner account. So it is always a plain one.
describe("somebody who was last in the team", () => {
  const lead = async (query = "") => new URL((await home(new NextRequest(`https://partners.test/api/auth/home${query}`, { headers: world.side ? { cookie: `partners_side=${world.side}` } : {} }))).headers.get("location")!).pathname;

  it("lands there again when they sign in", async () => {
    world.side = "team";
    await logIn({ email: "mona@example.test", password: "x" });
    expect(world.did.at(-1)).toBe("go /team");
    world.member = null;
    await logIn({ email: "mona@example.test", password: "x" });
    expect(world.did.at(-1)).toBe("go /overview");
  });

  it("and when they open the site signed in, in their language", async () => {
    world.side = "team";
    expect(await lead()).toBe("/team");
    expect(await lead("?locale=en")).toBe("/en/team");
    world.member = null;
    expect(await lead()).toBe("/overview");
    Object.assign(world, { member: { id: "m", status: "active" }, session: null });
    expect(await lead()).toBe("/overview");
    Object.assign(world, { session: "a", side: undefined });
    expect(await lead()).toBe("/overview");
  });
});

describe("choosePassword, from an invitation", () => {
  it("opens the link and saves the password in one step, then links the record", async () => {
    await choosePassword("a new password", TOKEN);
    expect(world.did).toEqual([`verify invite ${TOKEN}`, "save", "out others", LINK, "go /team"]);
  });

  it("somebody who isn't an employee any more goes where everybody goes", async () => {
    world.member = null;
    await choosePassword("a new password", TOKEN);
    expect(world.did.at(-1)).toBe("go /overview");
  });

  it("a short password doesn't use up the link", async () => {
    expect(await choosePassword("short", TOKEN)).toEqual({ error: "password_short", opened: false });
    expect(world.did).toEqual([]);
  });

  it("a used or damaged link says so, and an outage doesn't blame the link", async () => {
    for (const token of ["", "../x", "a".repeat(500), 5 as unknown as string]) expect(await choosePassword("a new password", token)).toEqual({ error: "link_used", opened: false });
    expect(world.did).toEqual([]);
    world.verify = { status: 403, code: "otp_expired", message: "expired" };
    expect(await choosePassword("a new password", TOKEN)).toEqual({ error: "link_used", opened: false });
    world.verify = { status: 500, code: "unexpected_failure", message: "down" };
    expect(await choosePassword("a new password", TOKEN)).toEqual({ error: "unavailable", opened: false });
  });

  // The link is used up by then, so the page must not send it again. Whatever password somebody else set on this address first stops working.
  it("a refused password can be corrected without the link, and links nothing until it is saved", async () => {
    world.save = { code: "weak_password", message: "weak" };
    expect(await choosePassword("a new password", TOKEN)).toEqual({ error: "weak_password", opened: true });
    expect(world.did).toEqual([`verify invite ${TOKEN}`, "save", "lock"]);
    Object.assign(world, { save: null, did: [] });
    await choosePassword("a new password", null);
    expect(world.did).toEqual(["save", "out others", LINK, "go /team"]);
  });
});
