import { beforeEach, describe, expect, it, vi } from "vitest";

/** The link partners and employees share (F-202d). */
const mocks = vi.hoisted(() => ({ exists: vi.fn(), ok: true }));
vi.mock("@workspace/lib/referrals/server", () => ({ isLinkCode: mocks.exists }));
vi.mock("@workspace/redis", () => ({ createSharedRateLimiter: () => ({ consume: async () => ({ ok: mocks.ok }) }) }));

const { NextRequest } = await import("next/server");
const { GET } = await import("./route");
const go = async (code: string, query = "", headers: Record<string, string> = {}) => {
  const response = await GET(new NextRequest(`https://partners.tallaby.com/go/x${query}`, { headers }), { params: Promise.resolve({ code }) });
  return { status: response.status, to: response.headers.get("location"), headers: response.headers };
};

beforeEach(() => {
  mocks.ok = true;
  process.env.NEXT_PUBLIC_ROOT_DOMAIN = "tallaby.com";
  mocks.exists.mockReset().mockImplementation(async (code: string) => ["AAAAAAA", "E123406"].includes(code));
});

describe("/go/<code>", () => {
  it("opens tallaby.com with the code, and the source when the link has one", async () => {
    expect((await go("aaaaaaa")).to).toBe("https://tallaby.com/?ref=AAAAAAA");
    expect((await go("AAAAAAA", "?l=My%20Insta")).to).toBe("https://tallaby.com/?ref=AAAAAAA&l=my-insta");
    expect((await go("E123406", "?l=x")).to).toBe("https://tallaby.com/?ref=E123406&l=x");
  });

  it("never sends anybody outside tallaby.com", async () => {
    const codes = ["//evil.example", "https://evil.example", "\\\\evil.example", "@evil.example", ".evil.example", "%2F%2Fevil.example", "AAAAAAA/../../evil.example", "AAAAAAA@evil.example", "", "\r\nLocation: https://evil.example"];
    const queries = ["", "?l=//evil.example", "?l=https://evil.example", "?next=https://evil.example&url=//evil.example&ref=ZZZZZZZ", "?l=%0d%0aLocation:evil"];
    for (const code of [...codes, "AAAAAAA"])
      for (const query of queries) {
        const { to } = await go(code, query, { host: "evil.example", "x-forwarded-host": "evil.example", referer: "https://evil.example" });
        const url = new URL(to!);
        expect(url.origin, to!).toBe("https://tallaby.com");
        expect(url.pathname).toBe("/");
        expect([...url.searchParams.keys()].every((key) => key === "ref" || key === "l")).toBe(true);
      }
  });

  it("an unknown code opens tallaby.com without one", async () => {
    expect((await go("ZZZZZZZ", "?l=x")).to).toBe("https://tallaby.com/");
  });

  it("isn't kept or indexed, and is never for ever", async () => {
    const { status, headers } = await go("AAAAAAA");
    expect(status).toBe(307);
    expect(headers.get("cache-control")).toBe("no-store");
    expect(headers.get("x-robots-tag")).toBe("noindex");
    expect(headers.get("set-cookie")).toBeNull();
  });

  it("works while the code can't be checked", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.exists.mockRejectedValue(new Error("down"));
    expect((await go("AAAAAAA")).to).toBe("https://tallaby.com/?ref=AAAAAAA");
    mocks.ok = false;
    expect((await go("ZZZZZZZ")).to).toBe("https://tallaby.com/?ref=ZZZZZZZ");
    expect((await go("evil.example")).to).toBe("https://tallaby.com/");
  });
});
