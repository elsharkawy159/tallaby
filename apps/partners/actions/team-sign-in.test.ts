import { beforeEach, describe, expect, it, vi } from "vitest";

// Supabase Auth and the employees' records are made up.
const world = vi.hoisted(() => ({
  verify: null as null | { status: number; code: string; message: string },
  save: null as null | { code: string; message: string },
  linkFails: false,
  member: null as unknown,
  side: undefined as string | undefined,
  session: "a" as string | null,
  /** How Supabase says the session was made. */
  amr: [] as unknown,
  /** What the invitation answers: null opens it. */
  refusal: null as string | null,
  outFails: false,
  did: [] as string[],
}));
const user = () => ({ id: "a", email: "mona@example.test", email_confirmed_at: "2026-01-01" });
vi.mock("@/supabase/server", () => ({
  createClient: async () => ({
    auth: {
      signInWithPassword: async () => ({ data: { user: user() }, error: null }),
      exchangeCodeForSession: async () => ({ data: { user: user(), session: { access_token: "t" } }, error: null }),
      verifyOtp: async ({ token_hash, type }: { token_hash: string; type: string }) => {
        world.did.push(`verify ${type} ${token_hash}`);
        return { data: { user: world.verify ? null : user() }, error: world.verify };
      },
      getClaims: async () => ({ data: world.session && { claims: { sub: world.session, amr: world.amr } }, error: null }),
      getUser: async () => ({ data: { user: world.session ? user() : null }, error: null }),
      resetPasswordForEmail: async (_: string, { redirectTo }: { redirectTo: string }) => {
        world.did.push(`email ${redirectTo}`);
        return { error: null };
      },
      updateUser: async ({ password }: { password: string }) => {
        world.did.push(password === "a new password" ? "save" : "lock");
        return { error: password === "a new password" ? world.save : null };
      },
      signOut: async ({ scope }: { scope: string }) => {
        world.did.push(`out ${scope}`);
        return { error: world.outFails ? { status: 500, message: "down" } : null };
      },
    },
  }),
}));
vi.mock("@workspace/lib/sales/server", () => ({
  worksHereToday: async () => {
    if (world.linkFails) throw new Error("database down");
    return true;
  },
  getTeamMember: async () => {
    if (world.linkFails) throw new Error("database down");
    return world.member;
  },
  linkAtSignIn: async (id: string, token: string, how: string, endOtherSessions: () => Promise<void>) => {
    if (world.linkFails) throw new Error("database down");
    world.did.push(`open ${id} ${token} ${how}`);
    if (world.refusal) return world.refusal;
    await endOtherSessions();
    world.did.push("linked");
    return world.member;
  },
}));
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => ({ get: () => world.side && { value: world.side } }) }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("next-intl/server", () => ({ getLocale: async () => "ar" }));
vi.mock("@/i18n/navigation", () => ({ redirect: ({ href }: { href: string }) => void world.did.push(`go ${href}`) }));
// One person signs in many times here; auth.test.ts covers the limits.
vi.mock("@workspace/redis", () => ({ createSharedRateLimiter: () => ({ consume: async () => ({ ok: true }) }) }));
vi.mock("@workspace/db/log", () => ({ logServerError: vi.fn() }));

import { NextRequest } from "next/server";
import { logServerError } from "@workspace/db/log";
import { GET } from "@/app/api/auth/callback/route";
import { GET as home } from "@/app/api/auth/home/route";
import { findEmployee, worksHere } from "@/lib/auth/link-employee.server";
import { choosePassword, logIn, openInvitation, resetPassword, sendResetLink } from "./auth";

const TOKEN = "a".repeat(56);
const OURS = "b".repeat(43);
const LINK = `${TOKEN}.${OURS}`;
const opened = (how = "password") => [`open a ${OURS} ${how}`, "out others", "linked"];
const refused = (how = "password") => `open a ${OURS} ${how}`;
const PASSWORD = { email: "mona@example.test", password: "x" };

beforeEach(() => {
  Object.assign(world, { verify: null, save: null, linkFails: false, outFails: false, member: { id: "m", status: "active" }, side: undefined, session: "a", amr: [], refusal: null, did: [] });
});

const madeBy = (method: string, secondsAgo = 5) => [{ method, timestamp: Math.floor(Date.now() / 1000) - secondsAgo }];
const comeBack = async (next = "/payouts") => {
  const { pathname, search } = new URL((await GET(new NextRequest(`https://partners.test/api/auth/callback?${new URLSearchParams({ code: "x", next })}`))).headers.get("location")!);
  return pathname + search;
};

// A login can change its email to somebody else's, so signing in shows some mailbox, and not the one that was invited.
describe("without the token of the invitation nothing is ever opened", () => {
  beforeEach(() => void (world.member = null));

  it("a password, a new password from an old recovery session, or Google", async () => {
    await logIn(PASSWORD);
    expect(world.did).toEqual(["go /overview"]);
    world.did = [];
    for (const method of ["password", "recovery", "otp"]) {
      world.amr = madeBy(method);
      await resetPassword("a new password");
    }
    for (const method of ["oauth", "recovery", "email/signup", "email_change", "password"]) {
      world.amr = madeBy(method);
      expect(await comeBack()).toBe("/payouts");
      expect(await comeBack("/invitation")).toBe("/invitation");
    }
    for (const link of ["", TOKEN, `.${OURS}`]) expect(await choosePassword("a new password", link, true)).toMatchObject({ error: "link_used" });
    expect(world.did.filter((step) => /open|link/.test(step))).toEqual([]);
  });

  it("a made-up token is refused", async () => {
    world.refusal = "invitation";
    world.amr = madeBy("oauth");
    expect(await logIn({ ...PASSWORD, invitation: OURS })).toEqual({ error: "invitation_used" });
    expect(await openInvitation(OURS)).toEqual({ error: "invitation_used" });
    expect(world.did).toEqual([refused(), refused("google")]);
  });
});

describe("the token of the invitation, with a sign-in just now", () => {
  it("a password typed on its page opens it, and ends the other sessions first", async () => {
    await logIn({ ...PASSWORD, next: "/invitation", invitation: OURS });
    expect(world.did).toEqual([...opened(), "go /team"]);
  });

  it("Google opens it, only when the session was made with Google just now", async () => {
    world.amr = madeBy("oauth");
    await openInvitation(OURS);
    expect(world.did).toEqual([...opened("google"), "go /team"]);
    world.did = [];
    for (const amr of [undefined, null, "oauth", [], [null], [{}], ["oauth"], [{ method: "oauth" }], madeBy("oauth", 601), madeBy("password"), madeBy("recovery")]) {
      world.amr = amr;
      // When Supabase doesn't say how or when, the same form again would lead nowhere: they hear another way.
      const readable = Array.isArray(amr) && typeof (amr[0] as { timestamp?: number } | undefined)?.timestamp === "number";
      expect(await openInvitation(OURS)).toEqual({ error: readable ? null : "invitation_new_password" });
    }
    Object.assign(world, { amr: madeBy("oauth"), session: null });
    expect(await openInvitation(OURS)).toEqual({ error: null });
    expect(world.did).toEqual([]);
  });

  it("says what to do when it can't be opened", async () => {
    world.amr = madeBy("oauth");
    for (const [refusal, error] of [["invitation", "invitation_used"], ["password", "invitation_password"], ["new_password", "invitation_new_password"], ["contact", "invitation_contact"]]) {
      world.refusal = refusal!;
      expect(await openInvitation(OURS)).toEqual({ error });
    }
    expect(await logIn({ ...PASSWORD, invitation: OURS })).toEqual({ error: "invitation_contact" });
    expect(logServerError).toHaveBeenLastCalledWith("sales", expect.any(String), { userId: "a" });
  });

  it("trouble on our side doesn't blame the invitation, and nothing is linked while other sessions can't be ended", async () => {
    world.outFails = true;
    expect(await logIn({ ...PASSWORD, invitation: OURS })).toEqual({ error: "generic" });
    expect(world.did).not.toContain("linked");
    Object.assign(world, { outFails: false, linkFails: true });
    expect(await logIn({ ...PASSWORD, invitation: OURS })).toEqual({ error: "generic" });
  });
});

describe("a new password for somebody who came from an invitation", () => {
  it("asks them to open the invitation again; anybody else hears what they always did", async () => {
    await resetPassword("a new password", "/invitation");
    expect(world.did).toEqual(["save", "out global", "go /login?notice=password_saved_invited"]);
    for (const next of [undefined, null, "/payouts", "/team"]) {
      world.did = [];
      await resetPassword("a new password", next);
      expect(world.did.at(-1)).toBe("go /login?notice=password_saved");
    }
  });

  it("the way there goes with the link of the email, and nothing of the invitation does", async () => {
    for (const [next, page] of [["/invitation", "/reset-password?next=%2Finvitation"], ["/payouts", "/reset-password"], [undefined, "/reset-password"]] as const) {
      await sendResetLink("mona@example.test", next);
      const [, to] = world.did.at(-1)!.split(" ");
      expect(new URL(to!).searchParams.get("next")).toBe(page);
      expect(await comeBack(page)).toBe(page);
    }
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

it("a partner's pages open without the team's part when looking for the employee fails", async () => {
  expect([await findEmployee("a"), await worksHere("a")]).toEqual([world.member, true]);
  world.linkFails = true;
  expect([await findEmployee("a"), await worksHere("a")]).toEqual([null, false]);
  expect(logServerError).toHaveBeenCalledWith("sales", expect.any(String), { userId: "a" }, expect.any(Error));
});

describe("choosePassword, from an invitation", () => {
  it("opens the link and saves the password in one step, then links the record", async () => {
    await choosePassword("a new password", LINK, false);
    expect(world.did).toEqual([`verify invite ${TOKEN}`, "save", ...opened(), "go /team"]);
  });

  it("another way into the login refuses, and its sessions end all the same", async () => {
    world.refusal = "contact";
    expect(await choosePassword("a new password", LINK, false)).toEqual({ error: "invitation_contact", opened: true });
    expect(world.did.slice(-2)).toEqual([refused(), "out others"]);
  });

  it("an invitation that ended meanwhile says so on the page, and leads nowhere without a word", async () => {
    world.refusal = "invitation";
    expect(await choosePassword("a new password", LINK, false)).toEqual({ error: "invitation_used", opened: true });
    expect(world.did.slice(-2)).toEqual([refused(), "out others"]);
  });

  it("a short password doesn't use up the link", async () => {
    expect(await choosePassword("short", LINK, false)).toEqual({ error: "password_short", opened: false });
    expect(world.did).toEqual([]);
  });

  it("a used or damaged link says so, and an outage doesn't blame the link", async () => {
    for (const link of ["", "../x", TOKEN, `${"a".repeat(500)}.${OURS}`, 5 as unknown as string]) expect(await choosePassword("a new password", link, false)).toEqual({ error: "link_used", opened: false });
    expect(world.did).toEqual([]);
    world.verify = { status: 403, code: "otp_expired", message: "expired" };
    expect(await choosePassword("a new password", LINK, false)).toEqual({ error: "link_used", opened: false });
    world.verify = { status: 500, code: "unexpected_failure", message: "down" };
    expect(await choosePassword("a new password", LINK, false)).toEqual({ error: "unavailable", opened: false });
  });

  // The link is used up by then, so it isn't opened again. Whatever password somebody else set on this address first stops working.
  it("a refused password can be corrected without opening the link again, and links nothing until it is saved", async () => {
    world.save = { code: "weak_password", message: "weak" };
    expect(await choosePassword("a new password", LINK, false)).toEqual({ error: "weak_password", opened: true });
    expect(world.did).toEqual([`verify invite ${TOKEN}`, "save", "lock"]);
    Object.assign(world, { save: null, did: [] });
    await choosePassword("a new password", LINK, true);
    expect(world.did).toEqual(["save", ...opened(), "go /team"]);
  });

  it("saved, but the record couldn't be linked: trying again with the same password finishes it", async () => {
    world.linkFails = true;
    expect(await choosePassword("a new password", LINK, false)).toEqual({ error: "generic", opened: true });
    Object.assign(world, { linkFails: false, save: { code: "same_password", message: "same" }, did: [] });
    await choosePassword("a new password", LINK, true);
    expect(world.did.slice(-4)).toEqual([...opened(), "go /team"]);
  });
});
