import { beforeEach, describe, expect, it, vi } from "vitest";

/** A partner's code at sign-up, and the merchant's yes to be contacted (F-202d). */
const mocks = vi.hoisted(() => ({
  jar: {} as Record<string, string>,
  signUp: vi.fn(),
  updateUser: vi.fn(),
  ensure: vi.fn(),
  setIntent: vi.fn(),
  setHint: vi.fn(),
}));
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => ({ get: (name: string) => (name in mocks.jar ? { value: mocks.jar[name] } : undefined) }) }));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@workspace/redis", () => ({ createSharedRateLimiter: () => ({ consume: async () => ({ ok: true }) }) }));
vi.mock("@workspace/lib/integrations/server", () => ({ sendSignupCapiEvent: vi.fn() }));
vi.mock("@workspace/lib/orders", () => ({ sendStoreCreatedEmail: vi.fn() }));
vi.mock("@workspace/lib/sellers/server", () => ({ ensureSellerAccount: mocks.ensure }));
vi.mock("@workspace/lib/stores/server", () => ({ checkStoreSubdomain: async (_seller: string, subdomain: string) => ({ status: "available", subdomain }) }));
vi.mock("@workspace/lib/store-builds/server", () => ({ claimStoreBuildIntake: vi.fn(), isStoreBuildIntakeOpen: async () => true }));
vi.mock("@/supabase/server", () => ({ createClient: async () => ({ auth: { signUp: mocks.signUp, updateUser: mocks.updateUser } }) }));
vi.mock("./signup-intent.server", () => ({ clearSignupIntentCookie: vi.fn(), setSignupHintCookie: mocks.setHint, setSignupIntentCookie: mocks.setIntent }));

const { completeSignup } = await import("./signup-complete.server");
const { signUpWithEmail, startGoogleSignup } = await import("./signup.server");
const choice = { subdomain: "noor-store", phone: "01012345678" };
const account = { ...choice, email: "a@example.test", password: "a-long-Passw0rd" };
const complete = (user_metadata: Record<string, unknown>, intent: object = {}, ...rest: unknown[]) =>
  completeSignup({ id: "u", email: "a@example.test", app_metadata: {}, user_metadata }, { ...choice, ...intent }, ...(rest as []));
const saved = () => mocks.signUp.mock.calls[0]![0].options.data;
const used = () => mocks.ensure.mock.calls.at(-1)![0];

beforeEach(() => {
  mocks.jar = {};
  mocks.signUp.mockReset().mockResolvedValue({ data: { user: { id: "u", identities: [{}] }, session: null }, error: null });
  mocks.updateUser.mockReset().mockResolvedValue({ error: null });
  mocks.ensure.mockReset().mockResolvedValue({ success: true, data: { created: true, sellerId: "u", storeId: null, subdomain: "noor-store" } });
  mocks.setIntent.mockReset();
  mocks.setHint.mockReset();
});

describe("a partner's code at sign-up", () => {
  it("a typed code beats a saved link, also when the email is confirmed in another browser", async () => {
    mocks.jar = { tallaby_ref: "AAAAAAA.instagram" };
    await signUpWithEmail({ ...account, partnerCode: " bbbbbbb ", contactCode: "BBBBBBB" });
    expect(saved()).toMatchObject({ signup_ref: "AAAAAAA.instagram", signup_code: "BBBBBBB", signup_contact: "BBBBBBB" });
    // Another browser: neither cookie, only the account.
    mocks.jar = {};
    await complete(saved());
    expect(used()).toMatchObject({ typedCodes: ["BBBBBBB"], referralCode: "AAAAAAA", referralSource: "instagram", contact: { code: "BBBBBBB" } });
    // They aren't carried in every session after that.
    expect(mocks.updateUser.mock.calls[0]![0].data).toMatchObject({ signup_code: null, signup_contact: null });
  });

  it("an emptied field means no partner", async () => {
    mocks.jar = { tallaby_ref: "AAAAAAA" };
    await signUpWithEmail({ ...account, partnerCode: "" });
    await complete(saved());
    expect(used()).toMatchObject({ typedCodes: [""] });
  });

  it("an employee's code survives an email confirmed in another browser", async () => {
    await signUpWithEmail({ ...account, partnerCode: "e012345" });
    await complete(saved());
    expect(used()).toMatchObject({ typedCodes: ["E012345"], origin: {} });
  });

  it("changes nothing when nobody touched the field", async () => {
    await signUpWithEmail(account);
    expect(Object.keys(saved()).sort()).toEqual(["phone", "signup_subdomain"]);
    mocks.jar = { tallaby_ref: "AAAAAAA" };
    await complete({});
    expect(used()).toMatchObject({ typedCodes: [], referralCode: "AAAAAAA" });
    expect(used()).not.toHaveProperty("contact");
    expect(Object.keys(mocks.updateUser.mock.calls[0]![0].data).sort()).toEqual(["is_seller", "phone"]);
  });

  it("nothing a browser sends in it stops a sign-up", async () => {
    for (const partnerCode of ["ZZZZZZZ", "x".repeat(5000), "a\0b", "\ud800", 5, null, {}, []]) {
      expect(await signUpWithEmail({ ...account, partnerCode, contactCode: partnerCode } as never)).toEqual({ status: "confirm_email" });
      expect(await startGoogleSignup({ ...choice, partnerCode, contactCode: partnerCode } as never)).toEqual({ status: "ok" });
      expect(JSON.stringify([mocks.signUp.mock.calls, mocks.setIntent.mock.calls])).not.toMatch(/\\u|x{41}/i);
    }
  });

  it("goes to Google and back in the signed cookie, or waits for the dashboard's form", async () => {
    await startGoogleSignup({ ...choice, partnerCode: "bbbbbbb", contactCode: "BBBBBBB" });
    expect(mocks.setIntent.mock.calls[0]![0]).toMatchObject({ partnerCode: "BBBBBBB", contactCode: "BBBBBBB" });
    await complete({}, mocks.setIntent.mock.calls[0]![0]);
    expect(used()).toMatchObject({ typedCodes: ["BBBBBBB"], contact: { code: "BBBBBBB" } });
    // Without a phone there is no store yet.
    await startGoogleSignup({ subdomain: "noor-store", phone: "", partnerCode: "BBBBBBB" });
    expect(mocks.setHint.mock.calls.at(-1)![0]).toMatchObject({ subdomain: "noor-store", partnerCode: "BBBBBBB" });
  });

  it("a store that couldn't be made keeps the code for the next try", async () => {
    mocks.ensure.mockResolvedValue({ success: false, error: "taken" });
    await complete({}, { partnerCode: "BBBBBBB", contactCode: "BBBBBBB" });
    expect(mocks.updateUser.mock.calls[0]![0]).toEqual({ data: { signup_code: "BBBBBBB", signup_contact: "BBBBBBB" } });
    mocks.updateUser.mockRejectedValue(new Error("down"));
    expect(await complete({}, { partnerCode: "BBBBBBB" })).toMatchObject({ success: false, error: "taken" });
  });

  it("the yes of an invite's page is for who sent the invite", async () => {
    await complete({}, {}, "invite-id", true);
    expect(used()).toMatchObject({ origin: { invite: "invite-id" }, contact: { inviteId: "invite-id" } });
    await complete({ signup_contact: "BBBBBBB" }, {}, "invite-id", false);
    expect(used()).not.toHaveProperty("contact");
  });
});
