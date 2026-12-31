import { NextRequest, NextResponse } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { STORE_PREVIEW_COOKIE } from "@workspace/lib/store-sites/preview";

vi.mock("@/lib/custom-domain-lookup", () => ({
  renamedStoreHost: async () => null,
  storeHostForSubdomain: vi.fn(async () => null),
  storeHostForCustomDomain: vi.fn(async () => null),
  readyStoreLanguages: vi.fn(async () => []),
  storeProductAt: vi.fn(async () => true),
}));
vi.mock("@/supabase/middleware", () => ({ updateSession: vi.fn(async (_request: NextRequest, response: NextResponse) => response) }));

const { proxy } = await import("@/proxy");
const visit = (query: string) =>
  proxy(new NextRequest(`https://noor.mytallaby.com/${query}`, { headers: { host: "noor.mytallaby.com", cookie: `${STORE_PREVIEW_COOKIE}=token; cart=1` } }));

/** The dashboard's Published tab, in a browser that also holds the Draft tab's preview cookie. */
describe("?tallaby_view=live", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "tallaby.com");
    vi.stubEnv("NEXT_PUBLIC_STORE_ROOT_DOMAIN", "mytallaby.com");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("hides the preview cookie from the page, and only that cookie", async () => {
    expect((await visit("?tallaby_view=live")).headers.get("x-middleware-request-cookie")).toBe("cart=1");
  });

  it("leaves every other visit in its preview", async () => {
    for (const query of ["", "?tallaby_view=draft"]) {
      const { headers } = await visit(query);
      expect(headers.get("x-middleware-request-cookie")).toContain(`${STORE_PREVIEW_COOKIE}=token`);
      expect(headers.get("Cache-Control")).toBe("private, no-store");
    }
  });
});
