import { beforeEach, describe, expect, it, vi } from "vitest";

/** Where a new merchant came from is kept through the confirmation email (F-202d). */
const mocks = vi.hoisted(() => ({ jar: {} as Record<string, string>, signUp: vi.fn(), updateUser: vi.fn(), ensure: vi.fn() }));
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => ({ get: (name: string) => (name in mocks.jar ? { value: mocks.jar[name] } : undefined) }) }));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@workspace/redis", () => ({ createSharedRateLimiter: () => ({ consume: async () => ({ ok: true }) }) }));
vi.mock("@workspace/lib/integrations/server", () => ({ sendSignupCapiEvent: vi.fn() }));
vi.mock("@workspace/lib/orders", () => ({ sendStoreCreatedEmail: vi.fn() }));
vi.mock("@workspace/lib/sellers/server", () => ({ ensureSellerAccount: mocks.ensure }));
vi.mock("@workspace/lib/stores/server", () => ({ checkStoreSubdomain: async (_seller: string, subdomain: string) => ({ status: "available", subdomain }) }));
vi.mock("next-intl/server", () => ({ getLocale: async () => "ar" }));
vi.mock("@/i18n/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/stores/industry-banners.server", () => ({ addIndustryBanners: vi.fn() }));
vi.mock("@workspace/db", () => ({ db: {}, and: vi.fn(), eq: vi.fn(), sql: vi.fn(), sellers: {}, stores: {} }));
vi.mock("@/supabase/server", () => ({ createClient: async () => ({ auth: { getUser: async () => ({ data: { user: null } }), signUp: mocks.signUp, updateUser: mocks.updateUser } }) }));
vi.mock("./signup-intent.server", () => ({ clearSignupIntentCookie: vi.fn(), cleanSubdomainPrefill: () => null, setSignupPrefillCookie: vi.fn() }));

const { completeSignup } = await import("./signup-complete.server");
const { signUpWithEmail } = await import("./signup.server");
const TOUCH = { at: "2026-12-30T09:00:00.000Z", path: "/pricing", utm: { source: "fb" }, ref: "facebook.com", ad: "meta" };
const LATER = { ...TOUCH, path: "/later" };
const intent = { subdomain: "noor-store", phone: "01012345678" };
const complete = (user_metadata: Record<string, unknown>) => completeSignup({ id: "u", email: "a@example.test", app_metadata: {}, user_metadata }, intent);

beforeEach(() => {
  mocks.jar = {};
  mocks.signUp.mockReset().mockResolvedValue({ data: { user: { id: "u", identities: [{}] }, session: null }, error: null });
  mocks.updateUser.mockReset().mockResolvedValue({ error: null });
  mocks.ensure.mockReset().mockResolvedValue({ success: true, data: { created: true, sellerId: "u", storeId: null, subdomain: "noor-store" } });
});

describe("where a new merchant came from", () => {
  it("goes into the account with an email sign-up, checked", async () => {
    mocks.jar = { tallaby_emp: "E123406", tallaby_ref: "AB3CDEF", tallaby_src: JSON.stringify({ ...TOUCH, extra: "x" }) };
    expect(await signUpWithEmail({ ...intent, email: "a@example.test", password: "a-long-Passw0rd" } as never)).toMatchObject({ status: "confirm_email" });
    expect(mocks.signUp.mock.calls[0]![0].options.data).toMatchObject({ signup_ref: "AB3CDEF", signup_origin: { emp: "E123406", src: TOUCH } });
    expect(JSON.stringify(mocks.signUp.mock.calls[0])).not.toContain("extra");
  });

  it("adds nothing when nothing is known", async () => {
    await signUpWithEmail({ ...intent, email: "a@example.test", password: "a-long-Passw0rd" } as never);
    expect(mocks.signUp.mock.calls[0]![0].options.data).toBeUndefined();
  });

  it("confirming the email in another browser keeps the origin", async () => {
    await complete({ signup_origin: { emp: "E123406", src: TOUCH } });
    expect(mocks.ensure.mock.calls[0]![0].origin).toEqual({ emp: "E123406", src: TOUCH });
    // It isn't carried in every session after that.
    expect(mocks.updateUser.mock.calls[0]![0].data).toMatchObject({ signup_origin: null });
  });

  it("the first one saved wins, and the cookies fill what it lacks", async () => {
    mocks.jar = { tallaby_emp: "E123406", tallaby_src: JSON.stringify(LATER) };
    await complete({ signup_origin: { src: TOUCH } });
    expect(mocks.ensure.mock.calls[0]![0].origin).toEqual({ emp: "E123406", src: TOUCH });
    await complete({});
    expect(mocks.ensure.mock.calls[1]![0].origin).toEqual({ emp: "E123406", src: LATER });
    expect(mocks.updateUser.mock.calls[1]![0].data).not.toHaveProperty("signup_origin");
  });
});
