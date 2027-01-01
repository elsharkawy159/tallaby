import { randomBytes, randomUUID } from "node:crypto";
import { inspect } from "node:util";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createPartners } from "../../../../packages/db/src/testing/auth-users";
import { salesFixtures } from "../../../../packages/lib/src/sales/testing";
import { cookies, fakeAuth, headers, inBrowser, newBrowser, type Browser } from "./fake-auth.testing";

/** The page behind the button of an invite email (ROADMAP.md F-202d). Skipped when TEST_DATABASE_URL is unset. */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
if (TEST_DATABASE_URL) process.env.DATABASE_URL = TEST_DATABASE_URL;
process.env.SIGNUP_INTENT_SECRET = "test-only-secret-of-the-intent-cookie";

const mocks = vi.hoisted(() => ({ auth: {} as unknown, admin: {} as unknown, off: new Set<string>(), capi: vi.fn() }));
vi.mock("next/headers", () => ({ headers: () => headers(), cookies: () => cookies() }));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@/supabase/server", () => ({ createClient: async () => ({ auth: mocks.auth }) }));
vi.mock("@workspace/db/supabase/service", () => ({ getServiceClient: () => ({ auth: { admin: mocks.admin } }) }));
vi.mock("@workspace/lib/orders", () => ({ sendStoreCreatedEmail: vi.fn() }));
vi.mock("../../../../packages/lib/src/stores/platform-switches.server", async (original) => ({ ...(await original<object>()), isSwitchOn: async (key: string) => !mocks.off.has(key) }));

const PASSWORD = "a-long-Passw0rd";
const PHONE = "01012345678";

describe.skipIf(!TEST_DATABASE_URL)("a merchant opens an invite (integration)", { timeout: 60_000 }, () => {
  let d: typeof import("@workspace/db");
  let { eq, inArray, sql } = {} as typeof d;
  let s: typeof import("@workspace/lib/sales/server");
  let page: typeof import("./open-invite.server");
  let action: typeof import("@/app/[locale]/invite/[token]/invite.server");
  const { makeLogin, makeEmployee, loadSignUp, makeMerchant, cleanUp } = salesFixtures(() => d);
  const { auth, admin, open, emailConfirmation, openConfirmation, made, refusal, isLive } = fakeAuth(() => d);
  mocks.auth = auth;
  mocks.admin = admin;
  const printed: unknown[][] = [];
  const answers: unknown[] = [];
  const tokens: string[] = [];
  const senders: string[] = [];
  const browsers: Browser[] = [];

  beforeAll(async () => {
    d = await import("@workspace/db");
    await loadSignUp();
    ({ eq, inArray, sql } = d);
    s = await import("@workspace/lib/sales/server");
    page = await import("./open-invite.server");
    action = await import("@/app/[locale]/invite/[token]/invite.server");
    for (const method of ["log", "info", "warn", "error", "debug"] as const) vi.spyOn(console, method).mockImplementation((...args) => void printed.push(args));
  }, 120_000);
  beforeEach(() => vi.clearAllMocks());
  afterEach(async () => {
    mocks.off.clear();
    // The day's limit of all partners is shared.
    if (senders.length) await d.db.delete(d.merchantInvites).where(inArray(d.merchantInvites.senderId, senders));
  });
  afterAll(async () => {
    vi.restoreAllMocks();
    if (made.length) {
      await d.db.delete(d.merchantAcquisitionEvents).where(inArray(d.merchantAcquisitionEvents.merchantAccountId, made));
      await d.db.delete(d.merchantAcquisitions).where(inArray(d.merchantAcquisitions.merchantAccountId, made));
      await d.db.execute(sql`DELETE FROM auth.users WHERE id IN (${sql.join(made.map((id) => sql`${id}::uuid`), sql`, `)})`);
    }
    await cleanUp();
    // The token is in no log line, no answer and no cookie; nor is the address or the password in a log.
    const log = inspect(printed, { depth: 10 });
    const kept = inspect([answers, browsers.map((browser) => [...browser.cookies])], { depth: 10 });
    for (const token of tokens) {
      expect(log).not.toContain(token);
      expect(kept).not.toContain(token);
    }
    expect(log).not.toContain(PASSWORD);
    expect(log).not.toContain("@");
  }, 120_000);

  const visitor = () => {
    const browser = newBrowser();
    browsers.push(browser);
    return browser;
  };
  async function noting<T>(answer: Promise<T>): Promise<T> {
    const value = await answer;
    answers.push(value);
    return value;
  }
  const look = (browser: Browser, token: string) => noting(inBrowser(browser, () => page.viewInvite(token)));
  const subdomain = () => `inv-${randomUUID().slice(0, 12)}`;
  const submit = (browser: Browser, token: string, input: Partial<{ password: string; subdomain: string; phone: string; email: string; contact: boolean }> = {}) =>
    noting(inBrowser(browser, () => action.openStore(token, { password: PASSWORD, subdomain: subdomain(), phone: PHONE, ...input })));

  async function employee() {
    const member = await makeEmployee({ name: "Mona Ali" });
    senders.push(member.id);
    return member;
  }
  async function partner(name = "Karim Adel") {
    const login = await makeLogin();
    await createPartners(login.id);
    const [row] = await d.db.update(d.partners).set({ name, termsAcceptedAt: new Date().toISOString() }).where(eq(d.partners.id, login.id)).returning();
    senders.push(login.id);
    return row!;
  }
  async function invite(sender: { kind: "partner" | "employee"; id: string }, email = `shop-${randomUUID()}@example.test`) {
    const input = { email, merchantName: "Hoda Ali", locale: "ar" as const };
    const created = await s.createInvite(sender, sender.kind === "partner" ? { channel: "email", ...input } : input);
    if (!created.ok) throw new Error(created.error);
    const { token } = (await s.makeInviteToken(created.inviteId))!;
    tokens.push(token);
    return { id: created.inviteId, token, email };
  }
  const invited = async (email?: string) => invite({ kind: "employee", id: (await employee()).id }, email);

  const logins = async (email: string) => [...(await d.db.execute<{ id: string; password: string | null; confirmed: boolean; meta: Record<string, unknown> }>(sql`
    SELECT id, encrypted_password AS password, email_confirmed_at IS NOT NULL AS confirmed, raw_user_meta_data AS meta FROM auth.users WHERE lower(email) = lower(${email})`))];
  const storesOf = (id: string) => d.db.select().from(d.stores).where(eq(d.stores.sellerId, id));
  const sellerOf = async (id: string) => (await d.db.select().from(d.sellers).where(eq(d.sellers.id, id)))[0];
  const acquisitionOf = async (id: string) => (await d.db.select().from(d.merchantAcquisitions).where(eq(d.merchantAcquisitions.merchantAccountId, id)))[0];
  const stateOf = async (id: string) => (await d.db.select({ state: d.merchantInvites.state }).from(d.merchantInvites).where(eq(d.merchantInvites.id, id)))[0]!.state;
  /** Somebody who shops on Tallaby: a confirmed login without a store. */
  async function shopper(password: string | null = "their-own-Passw0rd") {
    const login = await makeLogin({ email: `shop-${randomUUID()}@example.test` });
    await d.db.execute(sql`UPDATE auth.users SET encrypted_password = ${password} WHERE id = ${login.id}`);
    made.push(login.id);
    return login;
  }

  describe("a new merchant", () => {
    it("gets a login, a session here and a store, and counts for the employee who invited them", async () => {
      const member = await employee();
      const { id, token, email } = await invite({ kind: "employee", id: member.id });
      const browser = visitor();
      expect(await look(browser, token)).toEqual({ state: "open", from: { kind: "employee", name: "Mona Ali" }, email, mode: { kind: "new" } });
      const address = subdomain();
      expect(await submit(browser, token, { subdomain: address })).toEqual({ status: "done", subdomain: address, signup: "email" });
      const [login, ...more] = await logins(email);
      expect(more).toEqual([]);
      expect(login).toMatchObject({ password: PASSWORD, confirmed: true, meta: { is_seller: true, phone: PHONE } });
      expect(browser.session?.userId).toBe(login!.id);
      expect((await sellerOf(login!.id))!.signupOrigin).toMatchObject({ invite: id });
      expect(await storesOf(login!.id)).toHaveLength(1);
      expect(await acquisitionOf(login!.id)).toMatchObject({ source: "employee_invite", ownerKind: "employee", ownerMemberId: member.id });
      expect(await stateOf(id)).toBe("registered");
      expect(await look(browser, token)).toEqual({ state: "invalid" });
    });

    it("a mail program that opened the link first changed nothing", async () => {
      const { token, email } = await invited();
      for (let open = 0; open < 3; open++) expect((await look(visitor(), token)).state).toBe("open");
      expect(await logins(email)).toEqual([]);
      expect(admin.createUser).not.toHaveBeenCalled();
      expect(await submit(visitor(), token)).toMatchObject({ status: "done" });
    });

    it("the store address is taken half-way: the same link goes on, with no second login", async () => {
      const { token, email } = await invited();
      const address = subdomain();
      const other = await makeMerchant();
      const create = admin.createUser.getMockImplementation()!;
      admin.createUser.mockImplementationOnce(async (input) => {
        await d.db.update(d.stores).set({ subdomain: address }).where(eq(d.stores.sellerId, other));
        return create(input);
      });
      const browser = visitor();
      expect(await submit(browser, token, { subdomain: address })).toEqual({ status: "error", error: "subdomainTaken", mode: { kind: "signed_in" } });
      expect(await look(browser, token)).toMatchObject({ state: "open", mode: { kind: "signed_in" } });

      // They closed the browser and open the link on their phone.
      const phone = visitor();
      expect(await look(phone, token)).toMatchObject({ state: "open", mode: { kind: "sign_in", password: true, google: false } });
      expect(await submit(phone, token, { password: "another-Passw0rd" })).toMatchObject({ status: "error", error: "wrongPassword", mode: { kind: "sign_in" } });

      expect(await submit(browser, token, { password: "" })).toMatchObject({ status: "done" });
      const all = await logins(email);
      expect(all).toHaveLength(1);
      expect(all[0]!.password).toBe(PASSWORD);
      expect(await storesOf(all[0]!.id)).toHaveLength(1);
      expect(admin.updateUserById).not.toHaveBeenCalled();
    });

    it("two tabs submit at once: one login, one store, and both end well", async () => {
      const { token, email } = await invited();
      const browser = visitor();
      const two = await Promise.all([submit(browser, token), submit(browser, token)]);
      expect(two.map((answer) => answer.status)).toEqual(["done", "done"]);
      const [first, second] = two as { subdomain: string }[];
      expect(first!.subdomain).toBe(second!.subdomain);
      const all = await logins(email);
      expect(all).toHaveLength(1);
      expect(await storesOf(all[0]!.id)).toHaveLength(1);
    });

    it("an answer that was lost comes again in the same browser, and nowhere else", async () => {
      const { token } = await invited();
      const browser = visitor();
      const address = subdomain();
      await submit(browser, token, { subdomain: address });
      expect(await submit(browser, token)).toEqual({ status: "done", subdomain: address });
      expect(await submit(visitor(), token)).toEqual({ status: "error", error: "invalid" });
    });

    it("the email sent by the browser is ignored", async () => {
      const { token, email } = await invited();
      const typed = `evil-${randomUUID()}@example.test`;
      expect(await submit(visitor(), token, { email: typed })).toMatchObject({ status: "done" });
      expect(await logins(typed)).toEqual([]);
      expect(await logins(email)).toHaveLength(1);
    });

    it("nothing is made before the address, the phone and the password are good", async () => {
      const { token, email } = await invited();
      const browser = visitor();
      const taken = (await d.db.select({ subdomain: d.sellers.subdomain }).from(d.sellers).limit(1))[0]!.subdomain;
      expect(await submit(browser, token, { subdomain: "x" })).toMatchObject({ error: "invalidSubdomain" });
      expect(await submit(browser, token, { subdomain: taken })).toMatchObject({ error: "subdomainTaken", mode: { kind: "new" } });
      expect(await submit(browser, token, { phone: "123" })).toMatchObject({ error: "phoneInvalid" });
      expect(await submit(browser, token, { password: "short" })).toMatchObject({ error: "passwordRules" });
      expect(await submit(browser, token, { password: "م".repeat(40) })).toMatchObject({ error: "passwordRules" });
      expect(await inBrowser(browser, () => action.openStore(token, null as never))).toMatchObject({ error: "phoneInvalid" });
      admin.createUser.mockResolvedValueOnce({ data: { user: null }, error: refusal("weak_password", 422) } as never);
      expect(await submit(browser, token)).toMatchObject({ error: "weakPassword", mode: { kind: "new" } });
      expect(await logins(email)).toEqual([]);
    });
  });

  describe("a link that doesn't work", () => {
    it("a used, an old, a cancelled and a made-up link show the same, and so does the address of a store", async () => {
      const used = await invited();
      await submit(visitor(), used.token);
      const old = await invited();
      await d.db.update(d.merchantInvites).set({ expiresAt: sql`now() - interval '1 minute'` }).where(eq(d.merchantInvites.id, old.id));
      const member = await employee();
      const cancelled = await invite({ kind: "employee", id: member.id });
      await s.cancelInvite({ kind: "employee", id: member.id }, cancelled.id);
      const store = await invited();
      await makeMerchant({ email: store.email });
      const wrong = [used.token, old.token, cancelled.token, store.token, randomBytes(32).toString("base64url"), "x", "", `${used.token}x`];
      vi.clearAllMocks();
      for (const token of wrong) {
        expect(await look(visitor(), token)).toEqual({ state: "invalid" });
        expect(await submit(visitor(), token)).toEqual({ status: "error", error: "invalid" });
        expect(await noting(inBrowser(visitor(), () => action.sendPasswordLink(token)))).toEqual({ error: "invalid" });
        expect(await noting(inBrowser(visitor(), () => action.startWithGoogle(token, "ar")))).toEqual({ error: "invalid" });
        expect(await noting(inBrowser(visitor(), () => action.signOutAndContinue(token)))).toEqual({ error: "invalid" });
      }
      for (const call of [admin.createUser, admin.updateUserById, auth.signInWithPassword, auth.resetPasswordForEmail, auth.signOut]) expect(call).not.toHaveBeenCalled();
    });

    it("too many wrong ones from one place are told to wait; a real one still works there", async () => {
      const browser = visitor();
      for (let tries = 0; tries < 60; tries++) expect(await look(browser, "x")).toEqual({ state: "invalid" });
      expect(await look(browser, "x")).toEqual({ state: "busy" });
      expect(await submit(browser, "x")).toEqual({ status: "error", error: "busy" });
      expect(await look(browser, (await invited()).token)).toMatchObject({ state: "open" });
    });

    it("a made-up link never reaches Supabase, also from a browser that is signed in", async () => {
      const browser = visitor();
      browser.session = open((await makeLogin()).id);
      const madeUp = randomBytes(32).toString("base64url");
      expect(await submit(browser, madeUp)).toEqual({ status: "error", error: "invalid" });
      expect(await look(browser, madeUp)).toEqual({ state: "invalid" });
      expect(auth.getUser).not.toHaveBeenCalled();
    });

    it("the smaller buttons have a limit for a visitor too, which costs the store's own button nothing", async () => {
      const { token } = await invited();
      const browser = visitor();
      const press = (from: Browser) => [() => action.signOutAndContinue(token), () => action.sendPasswordLink(token)].map((button) => () => noting(inBrowser(from, button)));
      const [leave, email] = press(browser);
      for (let tries = 0; tries < 60; tries++) await leave!();
      vi.clearAllMocks();
      expect([await leave!(), await email!()]).toEqual([{ error: "busy" }, { error: "busy" }]);
      expect(auth.getUser).not.toHaveBeenCalled();
      expect(await press(visitor())[0]!()).toEqual({ error: null });
      expect(await submit(browser, token)).toMatchObject({ status: "done" });
    });

    it("ten tries for one link, from anywhere, then it waits and Supabase isn't asked", async () => {
      const login = await shopper();
      const { token } = await invited(login.email);
      for (let tries = 0; tries < 10; tries++) expect(await submit(visitor(), token, { password: `guess-Passw0rd-${tries}` })).toMatchObject({ error: "wrongPassword" });
      vi.clearAllMocks();
      expect(await submit(visitor(), token, { password: "their-own-Passw0rd" })).toEqual({ status: "error", error: "busy" });
      expect(auth.signInWithPassword).not.toHaveBeenCalled();
    });
  });

  describe("somebody else is signed in here", () => {
    it("an employee opens the merchant's link in their own browser: nothing is linked to them", async () => {
      const { token, email } = await invited();
      const colleague = await makeLogin();
      const browser = visitor();
      browser.session = open(colleague.id);
      expect(await look(browser, token)).toMatchObject({ state: "open", mode: { kind: "other", email: colleague.email } });
      expect(await submit(browser, token)).toEqual({ status: "error", error: "other", mode: { kind: "other", email: colleague.email } });
      expect(await noting(inBrowser(browser, () => action.startWithGoogle(token, "ar")))).toEqual({ error: "other" });
      expect(browser.session?.userId).toBe(colleague.id);
      expect(await sellerOf(colleague.id)).toBeUndefined();
      expect(await logins(email)).toEqual([]);

      const elsewhere = open(colleague.id);
      expect(await noting(inBrowser(browser, () => action.signOutAndContinue(token)))).toEqual({ error: null });
      expect(await look(browser, token)).toMatchObject({ state: "open", mode: { kind: "new" } });
      // Only this browser: their other devices stay signed in.
      expect(isLive(elsewhere)).toBe(true);
      expect(await submit(browser, token)).toMatchObject({ status: "done" });
      expect(await sellerOf(colleague.id)).toBeUndefined();
    });
  });

  describe("somebody already has the address", () => {
    it("a shopper signs in with their own password, which stays, and gets a store", async () => {
      const login = await shopper();
      const { token } = await invited(login.email);
      const browser = visitor();
      const elsewhere = open(login.id);
      expect(await look(browser, token)).toMatchObject({ state: "open", mode: { kind: "sign_in", password: true, google: false } });
      expect(await submit(browser, token)).toMatchObject({ status: "error", error: "wrongPassword", mode: { kind: "sign_in" } });
      expect(await sellerOf(login.id)).toBeUndefined();
      expect(await submit(browser, token, { password: "their-own-Passw0rd" })).toMatchObject({ status: "done" });
      expect((await logins(login.email))[0]!.password).toBe("their-own-Passw0rd");
      expect(admin.createUser).not.toHaveBeenCalled();
      expect(admin.updateUserById).not.toHaveBeenCalled();
      expect(isLive(elsewhere)).toBe(true);
      expect(await acquisitionOf(login.id)).toMatchObject({ source: "employee_invite" });
    });

    it("a shopper who is signed in already is asked no password", async () => {
      const login = await shopper(null);
      const { token } = await invited(login.email);
      const browser = visitor();
      expect(await look(browser, token)).toMatchObject({ mode: { kind: "sign_in", password: false } });
      browser.session = open(login.id);
      expect(await look(browser, token)).toMatchObject({ mode: { kind: "signed_in" } });
      expect(await submit(browser, token, { password: "" })).toMatchObject({ status: "done" });
    });

    it("Google and the link for a new password carry neither the token nor another address", async () => {
      const login = await shopper();
      const { token } = await invited(login.email);
      const browser = visitor();
      browser.cookies.set("tallaby_signup_intent", "an older sign-up");
      const google = await noting(inBrowser(browser, () => action.startWithGoogle(token, "en")));
      expect(google).toMatchObject({ error: null, url: expect.stringContaining("https://auth.test/authorize") });
      expect(auth.signInWithOAuth.mock.calls[0]![0].options.redirectTo).toBe("https://www.tallaby.com/api/auth/signup-callback?from=google");
      expect(JSON.parse(browser.cookies.get("tallaby_signup_hint")!)).toEqual({ invite: "en" });
      expect(browser.cookies.has("tallaby_signup_intent")).toBe(false);

      expect(await noting(inBrowser(browser, () => action.sendPasswordLink(token)))).toEqual({ error: null });
      expect(auth.resetPasswordForEmail.mock.calls[0]![0]).toBe(login.email);
      expect(auth.resetPasswordForEmail.mock.calls[0]![1].redirectTo).toMatch(/\/api\/auth\/callback\?next=%2Freset-password$/);
      expect(JSON.stringify([auth.resetPasswordForEmail.mock.calls, auth.signInWithOAuth.mock.calls])).not.toContain(token);
      for (let tries = 0; tries < 2; tries++) await inBrowser(visitor(), () => action.sendPasswordLink(token));
      expect(await noting(inBrowser(visitor(), () => action.sendPasswordLink(token)))).toEqual({ error: "busy" });
    });

    it("no link for a new password when nobody has a confirmed login", async () => {
      const { token } = await invited();
      expect(await noting(inBrowser(visitor(), () => action.sendPasswordLink(token)))).toEqual({ error: null });
      expect(auth.resetPasswordForEmail).not.toHaveBeenCalled();
    });

    it("one that was never confirmed is taken over, and nothing of who made it stays", async () => {
      const stranger = await partner("Somebody Else");
      const login = await makeLogin({ confirmed: false, email: `shop-${randomUUID()}@example.test` });
      made.push(login.id);
      const left = { full_name: "Stranger", phone: "01099999999", signup_ref: stranger.referralCode, signup_origin: { emp: "E123406" }, signup_subdomain: "strangers", store_build_intake: { id: "x" }, anything: 1 };
      await d.db.execute(sql`UPDATE auth.users SET encrypted_password = 'the-strangers-one', raw_user_meta_data = ${JSON.stringify(left)}::jsonb WHERE id = ${login.id}`);
      const theirs = visitor();
      theirs.session = open(login.id);
      const { id, token } = await invited(login.email);
      // A session of a login that nobody confirmed proves nothing, here either.
      expect(await look(theirs, token)).toMatchObject({ mode: { kind: "new" } });
      const browser = visitor();
      expect(await submit(browser, token)).toMatchObject({ status: "done" });

      const [now] = await logins(login.email);
      expect(now).toMatchObject({ id: login.id, password: PASSWORD, confirmed: true });
      expect(now!.meta).toEqual({ is_seller: true, phone: PHONE });
      const [row] = await d.db.select().from(d.users).where(eq(d.users.id, login.id));
      expect([row!.phone, row!.fullName]).toEqual([PHONE, null]);
      expect(isLive(theirs.session!)).toBe(false);
      expect(isLive(browser.session!)).toBe(true);
      const seller = await sellerOf(login.id);
      expect(seller).toMatchObject({ referredBySellerId: null, supportPhone: PHONE });
      expect(seller!.signupOrigin).toMatchObject({ invite: id });
      expect(seller!.signupOrigin).not.toHaveProperty("emp");
      expect(admin.createUser).not.toHaveBeenCalled();
    });

    it("the stranger's confirmation email, opened after that, gives them nothing", async () => {
      const login = await makeLogin({ confirmed: false, email: `shop-${randomUUID()}@example.test` });
      made.push(login.id);
      const link = emailConfirmation(login.id);
      const { token } = await invited(login.email);
      expect(await submit(visitor(), token)).toMatchObject({ status: "done" });
      const theirs = visitor();
      expect(await inBrowser(theirs, () => openConfirmation(link))).toMatchObject({ code: "otp_expired" });
      expect(theirs.session).toBeNull();
      expect((await logins(login.email))[0]!.password).toBe(PASSWORD);
    });

    it("confirmed after the page was shown, or while the button waits its turn: nothing is changed", async () => {
      for (const waits of [false, true]) {
        const login = await makeLogin({ confirmed: false, email: `shop-${randomUUID()}@example.test` });
        await d.db.execute(sql`UPDATE auth.users SET encrypted_password = 'their-own-Passw0rd', raw_user_meta_data = '{"full_name":"Hoda"}' WHERE id = ${login.id}`);
        const link = emailConfirmation(login.id);
        const { token } = await invited(login.email);
        const browser = visitor();
        expect(await look(browser, token)).toMatchObject({ mode: { kind: "new" } });
        const confirm = () => inBrowser(visitor(), () => openConfirmation(link));
        let answer: Promise<unknown>;
        if (waits) {
          await s.withInvitedLogin(login.email, async () => {
            answer = submit(browser, token);
            await new Promise((resolve) => setTimeout(resolve, 1_000));
            await confirm();
          });
        } else {
          await confirm();
          answer = submit(browser, token);
        }
        expect(await answer!).toEqual({ status: "error", error: "wrongPassword", mode: { kind: "sign_in", password: true, google: false } });
        expect((await logins(login.email))[0]).toMatchObject({ password: "their-own-Passw0rd", meta: { full_name: "Hoda" } });
        expect(admin.updateUserById).not.toHaveBeenCalled();
      }
    });

    it("no store until it is sure that the stranger's sessions ended", async () => {
      const login = await makeLogin({ confirmed: false, email: `shop-${randomUUID()}@example.test` });
      const { token } = await invited(login.email);
      auth.signOut.mockResolvedValueOnce({ error: refusal("unexpected_failure", 500) } as never);
      expect(await submit(visitor(), token)).toMatchObject({ status: "error", error: "failed" });
      expect(await sellerOf(login.id)).toBeUndefined();
    });

    it("one that an account elsewhere opens is left alone", async () => {
      const login = await makeLogin({ confirmed: false, email: `shop-${randomUUID()}@example.test` });
      await d.db.execute(sql`INSERT INTO auth.identities (provider_id, user_id, identity_data, provider) VALUES (${randomUUID()}, ${login.id}, '{}', 'google')`);
      const { token } = await invited(login.email);
      expect(await look(visitor(), token)).toMatchObject({ state: "open", mode: { kind: "contact" } });
      expect(await submit(visitor(), token)).toEqual({ status: "error", error: "contact", mode: { kind: "contact" } });
      expect(admin.updateUserById).not.toHaveBeenCalled();
      expect((await logins(login.email))[0]).toMatchObject({ confirmed: false });
    });
  });

  describe("who invites", () => {
    it("a partner; one without a usable name is only a partner", async () => {
      const named = await partner();
      const first = await invite({ kind: "partner", id: named.id });
      expect(await look(visitor(), first.token)).toMatchObject({ from: { kind: "partner", name: "Karim Adel" } });
      const nameless = await partner("Tallaby Support");
      const second = await invite({ kind: "partner", id: nameless.id });
      expect(await look(visitor(), second.token)).toMatchObject({ from: { kind: "partner", name: null } });

      const unusable = await partner("010 1234 5678");
      const third = await invite({ kind: "partner", id: unusable.id });
      expect(await look(visitor(), third.token)).toMatchObject({ from: { kind: "partner", name: null } });

      await submit(visitor(), first.token);
      const [login] = await logins(first.email);
      expect(await sellerOf(login!.id)).toMatchObject({ referredBySellerId: named.id });
      expect(await acquisitionOf(login!.id)).toMatchObject({ source: "partner_invite", ownerKind: "partner" });
    });

    it("the partner who sent it sees the phone only with the box ticked; an employee's invite takes no yes", async () => {
      const inviter = await partner();
      const [yes, no] = [await invite({ kind: "partner", id: inviter.id }), await invite({ kind: "partner", id: inviter.id })];
      const byEmployee = await invited();
      expect(await submit(visitor(), yes.token, { contact: true })).toMatchObject({ status: "done" });
      expect(await submit(visitor(), no.token, { contact: "yes" as never })).toMatchObject({ status: "done" });
      expect(await submit(visitor(), byEmployee.token, { contact: true })).toMatchObject({ status: "done" });
      const seen = async (email: string) => (await sellerOf((await logins(email))[0]!.id))!;
      expect(await seen(yes.email)).toMatchObject({ referredBySellerId: inviter.id, partnerContactConsentAt: expect.any(String) });
      expect(await seen(no.email)).toMatchObject({ referredBySellerId: inviter.id, partnerContactConsentAt: null });
      expect(await seen(byEmployee.email)).toMatchObject({ referredBySellerId: null, partnerContactConsentAt: null });
    });

    it("a partner's cookie in this browser still wins over an employee's invite", async () => {
      const karim = await partner();
      const { token, email } = await invited();
      const browser = visitor();
      browser.cookies.set("tallaby_ref", karim.referralCode);
      expect(await submit(browser, token)).toMatchObject({ status: "done" });
      const [login] = await logins(email);
      expect(await sellerOf(login!.id)).toMatchObject({ referredBySellerId: karim.id });
      expect(await acquisitionOf(login!.id)).toMatchObject({ source: "partner_link", ownerKind: "partner" });
    });

    it("another employee's cookie never does, nor an invite that the login remembers", async () => {
      const member = await employee();
      const colleague = await employee();
      const login = await shopper();
      await d.db.execute(sql`UPDATE auth.users SET raw_user_meta_data = ${JSON.stringify({ signup_origin: { invite: randomUUID() } })}::jsonb WHERE id = ${login.id}`);
      const { id, token } = await invite({ kind: "employee", id: member.id }, login.email);
      const browser = visitor();
      browser.cookies.set("tallaby_emp", colleague.referralCode);
      expect(await submit(browser, token, { password: "their-own-Passw0rd" })).toMatchObject({ status: "done" });
      expect((await sellerOf(login.id))!.signupOrigin).toMatchObject({ invite: id });
      expect(await acquisitionOf(login.id)).toMatchObject({ source: "employee_invite", ownerMemberId: member.id });
    });

    it("the link works after inviting was closed for everybody", async () => {
      const { token } = await invited();
      mocks.off.add("sales_team_open").add("partners_open");
      expect(await look(visitor(), token)).toMatchObject({ state: "open" });
      expect(await submit(visitor(), token)).toMatchObject({ status: "done" });
    });
  });

  describe("when Supabase doesn't answer", () => {
    const down = () => ({ data: { user: null }, error: { ...refusal("unexpected_failure", 500), name: "AuthRetryableFetchError" } }) as never;

    it("it isn't taken for signed out, and nothing is made", async () => {
      const { token, email } = await invited();
      auth.getUser.mockResolvedValueOnce(down()).mockResolvedValueOnce(down());
      expect(await look(visitor(), token)).toEqual({ state: "failed" });
      expect(await submit(visitor(), token)).toMatchObject({ status: "error", error: "failed" });
      admin.createUser.mockResolvedValueOnce(down());
      expect(await submit(visitor(), token)).toMatchObject({ status: "error", error: "failed" });
      expect(await logins(email)).toEqual([]);
      expect(await submit(visitor(), token)).toMatchObject({ status: "done" });
    });
  });
});
