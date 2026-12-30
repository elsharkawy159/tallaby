import { beforeEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { AFFILIATE_COOKIE, decodeAffiliateCookie, encodeAffiliateCookie } from "@workspace/lib/store-affiliates";

let scope: { storeId: string } | null = { storeId: "store-1" };
let allowed = true;
const openAffiliateLink = vi.fn(async (_input: { storeId: string; code: string; count: boolean }) => ({ cookieDays: 14 }) as { cookieDays: number } | null);

vi.mock("@/lib/storefront.server", () => ({ getCartScope: async () => scope }));
vi.mock("@workspace/lib/store-affiliates/server", () => ({ openAffiliateLink }));
vi.mock("@workspace/redis", () => ({ createSharedRateLimiter: () => ({ consume: async () => ({ ok: allowed }) }) }));

const { POST } = await import("./route");

const visit = (body: unknown, headers: Record<string, string> = {}) =>
  POST(new NextRequest("https://ward.mytallaby.com/api/store-visit", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body), headers }));

beforeEach(() => {
  scope = { storeId: "store-1" };
  allowed = true;
  openAffiliateLink.mockClear();
});

it("remembers the affiliate on this store's host for their own days", async () => {
  const response = await visit({ code: "Sara-A1", storeId: "other" });
  expect(response.status).toBe(204);
  expect(openAffiliateLink).toHaveBeenCalledWith({ storeId: "store-1", code: "sara-a1", count: true });
  const cookie = response.cookies.get(AFFILIATE_COOKIE)!;
  expect(decodeAffiliateCookie(cookie.value)?.code).toBe("sara-a1");
  expect(cookie).toMatchObject({ httpOnly: true, sameSite: "lax", maxAge: 14 * 86_400, path: "/" });
  expect(cookie.domain).toBeUndefined();
});

it("counts the same link once a day, and a new affiliate's link wins", async () => {
  const cookie = `${AFFILIATE_COOKIE}=${encodeAffiliateCookie({ code: "sara-a1", at: Date.now() - 3_600_000 })}`;
  expect((await visit({ code: "sara-a1" }, { cookie })).cookies.get(AFFILIATE_COOKIE)).toBeUndefined();
  expect(openAffiliateLink).not.toHaveBeenCalled();
  expect(decodeAffiliateCookie((await visit({ code: "omar-b2" }, { cookie })).cookies.get(AFFILIATE_COOKIE)?.value)?.code).toBe("omar-b2");
});

it("stops counting over the limit, but the link still works", async () => {
  allowed = false;
  expect((await visit({ code: "sara-a1" })).cookies.get(AFFILIATE_COOKIE)).toBeDefined();
  expect(openAffiliateLink).toHaveBeenCalledWith(expect.objectContaining({ count: false }));
});

it("answers the same with no cookie for a wrong code, no store, a bad body, another site or an error", async () => {
  const quiet = async (response: Response & { cookies?: { get: (name: string) => unknown } }) => {
    expect(response.status).toBe(204);
    expect(response.cookies?.get(AFFILIATE_COOKIE)).toBeUndefined();
  };
  openAffiliateLink.mockResolvedValueOnce(null);
  await quiet(await visit({ code: "nobody-1" }));
  await quiet(await visit("not json"));
  await quiet(await visit({ code: "<script>" }));
  await quiet(await visit({ code: "sara-a1" }, { "sec-fetch-site": "cross-site" }));
  vi.spyOn(console, "error").mockImplementation(() => {});
  openAffiliateLink.mockRejectedValueOnce(new Error("no table"));
  await quiet(await visit({ code: "sara-a1" }));
  scope = null;
  await quiet(await visit({ code: "sara-a1" }));
});
