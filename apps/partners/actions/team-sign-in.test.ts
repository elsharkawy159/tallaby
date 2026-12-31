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
  /** How Supabase says the session was made. */
  amr: [] as unknown,
  /** The proofs that link this person's record. */
  proofs: [] as string[],
  did: [] as string[],
}));
const user = () => ({ id: "a", email: "mona@example.test", email_confirmed_at: world.confirmed ? "2026-01-01" : undefined });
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
  getTeamMember: async () => {
    if (world.linkFails) throw new Error("database down");
    return world.member;
  },
  linkAtSignIn: async (id: string, email: string, proof: string | { invitation: string }) => {
    if (world.linkFails) throw new Error("database down");
    const given = typeof proof === "string" ? proof : proof.invitation;
    world.did.push(`link ${id} ${email} ${given}`);
    return world.proofs.includes(given) ? world.member : null;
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
import { findEmployee } from "@/lib/auth/link-employee.server";
import { choosePassword, logIn, resetPassword } from "./auth";

const TOKEN = "a".repeat(56);
const OURS = "b".repeat(43);
const LINK = `${TOKEN}.${OURS}`;
const linked = (proof: string) => `link a mona@example.test ${proof}`;
const PASSWORD = { email: "mona@example.test", password: "x" };

beforeEach(() => {
  Object.assign(world, { verify: null, save: null, confirmed: true, linkFails: false, member: { id: "m", status: "active" }, side: undefined, session: "a", amr: [], proofs: ["new_password", "google", OURS], did: [] });
});

const madeBy = (method: string) => [{ method, timestamp: 1 }];
const comeBack = async (next = "/payouts") => new URL((await GET(new NextRequest(`https://partners.test/api/auth/callback?code=x&next=${next}`))).headers.get("location")!).pathname;

// Somebody signs up with an invited email and a password of their own; its owner clicks "confirm".
describe("a stranger with a confirmed account on somebody else's email", () => {
  beforeEach(() => void (world.member = null));

  it("gets nothing linked, whatever they do with their password", async () => {
    await logIn(PASSWORD);
    expect(world.did).toEqual(["go /overview"]);
    // Asks for a new password from a session their password made.
    Object.assign(world, { amr: madeBy("password"), did: [] });
    await resetPassword("a new password");
    expect(world.did.filter((step) => step.startsWith("link"))).toEqual([]);
    // Sends the forms of the invitation without its token, or with a made-up one.
    world.proofs = ["new_password", "google"];
    world.did = [];
    for (const link of ["", TOKEN, `.${OURS}`]) expect(await choosePassword("a new password", link, true)).toMatchObject({ error: "link_used" });
    expect(world.did).toEqual([]);
    expect(await logIn({ ...PASSWORD, invitation: OURS })).toEqual({ error: "invitation_used" });
    expect(await logIn({ ...PASSWORD, invitation: "" })).toEqual({ error: "invitation_used" });
  });

  it("nor does the click on the confirmation email", async () => {
    for (const method of ["email/signup", "otp", "magiclink", "email_change", "password"]) {
      world.amr = madeBy(method);
      expect(await comeBack()).toBe("/payouts");
    }
    for (const amr of [undefined, null, "oauth", [], [null], [{}]]) {
      world.amr = amr;
      expect(await comeBack()).toBe("/payouts");
    }
    expect(world.did).toEqual([]);
  });
});

describe("signing in links an employee's record", () => {
  it("with Google", async () => {
    for (const amr of [madeBy("oauth"), ["oauth"]]) {
      Object.assign(world, { amr, did: [] });
      expect(await comeBack("/invitation")).toBe("/team");
      expect(world.did).toEqual([linked("google")]);
    }
    // Their login has a password too, so Google alone isn't enough: the page asks for it.
    world.proofs = [];
    expect(await comeBack("/invitation")).toBe("/invitation");
  });

  it("with a new password from the reset email, before every device is signed out", async () => {
    world.amr = madeBy("recovery");
    await resetPassword("a new password");
    expect(world.did).toEqual(["save", linked("new_password"), "out global", "go /login?notice=password_saved"]);
    Object.assign(world, { save: { code: "weak_password", message: "weak" }, did: [] });
    await resetPassword("a new password");
    expect(world.did).toEqual(["save"]);
  });

  it("with a password and the token of the invitation", async () => {
    await logIn({ ...PASSWORD, next: "/invitation", invitation: OURS });
    expect(world.did).toEqual([linked(OURS), "go /team"]);
  });

  it("a used, old or replaced token, or somebody else's, says so and links nothing", async () => {
    world.proofs = [];
    expect(await logIn({ ...PASSWORD, invitation: OURS })).toEqual({ error: "invitation_used" });
    expect(world.did).toEqual([linked(OURS)]);
    // Trouble on our side doesn't blame the invitation.
    world.linkFails = true;
    expect(await logIn({ ...PASSWORD, invitation: OURS })).toEqual({ error: "generic" });
  });

  it("only with a confirmed email, and a failure never stops a sign-in", async () => {
    Object.assign(world, { confirmed: false, amr: madeBy("oauth") });
    expect(await comeBack()).toBe("/payouts");
    expect(world.did).toEqual([]);
    Object.assign(world, { confirmed: true, linkFails: true });
    expect(await comeBack()).toBe("/payouts");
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
  expect(await findEmployee("a")).toEqual(world.member);
  world.linkFails = true;
  expect(await findEmployee("a")).toBeNull();
  expect(logServerError).toHaveBeenCalledWith("sales", expect.any(String), { userId: "a" }, expect.any(Error));
});

describe("choosePassword, from an invitation", () => {
  it("opens the link and saves the password in one step, then links the record", async () => {
    await choosePassword("a new password", LINK, false);
    expect(world.did).toEqual([`verify invite ${TOKEN}`, "save", "out others", linked(OURS), "go /team"]);
  });

  it("somebody who isn't an employee any more goes where everybody goes", async () => {
    world.member = null;
    await choosePassword("a new password", LINK, false);
    expect(world.did.at(-1)).toBe("go /overview");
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
    expect(world.did).toEqual(["save", "out others", linked(OURS), "go /team"]);
  });

  it("saved, but the record couldn't be linked: trying again with the same password finishes it", async () => {
    world.linkFails = true;
    expect(await choosePassword("a new password", LINK, false)).toEqual({ error: "generic", opened: true });
    Object.assign(world, { linkFails: false, save: { code: "same_password", message: "same" }, did: [] });
    await choosePassword("a new password", LINK, true);
    expect(world.did.slice(-2)).toEqual([linked(OURS), "go /team"]);
  });
});
