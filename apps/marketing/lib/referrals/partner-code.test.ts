import { beforeEach, describe, expect, it, vi } from "vitest";

/** What the code field of a sign-up asks (F-202d). */
const mocks = vi.hoisted(() => ({ exists: vi.fn(), ok: true, callers: [] as string[] }));
vi.mock("@workspace/lib/referrals/server", () => ({ isLinkCode: mocks.exists }));
vi.mock("@workspace/redis", () => ({ createSharedRateLimiter: () => ({ consume: async (caller: string) => (mocks.callers.push(caller), { ok: mocks.ok }) }) }));

const { NextRequest } = await import("next/server");
const { GET } = await import("@/app/api/partner-code/route");
const ask = async (query = "", cookie = "") => {
  const response = await GET(new NextRequest(`http://localhost/api/partner-code${query}`, { headers: { cookie } }));
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  return response.json();
};

beforeEach(() => {
  mocks.ok = true;
  mocks.exists.mockReset().mockImplementation(async (code: string) => ["AAAAAAA", "E012345"].includes(code.toUpperCase()));
});

describe("the partner code question", () => {
  it("says only whether a code exists", async () => {
    expect(await ask("?code=aaaaaaa")).toEqual({ check: "known" });
    expect(await ask("?code=e012345"), "an employee's too, and nothing else about it").toEqual({ check: "known" });
    expect(await ask("?code=ZZZZZZZ")).toEqual({ check: "unknown" });
    expect(await ask("?code=")).toEqual({ check: "unknown" });
  });
  it("gives the saved link's code only while it works, without its source", async () => {
    expect(await ask("", "tallaby_ref=AAAAAAA.instagram")).toEqual({ saved: "AAAAAAA" });
    expect(await ask("", "tallaby_ref=ZZZZZZZ")).toEqual({ saved: null });
    expect(await ask()).toEqual({ saved: null });
    expect(mocks.exists).toHaveBeenCalledTimes(2);
  });
  it("counts one IPv6 connection, a /56, as one caller", async () => {
    mocks.callers = [];
    for (const ip of ["2001:db8:1:1200::1", "2001:db8:1:12ff:9::", "2001:db8:1:1300::1", "3.3.3.3"]) await GET(new NextRequest("http://localhost/api/partner-code?code=AAAAAAA", { headers: { "x-real-ip": ip } }));
    const [first, same, next, v4] = mocks.callers;
    expect(same).toBe(first);
    expect(next).not.toBe(first);
    expect(v4).toBe("3.3.3.3");
  });
  it("over the limit, or without the database, nothing is said about the code", async () => {
    mocks.ok = false;
    expect(await ask("?code=AAAAAAA")).toEqual({ check: "unchecked" });
    expect(await ask("", "tallaby_ref=AAAAAAA")).toEqual({ saved: null });
    mocks.ok = true;
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.exists.mockRejectedValue(new Error("down"));
    expect(await ask("?code=AAAAAAA")).toEqual({ check: "unchecked" });
    expect(await ask("", "tallaby_ref=AAAAAAA")).toEqual({ saved: null });
  });
});
