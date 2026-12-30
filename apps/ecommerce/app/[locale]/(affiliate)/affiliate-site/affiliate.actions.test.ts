import { beforeEach, expect, it, vi } from "vitest";

let host = "affiliate.tallaby.com";
const later: (() => Promise<void>)[] = [];
const jar = { get: vi.fn(() => ({ value: "token" })), set: vi.fn(), delete: vi.fn() };
const server = vi.hoisted(() => ({
  AFFILIATE_SESSION_DAYS: 30,
  createAffiliateSignInCode: vi.fn(async () => ({ id: "code-id", code: "123456" }) as { id: string; code: string } | null),
  signInAffiliate: vi.fn(async () => ({ token: "secret-token" }) as { token: string } | "wrongCode" | "noCode"),
  endAffiliateSession: vi.fn(async () => {}),
  affiliateSessionEmail: vi.fn(),
}));
const send = vi.hoisted(() => vi.fn(async () => ({ success: true })));

vi.mock("next/headers", () => ({ headers: async () => new Headers({ host }), cookies: async () => jar }));
vi.mock("next/server", () => ({ after: (fn: () => Promise<void>) => later.push(fn) }));
vi.mock("next-intl/server", () => ({ getLocale: async () => "en" }));
vi.mock("@workspace/lib/store-affiliates/server", () => server);
vi.mock("@workspace/lib/orders", () => ({ sendAffiliateSignInCodeEmail: send }));

vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "tallaby.com");
vi.stubEnv("INTERNAL_API_SECRET", "test-secret");
const { sendSignInCode, signIn, signOut } = await import("./affiliate.actions");

beforeEach(() => {
  host = "affiliate.tallaby.com";
  later.length = 0;
  vi.clearAllMocks();
});

it("answers before it looks the email up, the same for a stranger", async () => {
  expect(await sendSignInCode(" Sara@Example.com ")).toEqual({ success: true });
  expect(server.createAffiliateSignInCode).not.toHaveBeenCalled();
  await later[0]!();
  expect(server.createAffiliateSignInCode).toHaveBeenCalledWith("sara@example.com", "test-secret");
  expect(send).toHaveBeenCalledWith({ codeId: "code-id", code: "123456", locale: "en" });

  server.createAffiliateSignInCode.mockResolvedValueOnce(null);
  expect(await sendSignInCode("stranger@example.com")).toEqual({ success: true });
  await later[1]!();
  expect(send).toHaveBeenCalledTimes(1);
});

it("keeps the session in a cookie the page can't read", async () => {
  expect(await signIn("sara@example.com", " 123456 ")).toEqual({ success: true });
  expect(jar.set).toHaveBeenCalledWith("tallaby_affiliate_session", "secret-token", expect.objectContaining({ httpOnly: true, sameSite: "lax", path: "/" }));
});

it("says the same for a wrong, old or impossible code", async () => {
  for (const answer of ["wrongCode", "noCode"] as const) {
    server.signInAffiliate.mockResolvedValueOnce(answer);
    expect(await signIn("sara@example.com", "000000")).toEqual({ success: false, error: "wrongCode" });
  }
  expect(await signIn("sara@example.com", "12")).toEqual({ success: false, error: "wrongCode" });
  expect(await signIn({ $ne: null }, "123456")).toEqual({ success: false, error: "wrongCode" });
  expect(jar.set).not.toHaveBeenCalled();
});

it("works only on affiliate.<root>, so a store page can't start it", async () => {
  host = "ward.mytallaby.com";
  expect(await sendSignInCode("sara@example.com")).toEqual({ success: false, error: "generic" });
  expect(await signIn("sara@example.com", "123456")).toEqual({ success: false, error: "generic" });
  expect(later).toHaveLength(0);
});

it("ends the session on the server too", async () => {
  await signOut();
  expect(jar.delete).toHaveBeenCalledWith("tallaby_affiliate_session");
  expect(server.endAffiliateSession).toHaveBeenCalledWith("token");
});
