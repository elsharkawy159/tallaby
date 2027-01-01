import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { salesFixtures } from "../testing";

/** Who holds an invited address, for the page of the invite (F-202d). Skipped when TEST_DATABASE_URL is unset. */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
vi.mock("../../stores/platform-switches.server", async (original) => ({ ...(await original<object>()), isSwitchOn: async () => true }));

describe.skipIf(!TEST_DATABASE_URL)("the login of an invited address (integration)", { timeout: 60_000 }, () => {
  let d: typeof import("@workspace/db");
  let l: typeof import("./login.server");
  let i: typeof import("./invites.server");
  const { makeLogin, makeEmployee, loadSignUp, makeMerchant, cleanUp } = salesFixtures(() => d);

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    d = await import("@workspace/db");
    await loadSignUp();
    l = await import("./login.server");
    i = await import("./invites.server");
  }, 120_000);
  afterAll(() => cleanUp(), 120_000);

  const change = (id: string, set: ReturnType<typeof sql>) => d.db.execute(sql`UPDATE auth.users SET ${set} WHERE id = ${id}`);
  const identity = (id: string, provider: string) =>
    d.db.execute(sql`INSERT INTO auth.identities (provider_id, user_id, identity_data, provider) VALUES (${randomUUID()}, ${id}, '{"email":"other@example.test"}', ${provider})`);

  it("nobody", async () => {
    expect(await l.readInvitedLogin(`nobody-${randomUUID()}@example.test`)).toBeNull();
  });

  it("a confirmed one, however the address is written, and how they sign in", async () => {
    const login = await makeLogin();
    expect(await l.readInvitedLogin(login.email.toUpperCase())).toEqual({ id: login.id, state: "confirmed", password: false, google: false, metadataKeys: [] });
    await change(login.id, sql`encrypted_password = 'x'`);
    await identity(login.id, "google");
    expect(await l.readInvitedLogin(login.email)).toMatchObject({ state: "confirmed", password: true, google: true });
    await change(login.id, sql`banned_until = now() + interval '1 day'`);
    expect(await l.readInvitedLogin(login.email)).toMatchObject({ state: "blocked" });
    await change(login.id, sql`banned_until = now() - interval '1 day'`);
    expect(await l.readInvitedLogin(login.email)).toMatchObject({ state: "confirmed" });
  });

  it("one never confirmed can be taken over, with the names of all it holds", async () => {
    const login = await makeLogin({ confirmed: false });
    await change(login.id, sql`raw_user_meta_data = '{"phone":"01012345678","signup_ref":"AB3CDEF"}'`);
    await identity(login.id, "email");
    const seen = await l.readInvitedLogin(login.email);
    expect(seen).toMatchObject({ id: login.id, state: "unconfirmed" });
    expect(seen!.metadataKeys.sort()).toEqual(["phone", "signup_ref"]);
  });

  it("not one that an account elsewhere opens, one that is changing its email, or one that is banned", async () => {
    const elsewhere = await makeLogin({ confirmed: false });
    await identity(elsewhere.id, "google");
    const changing = await makeLogin({ confirmed: false });
    await change(changing.id, sql`email_change = 'other@example.test', email_change_token_new = 'x'`);
    const banned = await makeLogin({ confirmed: false });
    await change(banned.id, sql`banned_until = now() + interval '1 day'`);
    for (const login of [elsewhere, changing, banned]) expect(await l.readInvitedLogin(login.email)).toMatchObject({ state: "blocked" });
  });

  it("one at a time for an address; another address doesn't wait", async () => {
    const email = `one-${randomUUID()}@example.test`;
    const order: string[] = [];
    let release!: () => void;
    let started!: () => void;
    const held = new Promise<void>((resolve) => void (release = resolve));
    const inside = new Promise<void>((resolve) => void (started = resolve));
    const first = l.withInvitedLogin(email, async () => {
      started();
      await held;
      order.push("first");
    });
    await inside;
    const second = l.withInvitedLogin(email.toUpperCase(), async () => void order.push("second"));
    await l.withInvitedLogin(`else-${email}`, async () => void order.push("else"));
    release();
    await Promise.all([first, second]);
    expect(order).toEqual(["else", "first", "second"]);
  });

  it("three at once in one process; one more is told to try again, and holds no connection", async () => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => void (release = resolve));
    const ran: string[] = [];
    const hold = (name: string) => l.withInvitedLogin(`${name}-${randomUUID()}@example.test`, async () => (ran.push(name), held));
    const three = ["a", "b", "c"].map(hold);
    await expect(hold("d")).rejects.toThrow("Too many");
    release();
    await Promise.all(three);
    expect(ran.sort()).toEqual(["a", "b", "c"]);
    // A place is free again, also after one that failed.
    for (let tries = 0; tries < 4; tries++) await expect(l.withInvitedLogin("x@example.test", async () => Promise.reject(new Error("no")))).rejects.toThrow("no");
    await hold("e");
    expect(ran).toContain("e");
  });

  it("knows a real link, also one that has ended", async () => {
    const member = await makeEmployee();
    const invite = await i.createInvite({ kind: "employee", id: member.id }, { email: `shop-${randomUUID()}@example.test`, locale: "ar" });
    if (!invite.ok) throw new Error(invite.error);
    const { token } = (await i.makeInviteToken(invite.inviteId)) as { token: string };
    await i.cancelInvite({ kind: "employee", id: member.id }, invite.inviteId);
    expect(await l.isInviteLink(token)).toBe(true);
    for (const wrong of ["", "x", "a".repeat(43), `${token}x`]) expect(await l.isInviteLink(wrong)).toBe(false);
  });

  it("the store somebody made from this very link, and nobody else's", async () => {
    const member = await makeEmployee();
    const merchantId = await makeMerchant();
    const other = await makeMerchant();
    const invite = await i.createInvite({ kind: "employee", id: member.id }, { email: `shop-${randomUUID()}@example.test`, locale: "ar" });
    if (!invite.ok) throw new Error(invite.error);
    const made = await i.makeInviteToken(invite.inviteId);
    const token = (made as { token: string }).token;
    expect(await l.storeFromInvite(token, merchantId)).toBeNull();
    await d.db.update(d.sellers).set({ signupOrigin: { invite: invite.inviteId } }).where(eq(d.sellers.id, merchantId));
    expect(await l.storeFromInvite(token, merchantId)).toEqual({ subdomain: `sm-${merchantId.slice(0, 13)}` });
    expect(await l.storeFromInvite(token, other)).toBeNull();
    expect(await l.storeFromInvite("x", merchantId)).toBeNull();
  });
});
