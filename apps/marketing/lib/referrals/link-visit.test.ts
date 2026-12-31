import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

/** One visit of a partner's or an employee's link (F-202d). */
const mocks = vi.hoisted(() => ({ record: vi.fn(), ok: true, redis: null as null | { set: ReturnType<typeof vi.fn> }, work: [] as (() => Promise<void>)[] }));
vi.mock("next/server", async (original) => ({ ...(await original<typeof import("next/server")>()), after: (work: () => Promise<void>) => void mocks.work.push(work) }));
vi.mock("@workspace/lib/referrals/server", () => ({ recordLinkVisit: mocks.record }));
vi.mock("@workspace/redis", () => ({
  createSharedRateLimiter: () => ({ consume: async () => ({ ok: mocks.ok }) }),
  hashIdentity: (value: string) => `hash(${createHash("sha256").update(value).digest("hex")})`,
  redisKey: (...parts: string[]) => parts.join(":"),
  withRedis: (work: (redis: unknown) => unknown, fallback: () => unknown) => (mocks.redis ? work(mocks.redis) : fallback()),
}));

const { POST } = await import("@/app/api/link-visit/route");
const send = async (body: string, headers: Record<string, string> = {}) => {
  const response = await POST(new Request("http://localhost/api/link-visit", { method: "POST", body, headers: { "x-real-ip": "1.1.1.1", ...headers } }) as never);
  for (const work of mocks.work.splice(0)) await work();
  return { status: response.status, body: await response.text(), cache: response.headers.get("cache-control"), cookie: response.headers.get("set-cookie") };
};
const nothing = { status: 204, body: "", cache: "no-store", cookie: null };

beforeEach(() => {
  Object.assign(mocks, { ok: true, redis: null, work: [] });
  mocks.record.mockReset();
});

describe("a visit's report", () => {
  it("answers the same for everything", async () => {
    for (const body of [JSON.stringify({ code: "AAAAAAA", source: "x" }), JSON.stringify({ code: "ZZZZZZZ" }), "{", "null", "[]", "x".repeat(5000)]) expect(await send(body)).toEqual(nothing);
    mocks.record.mockRejectedValue(new Error("down"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await send(JSON.stringify({ code: "AAAAAAA" }))).toEqual(nothing);
    mocks.ok = false;
    mocks.record.mockClear();
    expect(await send(JSON.stringify({ code: "AAAAAAA" }))).toEqual(nothing);
    expect(mocks.record).not.toHaveBeenCalled();
  });

  it("doesn't count what another site sent, or a body that is too long", async () => {
    await send(JSON.stringify({ code: "AAAAAAA" }), { "sec-fetch-site": "cross-site" });
    await send(JSON.stringify({ code: "AAAAAAA", source: "x".repeat(2000) }));
    expect(mocks.record).not.toHaveBeenCalled();
  });

  it("doesn't read a body that says it is too long", async () => {
    const text = vi.fn(async () => "{}");
    const response = await POST({ headers: new Headers({ "content-length": "1001" }), text } as never);
    expect(response.status).toBe(204);
    expect(text).not.toHaveBeenCalled();
  });

  it("one IPv6 connection, a /56, is one visitor", async () => {
    const firsts: boolean[] = [];
    mocks.record.mockImplementation(async ({ first }) => void firsts.push(await first("BBBBBBB:2026-12-31")));
    const hashes = ["2001:db8:1:1200::1", "2001:db8:1:12ff:9::", "2001:DB8:1:1200:aaaa:bbbb:cccc:dddd", "2001:db8:1:1300::1", "2001:db8::1", "2001:db8:0:ff::1"];
    for (const ip of hashes) await send(JSON.stringify({ code: "BBBBBBB" }), { "x-real-ip": ip });
    expect(firsts).toEqual([true, false, false, true, true, false]);
  });

  it("one visit per code, address and day, also without Redis", async () => {
    const firsts: boolean[] = [];
    mocks.record.mockImplementation(async ({ first }) => void firsts.push(await first("AAAAAAA:2026-12-31")));
    const body = JSON.stringify({ code: "AAAAAAA" });
    await send(body, { "x-real-ip": "3.3.3.3" });
    await send(body, { "x-real-ip": "3.3.3.3" });
    await send(body, { "x-real-ip": "4.4.4.44" });
    expect(firsts).toEqual([true, false, true]);
  });

  it("keeps the address only as a hash, and lets go of it after a day", async () => {
    mocks.redis = { set: vi.fn(async () => "OK") };
    mocks.record.mockImplementation(async ({ first }) => void (await first("AAAAAAA:2026-12-31")));
    await send(JSON.stringify({ code: "AAAAAAA" }), { "x-real-ip": "5.5.5.5" });
    const [key, value, ...options] = mocks.redis.set.mock.calls[0]!;
    expect(`${key}${value}`).not.toContain("5.5.5.5");
    expect(options).toEqual(["EX", 90_000, "NX"]);
  });
});
