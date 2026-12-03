import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

// The (main) gate sends an account with no store to /signup; proxy.ts tells it which theme was asked for.
vi.mock("@supabase/ssr", () => ({
  createServerClient: () => ({ auth: { getClaims: async () => ({ data: { claims: { sub: "u1" } }, error: null }) } }),
}));

const { proxy } = await import("@/proxy");
const { AFTER_SIGNUP_HEADER } = await import("./after-signup.lib");

async function forwarded(path: string, headers: Record<string, string> = {}) {
  const response = await proxy(new NextRequest(new URL(path, "https://dashboard.example.com"), { headers }));
  return response.headers.get(`x-middleware-request-${AFTER_SIGNUP_HEADER}`);
}

describe("proxy: the theme asked for", () => {
  it("is forwarded to the page, in both languages", async () => {
    expect(await forwarded("/themes/use?theme=vella&edition=abayas&x=1")).toBe("/themes/use?theme=vella&edition=abayas");
    expect(await forwarded("/en/themes/use?theme=vella")).toBe("/themes/use?theme=vella");
  });

  it("never comes from the client or another page", async () => {
    expect(await forwarded("/orders", { [AFTER_SIGNUP_HEADER]: "/themes/use?theme=vella" })).toBeNull();
    expect(await forwarded("/themes/use?theme=Bad!")).toBeNull();
  });
});
