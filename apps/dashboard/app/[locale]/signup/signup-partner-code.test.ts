import { beforeEach, describe, expect, it, vi } from "vitest";

/** A partner's code in the store form, and the merchant's yes to be contacted (F-202d). */
const mocks = vi.hoisted(() => ({ exists: vi.fn(), jar: {} as Record<string, string>, user: null as unknown, signUp: vi.fn(), updateUser: vi.fn(), ensure: vi.fn(), ip: "", callers: [] as string[] }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-real-ip": mocks.ip }), cookies: async () => ({ get: (name: string) => (name in mocks.jar ? { value: mocks.jar[name] } : undefined) }) }));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@workspace/redis", () => ({ createSharedRateLimiter: () => ({ consume: async (caller: string) => (mocks.callers.push(caller), { ok: true }) }) }));
vi.mock("@workspace/lib/integrations/server", () => ({ sendSignupCapiEvent: vi.fn() }));
vi.mock("@workspace/lib/orders", () => ({ sendStoreCreatedEmail: vi.fn() }));
vi.mock("@workspace/lib/referrals/server", () => ({ isLinkCode: mocks.exists }));
vi.mock("@workspace/lib/sellers/server", () => ({ ensureSellerAccount: mocks.ensure }));
vi.mock("@workspace/lib/stores/server", () => ({ checkStoreSubdomain: async (_seller: string, subdomain: string) => ({ status: "available", subdomain }) }));
vi.mock("next-intl/server", () => ({ getLocale: async () => "ar" }));
vi.mock("@/i18n/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/stores/industry-banners.server", () => ({ addIndustryBanners: vi.fn() }));
vi.mock("@workspace/db", () => ({ db: { select: () => ({ from: () => ({ where: () => ({ limit: async () => [] }) }) }) }, and: vi.fn(), eq: vi.fn(), sql: vi.fn(), sellers: {}, stores: {} }));
vi.mock("@/supabase/server", () => ({ createClient: async () => ({ auth: { getUser: async () => ({ data: { user: mocks.user } }), signUp: mocks.signUp, updateUser: mocks.updateUser } }) }));
vi.mock("./signup-intent.server", () => ({ clearSignupIntentCookie: vi.fn(), cleanSubdomainPrefill: () => null, setSignupPrefillCookie: vi.fn() }));

vi.mock("./signup-industry.lib", () => ({ signupIndustry: () => ({ ok: true, category: { storeCategory: null, storeCategoryAr: null } }) }));

const { createStoreForCurrentUser, signUpWithEmail } = await import("./signup.server");
const { askPartnerCode, savedPartnerCode } = await import("./partner-code.server");
const form = { brandName: "Noor", subdomain: "noor-store", phone: "01012345678", defaultLocale: "ar" as const, industry: "fashion" };
const used = () => mocks.ensure.mock.calls.at(-1)![0];
const signedIn = (user_metadata: Record<string, unknown> = {}) => void (mocks.user = { id: "u", email: "a@example.test", app_metadata: {}, user_metadata });

beforeEach(() => {
  mocks.jar = {};
  signedIn();
  mocks.exists.mockReset().mockImplementation(async (code: string) => code !== "ZZZZZZZ");
  mocks.signUp.mockReset().mockResolvedValue({ data: { user: { id: "u", identities: [{}] }, session: null }, error: null });
  mocks.updateUser.mockReset().mockResolvedValue({ error: null });
  mocks.ensure.mockReset().mockResolvedValue({ success: true, data: { created: true, sellerId: "u", storeId: null, subdomain: "noor-store" } });
});

describe("a partner's code in the store form", () => {
  it("a typed code beats a saved link, and one typed on tallaby.com", async () => {
    mocks.jar = { tallaby_ref: "AAAAAAA.instagram" };
    signedIn({ signup_ref: "AAAAAAA", signup_code: "CCCCCCC", signup_contact: "CCCCCCC" });
    await createStoreForCurrentUser({ ...form, partnerCode: "bbbbbbb", contactCode: "BBBBBBB" });
    expect(used()).toMatchObject({ typedCodes: ["BBBBBBB", "CCCCCCC"], referralCode: "AAAAAAA", contact: { code: "BBBBBBB" } });
    expect(mocks.updateUser.mock.calls[0]![0].data).toMatchObject({ signup_code: null, signup_contact: null });
  });

  it("one typed on tallaby.com and confirmed in another browser counts, unless its box is off now", async () => {
    signedIn({ signup_code: "CCCCCCC", signup_contact: "CCCCCCC" });
    await createStoreForCurrentUser({ ...form, contactCode: "CCCCCCC" });
    expect(used()).toMatchObject({ typedCodes: ["CCCCCCC"], contact: { code: "CCCCCCC" } });
    await createStoreForCurrentUser({ ...form, contactCode: "" });
    expect(used()).toMatchObject({ typedCodes: ["CCCCCCC"] });
    expect(used()).not.toHaveProperty("contact");
  });

  it("an emptied field means no partner", async () => {
    mocks.jar = { tallaby_ref: "AAAAAAA" };
    await createStoreForCurrentUser({ ...form, partnerCode: "" });
    expect(used()).toMatchObject({ typedCodes: [""] });
  });

  it("shows the code that will count: typed before, else the link's", async () => {
    mocks.jar = { tallaby_ref: "AAAAAAA.instagram" };
    const shown = (signup_code?: string, signup_contact?: string) => savedPartnerCode({ user_metadata: { signup_code, signup_contact } });
    expect(await shown()).toEqual({ code: "AAAAAAA", contact: false });
    expect(await shown("BBBBBBB", "BBBBBBB")).toEqual({ code: "BBBBBBB", contact: true });
    expect(await shown("E012345")).toEqual({ code: "E012345", contact: false });
    expect(await shown("ZZZZZZZ"), "a wrong one leaves the link").toEqual({ code: "AAAAAAA", contact: false });
    expect(await shown("")).toBeNull();
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.exists.mockRejectedValue(new Error("down"));
    expect(await shown("BBBBBBB"), "nothing is said when we can't tell").toBeNull();
  });

  it("counts one IPv6 connection, a /56, as one caller", async () => {
    mocks.callers = [];
    for (mocks.ip of ["2001:db8:1:1200::1", "2001:db8:1:12ff:9::", "2001:db8:1:1300::1", "3.3.3.3"]) await askPartnerCode("AAAAAAA");
    const [first, same, next, v4] = mocks.callers;
    expect(same).toBe(first);
    expect(next).not.toBe(first);
    expect(v4).toBe("3.3.3.3");
  });

  it("changes nothing when nobody touched it, and nothing a browser sends in it stops a store", async () => {
    mocks.jar = { tallaby_ref: "AAAAAAA.instagram" };
    await createStoreForCurrentUser(form);
    expect(used()).toMatchObject({ typedCodes: [], referralCode: "AAAAAAA", referralSource: "instagram" });
    expect(Object.keys(mocks.updateUser.mock.calls[0]![0].data).sort()).toEqual(["is_seller", "phone"]);
    for (const partnerCode of ["ZZZZZZZ", "x".repeat(5000), 5, null, {}]) expect(await createStoreForCurrentUser({ ...form, partnerCode, contactCode: partnerCode } as never)).toBeUndefined();
  });

  it("an email sign-up keeps the whole link, with its source", async () => {
    mocks.jar = { tallaby_ref: "AAAAAAA.instagram" };
    await signUpWithEmail({ email: "a@example.test", password: "a-long-Passw0rd" });
    expect(mocks.signUp.mock.calls[0]![0].options.data).toEqual({ signup_ref: "AAAAAAA.instagram" });
  });
});
